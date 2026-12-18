"""
RFMiD Dataset Inspection & Integrity Verification Script.
- Reads ground-truth CSVs without hardcoding an assumed disease count.
- Identifies missing images, duplicate image hashes, and split leakage.
- Preserves official RFMiD train / validation / test partitions.
"""

import argparse
import hashlib
import json
from pathlib import Path
from typing import Dict, List, Set, Tuple
import pandas as pd


def file_md5(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def resolve_image_path(img_dir: Path, img_id: str) -> Path | None:
    for ext in (".png", ".jpg", ".jpeg", ".PNG", ".JPG", ".JPEG"):
        candidate = img_dir / f"{img_id}{ext}"
        if candidate.exists():
            return candidate
    return None


def inspect_split(
    split_name: str, csv_path: Path, img_dir: Path
) -> Tuple[pd.DataFrame, List[str], Dict[str, str], List[str]]:
    df = pd.read_csv(csv_path)
    id_col = df.columns[0]
    label_cols = [c for c in df.columns[1:] if c != "Disease_Risk"]

    missing: List[str] = []
    hashes: Dict[str, str] = {}
    duplicates: List[str] = []

    for img_id in df[id_col].astype(str):
        p = resolve_image_path(img_dir, img_id)
        if p is None:
            missing.append(img_id)
            continue
        digest = file_md5(p)
        if digest in hashes.values():
            duplicates.append(img_id)
        hashes[img_id] = digest

    print(f"\n[{split_name}] rows={len(df)}, labels={len(label_cols)}, missing={len(missing)}, duplicates={len(duplicates)}")
    return df, label_cols, hashes, missing


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect RFMiD dataset integrity.")
    parser.add_argument("--data-root", type=Path, required=True, help="Path to RFMiD root directory")
    parser.add_argument("--out", type=Path, default=Path("ml/datasets/rfmid_audit.json"))
    args = parser.parse_args()

    splits = {
        "train": (
            args.data_root / "2. Groundtruths" / "a. RFMiD_Training_Labels.csv",
            args.data_root / "1. Original Images" / "a. Training Set",
        ),
        "val": (
            args.data_root / "2. Groundtruths" / "b. RFMiD_Validation_Labels.csv",
            args.data_root / "1. Original Images" / "b. Validation Set",
        ),
        "test": (
            args.data_root / "2. Groundtruths" / "c. RFMiD_Testing_Labels.csv",
            args.data_root / "1. Original Images" / "c. Testing Set",
        ),
    }

    split_hashes: Dict[str, Set[str]] = {}
    summary: Dict[str, object] = {"splits": {}, "leakage": {}}
    derived_labels: List[str] = []

    for name, (csv_p, img_d) in splits.items():
        if not csv_p.exists() or not img_d.exists():
            print(f"[{name}] Skipped — path not found: {csv_p} or {img_d}")
            continue
        df, labels, hashes, missing = inspect_split(name, csv_p, img_d)
        derived_labels = labels
        split_hashes[name] = set(hashes.values())
        dist = {col: int(df[col].sum()) for col in labels}
        summary["splits"][name] = {
            "num_rows": len(df),
            "missing_images": missing,
            "class_counts": dist,
        }

    # Check cross-split hash leakage
    split_names = list(split_hashes.keys())
    for i in range(len(split_names)):
        for j in range(i + 1, len(split_names)):
            a, b = split_names[i], split_names[j]
            overlap = len(split_hashes[a] & split_hashes[b])
            summary["leakage"][f"{a}_vs_{b}"] = overlap
            if overlap > 0:
                print(f"WARNING: {overlap} identical image hashes shared between {a} and {b}!")

    summary["derived_labels"] = derived_labels
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"\nSaved RFMiD audit report to {args.out}")


if __name__ == "__main__":
    main()
