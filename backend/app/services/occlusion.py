"""Model-derived spatial evidence. Never interpolate across the boundary between eyes."""
import base64
from io import BytesIO

import cv2
import numpy as np
from PIL import Image


def paired_cams(cams):
    if cams.shape != (8, 2, 12, 12) or not np.isfinite(cams).all() or cams.min() < 0:
        raise RuntimeError("Unexpected ODIR activation maps")
    # Skip the normal and other outputs, undo the model's right-eye reflection.
    return np.concatenate((cams[1:7, 0], cams[1:7, 1, :, ::-1]), axis=2)


def sensitivity(inputs, predict, reference):
    # RETFound takes a 224 px center crop after resizing 384 -> 256.
    # Each encoder patch spans 24 source pixels. Outside the crop is unobserved.
    changes = np.zeros((len(reference), 16, 32), dtype=np.float32)
    for i, image in enumerate(inputs):
        for row in range(1, 15):
            for col in range(1, 15):
                views = list(inputs)
                views[i] = image.copy()
                views[i][row*24:(row+1)*24, col*24:(col+1)*24] = (124, 116, 104)
                changes[:, row, i*16+col] = np.asarray(reference) - predict(*views)
    if not np.isfinite(changes).all():
        raise ValueError("Invalid masked scores")
    return changes


def project(delta, size, geometry=None):
    width, height = size
    if geometry is not None:
        # Map each displayed pixel to its corresponding cropped and padded cell.
        rows, cols, y, x, n = geometry
        def coordinates(valid, offset, length):
            points = np.minimum(len(valid)-1, ((np.arange(length)+.5)*len(valid)/length).astype(int))
            pos = (offset + np.cumsum(valid)[points] - .5) * delta.shape[0] / n - .5
            return pos.astype(np.float32), valid[points]
        xx, keep_x = coordinates(cols, x, width)
        yy, keep_y = coordinates(rows, y, height)
        out = cv2.remap(delta, *np.meshgrid(xx, yy), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        out[~keep_y, :] = 0
        out[:, ~keep_x] = 0
        return out
    sides = np.hsplit(delta, 2)
    return np.hstack([cv2.resize(side, (width//2, height), interpolation=cv2.INTER_LINEAR)
                      for side in sides])


def heatmap(delta, size, geometry=None):
    values = project(delta.astype(np.float32), size, geometry)
    if not np.isfinite(values).all():
        raise ValueError("Invalid spatial output")
    # Brightness is relative to one target, using a common scale for both eyes.
    peak = float(np.abs(values).max())
    strength = np.abs(values) / max(peak, 1e-6)
    idx = np.rint(strength * 127).astype(np.uint8)
    idx[values < 0] += 128
    image = Image.fromarray(idx)
    palette = []
    for sign in (1, -1):
        for i in range(128):
            t = i / 127
            palette.extend((int(255*min(1, t*1.8)), int(227*t*t), int(72*t**3)) if sign > 0
                           else (0, int(215*t), int(255*min(1, t*1.6))))
    image.putpalette(palette)
    buf = BytesIO()
    image.save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def explain(delta):
    if delta.max() < 1e-6 or np.ptp(delta) < 1e-6:
        return "No distinct positive focus was measured."
    row, col = np.unravel_index(delta.argmax(), delta.shape)
    n = delta.shape[0]
    side = ("left" if col < n else "right") + " photo" if delta.shape[1] == n*2 else "image"
    x, y = (col % n + .5)/n, (row + .5)/n
    horizontal = ("left", "center", "right")[int(3*x)]
    vertical = ("upper", "middle", "lower")[int(3*y)]
    return (f"Peak positive response in the {vertical} {horizontal} of the {side} "
            f"({x:.0%} across, {y:.0%} down).")
