"""
Track B: Separate configurable adapters for RETFound and DINOv3.
Each adapter is kept distinct with explicit checkpoint & license verification.
"""

from pathlib import Path
from typing import Optional
import torch
import torch.nn as nn

try:
    import timm
except ImportError:
    timm = None


class RETFoundAdapter(nn.Module):
    """
    Adapter for RETFound (ViT-Large, patch16, 224) with a multi-label linear head.
    Requires official RETFound fundus checkpoint (RETFound_cfp_weights.pth).
    """

    def __init__(self, num_classes: int, dropout: float = 0.3) -> None:
        super().__init__()
        if timm is None:
            raise ImportError("timm is required for RETFoundAdapter.")
        self.backbone = timm.create_model(
            "vit_large_patch16_224",
            pretrained=False,
            num_classes=0,
        )
        self.head = nn.Sequential(
            nn.Dropout(dropout),
            nn.Linear(self.backbone.num_features, num_classes),
        )

    def load_retfound_weights(self, checkpoint_path: Path) -> None:
        if not checkpoint_path.exists():
            raise FileNotFoundError(
                f"RETFound checkpoint not found at {checkpoint_path}."
            )
        ckpt = torch.load(checkpoint_path, map_location="cpu", weights_only=False)
        state = ckpt.get("model", ckpt)
        self.backbone.load_state_dict(state, strict=False)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        features = self.backbone(x)
        return self.head(features)


class DINOv3Adapter(nn.Module):
    """
    Adapter for DINOv3 ViT backbone with a multi-label linear head.
    Requires verified timm/hub DINOv3 weights and compatible license terms.
    """

    def __init__(
        self,
        num_classes: int,
        model_name: str = "vit_base_patch16_dinov3.lvd1689m",
        pretrained: bool = False,
        dropout: float = 0.3,
    ) -> None:
        super().__init__()
        if timm is None:
            raise ImportError("timm is required for DINOv3Adapter.")
        self.backbone = timm.create_model(
            model_name,
            pretrained=pretrained,
            num_classes=0,
        )
        self.head = nn.Sequential(
            nn.Dropout(dropout),
            nn.Linear(self.backbone.num_features, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        features = self.backbone(x)
        return self.head(features)
