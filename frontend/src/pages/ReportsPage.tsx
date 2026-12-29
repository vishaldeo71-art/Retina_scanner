import { PageHead } from '../layouts/DashboardLayout';
import { Link } from 'react-router-dom';
import {
  ChartColumn,
  Cpu,
  ClipboardCheck,
  ExternalLink,
  FileDown,
  FileText,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';

export function ReportsPage() {
  const { scans, backendOnline } = useApp();

  return (
    <div className="space-y-6">
      <PageHead
        tag="Reporting center"
        title="Reports that support action"
        description="Explore screening activity, model details and individual scan reports."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {(
          [
            [
              ChartColumn,
              'Screening summary',
              'Scan activity',
              'Explore daily volume and patterns across findings.',
              'analytics',
              'View analytics',
              '#5596ff',
            ],
            [
              Cpu,
              'Model comparison',
              'Model performance',
              'Review available model metrics and limitations.',
              'model-performance',
              'View models',
              '#25c6a7',
            ],
            [
              ClipboardCheck,
              'Quality audit',
              'Rejected scans',
              'Find images that did not pass quality checks.',
              'history?filter=rejected',
              'View scans',
              '#f7af4a',
            ],
          ] as const
        ).map(([Icon, tag, title, copy, path, action, color]) => (
          <section
            key={tag}
            className="surface-card flex flex-col items-start gap-4 p-5"
            style={{
              backgroundImage:
                'linear-gradient(140deg,' + color + '13,transparent 65%)',
            }}
          >
            <span className="tile" style={{ color }}>
              <Icon size={19} />
            </span>
            <div className="eyebrow" style={{ color }}>
              {tag}
            </div>
            <h2>{title}</h2>
            <p className="grow">{copy}</p>
            <Link className="secondary w-full" to={'/dashboard/' + path}>
              {action}
            </Link>
          </section>
        ))}
      </div>
      <section className="surface-card">
        <h2 className="p-5">Scan reports</h2>
        {scans.length === 0 ? (
          <div className="surface-card p-10 text-center text-sm text-[var(--text-secondary)]">
            No reports available yet. Run a scan to generate a report.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {scans.map((scan) => (
              <div
                key={scan.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4F8CFF]/15 text-[#4F8CFF]">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {scan.image_name}
                    </p>
                    <p className="font-mono-tech text-xs text-[var(--text-secondary)]">
                      {scan.id} ·{' '}
                      {new Date(scan.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/dashboard/results/${scan.id}`}
                    className="rounded-xl border border-[var(--border-subtle)] p-2 hover:border-[var(--border-accent)]"
                    title="Read report"
                  >
                    <ExternalLink className="mr-1 inline h-4 w-4" /> Read report
                  </Link>
                  <button
                    disabled={!backendOnline || scan.is_demo}
                    type="button"
                    onClick={() => void api.downloadReport(scan.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl disabled:opacity-40 bg-[#00D4C8] px-3 py-2 text-xs font-semibold text-[#060B14]"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
