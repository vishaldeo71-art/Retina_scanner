from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel


QualityStatus = Literal["passed", "warning", "rejected"]
AnalysisStatus = Literal[
    "completed",
    "flagged_for_review",
    "recapture_required",
    "model_unavailable",
    "processing",
]


class QualityMetrics(BaseModel):
    status: QualityStatus
    width: int
    height: int
    format: str
    file_size_bytes: int
    blur_score: float
    brightness_mean: float
    contrast_std: float
    fundus_circularity_hint: float
    issues: List[str]
    recommendations: List[str]
    disclaimer: str


class PredictionFinding(BaseModel):
    id: str
    class_name: str
    code: str
    model_score: float
    threshold: float
    flagged: bool
    interpretation: str
    description: str
    heatmap_url: Optional[str] = None


class DRGrade(BaseModel):
    grade: Literal[0, 1, 2, 3, 4]
    raw_score: float
    fold_spread: float


class ScanRecord(BaseModel):
    map_method: Optional[Literal["odir_cam", "aptos_cam", "patch_occlusion"]] = None
    dr_grade: Optional[DRGrade] = None
    id: str
    created_at: str
    image_name: str
    image_url: str
    heatmap_url: Optional[str] = None
    quality_status: QualityStatus
    quality_metrics: QualityMetrics
    right_quality_metrics: Optional[QualityMetrics] = None
    analysis_status: AnalysisStatus
    model_name: str
    model_version: str
    processing_time_ms: int
    inference_mode: Literal["demo", "real"]
    is_demo: bool
    consent_to_store: bool
    summary_statement: str
    predictions: List[PredictionFinding]


class ScanListResponse(BaseModel):
    items: List[ScanRecord]
    total: int


class FoundationAdapterInfo(BaseModel):
    name: str
    status: str
    attribution_method: str


class ModelStatusResponse(BaseModel):
    backend_status: Literal["online", "offline"]
    inference_mode: Literal["demo", "real"]
    active_model: str
    model_version: str
    checkpoint_loaded: bool
    checkpoint_name: Optional[str] = None
    device: str
    supported_classes: List[str]
    gradcam_supported: bool
    foundation_adapters: List[FoundationAdapterInfo]
    retfound_paired: Optional[Dict[str, Any]] = None
    message: str


class ModelMetricsResponse(BaseModel):
    evaluation_available: bool
    is_demo_fixture: bool
    dataset_name: str
    split_evaluated: str
    note: str
    models: List[Dict[str, Any]]
    dataset_distribution: List[Dict[str, Any]]


class AnalyticsResponse(BaseModel):
    is_demo: bool
    total_scans: int
    completed_analyses: int
    flagged_for_review: int
    recapture_required: int
    activity_over_time: List[Dict[str, Any]]
    findings_distribution: List[Dict[str, Any]]
    quality_distribution: List[Dict[str, Any]]
    recent_scans: List[ScanRecord]
