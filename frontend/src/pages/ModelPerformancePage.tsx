import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cpu, FlaskConical, Info } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { ChartTooltip } from '../components/charts/ChartTooltip';
import { chartAxis, chartGrid } from '../components/charts/chartTheme';
import { api } from '../services/api';
import { DEMO_MODEL_METRICS } from '../data/demoFixtures';
import type { ModelMetricsResponse } from '../types';

function PairedComparison() {
  const { backendOnline, modelStatus } = useApp();
  const experiment = backendOnline ? modelStatus.retfound_paired : undefined;
  const evaluation = experiment?.ready ? experiment.evaluation : undefined;
  return <section className="surface-card p-6 text-left">
    <div className="eyebrow">Paired-eye research</div>
    <h2 className="my-2">RETFound-DINOv3 {evaluation?.odir ? "vs ODIR-5K" : "research results"}</h2>
    <p>{experiment?.message ?? (backendOnline?'Experimental model unavailable on this server.':'Waiting for model status.')}</p>
    {evaluation && <>
      <p className="my-3">Held-out pairs · {evaluation.pairs} · {experiment?.version}</p>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr>{['Condition','Model','AUROC','Average precision','Sensitivity','Specificity'].map(k=><th className="p-2" key={k}>{k}</th>)}</tr></thead>
        <tbody>{Object.keys(evaluation.retfound).map(code=>(['odir','retfound'] as const).filter(model => evaluation[model]).map(model=>{
          const row=evaluation[model]![code];
          return <tr key={code+model}><td>{code}</td><td>{model==='odir'?'ODIR':'RETFound-DINOv3'}</td>{[row.auroc,row.ap,row.sensitivity,row.specificity].map((value,i)=><td key={i} className="p-2">{value.toFixed(3)}</td>)}</tr>
        }))}</tbody>
      </table></div>
    </>}
  </section>
}

