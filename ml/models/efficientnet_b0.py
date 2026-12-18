from pathlib import Path
from typing import Dict, List, Optional
import torch
import torch.nn as nn
import torchvision.models as tv_models


def build_efficientnet_b0(
    num_classes: int,
    dropout: float = 0.3,
    pretrained: bool = True,
) -> nn.Module:
    """
    Track A: EfficientNet-B0 for multi-label retinal classification.
    Output dimension is derived from the verified dataset/checkpoint.
    """
    weights = tv_models.EfficientNet_B0_Weights.IMAGENET1K_V1 if pretrained else None
    model = tv_models.efficientnet_b0(weights=weights)
    in_features = model.classifier[1].in_features
    model.classifier = nn.Sequential(
        nn.Dropout(p=dropout, inplace=True),
        nn.Linear(in_features, num_classes),
    )
    return model


def set_backbone_trainable(model: nn.Module, trainable: bool) -> None:
    """Supports staged fine-tuning by freezing/unfreezing feature extractor."""
    for name, param in model.named_parameters():
        if not name.startswith("classifier."):
            param.requires_grad = trainable


def save_checkpoint(
    path: Path,
    model: nn.Module,
    class_names: List[str],
    thresholds: Optional[Dict[str, float]] = None,
    dropout: float = 0.3,
    version: str = "efficientnet-b0-v1",
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "architecture": "efficientnet_b0",
            "version": version,
            "class_names": class_names,
            "thresholds": thresholds or {c: 0.5 for c in class_names},
            "dropout": dropout,
            "model_state_dict": model.state_dict(),
        },
        path,
    )
