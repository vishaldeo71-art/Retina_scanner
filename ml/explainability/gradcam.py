"""
Class-specific Grad-CAM explainability for CNN backbones (EfficientNet-B0).
Attribution maps show approximate model influence and do not establish
clinical lesion locations.
"""

from typing import Tuple
import cv2
import numpy as np
import torch
import torch.nn as nn


def generate_gradcam(
    model: nn.Module,
    target_layer: nn.Module,
    input_tensor: torch.Tensor,
    target_class_idx: int,
    output_size: Tuple[int, int],
) -> np.ndarray:
    activations = []
    gradients = []

    fwd = target_layer.register_forward_hook(
        lambda _m, _i, out: activations.append(out.detach())
    )
    bwd = target_layer.register_full_backward_hook(
        lambda _m, _gi, go: gradients.append(go[0].detach())
    )

    try:
        model.zero_grad()
        logits = model(input_tensor)
        logits[0, target_class_idx].backward()

        act = activations[0][0]
        grad = gradients[0][0]
        weights = grad.mean(dim=(1, 2), keepdim=True)
        cam = torch.relu((weights * act).sum(dim=0)).cpu().numpy()
        if cam.max() > 0:
            cam = cam / cam.max()
        return cv2.resize(cam, output_size)
    finally:
        fwd.remove()
        bwd.remove()
