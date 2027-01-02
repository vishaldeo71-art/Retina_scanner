import base64
import io
from typing import Optional
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from app.schemas.scan import ScanRecord


def _decode_data_url_image(data_url: Optional[str]) -> Optional[io.BytesIO]:
    if not data_url or "," not in data_url:
        return None
    header, b64 = data_url.split(",", 1)
    if "svg" in header:
        return None
    try:
        return io.BytesIO(base64.b64decode(b64))
    except Exception:
        return None


def _overlay(scan, url):
    from PIL import Image, ImageChops
    from reportlab.lib.utils import ImageReader
    source = Image.open(_decode_data_url_image(scan.image_url)).convert("RGB")
    source.thumbnail((1024, 1024))
    layer = Image.open(_decode_data_url_image(url)).convert("RGB").resize(source.size)
    return ImageReader(ImageChops.screen(source.point(lambda v:v*.7), layer))


def generate_scan_pdf(scan: ScanRecord) -> bytes:
    """
    Generates a downloadable research-support PDF report for a scan.
    Never generates diagnoses, prescriptions, or treatment plans.
    """
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter

    # Header bar
    c.setFillColor(colors.HexColor("#060B14"))
    c.rect(0, height - 1.1 * inch, width, 1.1 * inch, fill=1, stroke=0)

    c.setFillColor(colors.HexColor("#00D4C8"))
    c.setFont("Helvetica-Bold", 18)
    c.drawString(0.65 * inch, height - 0.55 * inch, "RetinaScan AI")

    c.setFillColor(colors.HexColor("#F8FAFC"))
    c.setFont("Helvetica", 10)
    c.drawString(
        0.65 * inch,
        height - 0.8 * inch,
        "Research-Stage Retinal Image Screening Support Report",
    )

    c.setFont("Helvetica", 9)
    c.drawRightString(width - 0.65 * inch, height - 0.55 * inch, f"Report ID: {scan.id}")
    c.drawRightString(
        width - 0.65 * inch, height - 0.78 * inch, f"Date: {scan.created_at}"
    )

    y = height - 1.5 * inch
    c.setFillColor(colors.HexColor("#0F172A"))
    c.setFont("Helvetica-Bold", 12)
    c.drawString(0.65 * inch, y, "1. Scan & Model Metadata")

    y -= 0.25 * inch
    c.setFont("Helvetica", 9.5)
    meta_lines = [
        f"Image File: {scan.image_name}",
        f"Analysis Status: {scan.analysis_status.replace('_', ' ').upper()}",
        f"Quality Heuristic Status: {scan.quality_status.upper()} ({scan.quality_metrics.width}x{scan.quality_metrics.height}px)",
        f"Model Version: {scan.model_name} ({scan.model_version})",
        f"Processing Time: {scan.processing_time_ms} ms | Mode: {scan.inference_mode.upper()}",
    ]
    for line in meta_lines:
        c.drawString(0.65 * inch, y, line)
        y -= 0.2 * inch

    # Optional embedded images (when PNG/JPEG)
    orig_buf = _decode_data_url_image(scan.image_url)
    heat_buf = _decode_data_url_image(scan.heatmap_url)
    sensitivity_report = not scan.is_demo and heat_buf and (scan.dr_grade or any(p.heatmap_url for p in scan.predictions))
    if sensitivity_report:
        heat_buf = None
    if orig_buf or heat_buf:
        y -= 0.1 * inch
        from reportlab.lib.utils import ImageReader

        if orig_buf:
            c.drawImage(
                ImageReader(orig_buf),
                0.65 * inch,
                y - 1.8 * inch,
                width=1.8 * inch,
                height=1.8 * inch,
                preserveAspectRatio=True,
            )
        if heat_buf:
            c.drawImage(
                ImageReader(heat_buf),
                2.75 * inch,
                y - 1.8 * inch,
                width=1.8 * inch,
                height=1.8 * inch,
                preserveAspectRatio=True,
            )
        y -= 2.05 * inch

    y -= 0.15 * inch
    c.setFont("Helvetica-Bold", 12)
    c.drawString(0.65 * inch, y, "2. Experimental diabetic retinopathy grade" if scan.dr_grade else "2. Model output")
    y -= 0.25 * inch

    if scan.right_quality_metrics:
        c.setFont("Helvetica", 9)
        right = scan.right_quality_metrics
        c.drawString(46, y, f"Preview order: left, right. Right photo: {right.width}x{right.height}. Scores apply to the pair.")
        y -= 14
        c.drawString(46, y, "Uncalibrated scores, not disease probabilities. Hypertensive retinopathy performance was weak.")
        y -= 14
    if scan.dr_grade:
        grade = scan.dr_grade
        c.setFont("Helvetica", 10)
        c.drawString(46, y, f"Grade {grade.grade} / 4     Raw score {grade.raw_score:.3f}     Fold SD {grade.fold_spread:.3f}")
        y -= 16
        c.drawString(46, y, "Research only. The grade can miss disease. Do not use for diagnosis or treatment.")
        y -= 16
    elif not scan.predictions:
        c.setFont("Helvetica", 9.5)
        c.drawString(
            0.65 * inch,
            y,
            "No model predictions available (quality insufficient or model unavailable).",
        )
        y -= 0.25 * inch
    else:
        c.setFont("Helvetica-Bold", 9)
        c.drawString(0.65 * inch, y, "Class")
        c.drawString(3.1 * inch, y, "Score")
        c.drawString(3.8 * inch, y, "Threshold")
        c.drawString(4.6 * inch, y, "Screening Note")
        y -= 0.18 * inch
        c.setFont("Helvetica", 9)
        for p in scan.predictions:
            c.drawString(0.65 * inch, y, p.class_name)
            c.drawString(3.1 * inch, y, f"{p.model_score:.4g}")
            c.drawString(3.8 * inch, y, f"{p.threshold:.4g}")
            c.drawString(
                4.6 * inch,
                y,
                "Flagged for review" if p.flagged else "Below threshold",
            )
            y -= 0.19 * inch

    # Disclaimer Box
    y = max(y - 0.35 * inch, 1.45 * inch)
    c.setStrokeColor(colors.HexColor("#F59E0B"))
    c.setFillColor(colors.HexColor("#FFFBEB"))
    c.rect(0.65 * inch, y - 0.9 * inch, width - 1.3 * inch, 0.95 * inch, fill=1, stroke=1)

    c.setFillColor(colors.HexColor("#92400E"))
    c.setFont("Helvetica-Bold", 9.5)
    c.drawString(0.8 * inch, y - 0.18 * inch, "Research Limitations & Professional Review Disclaimer")
    c.setFont("Helvetica", 8.5)
    c.drawString(
        0.8 * inch,
        y - 0.38 * inch,
        "RetinaScan AI outputs are uncalibrated screening-support scores for research use only.",
    )
    c.drawString(
        0.8 * inch,
        y - 0.54 * inch,
        "This report does not constitute a medical diagnosis, prescription, or treatment plan.",
    )
    c.drawString(
        0.8 * inch,
        y - 0.70 * inch,
        "All findings require review by a qualified ophthalmologist or healthcare professional.",
    )

    c.showPage()
    if sensitivity_report:
        from reportlab.lib.utils import simpleSplit
        c.setFillColor(colors.HexColor("#0F172A"))
        c.setFont("Helvetica-Bold", 16)
        c.drawString(46, 747, "How the model reached these scores")
        c.setFont("Helvetica", 9)
        y = 725
        legend = {
            "odir_cam": "Each eye has 12 x 12 measured activation values. Yellow shows the strongest positive response for each condition. Masking a region can introduce artifacts.",
            "aptos_cam": "Five models contribute 12 x 12 spatial scores each. Warm areas raise the grade score and blue areas lower it.",
            "patch_occlusion": "Each model input was masked one patch at a time (14 x 14 per eye). Warm areas lowered the score when hidden. Blue areas raised it.",
        }.get(scan.map_method, "Each tile was covered and the score recomputed. Amber means the score fell. Blue means it rose.")
        legend += " Brightness is relative within each map. These maps cannot locate lesions."
        for text in (scan.summary_statement, legend):
            for line in simpleSplit(text, "Helvetica", 9, 510):
                c.drawString(46, y, line)
                y -= 12
            y -= 6
        if scan.dr_grade:
            c.drawImage(_overlay(scan, scan.heatmap_url), 46, 220, 510, 380, preserveAspectRatio=True)
        else:
            c.drawString(46, y, "Left photo first, right photo second. Each score applies to the pair.")
            y -= 14
            step = min(88, (y-52)/len(scan.predictions))
            for item in scan.predictions:
                if not item.heatmap_url:
                    continue
                c.drawImage(_overlay(scan, item.heatmap_url), 46, y-step+5, 152, step-5, preserveAspectRatio=True)
                c.setFont("Helvetica-Bold", 10)
                c.drawString(212, y-16, item.class_name)
                c.setFont("Helvetica", 9)
                c.drawString(212, y-31, f"Score {item.model_score:.4g} / cutoff {item.threshold:.4g}  -  {item.interpretation}")
                c.setFont("Helvetica", 8)
                for i, line in enumerate(simpleSplit(item.description, "Helvetica", 8, 345)):
                    c.drawString(212, y-44-i*10, line)
                y -= step
        c.drawString(46, 35, "Research use only. Review with a qualified eye care professional.   |   " + scan.id)
        c.showPage()
    c.save()
    return buffer.getvalue()
