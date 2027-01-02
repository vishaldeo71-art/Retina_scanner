"""Offline only. Generate compact ONNX graphs beside pinned model files using onnx 1.19.1."""
from pathlib import Path
import hashlib
import json
import onnx
from onnx.external_data_helper import set_external_data
from app.services.aptos_weights import verified_models, ROOT

def add_cam(model):
    """Reuse the exact linear classifier at each feature position before pooling."""
    import onnx
    from onnx import helper, numpy_helper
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
    model.graph.output.append(helper.make_tensor_value_info(head.input[2], onnx.TensorProto.FLOAT, [1]))



def export(path):
    # Large tensors point into the original hash-checked file. This avoids
    # deserializing a second full copy of the model in the production worker.
    raw = path.read_bytes()
    model = onnx.load_model_from_string(raw)
    if path.stem.startswith("fold"):
        add_cam(model)
    start = 0
    for tensor in model.graph.initializer:
        data = tensor.raw_data
        if len(data) < 1024:
            continue
        offset = raw.find(data, start)
        if offset < 0:
            offset = raw.index(data)
        start = offset + len(data)
        set_external_data(tensor, location=path.name, offset=offset, length=len(data))
        tensor.ClearField("raw_data")
    out = path.with_suffix(".map.onnx")
    out.write_bytes(model.SerializeToString())
    onnx.checker.check_model(str(out))
    return hashlib.sha256(out.read_bytes()).hexdigest()


if __name__ == "__main__":
    hashes = {p.stem:export(p) for p in [*verified_models(), ROOT/"odir.onnx"]}
    (ROOT/"maps.json").write_text(json.dumps(hashes, indent=2)+"\n")
