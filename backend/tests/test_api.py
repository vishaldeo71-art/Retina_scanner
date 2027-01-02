import io
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _make_png_bytes(width: int = 320, height: int = 320) -> bytes:
    arr = np.zeros((height, width, 3), dtype=np.uint8)
    # Add high-frequency texture so blur heuristic passes
    arr[40:-40, 40:-40] = [180, 90, 60]
    arr[::4, ::4] = [240, 210, 160]
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")
    return buf.getvalue()


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_model_status_and_metrics():
    status_res = client.get("/api/model/status")
    assert status_res.status_code == 200
    assert status_res.json()["backend_status"] == "online"

    metrics_res = client.get("/api/model/metrics")
    assert metrics_res.status_code == 200
    assert "evaluation_available" in metrics_res.json()


def test_validate_image_valid_and_corrupted():
    valid_bytes = _make_png_bytes()
    res = client.post(
        "/api/images/validate",
        files={"file": ("fundus.png", valid_bytes, "image/png")},
    )
    assert res.status_code == 200
    assert res.json()["width"] == 320
    assert res.json()["status"] in ("passed", "warning")

    bad_res = client.post(
        "/api/images/validate",
        files={"file": ("corrupt.png", b"not-an-image", "image/png")},
    )
    assert bad_res.status_code == 200
    assert bad_res.json()["status"] == "rejected"


