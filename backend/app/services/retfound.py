"""Optional paired-eye linear probe over a frozen RETFound-DINOv3 ViT-L/16."""
import hashlib
import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

from .aptos_weights import ROOT

NAME = "RETFound-DINOv3 (experimental)"
SHA = "c1ce99dade135345564fcbabf4ebd701a2b72329eef322b0d125fe35bb72cce6"
CODES = ["DR", "G", "C", "AMD", "H", "M"]
WEIGHTS = ROOT / "retfound_dinov3.pth"
PROBE = ROOT / "paired_probe.json"
FORMAT = "retfound-left-right-224-v1"


def load_encoder():
    with WEIGHTS.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != SHA:
            raise ValueError("Incorrect RETFound-DINOv3 checkpoint")
    import torch
    from dinov3.models.vision_transformer import vit_large

    # The retinal teacher has no register tokens or masked key bias.
    model = vit_large(img_size=224, patch_size=16, n_storage_tokens=0, mask_k_bias=False,
                      layerscale_init=1e-5, pos_embed_rope_dtype="fp32")
    checkpoint = torch.load(WEIGHTS, map_location="cpu", weights_only=True)
    expected = model.state_dict()
    state = {}
    for key, value in checkpoint.get("teacher", checkpoint).items():
        key = key.removeprefix("module.").removeprefix("backbone.")
        key = key.replace("mlp.w12.", "mlp.fc1.").replace("mlp.w3.", "mlp.fc2.")
        if key in expected and not key.endswith(("bias_mask", "attn_mask")):
            state[key] = value
    # Never evaluate a partially initialized encoder.
    if set(dict(model.named_parameters())) - state.keys():
        raise ValueError("Incomplete RETFound-DINOv3 backbone")
    model.load_state_dict(state, strict=True)
    return model.eval().requires_grad_(False)


def features(encoder, left, right):
    import torch

    # Inputs are the same 384px square fundus crops used in the paired report.
    views = []
    for crop in (left, right):
        image = Image.fromarray(crop).resize((256, 256), Image.Resampling.BICUBIC)
        x = np.asarray(image.crop((16, 16, 240, 240)), dtype=np.float32) / 255
        x -= np.array([.485, .456, .406], dtype=np.float32)
        x /= np.array([.229, .224, .225], dtype=np.float32)
        views.append(x.transpose(2, 0, 1))
    with torch.inference_mode():
        result = encoder.forward_features(torch.from_numpy(np.stack(views).copy()).to(next(encoder.parameters()).device))
        pair = result["x_norm_clstoken"].cpu().numpy()
    if pair.shape != (2, 1024) or not np.isfinite(pair).all():
        raise ValueError("Invalid encoder output")
    return pair.reshape(2048)


def probabilities(x, weights, bias):
    logits = np.asarray(x) @ weights.T + bias
    if not np.isfinite(logits).all():
        raise ValueError("Non-finite logits")
    return 1 / (1 + np.exp(-np.clip(logits, -60, 60)))


def parse_probe(raw):
    data = json.loads(raw)
    if data["format"] != FORMAT or data["sha256"] != SHA or data["labels"] != CODES:
        raise ValueError("Incompatible experiment")
    weights, bias, thresholds = [np.asarray(data[k], dtype=float) for k in ("weights", "bias", "thresholds")]
    for arr, shape in ((weights, (6, 2048)), (bias, (6,)), (thresholds, (6,))):
        if arr.shape != shape or not np.isfinite(arr).all():
            raise ValueError("Malformed probe")
    if np.any((thresholds <= 0) | (thresholds >= 1)):
        raise ValueError("Invalid operating point")
    evaluation = data["evaluation"]
    if type(evaluation["pairs"]) is not int or evaluation["pairs"] < 2:
        raise ValueError("Missing held-out results")
    for model in ("odir", "retfound"):
        for code in CODES:
            for metric in ("auroc", "ap", "sensitivity", "specificity"):
                if not 0 <= evaluation[model][code][metric] <= 1:
                    raise ValueError("Invalid evaluation metric")
    return weights, bias, thresholds, evaluation


@lru_cache(maxsize=1)
def experiment():
    # Explicit activation only, never download or allocate GPU resources on startup.
    if os.getenv("RETFOUND_PAIRED_ENABLED") != "1":
        return None
    raw = PROBE.read_bytes()
    weights, bias, thresholds, evaluation = parse_probe(raw)
    encoder = load_encoder()
    sample = np.zeros((384, 384, 3), dtype=np.uint8)
    probabilities(features(encoder, sample, sample), weights, bias)
    version = "retfound-" + hashlib.sha256(raw).hexdigest()[:12]
    return encoder, weights, bias, thresholds, evaluation, version


@lru_cache(maxsize=1)
def status():
    try:
        loaded = experiment()
    except Exception:
        return {"ready": False, "message": "Experimental model failed startup checks."}
    if loaded is None:
        return {"ready": False, "message": "Awaiting approved weights, training and independent evaluation."}
    return {"ready": True, "message": "Experimental paired-eye probe. Research only.",
            "evaluation": loaded[4], "version": loaded[5]}


def predict(left, right):
    encoder, weights, bias, thresholds, _, version = experiment()
    scores = probabilities(features(encoder, left, right), weights, bias)
    return scores, thresholds, version
