"""Research-only ordinal grade, following the publisher's export.json and serving/app.py."""
import time

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image
from .occlusion import heatmap, project, explain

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


def with_cam(path):
    """Reuse the exact linear classifier at each feature position before pooling."""
    import onnx
    from onnx import helper, numpy_helper
    model = onnx.load(path)
    pool, flatten, head = model.graph.node[-3:]
    if [n.op_type for n in (pool, flatten, head)] != ["GlobalAveragePool", "Flatten", "Gemm"]:
        raise ValueError("Unexpected APTOS head")
    weights = {t.name: t for t in model.graph.initializer}
    kernel = numpy_helper.to_array(weights[head.input[1]])
    if kernel.shape != (1, 1280):
        raise ValueError("Invalid APTOS classifier")
    model.graph.initializer.append(numpy_helper.from_array(kernel.reshape(1,1280,1,1), "cam_kernel"))
    model.graph.node.append(helper.make_node("Conv", [pool.input[0], "cam_kernel"], ["cam"], kernel_shape=[1,1]))
    model.graph.output.append(helper.make_tensor_value_info("cam", onnx.TensorProto.FLOAT, [1,1,12,12]))
    return model.SerializeToString(), float(numpy_helper.to_array(weights[head.input[2]]).item())


class Grader:
    def __init__(self):
        self.sessions = self.load_sessions()

    @staticmethod
    def load_sessions():
        opt = ort.SessionOptions()
        opt.intra_op_num_threads = opt.inter_op_num_threads = 1
        opt.enable_cpu_mem_arena = False
        sessions = []
        for path in verified_models():
            graph, bias = with_cam(path)
            sessions.append((ort.InferenceSession(graph, opt, providers=["CPUExecutionProvider"]), bias))
            del graph
        if len(sessions) != 5:
            raise RuntimeError("Incomplete ensemble")
        return sessions

    def scores(self, tensor):
        scores, maps = [], []
        for session, bias in self.sessions:
            output, spatial = session.run(["score", "cam"], {"image": tensor})
            score = float(output.item())
            if not np.isfinite(spatial).all() or not np.isclose(
                spatial.mean() + bias, score, atol=1e-4, rtol=1e-4
            ):
                raise ValueError("Spatial contributions do not reconstruct the model score")
            scores.append(score)
            maps.append(spatial[0,0])
        return scores, np.mean(maps, axis=0)

    def predict(self, raw):
        start = time.perf_counter()
        from .odir import session
        session.cache_clear()
        if not self.sessions:
            self.sessions = self.load_sessions()
        tensor, geometry = transform(raw)
        scores, delta = self.scores(tensor)
        mean = float(np.mean(scores))
        result = DRGrade(grade=int(np.digitize(mean, CUTS)), raw_score=round(mean, 4),
                         fold_spread=round(float(np.std(scores, ddof=1)), 4))
        rows, cols = geometry[:2]
        scale = min(1, 1024 / max(len(rows), len(cols)))
        size = (max(1,round(len(cols)*scale)), max(1,round(len(rows)*scale)))
        overlay = heatmap(delta, size, geometry)
        focus = explain(project(delta, (384,384), geometry))
        summary = (f"The five model scores ranged from {min(scores):.3f} to {max(scores):.3f}, averaging {mean:.4f}. "
                   f"With cutoffs of 0.668, 1.132, 2.324 and 3.300, this gives a diabetic retinopathy grade of {result.grade} out of 4. "
                   f"{focus} The map shows contributions to the score, not confirmed lesions. Research only.")
        return result, round((time.perf_counter()-start)*1000), overlay, summary
