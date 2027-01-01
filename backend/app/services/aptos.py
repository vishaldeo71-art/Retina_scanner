"""Research-only ordinal grade, following the publisher's export.json and serving/app.py."""
import time

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image
from .occlusion import sensitivity, heatmap, explain

from app.services.aptos_weights import verified_models
from app.schemas.scan import DRGrade

CUTS = (0.6680000000000001, 1.1319999999999997, 2.3239999999999994, 3.3)


def transform(raw):
    bgr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    mask = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY) > 7
    if not mask.any():
        raise ValueError("Empty fundus image")
    crop = bgr[np.ix_(mask.any(axis=1), mask.any(axis=0))]
    h, w = crop.shape[:2]
    n = max(h, w)
    y, x = (n-h)//2, (n-w)//2
    square = np.zeros((n, n, 3), dtype=np.uint8)
    square[y:y+h, x:x+w] = crop
    rgb = cv2.resize(square, (512, 512), interpolation=cv2.INTER_AREA)[:, :, ::-1]
    image = Image.fromarray(rgb).resize((384, 384), Image.Resampling.BILINEAR)
    pixels = np.asarray(image, dtype=np.float32) / 255
    pixels -= np.array([.485, .456, .406], dtype=np.float32)
    pixels /= np.array([.229, .224, .225], dtype=np.float32)
    return np.ascontiguousarray(pixels.transpose(2, 0, 1)[None]), (mask.any(axis=1), mask.any(axis=0), y, x, n)


class Grader:
    def __init__(self):
        self.sessions = self.load_sessions()

    @staticmethod
    def load_sessions():
        opt = ort.SessionOptions()
        opt.intra_op_num_threads = opt.inter_op_num_threads = 1
        opt.enable_cpu_mem_arena = False
        sessions = [ort.InferenceSession(str(path), opt, providers=["CPUExecutionProvider"])
                         for path in verified_models()]
        if len(sessions) != 5:
            raise RuntimeError("Incomplete ensemble")
        return sessions

    def scores(self, tensor):
        scores = [float(session.run(None, {"image": tensor})[0].item())
                  for session in self.sessions]
        if not np.isfinite(scores).all():
            raise ValueError("Invalid model output")
        return scores

    def predict(self, raw):
        start = time.perf_counter()
        from .odir import session
        session.cache_clear()
        if not self.sessions:
            self.sessions = self.load_sessions()
        tensor, geometry = transform(raw)
        scores = self.scores(tensor)
        mean = float(np.mean(scores))
        result = DRGrade(grade=int(np.digitize(mean, CUTS)), raw_score=round(mean, 4),
                         fold_spread=round(float(np.std(scores, ddof=1)), 4))
        delta = sensitivity((tensor,), lambda t: np.mean(self.scores(t)), [mean])[0]
        rows, cols = geometry[:2]
        scale = min(1, 1024 / max(len(rows), len(cols)))
        size = (max(1,round(len(cols)*scale)), max(1,round(len(rows)*scale)))
        overlay = heatmap(delta, size, geometry)
        summary = (f"The five models averaged {mean:.4f}. Applying cutoffs 0.668, 1.132, 2.324 and 3.300 "
                   f"gave DR grade {result.grade} of 4. {explain(delta)} Research only. This grade can miss disease.")
        return result, round((time.perf_counter()-start)*1000), overlay, summary
