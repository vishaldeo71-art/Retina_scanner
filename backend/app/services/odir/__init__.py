"""ODIR-5K dual-eye classifier by Sanchita Sunil (MIT, see LICENSE).
Model: https://huggingface.co/sally77/odir5k-dual-eye-convnext/tree/274534dbcdca7619dc484eb0313416dc0aa95487
Preprocessing and fundus checks vendored from sanchita-suni/PAML---Ocular-Disease-Detection
revision 02296db6623c108fc8f84daab2dffbf64daabc25.
"""
import base64
import hashlib
import time
from functools import lru_cache
from io import BytesIO
from uuid import uuid4

import numpy as np
import onnxruntime as ort
from PIL import Image

from app.schemas.scan import PredictionFinding, ScanRecord
from app.services.aptos_weights import ROOT, map_graph
from app.services.image_validator import validate_retinal_image
from app.services.occlusion import sensitivity, heatmap, explain, paired_cams
from .fundus_check import check_fundus
from .preprocess import crop_fundus, jpeg_roundtrip, to_left_orientation

# Publisher order N D G C A H M O. Only report named conditions.
LABELS = (
    ("DR", "Diabetic retinopathy", .16),
    ("G", "Glaucoma", .94),
    ("C", "Cataract", .14),
    ("AMD", "Age-related macular degeneration", .50),
    ("H", "Hypertensive retinopathy", .16),
    ("M", "Pathological myopia", .50),
)


@lru_cache(maxsize=1)
def session():
    path = ROOT / "odir.onnx"
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != "ef7c30a871d4d21012c340db3f1cead7517b23c9204944cbbf8abeaf69f1d846":
            raise RuntimeError("ODIR checksum mismatch")
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
    opts.enable_cpu_mem_arena = False
    return ort.InferenceSession(str(map_graph(path)), opts, providers=["CPUExecutionProvider"])


def prepare(raw, side):
    with Image.open(BytesIO(raw)) as photo:
        if photo.width * photo.height > 6000000:
            raise ValueError(f"Reduce the {side} image to six megapixels or less.")
        if photo.format not in ("JPEG", "PNG"):
            raise ValueError("Use JPEG or PNG photos.")
        quality = validate_retinal_image(raw)
        if quality.status == "rejected":
            raise ValueError(f"The {side} photo failed image quality checks. " + " ".join(quality.issues + quality.recommendations))
        rgb = np.asarray(photo.convert("RGB"))
    valid, reasons, _ = check_fundus(rgb)
    if not valid:
        raise ValueError(f"Check the {side} photo: " + ", ".join(reasons))
    crop = crop_fundus(rgb, 384)
    view = jpeg_roundtrip(to_left_orientation(crop, side))
    x = view.astype(np.float32) / 255
    x -= np.array([.485, .456, .406], dtype=np.float32)
    x /= np.array([.229, .224, .225], dtype=np.float32)
    return quality, crop, np.ascontiguousarray(x.transpose(2, 0, 1)[None])


def baseline(lx, rx):
    scores = session().run(["probs"], {"left": lx, "right": rx})[0]
    return validate_scores(scores)


def validate_scores(scores):
    if scores.shape != (8,) or not np.all((scores >= 0) & (scores <= 1)):
        raise RuntimeError("Unexpected ODIR output")
    return scores[1:7]


def check_peak(lx, rx, spatial, index, score, cutoff):
    """Probe one 64px region, preserving the other eye and the original report."""
    if spatial.max() < 1e-6 or np.ptp(spatial) < 1e-6:
        return ""
    row, col = np.unravel_index(spatial.argmax(), spatial.shape)
    eye, col = divmod(col, 12)
    x = (11-col if eye else col)*32 + 16
    y = row*32 + 16
    views = [lx, rx]
    views[eye] = views[eye].copy()
    # Clamp the square to the image so its area is constant at the edges.
    top, left = min(max(y-32, 0),320), min(max(x-32, 0),320)
    views[eye][:,:,top:top+64,left:left+64] = 0
    masked = float(baseline(*views)[index])
    change = masked - float(score)
    direction = "barely changed" if abs(change)<1e-4 else "fell" if change<0 else "rose"
    outcome = "stayed above or at" if masked >= cutoff else "dropped below"
    return f" With a 64 px square covered there, the score {direction} ({masked:.4g}) and {outcome} the cutoff."


