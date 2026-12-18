"""
RetinaScan AI — Multi-Label RFMiD Training Script
Supports EfficientNet-B0 (Track A) and RETFound/DINOv3 adapters (Track B)
with BCEWithLogitsLoss pos_weight, AdamW, CosineAnnealingLR, early stopping,
staged fine-tuning, and reproducible seeds.
"""

import argparse
import json
import random
from pathlib import Path
from typing import Dict, List

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from PIL import Image
from torch.utils.data import DataLoader, Dataset

from ml.datasets.inspect_rfmid import resolve_image_path
from ml.models.efficientnet_b0 import (
    build_efficientnet_b0,
    save_checkpoint,
    set_backbone_trainable,
)
from ml.preprocessing.transforms import get_eval_transforms, get_train_transforms


def set_seed(seed: int = 42) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


class RFMiDDataset(Dataset):
    def __init__(self, csv_path: Path, img_dir: Path, transform) -> None:
        self.df = pd.read_csv(csv_path)
        self.img_dir = img_dir
        self.transform = transform
        self.id_col = self.df.columns[0]
        self.label_cols = [c for c in self.df.columns[1:] if c != "Disease_Risk"]

        self.samples: List[tuple[Path, np.ndarray]] = []
        for _, row in self.df.iterrows():
            img_path = resolve_image_path(self.img_dir, str(row[self.id_col]))
            if img_path is not None:
                targets = row[self.label_cols].to_numpy(dtype=np.float32)
                self.samples.append((img_path, targets))

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int):
        path, targets = self.samples[idx]
        with Image.open(path) as img:
            x = self.transform(img.convert("RGB"))
        return x, torch.from_numpy(targets)


def compute_pos_weights(dataset: RFMiDDataset) -> torch.Tensor:
    targets = np.stack([t for _, t in dataset.samples], axis=0)
    pos = targets.sum(axis=0)
    neg = len(targets) - pos
    weights = np.where(pos > 0, neg / np.maximum(pos, 1.0), 1.0)
    return torch.tensor(np.clip(weights, 1.0, 25.0), dtype=torch.float32)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train RetinaScan EfficientNet-B0 on RFMiD.")
    parser.add_argument("--data-root", type=Path, required=True)
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--freeze-epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--dropout", type=float, default=0.3)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("ml/checkpoints/retinascan_efficientnet_b0.pth"),
    )
    args = parser.parse_args()

    set_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    train_ds = RFMiDDataset(
        args.data_root / "2. Groundtruths" / "a. RFMiD_Training_Labels.csv",
        args.data_root / "1. Original Images" / "a. Training Set",
        get_train_transforms(224),
    )
    val_ds = RFMiDDataset(
        args.data_root / "2. Groundtruths" / "b. RFMiD_Validation_Labels.csv",
        args.data_root / "1. Original Images" / "b. Validation Set",
        get_eval_transforms(224),
    )

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=2)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2)

    model = build_efficientnet_b0(
        num_classes=len(train_ds.label_cols),
        dropout=args.dropout,
        pretrained=True,
    ).to(device)

    pos_weight = compute_pos_weights(train_ds).to(device)
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)

    set_backbone_trainable(model, False)
    optimizer = torch.optim.AdamW(
        filter(lambda p: p.requires_grad, model.parameters()),
        lr=1e-3,
        weight_decay=1e-4,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)

    best_val_loss = float("inf")
    patience = 5
    bad_epochs = 0
    history: List[Dict[str, float]] = []

    for epoch in range(1, args.epochs + 1):
        if epoch == args.freeze_epochs + 1:
            set_backbone_trainable(model, True)
            optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-4)
            scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
                optimizer, T_max=max(1, args.epochs - epoch + 1)
            )

        model.train()
        train_loss = 0.0
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad()
            loss = criterion(model(x), y)
            loss.backward()
            optimizer.step()
            train_loss += loss.item() * len(x)
        train_loss /= max(1, len(train_ds))

        model.eval()
        val_loss = 0.0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device), y.to(device)
                val_loss += criterion(model(x), y).item() * len(x)
        val_loss /= max(1, len(val_ds))
        scheduler.step()

        history.append({"epoch": epoch, "train_loss": round(train_loss, 4), "val_loss": round(val_loss, 4)})
        print(f"Epoch {epoch:02d}/{args.epochs} | train_loss={train_loss:.4f} | val_loss={val_loss:.4f}")

        if val_loss < best_val_loss:
            best_val_loss = val_loss
            bad_epochs = 0
            save_checkpoint(args.out, model, train_ds.label_cols, dropout=args.dropout)
        else:
            bad_epochs += 1
            if bad_epochs >= patience:
                print("Early stopping triggered.")
                break

    hist_path = args.out.with_suffix(".history.json")
    hist_path.write_text(json.dumps(history, indent=2), encoding="utf-8")
    print(f"Best checkpoint saved to {args.out}")


if __name__ == "__main__":
    main()
