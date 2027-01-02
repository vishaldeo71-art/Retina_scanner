import { useState } from 'react';
import { PageHead } from '../layouts/DashboardLayout';
import { Link } from 'react-router-dom';
import {
  Search,
  ExternalLink,
  FileDown,
  FileText,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';

export function ReportsPage() {
  const { scans, backendOnline } = useApp();
  const [query,setQuery] = useState('');
  const [review,setReview] = useState(false);
  const reports = scans.filter(scan => (!review || scan.analysis_status === 'flagged_for_review') &&
    [scan.image_name, scan.model_name, scan.id, ...scan.predictions.filter(p=>p.flagged).map(p=>p.class_name)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      <PageHead
        tag="Reporting center"
        title="Scan reports"
        description="Read a report, inspect a heatmap or download a PDF."
      />
      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap gap-3 items-center justify-between p-5">
          <label className="report-search"><Search size={16}/><input type="search" aria-label="Search reports" placeholder="Search files, models or findings" value={query} onChange={e=>setQuery(e.target.value)} /></label>
          <div className="segments">
            <button aria-pressed={!review} onClick={()=>setReview(false)}>All reports · {scans.length}</button>
            <button aria-pressed={review} onClick={()=>setReview(true)}>Flagged · {scans.filter(s=>s.analysis_status==='flagged_for_review').length}</button>
          </div>
        </div>
        {scans.length>0 && !reports.length && <p className="p-8 text-center">No matching reports. <button className="underline" onClick={()=>{setQuery('');setReview(false)}}>Clear filters</button></p>}
        {scans.length === 0 ? (
          <div className="surface-card p-10 text-center text-sm text-[var(--text-secondary)]">
            No reports available yet. Run a scan to generate a report.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {reports.map((scan) => (
              <div
                key={scan.id}
                className="report-row flex flex-wrap items-center justify-between gap-4 p-5"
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
                      {scan.analysis_status === 'flagged_for_review' ? 'Flagged for review' : scan.model_name} ·{' '}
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
