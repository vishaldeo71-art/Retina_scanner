import { PageHead } from '../layouts/DashboardLayout';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  CloudUpload,
  HeartPulse,
  FolderOpen,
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
  'Combining five model outputs',
  'Preparing report',
];

import LatticeLoader from '../components/LatticeLoader';
import { PairedScan } from '../components/PairedScan';
import { useAuth } from '../contexts/AuthContext';

export function NewScanPage() {
  const { user } = useAuth();
  const [pairBusy, setPairBusy] = useState(false);
  const [paired, setPaired] = useState(false);
  const {
    mode,
    setMode,
    backendOnline,
    connecting,
    refreshStatus,
    modelStatus,
    addScanRecord,
  } = useApp();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [consentToStore, setConsentToStore] = useState(false);
  const grading = mode === 'real' && modelStatus.checkpoint_loaded;
  const [quality, setQuality] = useState<QualityMetrics | null>(null);
  const [validating, setValidating] = useState(false);
  const [processingStage, setProcessingStage] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!file || !backendOnline) return;
    let active = true;
    setValidating(true);
    setQuality(null);
    setError(null);
    api
      .validateImage(file)
      .then((result) => {
        if (!result?.status) throw new Error('Invalid validation response');
        if (active) setQuality(result);
      })
      .catch(() => {
        if (!active) return;
        setError(
          'Image validation failed. Retry with the selected image or choose a different file.',
        );
        void refreshStatus();
      })
      .finally(() => {
        if (active) setValidating(false);
      });
    return () => {
      active = false;
    };
  }, [file, backendOnline, attempt, refreshStatus]);

  const onDrop = useCallback(
    (accepted: File[], rejected: unknown[]) => {
      if (rejected.length > 0 && accepted.length === 0) {
        setError(
          `Unsupported file or exceeds ${MAX_SIZE_MB} MB limit (JPG, JPEG, PNG only).`,
        );
        return;
      }
      const next = accepted[0];
      if (!next) return;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(next);
      setPreviewUrl(URL.createObjectURL(next));
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setQuality(null);
      setError(null);
      setAttempt((value) => value + 1);
      if (!backendOnline) void refreshStatus();
    },
    [previewUrl, backendOnline, refreshStatus],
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
    setValidating(false);
    setPreviewUrl(null);
    setQuality(null);
    setError(null);
    setProcessingStage(-1);
  };

  const handleStartAnalysis = async () => {
    if (!file) return;
    setError(null);

    if (!backendOnline || !quality || validating) return;
    setProcessingStage(0);
    const timer = window.setInterval(() => {
      setProcessingStage((prev) => (prev < 4 ? prev + 1 : prev));
    }, 450);
    try {
      const result = await api.createScan(file, {
        mode,
        consentToStore,
        modelTrack: 'efficientnet_b0',
      });

      setProcessingStage(5);
      addScanRecord(result);
      navigate(`/dashboard/results/${result.id}`);
    } catch (err: unknown) {
      setProcessingStage(-1);
      setError(
        err instanceof Error ? err.message : 'Scan analysis failed on backend.',
      );
      void refreshStatus();
    } finally {
      window.clearInterval(timer);
    }
  };

  const handleLoadDemoSample = async () => {
    const sample = DEMO_SCANS[0];
    setError(null);
    setProcessingStage(0);
    const timer = window.setInterval(() => {
      setProcessingStage((prev) => (prev < 4 ? prev + 1 : prev));
    }, 300);
    await new Promise((resolve) => window.setTimeout(resolve, 1800));
    window.clearInterval(timer);
    setProcessingStage(-1);
    addScanRecord(sample);
    navigate(`/dashboard/results/${sample.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHead
        tag="New screening"
        title="Upload a retinal scan"
        description="Check image quality and generate a research report."
      >
        <Link to="/dashboard/history" className="secondary">
          <FolderOpen size={16} />
          View my scans
        </Link>
      </PageHead>
      <div className="flex flex-wrap gap-3 items-center">
        <div className="segments">
          {(['demo', 'real'] as const).map((m) => (
            <button
              key={m}
              disabled={pairBusy || processingStage >= 0}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m === 'demo' ? 'Demo' : 'Real model'}
            </button>
          ))}
        </div>
        {mode === 'demo' && (
          <button
            type="button"
            disabled={processingStage >= 0}
            onClick={handleLoadDemoSample}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-accent)] bg-[#00D4C8]/10 px-4 py-2 text-xs font-semibold text-[#00D4C8] hover:bg-[#00D4C8]/18"
          >
            <FlaskConical className="h-4 w-4" />
            Load demo scan
          </button>
        )}
      </div>

      {mode === 'real' && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Analysis type"
        >
          {['One eye / DR grade', 'Both eyes / 6 conditions'].map(
            (label, i) => (
              <button
                key={label}
                disabled={pairBusy || processingStage >= 0}
                type="button"
                aria-pressed={paired === Boolean(i)}
                onClick={() => setPaired(Boolean(i))}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold aria-pressed:bg-[#00D4C8] aria-pressed:text-[#060B14]"
              >
                {label}
              </button>
            ),
          )}
        </div>
      )}
      {paired ? (
        <PairedScan busy={pairBusy} setBusy={setPairBusy} />
      ) : (
        <>
          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Dropzone / Preview */}
            <div className="surface-card p-5 lg:col-span-8 self-start">
              <h3 className="mb-5">
                <span className="tile mr-3">1</span>Add your image
              </h3>
              {!file ? (
                <div
                  {...getRootProps()}
                  className={`flex min-h-[286px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center transition-colors ${
                    isDragActive
                      ? 'border-[#00D4C8] bg-[#00D4C8]/8'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 hover:border-[var(--border-accent)]'
                  }`}
                >
                  <input {...getInputProps()} />
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
                    <CloudUpload className="h-7 w-7" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">
                    Drop a fundus image here
                  </h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Supports JPG, JPEG, and PNG up to {MAX_SIZE_MB} MB
                  </p>
                  <span className="mt-4 text-sm text-[var(--blue)]">
                    or browse from your device
                  </span>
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
                        onClick={() =>
                          setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))
                        }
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
                        onClick={() =>
                          setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))
                        }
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
                      setPan((p) => ({
                        x: p.x + e.movementX,
                        y: p.y + e.movementY,
                      }));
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
            <div className="space-y-5 lg:col-span-4">
              <div className="surface-card p-5">
                <h3 className="text-sm font-semibold">
                  {file ? (
                    'Image quality'
                  ) : (
                    <>
                      <HeartPulse
                        size={19}
                        className="inline mr-2 text-[var(--jade)]"
                      />
                      For the clearest result
                    </>
                  )}
                </h3>
                {file && !backendOnline ? (
                  <div
                    role="status"
                    className="mt-3 text-xs text-[var(--text-secondary)]"
                  >
                    {connecting ? (
                      'Connecting to the scan server. Startup can take over a minute. Your image will be checked automatically.'
                    ) : (
                      <>
                        Server unavailable. Retrying automatically.{' '}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void refreshStatus()}
                        >
                          Retry now
                        </button>
                      </>
                    )}
                  </div>
                ) : file && !quality && !validating && error ? (
                  <button
                    type="button"
                    className="mt-3 text-sm underline"
                    onClick={() => setAttempt((value) => value + 1)}
                  >
                    Retry validation
                  </button>
                ) : validating ? (
                  <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#00D4C8]" />
                    Running technical quality heuristics...
                  </div>
                ) : !quality ? (
                  <p className="mt-3 text-xs text-[var(--text-secondary)]">
                    {file
                      ? 'Waiting for image checks.'
                      : [
                          'Center the fundus in the frame',
                          'Use even lighting and sharp focus',
                          'Remove names and identifying labels',
                        ].map((t) => (
                          <span key={t} className="flex gap-2 my-4">
                            <CheckCircle2
                              size={16}
                              className="text-[var(--jade)] shrink-0"
                            />
                            {t}
                          </span>
                        ))}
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
                  <h3 className="text-sm font-semibold">
                    {mode === 'demo'
                      ? 'Demo uploads check image quality only'
                      : 'Diabetic retinopathy grading'}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {mode === 'demo'
                      ? 'Select Real Model before uploading to run the research model.'
                      : 'Use an unedited colour fundus photo without labels or text. The five-model APTOS ensemble grades one condition only. It cannot verify that a photo shows a retina and can miss disease. Research use only.'}
                  </p>
                  {backendOnline && !modelStatus.checkpoint_loaded && (
                    <p className="mt-1.5 text-[11px] text-[#F59E0B]">
                      Image quality checks are available. Disease predictions
                      require trained model weights, which are currently
                      unavailable.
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
                    Save this image and result to my private account history.
                    Requires sign-in and real mode. Unsaved results are
                    temporarily cached for reports.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={
                    !file ||
                    !quality ||
                    !backendOnline ||
                    validating ||
                    processingStage >= 0 ||
                    quality?.status === 'rejected'
                  }
                  onClick={handleStartAnalysis}
                  className="w-full rounded-xl bg-[#00D4C8] py-3 text-sm font-semibold text-[#060B14] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {processingStage >= 0
                    ? 'Processing...'
                    : !backendOnline
                      ? 'Waiting for server'
                      : validating
                        ? 'Checking image...'
                        : grading
                          ? 'Analyze scan'
                          : 'View Quality Report'}
                </button>
              </div>

              {processingStage >= 0 && (
                <div className="surface-card p-5">
                  <div
                    className={`flex justify-center ${
                      grading
                        ? 'mb-5 border-b border-[var(--border-subtle)] pb-5'
                        : ''
                    }`}
                  >
                    <LatticeLoader
                      status="working"
                      label={
                        mode === 'demo'
                          ? 'Preparing demo report'
                          : grading
                            ? 'Running model'
                            : 'Analyzing image'
                      }
                      pattern="orbit"
                      grid={3}
                      shape="round"
                      color="var(--text-primary)"
                      glow
                      glowColor="#00D4C8"
                      showTimer
                    />
                  </div>
                  {grading && (
                    <>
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
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
