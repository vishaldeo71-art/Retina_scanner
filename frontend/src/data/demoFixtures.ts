import type {
  AnalyticsResponse,
  ModelMetricsResponse,
  ModelStatusResponse,
  ScanRecord,
} from '../types';

function makeFundusDataUrl(seed: number, accent = '#e06b3c'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <defs>
      <radialGradient id="bg${seed}" cx="50%" cy="50%" r="48%">
        <stop offset="0%" stop-color="#c95b33"/>
        <stop offset="55%" stop-color="${accent}"/>
        <stop offset="88%" stop-color="#5a1d14"/>
        <stop offset="100%" stop-color="#05080f"/>
      </radialGradient>
      <radialGradient id="disc${seed}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff4cc"/>
        <stop offset="65%" stop-color="#f6c77c"/>
        <stop offset="100%" stop-color="#d87b44" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="#05080f"/>
    <circle cx="256" cy="256" r="228" fill="url(#bg${seed})"/>
    <circle cx="${175 + (seed % 20)}" cy="252" r="46" fill="url(#disc${seed})" opacity="0.92"/>
    <circle cx="315" cy="258" r="36" fill="#4e1610" opacity="0.45"/>
    <g stroke="#6b1414" stroke-linecap="round" fill="none" opacity="0.72">
      <path d="M180 252 Q240 185 330 175 T430 190" stroke-width="5"/>
      <path d="M180 252 Q245 318 335 332 T435 315" stroke-width="5"/>
      <path d="M180 252 Q145 190 105 150" stroke-width="4"/>
      <path d="M180 252 Q145 320 110 365" stroke-width="4"/>
      <path d="M250 205 Q285 150 355 125" stroke-width="2.5"/>
      <path d="M255 302 Q295 355 365 380" stroke-width="2.5"/>
    </g>
    ${
      seed === 1
        ? '<g fill="#fde047" opacity="0.65"><circle cx="295" cy="235" r="3"/><circle cx="312" cy="244" r="2.5"/><circle cx="288" cy="268" r="3.5"/><circle cx="332" cy="260" r="2"/></g>'
        : ''
    }
    ${
      seed === 2
        ? '<circle cx="256" cy="256" r="145" fill="#d97706" opacity="0.16"/>'
        : ''
    }
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeHeatmapDataUrl(cx: number, cy: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <defs>
      <radialGradient id="hm" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.88"/>
        <stop offset="35%" stop-color="#f59e0b" stop-opacity="0.68"/>
        <stop offset="68%" stop-color="#00d4c8" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#00d4c8" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="128" fill="url(#hm)"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_SCANS: ScanRecord[] = [
  {
    id: 'demo-scan-001',
    created_at: '2026-12-18T09:15:00Z',
    image_name: 'demo_fundus_sample_01.png',
    image_url: makeFundusDataUrl(1, '#b84a2a'),
    heatmap_url: makeHeatmapDataUrl(305, 248),
    quality_status: 'passed',
    quality_metrics: {
      status: 'passed',
      width: 512,
      height: 512,
      format: 'PNG',
      file_size_bytes: 284920,
      blur_score: 184.6,
      brightness_mean: 118.4,
      contrast_std: 54.2,
      fundus_circularity_hint: 0.91,
      issues: [],
      recommendations: [
        'Heuristic resolution, exposure, and sharpness checks passed (Demo Fixture).',
      ],
      disclaimer:
        'Image quality checks are automated technical heuristics and are not clinically validated.',
    },
    analysis_status: 'flagged_for_review',
    model_name: 'EfficientNet-B0 (Demo Fixture)',
    model_version: 'demo-v1.0.0',
    processing_time_ms: 142,
    inference_mode: 'demo',
    is_demo: true,
    consent_to_store: false,
    summary_statement:
      'Demonstration Fixture (Simulated): Pattern flagged for professional review above configured threshold.',
    predictions: [
      {
        id: 'pred-001-dr',
        class_name: 'Diabetic Retinopathy',
        code: 'DR',
        model_score: 0.81,
        threshold: 0.5,
        flagged: true,
        interpretation: 'Pattern flagged for professional review (Simulated Demo)',
        description:
          'Simulated model score exceeded the configured 0.50 decision threshold. Requires specialist review.',
      },
      {
        id: 'pred-001-armd',
        class_name: 'Age-Related Macular Degeneration',
        code: 'ARMD',
        model_score: 0.24,
        threshold: 0.5,
        flagged: false,
        interpretation: 'No target pattern exceeded the configured threshold',
        description: 'Score remained below threshold in this demonstration fixture.',
      },
      {
        id: 'pred-001-odc',
        class_name: 'Optic Disc Cupping',
        code: 'ODC',
        model_score: 0.18,
        threshold: 0.5,
        flagged: false,
        interpretation: 'No target pattern exceeded the configured threshold',
        description: 'Score remained below threshold in this demonstration fixture.',
      },
      {
        id: 'pred-001-mh',
        class_name: 'Media Haze',
        code: 'MH',
        model_score: 0.11,
        threshold: 0.5,
        flagged: false,
        interpretation: 'No target pattern exceeded the configured threshold',
        description: 'Score remained below threshold in this demonstration fixture.',
      },
    ],
  },
  {
    id: 'demo-scan-002',
    created_at: '2026-12-17T16:40:00Z',
    image_name: 'demo_fundus_sample_02.png',
    image_url: makeFundusDataUrl(2, '#9e3e24'),
    heatmap_url: makeHeatmapDataUrl(185, 250),
    quality_status: 'warning',
    quality_metrics: {
      status: 'warning',
      width: 512,
      height: 512,
      format: 'PNG',
      file_size_bytes: 241110,
      blur_score: 76.2,
      brightness_mean: 92.1,
      contrast_std: 36.8,
      fundus_circularity_hint: 0.85,
      issues: ['Mild media haze / reduced sharpness detected (Demo Fixture).'],
      recommendations: ['Consider recapturing under improved illumination if needed.'],
      disclaimer:
        'Image quality checks are automated technical heuristics and are not clinically validated.',
    },
    analysis_status: 'completed',
    model_name: 'EfficientNet-B0 (Demo Fixture)',
    model_version: 'demo-v1.0.0',
    processing_time_ms: 128,
    inference_mode: 'demo',
    is_demo: true,
    consent_to_store: false,
    summary_statement:
      'Demonstration Fixture (Simulated): No target pattern exceeded the configured threshold.',
    predictions: [
      {
        id: 'pred-002-dr',
        class_name: 'Diabetic Retinopathy',
        code: 'DR',
        model_score: 0.19,
        threshold: 0.5,
        flagged: false,
        interpretation: 'No target pattern exceeded the configured threshold',
        description: 'Simulated score below threshold.',
      },
      {
        id: 'pred-002-mh',
        class_name: 'Media Haze',
        code: 'MH',
        model_score: 0.43,
        threshold: 0.5,
        flagged: false,
        interpretation: 'No target pattern exceeded the configured threshold',
        description: 'Borderline simulated score below configured threshold.',
      },
    ],
  },
  {
    id: 'demo-scan-003',
    created_at: '2026-12-16T11:20:00Z',
    image_name: 'demo_low_quality_03.png',
    image_url: makeFundusDataUrl(3, '#4c2018'),
    heatmap_url: null,
    quality_status: 'rejected',
    quality_metrics: {
      status: 'rejected',
      width: 320,
      height: 320,
      format: 'PNG',
      file_size_bytes: 94210,
      blur_score: 21.4,
      brightness_mean: 41.0,
      contrast_std: 16.5,
      fundus_circularity_hint: 0.62,
      issues: [
        'Low sharpness heuristic (Laplacian variance below threshold).',
        'Underexposed frame.',
      ],
      recommendations: [
        'Recapture image with proper focus and fundus illumination.',
      ],
      disclaimer:
        'Image quality checks are automated technical heuristics and are not clinically validated.',
    },
    analysis_status: 'recapture_required',
    model_name: 'EfficientNet-B0 (Demo Fixture)',
    model_version: 'demo-v1.0.0',
    processing_time_ms: 48,
    inference_mode: 'demo',
    is_demo: true,
    consent_to_store: false,
    summary_statement:
      'Demonstration Fixture (Simulated): Image quality insufficient for reliable analysis.',
    predictions: [],
  },
];

export const DEMO_MODEL_STATUS: ModelStatusResponse = {
  backend_status: 'offline',
  inference_mode: 'demo',
  active_model: 'EfficientNet-B0 (Demo Fixture)',
  model_version: 'demo-v1.0.0',
  checkpoint_loaded: false,
  checkpoint_name: null,
  device: 'cpu (client-demo-fallback)',
  supported_classes: ['DR', 'ARMD', 'ODC', 'MH', 'DN', 'MYA'],
  gradcam_supported: true,
  foundation_adapters: [
    {
      name: 'RETFound (ViT-Large)',
      status: 'Adapter scaffolded — requires official checkpoint & license review',
      attribution_method: 'Attention Rollout / Patch Attribution (unavailable without weights)',
    },
    {
      name: 'DINOv3 (ViT Backbone)',
      status: 'Adapter scaffolded — requires verified checkpoint & timm/hub weights',
      attribution_method: 'Attention / Token Similarity Map (unavailable without weights)',
    },
  ],
  message:
    'Demonstration Mode active. Bundled simulation fixtures are shown; no real clinical inference is performed.',
};

export const DEMO_ANALYTICS: AnalyticsResponse = {
  is_demo: true,
  total_scans: 24,
  completed_analyses: 19,
  flagged_for_review: 7,
  recapture_required: 5,
  activity_over_time: [
    { date: 'Dec 12', scans: 3, flagged: 1 },
    { date: 'Dec 13', scans: 4, flagged: 1 },
    { date: 'Dec 14', scans: 2, flagged: 0 },
    { date: 'Dec 15', scans: 5, flagged: 2 },
    { date: 'Dec 16', scans: 3, flagged: 1 },
    { date: 'Dec 17', scans: 4, flagged: 1 },
    { date: 'Dec 18', scans: 3, flagged: 1 },
  ],
  findings_distribution: [
    { name: 'DR', count: 5 },
    { name: 'ARMD', count: 3 },
    { name: 'ODC', count: 2 },
    { name: 'MH', count: 4 },
    { name: 'DN', count: 2 },
  ],
  quality_distribution: [
    { status: 'Passed', count: 15 },
    { status: 'Warning', count: 4 },
    { status: 'Rejected', count: 5 },
  ],
  recent_scans: DEMO_SCANS,
};

export const DEMO_MODEL_METRICS: ModelMetricsResponse = {
  evaluation_available: true,
  is_demo_fixture: true,
  dataset_name: 'RFMiD (Demonstration Benchmark Fixture)',
  split_evaluated: 'Validation / Test Fixture (Simulated)',
  note: 'Simulated demonstration metrics for UI preview. Real metrics load automatically from ml/evaluation/results.json when available.',
  models: [
    {
      model_name: 'EfficientNet-B0',
      version: 'demo-v1.0.0',
      parameter_count: '4.1M',
      inference_latency_ms: 28.4,
      macro_auroc: 0.892,
      micro_auroc: 0.914,
      macro_ap: 0.742,
      macro_f1: 0.718,
      checkpoint_path: 'ml/checkpoints/retinascan_efficientnet_b0.pth',
      training_curves: [
        { epoch: 1, train_loss: 0.61, val_loss: 0.58 },
        { epoch: 3, train_loss: 0.44, val_loss: 0.43 },
        { epoch: 5, train_loss: 0.34, val_loss: 0.36 },
        { epoch: 8, train_loss: 0.25, val_loss: 0.31 },
        { epoch: 10, train_loss: 0.21, val_loss: 0.29 },
      ],
      roc_curve: [
        { fpr: 0.0, tpr: 0.0 },
        { fpr: 0.05, tpr: 0.61 },
        { fpr: 0.12, tpr: 0.78 },
        { fpr: 0.25, tpr: 0.89 },
        { fpr: 0.5, tpr: 0.95 },
        { fpr: 1.0, tpr: 1.0 },
      ],
      pr_curve: [
        { recall: 0.1, precision: 0.92 },
        { recall: 0.35, precision: 0.86 },
        { recall: 0.6, precision: 0.79 },
        { recall: 0.8, precision: 0.68 },
        { recall: 0.95, precision: 0.44 },
      ],
      per_class: [
        {
          class_name: 'DR',
          auroc: 0.931,
          average_precision: 0.84,
          precision: 0.81,
          recall: 0.79,
          specificity: 0.94,
          f1: 0.8,
          support: 120,
          tp: 95,
          fp: 18,
          fn: 25,
          tn: 282,
        },
        {
          class_name: 'ARMD',
          auroc: 0.884,
          average_precision: 0.72,
          precision: 0.74,
          recall: 0.69,
          specificity: 0.95,
          f1: 0.71,
          support: 58,
          tp: 40,
          fp: 14,
          fn: 18,
          tn: 348,
        },
        {
          class_name: 'ODC',
          auroc: 0.876,
          average_precision: 0.7,
          precision: 0.72,
          recall: 0.66,
          specificity: 0.94,
          f1: 0.69,
          support: 64,
          tp: 42,
          fp: 16,
          fn: 22,
          tn: 340,
        },
        {
          class_name: 'MH',
          auroc: 0.879,
          average_precision: 0.71,
          precision: 0.7,
          recall: 0.68,
          specificity: 0.93,
          f1: 0.69,
          support: 71,
          tp: 48,
          fp: 21,
          fn: 23,
          tn: 328,
        },
      ],
    },
    {
      model_name: 'RETFound / DINOv3 Adapter',
      version: 'adapter-v0.1',
      parameter_count: '303M (ViT-L)',
      inference_latency_ms: 94.0,
      macro_auroc: 0.915,
      micro_auroc: 0.934,
      macro_ap: 0.779,
      macro_f1: 0.748,
      checkpoint_path: 'ml/checkpoints/retfound_adapter.pth',
      training_curves: [
        { epoch: 1, train_loss: 0.57, val_loss: 0.54 },
        { epoch: 3, train_loss: 0.39, val_loss: 0.39 },
        { epoch: 5, train_loss: 0.29, val_loss: 0.32 },
        { epoch: 8, train_loss: 0.21, val_loss: 0.27 },
        { epoch: 10, train_loss: 0.17, val_loss: 0.25 },
      ],
      roc_curve: [
        { fpr: 0.0, tpr: 0.0 },
        { fpr: 0.05, tpr: 0.68 },
        { fpr: 0.12, tpr: 0.83 },
        { fpr: 0.25, tpr: 0.92 },
        { fpr: 0.5, tpr: 0.97 },
        { fpr: 1.0, tpr: 1.0 },
      ],
      pr_curve: [
        { recall: 0.1, precision: 0.95 },
        { recall: 0.35, precision: 0.89 },
        { recall: 0.6, precision: 0.83 },
        { recall: 0.8, precision: 0.73 },
        { recall: 0.95, precision: 0.49 },
      ],
      per_class: [
        {
          class_name: 'DR',
          auroc: 0.946,
          average_precision: 0.87,
          precision: 0.84,
          recall: 0.82,
          specificity: 0.95,
          f1: 0.83,
          support: 120,
          tp: 98,
          fp: 16,
          fn: 22,
          tn: 284,
        },
        {
          class_name: 'ARMD',
          auroc: 0.908,
          average_precision: 0.76,
          precision: 0.77,
          recall: 0.72,
          specificity: 0.96,
          f1: 0.74,
          support: 58,
          tp: 42,
          fp: 12,
          fn: 16,
          tn: 350,
        },
      ],
    },
  ],
  dataset_distribution: [
    { label: 'DR', count: 632 },
    { label: 'MH', count: 317 },
    { label: 'ODC', count: 282 },
    { label: 'ARMD', count: 169 },
    { label: 'DN', count: 148 },
    { label: 'MYA', count: 101 },
  ],
};
