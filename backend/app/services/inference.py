import base64
import io
import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

from app.core.config import settings
from app.schemas.scan import (
    FoundationAdapterInfo,
    ModelMetricsResponse,
    ModelStatusResponse,
    PredictionFinding,
)

try:
    import torch
    import torch.nn as nn
    import torchvision.models as tv_models
    import torchvision.transforms as T

    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False


DEFAULT_CLASS_DESCRIPTIONS: Dict[str, str] = {
    "DR": "Diabetic Retinopathy",
    "ARMD": "Age-Related Macular Degeneration",
    "ODC": "Optic Disc Cupping",
    "MH": "Media Haze",
    "DN": "Drusen",
    "MYA": "Myopia",
}


class ModelRegistry:
    def __init__(self) -> None:
        self.grader = None
        self.checkpoint_loaded = False
        self.checkpoint_name: Optional[str] = None
        self.model: Any = None
        self.class_names: List[str] = []
        self.thresholds: Dict[str, float] = {}
        self.device = "cpu"
        self.model_version = "unloaded"
        self.load_error: Optional[str] = None

    def load_startup_model(self) -> None:
        if not settings.checkpoint_path.exists():
            from app.services.aptos_weights import REV
            try:
                from app.services.aptos import Grader
                self.grader = Grader()
                self.class_names = ["DR"]
                self.model_version = "aptos-" + REV[:10]
                self.checkpoint_name = "EfficientNet-B0 ONNX x5"
                self.checkpoint_loaded = True
                self.load_error = None
            except Exception as exc:
                self.load_error = f"APTOS load failed: {type(exc).__name__}"
                print(self.load_error, flush=True)
            return
        if not TORCH_AVAILABLE:
            self.load_error = (
                "PyTorch is not installed in the backend runtime. "
                "Install ml/requirements.txt for Real Inference Mode."
            )
            return

        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        ckpt_path = settings.checkpoint_path
        if not ckpt_path.exists():
            self.load_error = (
                f"Checkpoint not found at {ckpt_path}. "
                "Train or place retinascan_efficientnet_b0.pth to enable Real Inference Mode."
            )
            return

        try:
            ckpt = torch.load(ckpt_path, map_location=self.device, weights_only=False)
            class_names = ckpt.get("class_names")
            if not class_names or not isinstance(class_names, list):
                self.load_error = "Checkpoint missing required 'class_names' metadata."
                return

            dropout = float(ckpt.get("dropout", 0.3))
            model = tv_models.efficientnet_b0(weights=None)
            in_features = model.classifier[1].in_features
            model.classifier = nn.Sequential(
                nn.Dropout(p=dropout, inplace=True),
                nn.Linear(in_features, len(class_names)),
            )
            model.load_state_dict(ckpt["model_state_dict"])
            model.to(self.device)
            model.eval()

            self.model = model
            self.class_names = class_names
            self.thresholds = ckpt.get(
                "thresholds", {c: 0.5 for c in class_names}
            )
            self.model_version = str(ckpt.get("version", "efficientnet-b0-v1"))
            self.checkpoint_name = ckpt_path.name
            self.checkpoint_loaded = True
            self.load_error = None
        except Exception as exc:
            self.checkpoint_loaded = False
            self.load_error = f"Failed to load checkpoint: {exc}"

    def status(self) -> ModelStatusResponse:
        from app.services import retfound
        return ModelStatusResponse(
            backend_status="online",
            inference_mode="real" if self.checkpoint_loaded else "demo",
            active_model="APTOS DR x5" if self.grader else "EfficientNet-B0" if self.checkpoint_loaded else "Unavailable (Checkpoint Pending)",
            model_version=self.model_version,
            checkpoint_loaded=self.checkpoint_loaded,
            checkpoint_name=self.checkpoint_name,
            device=self.device,
            supported_classes=self.class_names or list(DEFAULT_CLASS_DESCRIPTIONS.keys()),
            gradcam_supported=self.checkpoint_loaded and self.grader is None,
            retfound_paired=retfound.status(),
            foundation_adapters=[
                FoundationAdapterInfo(
                    name="RETFound (ViT-Large)",
                    status="Adapter scaffolded in ml/models/foundation_adapters.py (requires official weights)",
                    attribution_method="Attention Rollout (unavailable without weights)",
                ),
                FoundationAdapterInfo(
                    name="DINOv3 (ViT Backbone)",
                    status="Adapter scaffolded in ml/models/foundation_adapters.py (requires verified weights)",
                    attribution_method="Patch Token Attribution (unavailable without weights)",
                ),
            ],
            message=self.load_error or "Verified EfficientNet-B0 checkpoint loaded.",
        )

    def run_real_inference(
        self, raw_bytes: bytes, scan_id: str, target_class_idx: int = 0
    ) -> Tuple[List[PredictionFinding], Optional[str], int]:
        if not self.checkpoint_loaded or not TORCH_AVAILABLE or self.model is None:
            raise RuntimeError(self.load_error or "Model unavailable.")

        t0 = time.perf_counter()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            rgb = img.convert("RGB")

        transform = T.Compose(
            [
                T.Resize((224, 224)),
                T.ToTensor(),
                T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ]
        )
        tensor = transform(rgb).unsqueeze(0).to(self.device)

        # Hook last convolutional block for genuine Grad-CAM
        activations: List[Any] = []
        gradients: List[Any] = []
        target_layer = self.model.features[-1]

        fwd_handle = target_layer.register_forward_hook(
            lambda _m, _i, out: activations.append(out.detach())
        )
        bwd_handle = target_layer.register_full_backward_hook(
            lambda _m, _gi, go: gradients.append(go[0].detach())
        )

        try:
            self.model.zero_grad()
            logits = self.model(tensor)
            probs = torch.sigmoid(logits)[0].detach().cpu().numpy()

            top_idx = int(np.argmax(probs)) if target_class_idx >= len(probs) else target_class_idx
            logits[0, top_idx].backward()

            heatmap_data_url: Optional[str] = None
            if activations and gradients:
                act = activations[0][0]
                grad = gradients[0][0]
                weights = grad.mean(dim=(1, 2), keepdim=True)
                cam = torch.relu((weights * act).sum(dim=0)).cpu().numpy()
                if cam.max() > 0:
                    cam = cam / cam.max()
                cam_resized = cv2.resize(cam, (rgb.width, rgb.height))
                cam_uint8 = np.uint8(255 * cam_resized)
                colored = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
                colored_rgb = cv2.cvtColor(colored, cv2.COLOR_BGR2RGB)
                buf = io.BytesIO()
                Image.fromarray(colored_rgb).save(buf, format="PNG")
                heatmap_data_url = (
                    "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
                )
        finally:
            fwd_handle.remove()
            bwd_handle.remove()

        findings: List[PredictionFinding] = []
        for idx, code in enumerate(self.class_names):
            score = float(probs[idx])
            thr = float(self.thresholds.get(code, 0.5))
            flagged = score >= thr
            findings.append(
                PredictionFinding(
                    id=f"{scan_id}-{code.lower()}",
                    code=code,
                    class_name=DEFAULT_CLASS_DESCRIPTIONS.get(code, code),
                    model_score=round(score, 4),
                    threshold=thr,
                    flagged=flagged,
                    interpretation=(
                        "Pattern flagged for professional review"
                        if flagged
                        else "No target pattern exceeded the configured threshold"
                    ),
                    description=(
                        f"Uncalibrated sigmoid output {score:.3f} against threshold {thr:.2f}."
                    ),
                )
            )

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        return findings, heatmap_data_url, elapsed_ms


def load_evaluation_metrics() -> ModelMetricsResponse:
    eval_path = settings.evaluation_results_path
    if eval_path.exists():
        try:
            payload = json.loads(eval_path.read_text(encoding="utf-8"))
            return ModelMetricsResponse(
                evaluation_available=True,
                is_demo_fixture=False,
                dataset_name=payload.get("dataset_name", "RFMiD"),
                split_evaluated=payload.get("split_evaluated", "Test"),
                note=payload.get(
                    "note",
                    "Loaded from verified evaluation results file.",
                ),
                models=payload.get("models", []),
                dataset_distribution=payload.get("dataset_distribution", []),
            )
        except Exception:
            pass

    return ModelMetricsResponse(
        evaluation_available=False,
        is_demo_fixture=False,
        dataset_name="RFMiD",
        split_evaluated="Pending",
        note="Evaluation pending: run ml/evaluation/evaluate.py to generate ml/evaluation/results.json.",
        models=[],
        dataset_distribution=[],
    )


registry = ModelRegistry()
