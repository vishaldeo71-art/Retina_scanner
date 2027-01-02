import asyncio
import base64
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Literal, Optional
from uuid import uuid4

from fastapi import (
    APIRouter, BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from app.core.config import settings
from app.core.security import enforce_rate_limit, scan_store
from app.schemas.scan import (
    AnalyticsResponse,
    ModelMetricsResponse,
    ModelStatusResponse,
    QualityMetrics,
    ScanListResponse,
    ScanRecord,
)
from app.services.image_validator import validate_retinal_image
from app.services.inference import load_evaluation_metrics, registry
from app.services.pdf_report import generate_scan_pdf

router = APIRouter()
inference_lock = asyncio.Lock()

async def _read_upload_bounded(file: UploadFile) -> bytes:
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MB.",
        )
    return data


@router.get("/health")
async def health():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
    }


@router.get("/api/model/status", response_model=ModelStatusResponse)
async def model_status():
    return registry.status()


@router.get("/api/model/metrics", response_model=ModelMetricsResponse)
async def model_metrics():
    return load_evaluation_metrics()


@router.post(
    "/api/images/validate",
    response_model=QualityMetrics,
    dependencies=[Depends(enforce_rate_limit)],
)
async def validate_image_endpoint(file: UploadFile = File(...)):
    raw = await _read_upload_bounded(file)
    return validate_retinal_image(raw)


@router.post(
    "/api/scans",
    response_model=ScanRecord,
    dependencies=[Depends(enforce_rate_limit)],
)
async def create_scan(
    file: UploadFile = File(...),
    mode: str = Form("real"),
    consent_to_store: bool = Form(False),
    model_track: str = Form("efficientnet_b0"),
    store = Depends(scan_store),
):
    if consent_to_store and (not store.headers or mode != "real"):
        raise HTTPException(400, "Storage requires a signed-in account and real mode.")
    raw = await _read_upload_bounded(file)
    return await process_single(raw, file.filename, mode, consent_to_store, model_track, store)


