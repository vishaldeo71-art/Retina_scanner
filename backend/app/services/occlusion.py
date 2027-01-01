"""Coarse occlusion sensitivity. Each cell is an actual model rerun."""
import base64
from io import BytesIO
import numpy as np
from PIL import Image


def sensitivity(inputs, predict, reference, mirrored=False):
    changes = np.empty((len(reference), 3, 3 * len(inputs)), dtype=float)
    for i, image in enumerate(inputs):
        for row in range(3):
            for col in range(3):
                views = list(inputs)
                masked = image.copy()
                views[i] = masked
                x = 2-col if mirrored and i == 1 else col
                area = np.s_[row*128:(row+1)*128, x*128:(x+1)*128]
                if image.ndim == 4:
                    masked[:, :, area[0], area[1]] = 0  # normalized channel means
                else:
                    masked[area] = (124, 116, 104)
                changes[:, row, 3*i+col] = np.asarray(reference) - predict(*views)
    if not np.isfinite(changes).all():
        raise ValueError("Invalid masked scores")
    return changes


def heatmap(delta, size, geometry=None):
    peak = np.abs(delta).max()
    strength = np.abs(delta) / max(peak, 1e-6)
    rgb = np.array(np.where((delta > 0)[..., None], [255, 155, 0], [0, 185, 255]) *
                   strength[..., None], dtype=np.uint8)
    image = Image.fromarray(rgb)
    if geometry is not None:
        # Undo APTOS padding and cropping before overlaying on the upload.
        rows, cols, y, x, n = geometry
        width, height = size
        def indices(valid, offset, length):
            points = np.minimum(len(valid)-1, ((np.arange(length)+.5)*len(valid)/length).astype(int))
            return np.minimum(2, (offset + np.cumsum(valid)[points] - 1).clip(min=0)*3//n)
        image = Image.fromarray(rgb[np.ix_(indices(rows,y,height), indices(cols,x,width))])
    buf = BytesIO()
    image.resize(size, Image.Resampling.NEAREST).save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def explain(delta):
    row, col = np.unravel_index(np.abs(delta).argmax(), delta.shape)
    change = delta[row, col]
    if abs(change) < 0.0001:
        return "No masked region changed this score by 0.0001 or more."
    side = ("left photo, " if col < 3 else "right photo, ") if delta.shape[1] == 6 else ""
    position = ("top", "middle", "bottom")[row] + " " + ("left", "center", "right")[col % 3]
    return (f"Masking the {side}{position} tile {'lowered' if change > 0 else 'raised'} "
            f"the score by {abs(change):.4f}, the largest change measured.")
