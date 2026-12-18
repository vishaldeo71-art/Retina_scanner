import { Link } from 'react-router-dom';
import { ExternalLink, FileDown, FileText } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';

export function ReportsPage() {
  const { scans, backendOnline } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Screening Reports</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Download PDF research-support reports generated from your analyses.
        </p>
      </div>

      {scans.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-[var(--text-secondary)]">
          No reports available yet. Run a scan to generate a PDF report.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {scans.map((scan) => (
            <div
              key={scan.id}
              className="surface-card flex items-center justify-between gap-4 p-5"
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
                    {scan.id} · {new Date(scan.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={`/dashboard/results/${scan.id}`}
                  className="rounded-xl border border-[var(--border-subtle)] p-2 hover:border-[var(--border-accent)]"
                  title="Open Scan Results"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (backendOnline && !scan.is_demo) {
                      window.open(
                        api.getReportUrl(scan.id),
                        '_blank',
                        'noopener,noreferrer'
                      );
                    } else {
                      window.print();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00D4C8] px-3 py-2 text-xs font-semibold text-[#060B14]"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