async def process_single(raw, filename, mode, consent_to_store, model_track, store):
    quality = validate_retinal_image(raw)
    scan_id = str(uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    safe_name = Path(filename or "retinal_upload.png").name

    image_data_url = (
        f"data:image/{quality.format.lower() if quality.format in ('JPEG', 'PNG') else 'png'};base64,"
        + base64.b64encode(raw).decode("ascii")
    )

    if quality.status == "rejected":
        record = ScanRecord(
            id=scan_id,
            created_at=now_iso,
            image_name=safe_name,
            image_url=image_data_url,
            heatmap_url=None,
            quality_status=quality.status,
            quality_metrics=quality,
            analysis_status="recapture_required",
            model_name=model_track,
            model_version=registry.model_version,
            processing_time_ms=0,
            inference_mode="demo" if mode == "demo" else "real",
            is_demo=mode == "demo",
            consent_to_store=consent_to_store,
            summary_statement="Image quality insufficient for reliable analysis. Please recapture and upload another photograph.",
            predictions=[],
        )
        await store.save(record)
        return record

    # Real inference vs unavailable checkpoint
    if model_track != "efficientnet_b0":
        record = ScanRecord(
            id=scan_id,
            created_at=now_iso,
            image_name=safe_name,
            image_url=image_data_url,
            heatmap_url=None,
            quality_status=quality.status,
            quality_metrics=quality,
            analysis_status="model_unavailable",
            model_name=f"{model_track} adapter",
            model_version="adapter-unloaded",
            processing_time_ms=0,
            inference_mode="real",
            is_demo=False,
            consent_to_store=consent_to_store,
            summary_statement=f"Model unavailable: {model_track} weights are not loaded. Configure a verified checkpoint to run inference.",
            predictions=[],
        )
        await store.save(record)
        return record

    if mode == "demo" or not registry.checkpoint_loaded:
        record = ScanRecord(
            id=scan_id,
            created_at=now_iso,
            image_name=safe_name,
            image_url=image_data_url,
            heatmap_url=None,
            quality_status=quality.status,
            quality_metrics=quality,
            analysis_status="model_unavailable",
            model_name="EfficientNet-B0",
            model_version="unloaded",
            processing_time_ms=0,
            inference_mode="demo" if mode == "demo" else "real",
            is_demo=mode == "demo",
            consent_to_store=consent_to_store,
            summary_statement="Demo upload: quality checks only. Choose Real Model for experimental grading." if mode == "demo" else (
                "Model unavailable: retinascan_efficientnet_b0.pth is not loaded. "
                "Quality heuristics completed without fabricating medical predictions."
            ),
            predictions=[],
        )
        await store.save(record)
        return record

    if registry.grader is not None:
        # Serialize CPU inference on the small Render worker without blocking health checks.
        from starlette.concurrency import run_in_threadpool
        async with inference_lock:
            grade, elapsed, overlay, summary = await run_in_threadpool(registry.grader.predict, raw)
        record = ScanRecord(
            id=scan_id, created_at=now_iso, image_name=safe_name, image_url=image_data_url,
            quality_status=quality.status, quality_metrics=quality, analysis_status="completed",
            model_name="APTOS EfficientNet-B0 x5", model_version=registry.model_version,
            processing_time_ms=elapsed, inference_mode="real", is_demo=False,
            consent_to_store=consent_to_store, dr_grade=grade, predictions=[],
            heatmap_url=overlay, summary_statement=summary, map_method="aptos_cam",
        )
        await store.save(record)
        return record

    findings, heatmap_url, elapsed_ms = registry.run_real_inference(raw, scan_id)
    any_flagged = any(f.flagged for f in findings)
    record = ScanRecord(
        id=scan_id,
        created_at=now_iso,
        image_name=safe_name,
        image_url=image_data_url,
        heatmap_url=heatmap_url,
        quality_status=quality.status,
        quality_metrics=quality,
        analysis_status="flagged_for_review" if any_flagged else "completed",
        model_name="EfficientNet-B0",
        model_version=registry.model_version,
        processing_time_ms=elapsed_ms,
        inference_mode="real",
        is_demo=False,
        consent_to_store=consent_to_store,
        summary_statement=(
            "Pattern flagged for professional review above configured threshold."
            if any_flagged
            else "No target pattern exceeded the configured threshold."
        ),
        predictions=findings,
    )
    await store.save(record)
    return record


@router.post("/api/scans/paired", response_model=ScanRecord, dependencies=[Depends(enforce_rate_limit)])
async def paired_scan(left: UploadFile, right: UploadFile, consent_to_store: bool = Form(False),
                      model: Literal["odir", "retfound"] = Form("odir"),
                      store=Depends(scan_store)):
    from app.services import retfound
    if model == "retfound" and not retfound.status()["ready"]:
        raise HTTPException(503, "RETFound-DINOv3 is unavailable. No substitute model was run.")
    if consent_to_store and not store.headers:
        raise HTTPException(401, "Sign in to save a paired report.")
    a, b = await _read_upload_bounded(left), await _read_upload_bounded(right)
    return await process_pair(a, b, consent_to_store, model, store)


async def process_pair(a, b, consent_to_store, model, store):
    from starlette.concurrency import run_in_threadpool
    from app.services.odir import classify
    async with inference_lock:
        # The small CPU worker can keep only one model family resident at a time.
        if registry.grader is not None:
            registry.grader.sessions.clear()
        try:
            record = await run_in_threadpool(classify, a, b, consent_to_store, datetime.now(timezone.utc).isoformat(), model)
        except (ValueError, OSError) as error:
            raise HTTPException(422, str(error) if isinstance(error, ValueError) else "Cannot process this pair.") from error
    await store.save(record)
    return record


@router.get("/api/scans", response_model=ScanListResponse)
async def list_scans(
    search: Optional[str] = Query(default=None),
    finding: Optional[str] = Query(default=None),
    quality: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    store = Depends(scan_store),
):
    items = await store.history()
    if search:
        q = search.lower()
        items = [s for s in items if q in s.id.lower() or q in s.image_name.lower()]
    if quality:
        items = [s for s in items if s.quality_status == quality]
    if finding:
        items = [
            s
            for s in items
            if any(p.flagged and p.code == finding for p in s.predictions)
        ]
    items.sort(key=lambda s: s.created_at, reverse=True)
    total = len(items)
    start = (page - 1) * page_size
    return ScanListResponse(items=items[start : start + page_size], total=total)


@router.get("/api/scans/{scan_id}", response_model=ScanRecord)
async def get_scan(scan_id: str, store = Depends(scan_store)):
    record = await store.get(scan_id)
    if not record:
        raise HTTPException(status_code=404, detail="Scan not found.")
    return record


@router.get("/api/scans/{scan_id}/status")
async def get_scan_status(scan_id: str, store = Depends(scan_store)):
    record = await store.get(scan_id)
    if not record:
        raise HTTPException(status_code=404, detail="Scan not found.")
    return {
        "id": record.id,
        "analysis_status": record.analysis_status,
        "quality_status": record.quality_status,
    }


@router.get("/api/scans/{scan_id}/heatmap")
async def get_scan_heatmap(scan_id: str, target_class: str | None = None, store = Depends(scan_store)):
    record = await store.get(scan_id)
    if not record or not record.heatmap_url:
        raise HTTPException(status_code=404, detail="Heatmap unavailable for this scan.")
    data = record.heatmap_url
    if target_class:
        if record.dr_grade and target_class == "DR":
            data = record.heatmap_url
        else:
            data = next((p.heatmap_url for p in record.predictions if p.code == target_class), None)
        if not data:
            raise HTTPException(404, "No map for the requested class.")
    _, b64 = data.split(",", 1)
    return Response(content=base64.b64decode(b64), media_type="image/png")


@router.get("/api/scans/{scan_id}/report")
async def get_scan_report(scan_id: str, store = Depends(scan_store)):
    record = await store.get(scan_id)
    if not record:
        raise HTTPException(status_code=404, detail="Scan not found.")
    pdf_bytes = generate_scan_pdf(record)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="retinascan_{scan_id}.pdf"'
        },
    )