def classify(left, right, consent, created, model="odir"):
    from app.services import retfound
    if left == right:
        raise ValueError("Choose two distinct photos, one per eye.")
    started = time.perf_counter()
    lq, lc, lx = prepare(left, "left")
    rq, rc, rx = prepare(right, "right")
    if np.array_equal(lc, rc):
        raise ValueError("The two photos appear identical.")
    if model == "retfound":
        if [label[0] for label in LABELS] != retfound.CODES:
            raise RuntimeError("Mismatched label order")
        scores, thresholds, version = retfound.predict(lc, rc)
        model_name = retfound.NAME
    elif model == "odir":
        raw_scores, cams = session().run(["probs", "cams"], {"left": lx, "right": rx})
        scores = validate_scores(raw_scores)
        maps = paired_cams(cams)
        thresholds = [label[2] for label in LABELS]
        model_name, version = "ODIR-5K ConvNeXt-Small", "odir-274534dbcd"
    else:
        raise ValueError("Unknown paired model")
    if model == "retfound":
        maps = sensitivity((lc, rc), lambda a, b: retfound.predict(a, b)[0], scores)
    findings = []
    for score, (code, name, _), cutoff, spatial in zip(scores, LABELS, thresholds, maps, strict=True):
        hit = float(score) >= cutoff
        contrast = check_peak(lx, rx, spatial, len(findings), score, cutoff) if hit and model == "odir" else ""
        findings.append(PredictionFinding(
            id=str(uuid4()), code=code, class_name=name, model_score=float(score),
            threshold=cutoff, flagged=hit,
            interpretation="At or above cutoff" if hit else "Below cutoff",
            heatmap_url=heatmap(spatial, (768, 384)),
            description=(f"Score {float(score):.4g} is {abs(float(score)-cutoff):.3g} "
                         f"{'above' if score > cutoff else 'below' if not hit else 'from'} the {cutoff:.4g} cutoff. "
                         + explain(spatial) + contrast),
        ))
    preview = BytesIO()
    Image.fromarray(np.concatenate([lc, rc], axis=1)).save(preview, "JPEG", quality=95)
    flagged = any(p.flagged for p in findings)
    hits = [p.class_name for p in findings if p.flagged]
    focus = next((p for p in findings if p.flagged), findings[0])
    summary = ("Flagged for review: " + ", ".join(hits) + ". "
               if hits else "All six scores were below their review cutoffs. ")
    if hits:
        summary += (f"{focus.class_name}: " if len(hits)>1 else "") + focus.description + " "
    if "warning" in (lq.status, rq.status):
        summary += "Image quality warnings may affect the scores. "
    summary += "These are paired research scores, not probabilities. They cannot confirm or exclude disease or identify an affected eye."
    return ScanRecord(
        id=str(uuid4()), created_at=created, image_name="Left and right fundus photos",
        image_url="data:image/jpeg;base64," + base64.b64encode(preview.getvalue()).decode(),
        quality_status="warning" if "warning" in (lq.status, rq.status) else "passed",
        quality_metrics=lq, right_quality_metrics=rq,
        analysis_status="flagged_for_review" if flagged else "completed",
        model_name=model_name, model_version=version,
        processing_time_ms=round((time.perf_counter()-started)*1000),
        is_demo=False, inference_mode="real", consent_to_store=consent, predictions=findings,
        heatmap_url=focus.heatmap_url,
        summary_statement=summary,
        map_method="odir_cam" if model == "odir" else "patch_occlusion",
    )