def test_scan_lifecycle_pdf_and_delete():
    valid_bytes = _make_png_bytes()
    create_res = client.post(
        "/api/scans",
        data={"mode": "real", "consent_to_store": "false", "model_track": "efficientnet_b0"},
        files={"file": ("fundus.png", valid_bytes, "image/png")},
    )
    assert create_res.status_code == 200
    scan = create_res.json()
    scan_id = scan["id"]
    # Without a trained checkpoint loaded, real mode must not fabricate findings
    assert scan["analysis_status"] in ("model_unavailable", "completed", "flagged_for_review")

    pdf_res = client.get(f"/api/scans/{scan_id}/report")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")

    del_res = client.delete(f"/api/scans/{scan_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True

    get_after_del = client.get(f"/api/scans/{scan_id}")
    assert get_after_del.status_code == 404


def test_guest_isolation_and_consent():
    guest = TestClient(app)
    files = {"file": ("test.png", _make_png_bytes(), "image/png")}
    assert guest.post("/api/scans", data={"consent_to_store": "true"}, files=files).status_code == 400
    result = guest.post("/api/scans", files=files).json()
    url = "/api/scans/" + result["id"]
    assert guest.get(url).status_code == 200
    assert TestClient(app).get(url).status_code == 404
    assert guest.get("/api/scans").json()["total"] == 0


def test_consent_history(monkeypatch):
    from app.core.security import scan_store
    from app.services.scan_store import ScanStore
    from uuid import uuid4

    owner = str(uuid4())
    rows = []

    async def request(self, method, table="scans", **kwargs):
        if table == "profiles":
            assert kwargs["json"]["id"] == owner
        elif method == "POST":
            assert kwargs["json"]["user_id"] == owner
            rows.append(kwargs["json"])
        else:
            assert kwargs["params"]["user_id"] == "eq." + owner
            if method == "DELETE":
                return [rows.pop()]
            return rows

    monkeypatch.setattr(ScanStore, "request", request)
    monkeypatch.setitem(app.dependency_overrides, scan_store, lambda: ScanStore(owner, {"apikey": "test"}))
    files = {"file": ("test.png", _make_png_bytes(), "image/png")}
    client.post("/api/scans", files=files)
    assert not rows
    saved = client.post("/api/scans", files=files, data={"consent_to_store": "true"}).json()
    url = "/api/scans/" + saved["id"]
    assert client.get("/api/scans").json()["items"][0]["image_url"] == ""
    assert client.get(url).json()["image_url"] == saved["image_url"]
    assert client.get("/api/analytics").json()["total_scans"] == 1
    assert client.delete(url).status_code == 200
    assert not rows


def test_aptos_real_mode():
    import pytest
    from app.services.aptos_weights import ROOT
    if not (ROOT / "fold5.onnx").exists():
        pytest.skip("Run python app/services/aptos_weights.py to enable inference tests")
    with TestClient(app) as api:
        status = api.get("/api/model/status").json()
        assert status["checkpoint_loaded"], status
        assert status["supported_classes"] == ["DR"]
        assert not status["gradcam_supported"]
        scores = []
        for size in (320, 448):
            files = {"file": ("synthetic.png", _make_png_bytes(size, size), "image/png")}
            scan = api.post("/api/scans", files=files, data={"mode": "real"}).json()
            grade = scan["dr_grade"]
            assert grade["grade"] in range(5)
            assert not scan["is_demo"] and not scan["predictions"]
            assert scan["heatmap_url"].startswith("data:image/png;base64,")
            assert scan["map_method"] == "aptos_cam"
            assert "cutoffs" in scan["summary_statement"]
            scores.append(grade["raw_score"])
            assert api.get(f"/api/scans/{scan['id']}/report").content.startswith(b"%PDF")
        assert scores[0] != scores[1]
        assert api.post("/api/scans", files=files, data={"mode": "demo"}).json()["dr_grade"] is None
        bad = {"file": ("bad.png", b"broken", "image/png")}
        assert api.post("/api/scans", files=bad, data={"mode": "real"}).json()["dr_grade"] is None


def test_paired_research_report():
    pair = {"left": ("left.png", _make_png_bytes(), "image/png"),
            "right": ("right.png", _make_png_bytes(448, 448), "image/png")}
    path = "/api/scans/paired"
    assert client.post(path, files={"left": pair["left"]}).status_code == 422
    assert client.post(path, files={**pair, "right": pair["left"]}).status_code == 422
    assert client.post(path, files=pair, data={"consent_to_store":"true"}).status_code == 401
    response = client.post(path, files=pair)
    assert response.status_code == 200, response.text[:160]
    scan = response.json()
    assert scan["right_quality_metrics"]["width"] == 448
    assert not scan["dr_grade"] and not scan["is_demo"]
    assert [p["code"] for p in scan["predictions"]] == ["DR","G","C","AMD","H","M"]
    assert scan["map_method"] == "odir_cam"
    for finding in scan["predictions"]:
        assert finding["heatmap_url"].startswith("data:image/png;base64,")
        assert finding["flagged"] == (finding["model_score"] >= finding["threshold"])
    url = "/api/scans/" + scan["id"]
    assert TestClient(app).get(url).status_code == 404
    import base64
    for prediction in scan["predictions"]:
        image = client.get(url + "/heatmap?target_class=" + prediction["code"])
        assert image.content == base64.b64decode(prediction["heatmap_url"].split(",")[1])
    assert client.get(url + "/heatmap?target_class=unknown").status_code == 404
    report = client.get(url + "/report").content
    assert report.startswith(b"%PDF") and b"/Count 2" in report
    assert client.delete(url).status_code == 200

def test_paired_model_selection(monkeypatch):
    from app.services import retfound
    import json
    import pytest
    pair = {"left": ("left.png", _make_png_bytes(), "image/png"),
            "right": ("right.png", _make_png_bytes(448, 448), "image/png")}
    endpoint = "/api/scans/paired"
    monkeypatch.setattr(retfound, "status", lambda: {"ready": False, "message": "test"})
    assert client.post(endpoint, files=pair, data={"model": "retfound"}).status_code == 503
    assert client.post(endpoint, files=pair, data={"model": "unknown"}).status_code == 422
    assert client.get("/api/model/status").json()["retfound_paired"]["ready"] is False
    with pytest.raises(ValueError):
        retfound.parse_probe(json.dumps({"format": "wrong"}))
    # Test dispatch only. These synthetic outputs are never benchmark results.
    monkeypatch.setattr(retfound, "status", lambda: {"ready": True})
    monkeypatch.setattr(retfound, "predict", lambda l, r: (np.arange(6)/6, [.5]*6, "retfound-test"))
    result = client.post(endpoint, files=pair, data={"model": "retfound"})
    assert result.status_code == 200, result.text[:120]
    scan = result.json()
    assert scan["model_version"] == "retfound-test"
    assert scan["model_name"] == retfound.NAME
    assert [item["flagged"] for item in scan["predictions"]] == [False]*3 + [True]*3
    assert client.delete("/api/scans/" + scan["id"]).status_code == 200

def test_native_cam_coordinates_and_eye_boundary():
    from app.services.occlusion import paired_cams, project, explain
    cams = np.zeros((8,2,12,12), dtype=np.float32)
    cams[1,1,2,0] = 7
    cams[6,0,11,11] = 5
    maps = paired_cams(cams)
    assert maps.shape == (6,12,24) and maps[0,2,23] == 7 and maps[5,11,11] == 5
    assert "upper right of the right photo" in explain(maps[0])
    assert "No distinct" in explain(maps[1])
    assert not project(maps[5], (768,384))[:,384:].any()
    assert not project(maps[0], (768,384))[:,:384].any()


def test_single_cam_crop_alignment():
    from app.services.occlusion import project
    rows = np.ones(120, dtype=bool)
    cols = np.zeros(240, dtype=bool)
    cols[90:210] = True
    spatial = np.ones((12,12), dtype=np.float32)
    image = project(spatial, (240,120), (rows,cols,0,0,120))
    assert image[:,90:210].min() == 1
    assert not image[:,:90].any() and not image[:,210:].any()


def test_private_analysis_job():
    pair = {"left": ("l.png", _make_png_bytes(), "image/png"),
            "right": ("r.png", _make_png_bytes(), "image/png")}
    res = client.post("/api/analysis", files=pair)
    assert res.status_code == 202
    url = "/api/analysis/" + res.json()["job"]
    assert TestClient(app).get(url).status_code == 404
    assert client.get(url).status_code == 422
    assert client.post("/api/analysis", files=pair, data={"model":"retfound"}).status_code == 503
    assert client.post("/api/analysis", files=pair, data={"consent_to_store":"true"}).status_code == 401


def test_resolution_independent_sharpness():
    import cv2
    from app.services.image_validator import validate_retinal_image
    def check(arr):
        return validate_retinal_image(cv2.imencode(".png", arr)[1].tobytes())

    small = cv2.imdecode(np.frombuffer(_make_png_bytes(512,512), np.uint8), 1)
    large = cv2.resize(small, (2048,2048), interpolation=cv2.INTER_NEAREST)
    a, b = check(small), check(large)
    assert a.status == b.status == "passed"
    assert a.blur_score == b.blur_score and b.width == 2048
    assert check(cv2.GaussianBlur(large, (0,0), 20)).status == "rejected"
    assert check(np.zeros_like(large)).status == "rejected"
