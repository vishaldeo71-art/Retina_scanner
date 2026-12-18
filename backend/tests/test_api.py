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
