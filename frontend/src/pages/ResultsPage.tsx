import { ReportHeader, PairFindings } from '../components/ResearchReport';
import ContextMeter from '../components/ContextMeter';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  Download,
  Eye,
  FlaskConical,
  History,
  Maximize2,
  PlusCircle,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import type { ScanRecord } from '../types';

export function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { getScanById, addScanRecord, backendOnline } = useApp();
  const { resolvedTheme } = useTheme();

  const [scan, setScan] = useState<ScanRecord | null>(
    (id ? getScanById(id) : undefined) || null
  );
  const [viewMode, setViewMode] = useState<'overlay' | 'original' | 'compare'>(
    'overlay'
  );
  const [sliderPct, setSliderPct] = useState(50);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.65);
  const [zoom, setZoom] = useState(1);
  const [selectedClass, setSelectedClass] = useState<string>('');


  const lightboxRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!id) return;
    const local = getScanById(id);
    if (local?.image_url) {
      setScan(local);
      if (local.predictions.length > 0) {
        setSelectedClass(previous => local.predictions.some(p => p.code === previous) ? previous : (local.predictions.find(p => p.flagged) ?? local.predictions[0]).code);
      }
      return;
    }
    if (backendOnline) {
      let active = true;
      api
        .getScan(id)
        .then((res) => {
          if (!active) return;
          setScan(res);
          addScanRecord(res);
          if (res.predictions.length > 0) {
            setSelectedClass((res.predictions.find(p => p.flagged) ?? res.predictions[0]).code);
          }
        })
        .catch(() => {
          if (active) setScan(null);
        });
      return () => { active = false; };
    }
  }, [id, getScanById, backendOnline, addScanRecord]);

  if (!scan || scan.id !== id) {
    return (
      <div className="surface-card p-8 text-center text-sm text-[var(--text-secondary)]">
        Scan record not found.
      </div>
    );
  }

  const target = scan.predictions.find(p => p.code === selectedClass);
  const activeMap = target?.heatmap_url || scan.heatmap_url;
  const hasHeatmap = Boolean(activeMap);

  const accent = resolvedTheme === 'dark' ? '#30d1b2' : '#007462';
  const neutral = resolvedTheme === 'dark' ? ['#6b7b90', '#55647a', '#3f4c5e'] : ['#64748b', '#94a3b8', '#cbd5e1'];
  const reportContextItems = [
    { label: 'Fundus image', tokens: scan.right_quality_metrics ? 57600 : 43200, color: accent },
    { label: 'Quality metrics', tokens: 24800, color: neutral[0] },
    {
      label: 'Model outputs',
      tokens: scan.predictions.length
        ? scan.predictions.length * 2700
        : scan.dr_grade
          ? 10800
          : 5400,
      color: neutral[1],
    },
    { label: 'Report template', tokens: 3120, color: neutral[2] },
  ];

  const handleDownloadHeatmap = () => {
    if (!activeMap) return;
    const a = document.createElement('a');
    a.href = activeMap;
    a.download = `${scan.id}_heatmap_${selectedClass || 'DR'}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <ReportHeader key={scan.id} scan={scan} />
      {scan.is_demo && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-accent)] bg-[#00D4C8]/10 px-4 py-3 text-xs text-[#00D4C8]">
          <FlaskConical className="h-4 w-4 shrink-0" />
          <span>
            <strong>Demonstration Fixture (Simulated):</strong> These scores and
            overlays are bundled sample fixtures for interface demonstration, not
            real clinical inference.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT PANEL: Image & Explainability Heatmap */}
        <div className="surface-card flex flex-col gap-4 p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('original')}
                className={`rounded-lg px-2.5 py-1.5 font-medium ${
                  viewMode === 'original'
                    ? 'bg-[#00D4C8]/18 text-[#00D4C8]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {scan.right_quality_metrics ? 'Paired preview' : 'Original'}
              </button>
              <button
                type="button"
                disabled={!hasHeatmap}
                onClick={() => setViewMode('overlay')}
                className={`rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-40 ${
                  viewMode === 'overlay'
                    ? 'bg-[#00D4C8]/18 text-[#00D4C8]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Heatmap
              </button>
              <button
                type="button"
                disabled={!hasHeatmap}
                onClick={() => setViewMode('compare')}
                className={`rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-40 ${
                  viewMode === 'compare'
                    ? 'bg-[#00D4C8]/18 text-[#00D4C8]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Compare Slider
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                aria-label="Zoom out"
                className="rounded-lg border border-[var(--border-subtle)] p-1.5"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="font-mono-tech min-w-[42px] text-center text-xs">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                aria-label="Zoom in"
                className="rounded-lg border border-[var(--border-subtle)] p-1.5"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => lightboxRef.current?.showModal()}
                aria-label="Fullscreen viewer"
                className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[var(--border-accent)]"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Image Viewport */}
          <div className="relative flex h-[380px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#05080f]">
            <div
              className="relative h-full w-full transition-transform duration-100"
              style={{ transform: `scale(${zoom})` }}
            >
              <img
                src={scan.image_url}
                alt="Original retinal photograph"
                className="h-full w-full object-contain"
              />
              {hasHeatmap && activeMap && viewMode === 'overlay' && (
                <img
                  src={activeMap}
                  alt="AI attribution heatmap overlay"
                  style={{ opacity: heatmapOpacity }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-screen"
                />
              )}
              {hasHeatmap && activeMap && viewMode === 'compare' && (
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                >
                  <img
                    src={activeMap}
                    alt="Heatmap comparison layer"
                    style={{ opacity: heatmapOpacity }}
                    className="h-full w-full object-contain mix-blend-screen"
                  />
                </div>
              )}
            </div>
            {viewMode === 'compare' && hasHeatmap && (
              <div
                className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-[#00D4C8]"
                style={{ left: `${sliderPct}%` }}
              />
            )}
          </div>

          {/* Controls */}
          {hasHeatmap ? (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 text-xs">
              {viewMode === 'compare' && (
                <label className="flex items-center justify-between gap-4">
                  <span className="text-[var(--text-secondary)]">Comparison Split</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPct}
                    onChange={(e) => setSliderPct(Number(e.target.value))}
                    className="w-44"
                  />
                </label>
              )}

              <label className="flex items-center justify-between gap-4">
                <span className="text-[var(--text-secondary)]">
                  Heatmap Opacity ({Math.round(heatmapOpacity * 100)}%)
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={heatmapOpacity}
                  onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
                  className="w-44"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {scan.predictions.length > 0 && (
                  <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <span>Condition</span>
                    <select
                      value={selectedClass}
                      onChange={(e) => { setSelectedClass(e.target.value); if (viewMode === "original") setViewMode("overlay"); }}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
                    >
                      {scan.predictions.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.code} — {p.class_name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                  <button
                    type="button"
                    onClick={handleDownloadHeatmap}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:border-[var(--border-accent)]"
                  >
                    <Download className="h-3.5 w-3.5" /> Export Heatmap
                  </button>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {scan.is_demo ? 'Simulated illustration.' : scan.dr_grade || target?.heatmap_url ? (
                  <>
                    <strong className="text-sm text-[var(--text-primary)]">{target?.class_name ?? 'Diabetic retinopathy grade'}</strong>
                    {target && <span className="mt-2 block text-xs">{target.description}</span>}
                    <span className="my-2 block h-1.5 rounded-full" style={{ background: scan.map_method === 'odir_cam'
                      ? 'linear-gradient(90deg,#111827,#db4019,#ffe348)'
                      : 'linear-gradient(90deg,#00c8ff,#111827,#ff4612,#ffe348)' }} />
                    {scan.map_method === 'odir_cam'
                      ? 'Yellow marks the strongest positive response. Each eye has 12 × 12 measured values, smoothed for display. A bright area can appear even below the cutoff. Covering an area can introduce artifacts.'
                      : scan.map_method === 'aptos_cam'
                        ? 'Five models contribute 12 × 12 values each. Warm areas push the grade score up. Blue areas push it down.'
                        : scan.map_method === 'patch_occlusion'
                          ? 'Each eye was tested at 14 × 14 patch locations. Hiding warm regions lowered the score. Hiding blue regions raised it.'
                          : 'Hiding amber regions lowered the score. Hiding blue regions raised it.'}
                    {scan.right_quality_metrics && ' Left photo first, right photo second.'} Colors are relative within one map and cannot establish lesion locations.
                  </>
                ) : 'Attribution is approximate and does not locate lesions.'}
              </p>
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs text-[var(--text-secondary)]">
              {scan.right_quality_metrics ? 'Combined preview: left eye on the left, right eye on the right. Scores apply to the pair.' : scan.dr_grade ? 'This ensemble outputs a grade only. It does not locate lesions.' : 'No attribution heatmap is available for this scan.'}
            </p>
          )}
        </div>

        {/* RIGHT PANEL: Findings, Scores, Metadata, Actions */}
        <div className="space-y-5 lg:col-span-6">
          <div className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono-tech text-xs text-[var(--text-secondary)]">
                  SCAN ID: {scan.id}
                </p>
                <h2 className="font-display mt-1 text-xl font-bold">
                  {scan.image_name}
                </h2>
              </div>
              <span
                className={`rounded-full px-3 py-1 font-mono-tech text-xs font-semibold ${
                  scan.analysis_status === 'flagged_for_review'
                    ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                    : scan.analysis_status === 'recapture_required'
                      ? 'bg-[#EF4444]/15 text-[#EF4444]'
                      : 'bg-[#00D4C8]/15 text-[#00D4C8]'
                }`}
              >
                {scan.analysis_status.replace(/_/g, ' ').toUpperCase()}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {scan.summary_statement}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs sm:grid-cols-3">
              <div>
                <span className="text-[var(--text-secondary)]">Image Quality</span>
                <p className="font-mono-tech mt-0.5 font-semibold uppercase">
                  {scan.quality_status}
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Model Version</span>
                <p className="font-mono-tech mt-0.5 font-semibold">
                  {scan.model_name}
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Processing Time</span>
                <p className="font-mono-tech mt-0.5 font-semibold">
                  {scan.processing_time_ms} ms
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <ContextMeter
              title="Report context window"
              limit={128000}
              segments={48}
              defaultOpen
              showRemaining
              surfaceColor="var(--bg-card)"
              color="var(--text-primary)"
              duration={360}
              width={320}
              radius={16}
              style={{ width: '100%' }}
              items={reportContextItems}
            />
            <p className="px-2 text-[11px] text-[var(--text-secondary)]">
              Illustrative context budget breakdown for composing this research
              report. Hover a category to isolate its share.
            </p>
          </div>

          {scan.analysis_status === 'model_unavailable' && (
            <section className="surface-card p-5">
              <h3 className="font-semibold">Image quality report</h3>
              <p className="mt-2 text-sm">
                {scan.quality_metrics.width} x {scan.quality_metrics.height} px
                {' / '}{scan.quality_metrics.format}
              </p>
              <p className="mt-2 text-sm">
                Sharpness score {scan.quality_metrics.blur_score.toFixed(1)}
                {' / '}Mean brightness {scan.quality_metrics.brightness_mean.toFixed(1)}
              </p>
              {scan.quality_metrics.recommendations.map((item, i) => (
                <p key={i} className="mt-2 text-sm">{item}</p>
              ))}
              <p className="mt-2 text-xs">These checks describe the photograph only. No disease prediction was made.</p>
            </section>
          )}

          {scan.right_quality_metrics ? <PairFindings scan={scan} /> : scan.dr_grade ? (
            <section className="surface-card space-y-3 p-5">
              <h3 className="text-sm font-semibold">Diabetic retinopathy · Research output</h3>
              <p className="font-display text-2xl font-semibold">
                Model grade {scan.dr_grade.grade} of 4
              </p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt>Mean model score</dt><dd>{scan.dr_grade.raw_score.toFixed(3)}</dd></div>
                <div><dt>Standard deviation</dt><dd>{scan.dr_grade.fold_spread.toFixed(3)}</dd></div>
              </dl>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Five models scored the photo. Their mean determines the grade. The standard deviation
                measures disagreement, not diagnostic confidence. Even grade 0 cannot rule out disease.
                The ensemble can underestimate severity on unfamiliar cameras and images.
              </p>
              <a className="text-xs underline" href="https://huggingface.co/senanurcetin/aptos-retinopathy-grader" target="_blank" rel="noreferrer">
                APTOS model source and limitations
              </a>
            </section>
          ) : (
          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold">
              Multi-Label Model Scores &amp; Decision Thresholds
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Scores represent uncalibrated model outputs relative to configured
              screening thresholds, not confirmed disease probabilities.
            </p>

            {scan.predictions.length === 0 ? (
              <div className="mt-4 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-xs text-[#EF4444]">
                Image quality insufficient for reliable analysis or model
                unavailable. No findings generated.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {scan.predictions.map((pred) => {
                  const pct = Math.round(pred.model_score * 100);
                  const threshPct = Math.round(pred.threshold * 100);
                  return (
                    <details
                      key={pred.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 [&_summary::-webkit-details-marker]:hidden"
                    >
                      <summary className="cursor-pointer list-none">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tech rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-semibold">
                              {pred.code}
                            </span>
                            <span className="text-sm font-medium">
                              {pred.class_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono-tech text-xs font-semibold ${
                                pred.flagged ? 'text-[#F59E0B]' : 'text-[#00D4C8]'
                              }`}
                            >
                              {pred.model_score.toFixed(2)} / thr {pred.threshold.toFixed(2)}
                            </span>
                            <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
                          </div>
                        </div>
                        <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-primary)]">
                          <div
                            className={`h-full rounded-full ${
                              pred.flagged ? 'bg-[#F59E0B]' : 'bg-[#00D4C8]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                          <div
                            className="absolute bottom-0 top-0 w-0.5 bg-[#F8FAFC]"
                            style={{ left: `${threshPct}%` }}
                            title={`Threshold ${pred.threshold}`}
                          />
                        </div>
                      </summary>
                      <div className="mt-3 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-secondary)]">
                        <p className="font-medium text-[var(--text-primary)]">
                          {pred.interpretation}
                        </p>
                        <p className="mt-1">{pred.description}</p>
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
          </div>

          )}

          {/* Persistent Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/8 p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>
              <strong>Research &amp; Screening-Support Disclaimer:</strong> These
              outputs are for research and screening support only and require
              review by a qualified eye-care professional. RetinaScan AI does not
              diagnose disease or confirm that any individual is disease-free.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <Link
              to="/dashboard/new-scan"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-semibold hover:border-[var(--border-accent)]"
            >
              <PlusCircle className="h-4 w-4" />
              New Scan
            </Link>
            <Link
              to="/dashboard/history"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-semibold hover:border-[var(--border-accent)]"
            >
              <History className="h-4 w-4" />
              View History
            </Link>
          </div>
        </div>
      </div>

      {/* Native <dialog> Fullscreen Lightbox */}
      <dialog ref={lightboxRef} aria-labelledby="lightbox-title" closedby="any">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#00D4C8]" />
            <h1 id="lightbox-title" className="text-sm font-semibold">
              {scan.image_name} — Fullscreen Inspection
            </h1>
          </div>
          <button
            type="button"
            onClick={() => lightboxRef.current?.close()}
            aria-label="Close fullscreen viewer"
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative flex h-[70vh] w-[85vw] max-w-[680px] items-center justify-center bg-[#05080f] p-4">
          <img
            src={scan.image_url}
            alt="Fullscreen retinal scan"
            className="max-h-full max-w-full object-contain"
          />
          {hasHeatmap && activeMap && viewMode !== 'original' && (
            <img
              src={activeMap}
              alt="Fullscreen attribution overlay"
              style={{ opacity: heatmapOpacity }}
              className="pointer-events-none absolute inset-4 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] object-contain mix-blend-screen"
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
