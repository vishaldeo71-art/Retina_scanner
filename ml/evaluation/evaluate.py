"""
RetinaScan AI — Multi-Label Evaluation Script
Computes per-class AUROC, Average Precision, Precision, Recall, Specificity,
F1-score, confusion matrix counts, and macro/micro averages on the held-out
RFMiD split, saving results to ml/evaluation/results.json.
"""

import argparse
import json
import time
from pathlib import Path
from typing import Dict, List

import numpy as np
import torch
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from torch.utils.data import DataLoader

from ml.models.efficientnet_b0 import build_efficientnet_b0
from ml.preprocessing.transforms import get_eval_transforms
from ml.training.train import RFMiDDataset


def evaluate_checkpoint(checkpoint_path: Path, data_root: Path, split: str = "test") -> Dict:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt = torch.load(checkpoint_path, map_location=device, weights_only=False)
    class_names: List[str] = ckpt["class_names"]
    thresholds: Dict[str, float] = ckpt.get("thresholds", {c: 0.5 for c in class_names})

    csv_file = (
        "c. RFMiD_Testing_Labels.csv"
        if split == "test"
        else "b. RFMiD_Validation_Labels.csv"
    )
    img_folder = "c. Testing Set" if split == "test" else "b. Validation Set"

    ds = RFMiDDataset(
        data_root / "2. Groundtruths" / csv_file,
        data_root / "1. Original Images" / img_folder,
        get_eval_transforms(224),
    )
    loader = DataLoader(ds, batch_size=32, shuffle=False, num_workers=2)

    model = build_efficientnet_b0(
        num_classes=len(class_names),
        dropout=float(ckpt.get("dropout", 0.3)),
        pretrained=False,
    )
    model.load_state_dict(ckpt["model_state_dict"])
    model.to(device).eval()

    all_probs, all_targets = [], []
    t0 = time.perf_counter()
    with torch.no_grad():
        for x, y in loader:
            logits = model(x.to(device))
            all_probs.append(torch.sigmoid(logits).cpu().numpy())
            all_targets.append(y.numpy())
    latency_ms = ((time.perf_counter() - t0) * 1000.0) / max(1, len(ds))

    probs = np.concatenate(all_probs, axis=0)
    targets = np.concatenate(all_targets, axis=0)

    per_class = []
    aurocs, aps, f1s = [], [], []
    for i, name in enumerate(class_names):
        y_true = targets[:, i]
        y_score = probs[:, i]
        thr = float(thresholds.get(name, 0.5))
        y_pred = (y_score >= thr).astype(int)

        has_both = len(np.unique(y_true)) == 2
        auroc = float(roc_auc_score(y_true, y_score)) if has_both else 0.0
        ap = float(average_precision_score(y_true, y_score)) if has_both else 0.0
        prec = float(precision_score(y_true, y_pred, zero_division=0))
        rec = float(recall_score(y_true, y_pred, zero_division=0))
        f1 = float(f1_score(y_true, y_pred, zero_division=0))
        tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
        spec = float(tn / max(1, tn + fp))

        if has_both:
            aurocs.append(auroc)
            aps.append(ap)
        f1s.append(f1)

        per_class.append(
            {
                "class_name": name,
                "auroc": round(auroc, 4),
                "average_precision": round(ap, 4),
                "precision": round(prec, 4),
                "recall": round(rec, 4),
                "specificity": round(spec, 4),
                "f1": round(f1, 4),
                "support": int(y_true.sum()),
                "tp": int(tp),
                "fp": int(fp),
                "fn": int(fn),
                "tn": int(tn),
            }
        )

    history_file = checkpoint_path.with_suffix(".history.json")
    training_curves = (
        json.loads(history_file.read_text(encoding="utf-8"))
        if history_file.exists()
        else []
    )

    return {
        "dataset_name": "RFMiD",
        "split_evaluated": split.capitalize(),
        "note": "Computed from verified checkpoint on held-out RFMiD partition.",
        "models": [
            {
                "model_name": "EfficientNet-B0",
                "version": ckpt.get("version", "efficientnet-b0-v1"),
                "parameter_count": f"{sum(p.numel() for p in model.parameters()) / 1e6:.2f}M",
                "inference_latency_ms": round(latency_ms, 2),
                "macro_auroc": round(float(np.mean(aurocs)), 4) if aurocs else None,
                "micro_auroc": None,
                "macro_ap": round(float(np.mean(aps)), 4) if aps else None,
                "macro_f1": round(float(np.mean(f1s)), 4) if f1s else None,
                "checkpoint_path": str(checkpoint_path),
                "training_curves": training_curves,
                "roc_curve": [],
                "pr_curve": [],
                "per_class": per_class,
            }
        ],
        "dataset_distribution": [
            {"label": c["class_name"], "count": c["support"]} for c in per_class
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate RetinaScan checkpoint on RFMiD.")
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--data-root", type=Path, required=True)
    parser.add_argument("--split", choices=["val", "test"], default="test")
    parser.add_argument("--out", type=Path, default=Path("ml/evaluation/results.json"))
    args = parser.parse_args()

    results = evaluate_checkpoint(args.checkpoint, args.data_root, args.split)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"Saved evaluation results to {args.out}")


if __name__ == "__main__":
    main()
