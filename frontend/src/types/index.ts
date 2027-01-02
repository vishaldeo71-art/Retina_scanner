export type ThemeMode = 'dark' | 'light' | 'system';

export type AppMode = 'demo' | 'real';

export type QualityStatus = 'passed' | 'warning' | 'rejected';

export type AnalysisStatus =
  | 'completed'
  | 'flagged_for_review'
  | 'recapture_required'
  | 'model_unavailable'
  | 'processing';

export interface QualityMetrics {
  status: QualityStatus;
  width: number;
  height: number;
  format: string;
  file_size_bytes: number;
  blur_score: number;
  brightness_mean: number;
  contrast_std: number;
  fundus_circularity_hint: number;
  issues: string[];
  recommendations: string[];
  disclaimer: string;
}

export interface PredictionFinding {
  id: string;
  class_name: string;
  code: string;
  model_score: number;
  threshold: number;
  flagged: boolean;
  interpretation: string;
  description: string;
  heatmap_url?: string | null;
}

export interface ScanRecord {
  map_method?: 'odir_cam' | 'aptos_cam' | 'patch_occlusion' | null;
  dr_grade?: { grade: number; raw_score: number; fold_spread: number } | null;
  id: string;
  created_at: string;
  image_name: string;
  image_url: string;
  heatmap_url?: string | null;
  quality_status: QualityStatus;
  quality_metrics: QualityMetrics;
  right_quality_metrics?: QualityMetrics | null;
  analysis_status: AnalysisStatus;
  model_name: string;
  model_version: string;
  processing_time_ms: number;
  inference_mode: AppMode;
  is_demo: boolean;
  consent_to_store: boolean;
  summary_statement: string;
  predictions: PredictionFinding[];
}

interface ExperimentMetrics {
  auroc: number;
  ap: number;
  sensitivity: number;
  specificity: number;
}

export interface ModelStatusResponse {
  retfound_paired?: {
    ready: boolean;
    message: string;
    version?: string;
    evaluation?: { pairs: number; odir?: Record<string,ExperimentMetrics>; retfound: Record<string,ExperimentMetrics> };
  };
  backend_status: 'online' | 'offline';
  inference_mode: AppMode;
  active_model: string;
  model_version: string;
  checkpoint_loaded: boolean;
  checkpoint_name: string | null;
  device: string;
  supported_classes: string[];
  gradcam_supported: boolean;
  foundation_adapters: {
    name: string;
    status: string;
    attribution_method: string;
  }[];
  message: string;
}

export interface ModelMetricsResponse {
  evaluation_available: boolean;
  is_demo_fixture: boolean;
  dataset_name: string;
  split_evaluated: string;
  note: string;
  models: {
    model_name: string;
    version: string;
    parameter_count: string;
    inference_latency_ms: number;
    macro_auroc: number | null;
    micro_auroc: number | null;
    macro_ap: number | null;
    macro_f1: number | null;
    checkpoint_path: string;
    training_curves: { epoch: number; train_loss: number; val_loss: number }[];
    roc_curve: { fpr: number; tpr: number }[];
    pr_curve: { recall: number; precision: number }[];
    per_class: {
      class_name: string;
      auroc: number;
      average_precision: number;
      precision: number;
      recall: number;
      specificity: number;
      f1: number;
      support: number;
      tp: number;
      fp: number;
      fn: number;
      tn: number;
    }[];
  }[];
  dataset_distribution: { label: string; count: number }[];
}

export interface AnalyticsResponse {
  is_demo: boolean;
  total_scans: number;
  completed_analyses: number;
  flagged_for_review: number;
  recapture_required: number;
  activity_over_time: { date: string; scans: number; flagged: number }[];
  findings_distribution: { name: string; count: number }[];
  quality_distribution: { status: string; count: number }[];
  recent_scans: ScanRecord[];
}