@router.delete("/api/scans/{scan_id}")
async def delete_scan(scan_id: str, store = Depends(scan_store)):
    await store.delete(scan_id)
    return {"deleted": True, "id": scan_id}


@router.get("/api/analytics", response_model=AnalyticsResponse)
async def get_analytics(store = Depends(scan_store)):
    items: List[ScanRecord] = await store.history()
    total = len(items)
    completed = sum(1 for s in items if s.analysis_status in ("completed", "flagged_for_review"))
    flagged = sum(1 for s in items if s.analysis_status == "flagged_for_review")
    recapture = sum(1 for s in items if s.analysis_status == "recapture_required")

    findings_counts: Dict[str, int] = {}
    quality_counts: Dict[str, int] = {"Passed": 0, "Warning": 0, "Rejected": 0}
    for s in items:
        q_key = s.quality_status.capitalize()
        quality_counts[q_key] = quality_counts.get(q_key, 0) + 1
        for p in s.predictions:
            if p.flagged:
                findings_counts[p.code] = findings_counts.get(p.code, 0) + 1

    return AnalyticsResponse(
        is_demo=False,
        total_scans=total,
        completed_analyses=completed,
        flagged_for_review=flagged,
        recapture_required=recapture,
        activity_over_time=[
            {
                "date": datetime.now(timezone.utc).strftime("%b %d"),
                "scans": total,
                "flagged": flagged,
            }
        ]
        if total > 0
        else [],
        findings_distribution=[
            {"name": k, "count": v} for k, v in findings_counts.items()
        ],
        quality_distribution=[
            {"status": k, "count": v} for k, v in quality_counts.items()
        ],
        recent_scans=sorted(items, key=lambda x: x.created_at, reverse=True)[:5],
    )

# Single-worker Render service. Keep only job metadata after the upload is processed.
_jobs = {}


async def _finish_job(key, operation, args):
    try:
        result = await operation(*args)
        _jobs[key] = result.id
    except HTTPException as exc:
        _jobs[key] = (exc.status_code, exc.detail)
    except Exception:
        _jobs[key] = (503, "Analysis failed. No substitute result was generated.")
    asyncio.get_running_loop().call_later(900, _jobs.pop, key, None)


@router.post("/api/analysis", status_code=202, dependencies=[Depends(enforce_rate_limit)])
async def start_analysis(tasks: BackgroundTasks, file: UploadFile | None = None,
                         left: UploadFile | None = None, right: UploadFile | None = None,
                         consent_to_store: bool = Form(False), model_track: str = Form("efficientnet_b0"),
                         model: Literal["odir", "retfound"] = Form("odir"), store=Depends(scan_store)):
    from app.services import retfound
    if consent_to_store and not store.headers:
        raise HTTPException(401, "Sign in to save a report.")
    if any(value is None for value in _jobs.values()):
        raise HTTPException(429, "The scan worker is busy. Please try again in a few minutes.")
    if file and not (left or right) and model == "odir":
        operation = process_single
        args = (await _read_upload_bounded(file), file.filename, "real", consent_to_store, model_track, store)
    elif left and right and not file:
        if model == "retfound" and not retfound.status()["ready"]:
            raise HTTPException(503, "RETFound is unavailable. No substitute model was run.")
        operation = process_pair
        args = (await _read_upload_bounded(left), await _read_upload_bounded(right), consent_to_store, model, store)
    else:
        raise HTTPException(422, "Choose one photo or a left and right pair.")
    if any(value is None for value in _jobs.values()):
        raise HTTPException(429, "The scan worker is busy. Try again shortly.")
    key = (store.owner, str(uuid4()))
    _jobs[key] = None
    tasks.add_task(_finish_job, key, operation, args)
    return {"job": key[1]}


@router.get("/api/analysis/{job}")
async def analysis_status(job: str, store=Depends(scan_store)):
    key = (store.owner, job)
    if key not in _jobs:
        raise HTTPException(404, "Analysis expired or the server restarted. Please resubmit.")
    value = _jobs[key]
    if isinstance(value, tuple):
        raise HTTPException(*value)
    return {"scan_id": value}
