"""Train a paired RETFound-DINOv3 linear probe and compare it to ODIR offline."""
import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))
from app.services import odir, retfound as rf


def read_pairs(manifest):
    seen, images = set(), set()
    groups = {"train": [], "validation": [], "test": []}
    with manifest.open(encoding="utf-8-sig", newline="") as stream:
        for i, row in enumerate(csv.DictReader(stream), 2):
            split = row["split"]
            patient = row["subject_id"].strip()
            if split not in groups or not patient or patient in seen:
                raise ValueError(f"Invalid split or repeated subject in row {i}")
            seen.add(patient)
            labels = [int(row[code]) for code in rf.CODES]
            if not set(labels) <= {0, 1}:
                raise ValueError(f"Invalid labels in row {i}")
            paths = [manifest.parent / row[side] for side in ("left", "right")]
            for path in paths:
                with path.open("rb") as f:
                    key = hashlib.file_digest(f, "sha256").digest()
                if key in images:
                    raise ValueError(f"Duplicate photo in row {i}")
                images.add(key)
            groups[split].append((paths, labels))
    for split, group in groups.items():
        if not group or any(set(col) != {0, 1} for col in zip(*(y for _, y in group))):
            raise ValueError(f"{split} needs positive and negative examples for every condition")
    return groups


def measure(y, scores, thresholds):
    from sklearn.metrics import average_precision_score, roc_auc_score
    result = {}
    for i, code in enumerate(rf.CODES):
        actual = y[:, i].astype(bool)
        predicted = scores[:, i] >= thresholds[i]
        result[code] = dict(
            positives=int(actual.sum()),
            auroc=float(roc_auc_score(actual, scores[:, i])),
            ap=float(average_precision_score(actual, scores[:, i])),
            sensitivity=float(predicted[actual].mean()),
            specificity=float((~predicted[~actual]).mean()),
        )
    return result


def run(groups):
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import roc_curve
    encoder = rf.load_encoder()

    def extract(split):
        pairs, labels, reference = [], [], []
        for paths, y in groups[split]:
            _, left, lx = odir.prepare(paths[0].read_bytes(), "left")
            _, right, rx = odir.prepare(paths[1].read_bytes(), "right")
            if np.array_equal(left, right):
                raise ValueError("Identical paired crops")
            pairs.append(rf.features(encoder, left, right))
            labels.append(y)
            if split == "test":
                reference.append(odir.baseline(lx, rx))
        return np.stack(pairs), np.array(labels), np.asarray(reference)

    train, targets, _ = extract("train")
    heads = [LogisticRegression(max_iter=2000, class_weight="balanced").fit(train, y)
             for y in targets.T]
    weights = np.vstack([head.coef_ for head in heads])
    bias = np.concatenate([head.intercept_ for head in heads])
    val, labels, _ = extract("validation")
    thresholds = []
    for y, scores in zip(labels.T, rf.probabilities(val, weights, bias).T, strict=True):
        fpr, tpr, candidates = roc_curve(y, scores)
        valid = np.flatnonzero((candidates > 0) & (candidates < 1))
        if not len(valid):
            raise ValueError("No usable validation cutoff")
        thresholds.append(float(candidates[valid[np.argmax((tpr-fpr)[valid])]]))

    test, truth, baseline = extract("test")
    evaluation = {
        "pairs": len(test),
        "odir": measure(truth, baseline, [row[2] for row in odir.LABELS]),
        "retfound": measure(truth, rf.probabilities(test, weights, bias), thresholds),
    }
    return dict(format=rf.FORMAT, sha256=rf.SHA, labels=rf.CODES,
                weights=weights.tolist(), bias=bias.tolist(), thresholds=thresholds,
                evaluation=evaluation)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    args = parser.parse_args()
    result = run(read_pairs(args.manifest))
    raw = json.dumps(result, allow_nan=False)
    rf.parse_probe(raw)
    with rf.PROBE.open("x", encoding="utf-8") as output:
        output.write(raw)
    print(json.dumps(result["evaluation"], indent=2))