export function ModelPerformancePage() {
  const { mode, backendOnline } = useApp();
  const { resolvedTheme } = useTheme();
  const [metrics, setMetrics] = useState<ModelMetricsResponse | null>(null);
  const [selectedModelIdx, setSelectedModelIdx] = useState(0);

  useEffect(() => {
    if (mode === 'demo' && !backendOnline) {
      setMetrics(DEMO_MODEL_METRICS);
      return;
    }
    api
      .getModelMetrics()
      .then((res) => {
        if (!res.evaluation_available && mode === 'demo') {
          setMetrics(DEMO_MODEL_METRICS);
        } else {
          setMetrics(res);
        }
      })
      .catch(() => {
        if (mode === 'demo') setMetrics(DEMO_MODEL_METRICS);
      });
  }, [mode, backendOnline]);

  if (mode === "real" && (!metrics || !metrics.evaluation_available)) return <PairedComparison/>;
  if (!metrics || !metrics.evaluation_available) {
    return (
      <div className="surface-card mx-auto max-w-3xl p-8 text-center">
        <Cpu className="mx-auto h-10 w-10 text-[#4F8CFF]" />
        <h2 className="font-display mt-4 text-xl font-bold">
          Evaluation Pending
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          No verified evaluation file (<code className="font-mono-tech">ml/evaluation/results.json</code>)
          was found for Real Inference Mode. Run <code className="font-mono-tech">ml/evaluation/evaluate.py</code>{' '}
          against your held-out RFMiD validation/test split to populate real
          AUROC, Average Precision, and confusion matrices, or switch to{' '}
          <strong>Demo</strong> mode in the top bar to inspect sample benchmark
          visualizations.
        </p>
      </div>
    );
  }

  const activeModel = metrics.models[selectedModelIdx] || metrics.models[0];

  return (
    <div className="space-y-6">
      {mode === "real" && <PairedComparison/>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            {metrics.dataset_name} · {metrics.split_evaluated}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold">
            Model Performance &amp; Track Comparison
          </h2>
        </div>

        {metrics.is_demo_fixture && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-accent)] bg-[#00D4C8]/12 px-3 py-1 font-mono-tech text-xs text-[#00D4C8]">
            <FlaskConical className="h-3.5 w-3.5" />
            Demonstration Benchmark Fixture
          </span>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 text-xs text-[var(--text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F8CFF]" />
        <span>{metrics.note}</span>
      </div>

      {/* Model Comparison Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {metrics.models.map((m, idx) => (
          <button
            key={m.model_name}
            type="button"
            onClick={() => setSelectedModelIdx(idx)}
            className={`surface-card p-5 text-left transition-colors ${
              idx === selectedModelIdx ? 'border-[var(--border-accent)]' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">{m.model_name}</h3>
              <span className="font-mono-tech text-xs text-[#00D4C8]">
                {m.version}
              </span>
            </div>
            <p className="font-mono-tech mt-1 text-[11px] text-[var(--text-secondary)]">
              Checkpoint: {m.checkpoint_path}
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-[var(--text-secondary)]">Macro AUROC</span>
                <p className="font-mono-tech font-bold">
                  {m.macro_auroc?.toFixed(3) ?? 'N/A'}
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Macro AP</span>
                <p className="font-mono-tech font-bold">
                  {m.macro_ap?.toFixed(3) ?? 'N/A'}
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Params</span>
                <p className="font-mono-tech font-bold">{m.parameter_count}</p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Latency</span>
                <p className="font-mono-tech font-bold">
                  {m.inference_latency_ms} ms
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Curves */}
      {activeModel && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="surface-card p-5">
            <h3 className="mb-3 text-sm font-semibold">
              Training &amp; Validation Loss
            </h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeModel.training_curves} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid {...chartGrid} />
                  <XAxis dataKey="epoch" {...chartAxis} />
                  <YAxis {...chartAxis} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-secondary)' }} />
                  <Line
                    type="monotone"
                    dataKey="train_loss"
                    stroke={resolvedTheme === 'dark' ? '#00d4c8' : '#007462'}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                    name="Train loss"
                  />
                  <Line
                    type="monotone"
                    dataKey="val_loss"
                    stroke={resolvedTheme === 'dark' ? '#4f8cff' : '#265fc3'}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                    name="Validation loss"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card p-5">
            <h3 className="mb-3 text-sm font-semibold">ROC Curve</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeModel.roc_curve} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid {...chartGrid} />
                  <XAxis dataKey="fpr" type="number" domain={[0, 1]} {...chartAxis} />
                  <YAxis domain={[0, 1]} {...chartAxis} />
                  <Tooltip content={<ChartTooltip />} />
                  <ReferenceLine
                    segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
                    stroke="var(--text-secondary)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="tpr"
                    name="True positive rate"
                    stroke={resolvedTheme === 'dark' ? '#00d4c8' : '#007462'}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card p-5">
            <h3 className="mb-3 text-sm font-semibold">Precision-Recall Curve</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeModel.pr_curve} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid {...chartGrid} />
                  <XAxis dataKey="recall" type="number" domain={[0, 1]} {...chartAxis} />
                  <YAxis domain={[0, 1]} {...chartAxis} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="precision"
                    name="Precision"
                    stroke={resolvedTheme === 'dark' ? '#4f8cff' : '#265fc3'}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Per-Class Table & Dataset Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card overflow-x-auto p-5 lg:col-span-8">
          <h3 className="mb-3 text-sm font-semibold">
            Per-Class Metrics &amp; Confusion Matrix Counts ({activeModel?.model_name})
          </h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2 pr-3">Class</th>
                <th className="py-2 pr-3">AUROC</th>
                <th className="py-2 pr-3">AP</th>
                <th className="py-2 pr-3">Prec</th>
                <th className="py-2 pr-3">Recall</th>
                <th className="py-2 pr-3">Spec</th>
                <th className="py-2 pr-3">F1</th>
                <th className="py-2">TP/FP/FN/TN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono-tech">
              {activeModel?.per_class.map((row) => (
                <tr key={row.class_name}>
                  <td className="py-2 pr-3 font-semibold">{row.class_name}</td>
                  <td className="py-2 pr-3">{row.auroc.toFixed(3)}</td>
                  <td className="py-2 pr-3">{row.average_precision.toFixed(3)}</td>
                  <td className="py-2 pr-3">{row.precision.toFixed(2)}</td>
                  <td className="py-2 pr-3">{row.recall.toFixed(2)}</td>
                  <td className="py-2 pr-3">{row.specificity.toFixed(2)}</td>
                  <td className="py-2 pr-3">{row.f1.toFixed(2)}</td>
                  <td className="py-2 text-[var(--text-secondary)]">
                    {row.tp}/{row.fp}/{row.fn}/{row.tn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="surface-card p-5 lg:col-span-4">
          <h3 className="mb-3 text-sm font-semibold">Dataset Label Distribution</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.dataset_distribution}>
                <CartesianGrid {...chartGrid} />
                <XAxis dataKey="label" {...chartAxis} />
                <YAxis {...chartAxis} />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="count"
                  name="Images"
                  fill={resolvedTheme === 'dark' ? '#00d4c8' : '#007462'}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
