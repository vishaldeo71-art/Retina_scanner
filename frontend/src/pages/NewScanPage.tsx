import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { DEMO_SCANS } from '../data/demoFixtures';
import type { QualityMetrics } from '../types';

const MAX_SIZE_MB = 15;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

const PROCESSING_STAGES = [
  'Uploading image',
  'Validating image quality',
  'Preprocessing image',
  'Running neural network',
  'Generating explanation',
  'Preparing report',
];

import { useAuth } from '../contexts/AuthContext';

export function NewScanPage() {
  const { user } = useAuth();
  const { mode, backendOnline, modelStatus, addScanRecord } = useApp();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [consentToStore, setConsentToStore] = useState(false);
  const [modelTrack, setModelTrack] = useState<'efficientnet_b0' | 'retfound' | 'dinov3'>(
    'efficientnet_b0'
  );
  const [quality, setQuality] = useState<QualityMetrics | null>(null);
  const [validating, setValidating] = useState(false);
  const [processingStage, setProcessingStage] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const runValidation = useCallback(
    async (selected: File) => {
      setValidating(true);
      setError(null);
      setQuality(null);

      if (backendOnline) {
        try {
          const res = await api.validateImage(selected);
          setQuality(res);
          setValidating(false);
          return;
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : 'Backend validation failed';
          setError(msg);
        }
      }

      // Local fallback dimension & format check when backend is offline
      const img = new Image();
      const objUrl = URL.createObjectURL(selected);
      img.onload = () => {
        const issues: string[] = [];
        if (img.width < 224 || img.height < 224) {
          issues.push(`Low resolution (${img.width}x${img.height}px; minimum 224x224px).`);
        }
        setQuality({
          status: issues.length > 0 ? 'rejected' : 'passed',
          width: img.width,
          height: img.height,
          format: selected.type.replace('image/', '').toUpperCase() || 'UNKNOWN',
          file_size_bytes: selected.size,
          blur_score: 0,
          brightness_mean: 0,
          contrast_std: 0,
          fundus_circularity_hint: 0,
          issues,
          recommendations:
            issues.length > 0
              ? ['Upload a higher-resolution retinal fundus photograph (at least 224x224px).']
              : ['Client-side format and dimension checks passed. Connect FastAPI backend for full OpenCV blur/exposure heuristics.'],
          disclaimer:
            'Image quality checks are automated technical heuristics and are not clinically validated.',
        });
        URL.revokeObjectURL(objUrl);
        setValidating(false);
      };
      img.onerror = () => {
        setQuality({
          status: 'rejected',
          width: 0,
          height: 0,
          format: 'INVALID',
          file_size_bytes: selected.size,
          blur_score: 0,
          brightness_mean: 0,
          contrast_std: 0,
          fundus_circularity_hint: 0,
          issues: ['Corrupted or unreadable image file.'],
          recommendations: ['Please upload a valid JPG, JPEG, or PNG retinal photograph.'],
          disclaimer:
            'Image quality checks are automated technical heuristics and are not clinically validated.',
        });
        URL.revokeObjectURL(objUrl);
        setValidating(false);
      };
      img.src = objUrl;
    },
    [backendOnline]
  );

  const onDrop = useCallback(
    (accepted: File[], rejected: unknown[]) => {
      if (rejected.length > 0 && accepted.length === 0) {
        setError(`Unsupported file or exceeds ${MAX_SIZE_MB} MB limit (JPG, JPEG, PNG only).`);
        return;
      }
      const next = accepted[0];
      if (!next) return;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(next);
      setPreviewUrl(URL.createObjectURL(next));
      setZoom(1);
      setPan({ x: 0, y: 0 });
      runValidation(next);
    },
    [previewUrl, runValidation]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    maxSize: MAX_SIZE_BYTES,
    multiple: false,
    noClick: Boolean(file),
  });

  const handleRemove = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setQuality(null);
    setError(null);
    setProcessingStage(-1);
  };

  const handleStartAnalysis = async () => {
    if (!file) return;
    setError(null);

    if (!backendOnline) {
      setError(
        'FastAPI backend is offline. To explore the full interface without a backend or trained weights, use "Load Sample Demo Scan" below. Arbitrary uploaded images are never given fabricated findings.'
      );
      return;
    }

    try {
      setProcessingStage(0);
      const timer = window.setInterval(() => {
        setProcessingStage((prev) => (prev < 4 ? prev + 1 : prev));
      }, 450);

      const result = await api.createScan(file, {
        mode,
        consentToStore,
        modelTrack,
      });

      window.clearInterval(timer);
      setProcessingStage(5);
      addScanRecord(result);
      navigate(`/dashboard/results/${result.id}`);
    } catch (err: unknown) {
      setProcessingStage(-1);
      setError(
        err instanceof Error ? err.message : 'Scan analysis failed on backend.'
      );
    }
  };

  const handleLoadDemoSample = () => {
    const sample = DEMO_SCANS[0];
    addScanRecord(sample);
    navigate(`/dashboard/results/${sample.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            {mode === 'demo' ? 'Demonstration Mode' : 'Real Inference Mode'}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold">
            Upload Retinal Fundus Photograph
          </h2>
        </div>

        <button
          type="button"
          onClick={handleLoadDemoSample}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-accent)] bg-[#00D4C8]/10 px-4 py-2 text-xs font-semibold text-[#00D4C8] hover:bg-[#00D4C8]/18"
        >
          <FlaskConical className="h-4 w-4" />
          Load Sample Demo Scan
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Dropzone / Preview */}
        <div className="surface-card p-5 lg:col-span-7">
          {!file ? (
            <div
              {...getRootProps()}
              className={`flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                isDragActive
                  ? 'border-[#00D4C8] bg-[#00D4C8]/8'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 hover:border-[var(--border-accent)]'
              }`}
            >
              <input {...getInputProps()} />
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00D4C8]/12 text-[#00D4C8]">
                <ImagePlus className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-base font-semibold">
                Drag and drop a fundus photograph
              </h3>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Supports JPG, JPEG, and PNG up to {MAX_SIZE_MB} MB
              </p>
              <button
                type="button"
                onClick={open}
                className="mt-5 rounded-xl bg-[#00D4C8] px-5 py-2.5 text-xs font-semibold text-[#060B14]"
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech truncate text-xs text-[var(--text-secondary)]">
                  {file.name} ({(file.size / 1024).toFixed(1)} KB)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                    aria-label="Zoom out"
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[var(--border-accent)]"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="font-mono-tech min-w-[44px] text-center text-xs">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                    aria-label="Zoom in"
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[var(--border-accent)]"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={open}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs hover:border-[var(--border-accent)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/30 px-2.5 py-1.5 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>

              <div
                className="relative flex h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#05080f]"
                onMouseMove={(e) => {
                  if (e.buttons !== 1 || zoom === 1) return;
                  setPan((p) => ({ x: p.x + e.movementX, y: p.y + e.movementY }));
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Uploaded retinal preview"
                    draggable={false}
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    }}
                    className="max-h-full max-w-full select-none object-contain transition-transform duration-75"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Quality Validation, Settings, Processing */}
        <div className="space-y-5 lg:col-span-5">
          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold">Image Quality Validation</h3>
            {validating ? (
              <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[#00D4C8]" />
                Running technical quality heuristics...
              </div>
            ) : !quality ? (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                Upload an image to inspect dimensions, sharpness, exposure, and
                fundus framing heuristics.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-xs font-medium ${
                      quality.status === 'passed'
                        ? 'bg-[#10B981]/15 text-[#10B981]'
                        : quality.status === 'warning'
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'bg-[#EF4444]/15 text-[#EF4444]'
                    }`}
                  >
                    {quality.status === 'passed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    Quality: {quality.status.toUpperCase()}
                  </span>
                  <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                    {quality.width}x{quality.height}px · {quality.format}
                  </span>
                </div>

                {quality.issues.length > 0 && (
                  <ul className="space-y-1 text-xs text-[#F59E0B]">
                    {quality.issues.map((issue) => (
                      <li key={issue}>• {issue}</li>
                    ))}
                  </ul>
                )}

                {quality.recommendations.length > 0 && (
                  <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                    {quality.recommendations.map((rec) => (
                      <li key={rec}>• {rec}</li>
                    ))}
                  </ul>
                )}

                <p className="rounded-xl bg-[var(--bg-secondary)] p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {quality.disclaimer}
                </p>
              </div>
            )}
          </div>

          <div className="surface-card space-y-4 p-5">
            <div>
              <label
                htmlFor="model-track"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Model Architecture Track
              </label>
              <select
                id="model-track"
                value={modelTrack}
                onChange={(e) =>
                  setModelTrack(
                    e.target.value as 'efficientnet_b0' | 'retfound' | 'dinov3'
                  )
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none focus:border-[#00D4C8]"
              >
                <option value="efficientnet_b0">
                  Track A: EfficientNet-B0 (Grad-CAM supported)
                </option>
                <option value="retfound">
                  Track B: RETFound Adapter (ViT-L)
                </option>
                <option value="dinov3">
                  Track B: DINOv3 Adapter (ViT)
                </option>
              </select>
              {!modelStatus.checkpoint_loaded && mode === 'real' && (
                <p className="mt-1.5 text-[11px] text-[#F59E0B]">
                  No trained checkpoint is currently loaded; Real Inference will
                  report &ldquo;Model unavailable&rdquo;.
                </p>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                disabled={!user || mode === 'demo'}
                checked={consentToStore}
                onChange={(e) => setConsentToStore(e.target.checked)}
                className="mt-0.5 rounded border-[var(--border-subtle)]"
              />
              <span>
                Save this image and result to my private account history. Requires sign-in and real mode. Unsaved results are temporarily cached for reports.
              </span>
            </label>

            <button
              type="button"
              disabled={!file || validating || processingStage >= 0 || quality?.status === 'rejected'}
              onClick={handleStartAnalysis}
              className="w-full rounded-xl bg-[#00D4C8] py-3 text-sm font-semibold text-[#060B14] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {processingStage >= 0 ? 'Analyzing...' : 'Start Analysis'}
            </button>
          </div>

          {processingStage >= 0 && (
            <div className="surface-card p-5">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Pipeline Progress
              </h3>
              <ol className="space-y-2">
                {PROCESSING_STAGES.map((stage, idx) => {
                  const done = idx < processingStage;
                  const active = idx === processingStage;
                  return (
                    <li
                      key={stage}
                      className={`flex items-center gap-2.5 text-xs ${
                        done
                          ? 'text-[#00D4C8]'
                          : active
                            ? 'font-semibold text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]/60'
                      }`}
                    >
                      {active ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00D4C8]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {idx + 1}. {stage}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
