import io
import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError
from app.schemas.scan import QualityMetrics


ALLOWED_FORMATS = {"JPEG", "PNG"}


def validate_retinal_image(raw_bytes: bytes) -> QualityMetrics:
    """
    Verifies actual image content, dimensions, corruption, sharpness,
    exposure, and circular fundus framing using technical heuristics.
    """
    size_bytes = len(raw_bytes)
    issues = []
    recommendations = []

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "UNKNOWN").upper()
            width, height = img.size
            rgb = img.convert("RGB")
            arr = np.array(rgb)
    except (UnidentifiedImageError, OSError, ValueError):
        return QualityMetrics(
            status="rejected",
            width=0,
            height=0,
            format="INVALID",
            file_size_bytes=size_bytes,
            blur_score=0.0,
            brightness_mean=0.0,
            contrast_std=0.0,
            fundus_circularity_hint=0.0,
            issues=["Corrupted or unreadable image file."],
            recommendations=["Upload a valid, uncorrupted JPG, JPEG, or PNG image."],
            disclaimer="Image quality checks are automated technical heuristics and are not clinically validated.",
        )

    if img_format not in ALLOWED_FORMATS:
        issues.append(f"Unsupported image format '{img_format}'. Allowed: JPEG, PNG.")

    if width < 224 or height < 224:
        issues.append(
            f"Resolution {width}x{height}px is below the 224x224px minimum."
        )
        recommendations.append("Provide a higher-resolution retinal fundus image.")

    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    # Laplacian variance depends on pixel spacing. Compare large uploads at
    # a common scale without changing the model input or exposure checks.
    sharpness_view = arr
    if max(width, height) > 512:
        factor = 512 / max(width, height)
        size = (max(1, round(width * factor)), max(1, round(height * factor)))
        sharpness_view = cv2.resize(arr, size, interpolation=cv2.INTER_AREA)
    sharpness_gray = cv2.cvtColor(sharpness_view, cv2.COLOR_RGB2GRAY)
    blur_score = float(cv2.Laplacian(sharpness_gray, cv2.CV_64F).var())
    brightness_mean = float(np.mean(gray))
    contrast_std = float(np.std(gray))

    # Heuristic check for dark border + illuminated central fundus disc
    border_mask = np.zeros_like(gray, dtype=bool)
    b = max(4, min(height, width) // 20)
    border_mask[:b, :] = True
    border_mask[-b:, :] = True
    border_mask[:, :b] = True
    border_mask[:, -b:] = True
    border_mean = float(np.mean(gray[border_mask]))
    center_mean = float(np.mean(gray[height // 4 : (3 * height) // 4, width // 4 : (3 * width) // 4]))
    circularity_hint = round(
        max(0.0, min(1.0, (center_mean - border_mean + 40.0) / 140.0)), 2
    )

    if blur_score < 35.0:
        issues.append(
            f"Low sharpness heuristic (Laplacian variance {blur_score:.1f} < 35.0)."
        )
        recommendations.append("Recapture with sharper optical focus.")

    if brightness_mean < 28.0:
        issues.append(f"Underexposed image (mean brightness {brightness_mean:.1f}).")
        recommendations.append("Increase fundus illumination and recapture.")
    elif brightness_mean > 225.0:
        issues.append(f"Overexposed image (mean brightness {brightness_mean:.1f}).")
        recommendations.append("Reduce illumination / flash glare and recapture.")

    if contrast_std < 18.0:
        issues.append(f"Low contrast frame (std {contrast_std:.1f} < 18.0).")

    if width < 224 or height < 224 or img_format not in ALLOWED_FORMATS or blur_score < 20.0 or brightness_mean < 20.0:
        status = "rejected"
    elif len(issues) > 0:
        status = "warning"
    else:
        status = "passed"
        recommendations.append("Technical resolution, sharpness, and exposure heuristics passed.")

    return QualityMetrics(
        status=status,
        width=width,
        height=height,
        format=img_format,
        file_size_bytes=size_bytes,
        blur_score=round(blur_score, 2),
        brightness_mean=round(brightness_mean, 2),
        contrast_std=round(contrast_std, 2),
        fundus_circularity_hint=circularity_hint,
        issues=issues,
        recommendations=recommendations,
        disclaimer="Image quality checks are automated technical heuristics and are not clinically validated.",
    )
