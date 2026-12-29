import { PageHead } from '../layouts/DashboardLayout';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileDown,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import type { ScanRecord } from '../types';

const PAGE_SIZE = 6;

export function ScanHistoryPage() {
  const { scans, backendOnline, removeScanRecord } = useApp();
  const [search, setSearch] = useState('');
  const params = new URLSearchParams(window.location.search);
  const [findingFilter, setFindingFilter] = useState(
    params.get('filter') || 'ALL',
  );
  const [dateFilter, setDateFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<ScanRecord | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scans
      .filter((s) => {
        if (
          q &&
          !s.id.toLowerCase().includes(q) &&
          !s.image_name.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (dateFilter && !s.created_at.startsWith(dateFilter)) {
          return false;
        }
        if (findingFilter === 'review')
          return s.analysis_status === 'flagged_for_review';
        if (['passed', 'rejected'].includes(findingFilter))
          return s.quality_status === findingFilter;
        if (findingFilter !== 'ALL') {
          const hasFinding = s.predictions.some(
            (p) => p.flagged && p.code === findingFilter,
          );
          if (!hasFinding) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return sortOrder === 'newest' ? diff : -diff;
      });
  }, [scans, search, dateFilter, findingFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openDeleteConfirm = (scan: ScanRecord) => {
    setPendingDelete(scan);
    deleteDialogRef.current?.showModal();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    if (backendOnline && !pendingDelete.is_demo) {
      try {
        await api.deleteScan(pendingDelete.id);
      } catch {
        // Proceed with local state cleanup if already removed
      }
    }
    removeScanRecord(pendingDelete.id);
    setPendingDelete(null);
    deleteDialogRef.current?.close();
  };

  return (
    <div className="space-y-6">
      <PageHead
        tag="Scan library"
        title="My scans"
        description="Find a scan, review results, or download a report."
      />
      {/* Filters */}
      <div className="surface-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="search"
            autoFocus={params.has('search')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Scan ID or filename..."
            aria-label="Search scans"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#00D4C8]"
          />
        </div>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by date"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs outline-none focus:border-[#00D4C8]"
        />

        <select
          value={findingFilter}
          onChange={(e) => {
            setFindingFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by flagged finding"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs outline-none focus:border-[#00D4C8]"
        >
          <option value="ALL">All scans</option>
          <option value="review">Flagged for review</option>
          <option value="passed">Quality passed</option>
          <option value="rejected">Quality rejected</option>
          {Array.from(
            new Set(scans.flatMap((s) => s.predictions.map((p) => p.code))),
          ).map((c) => (
            <option key={c} value={c}>
              {c} flagged
            </option>
          ))}
        </select>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
          aria-label="Sort order"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs outline-none focus:border-[#00D4C8]"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {/* Table */}
      <div className="surface-card overflow-x-auto">
        <h3 className="p-5">
          {filtered.length} {filtered.length === 1 ? 'scan' : 'scans'}
        </h3>
        {currentItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
            No matching scan records found.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Scan</th>
                <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 font-medium">Quality</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Flagged Findings</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {currentItems.map((scan) => {
                const flagged = scan.predictions.filter((p) => p.flagged);
                return (
                  <tr
                    key={scan.id}
                    className="hover:bg-[var(--bg-secondary)]/40"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {scan.image_url && (
                          <img
                            src={scan.image_url}
                            alt={scan.image_name}
                            className="h-10 w-10 rounded-lg border border-[var(--border-subtle)] object-cover"
                          />
                        )}
                        <div>
                          <p className="font-medium">{scan.image_name}</p>
                          <p className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                            {scan.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-tech px-4 py-3 text-[var(--text-secondary)]">
                      {new Date(scan.created_at).toLocaleString()}
                    </td>
                    <td className="font-mono-tech px-4 py-3">
                      {scan.model_version}
                    </td>
                    <td className="px-4 py-3 uppercase">
                      {scan.quality_status}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-lg px-2 py-0.5 font-mono-tech text-[11px] ${
                          scan.analysis_status === 'flagged_for_review'
                            ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                            : scan.analysis_status === 'recapture_required'
                              ? 'bg-[#EF4444]/15 text-[#EF4444]'
                              : 'bg-[#00D4C8]/15 text-[#00D4C8]'
                        }`}
                      >
                        {scan.analysis_status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {flagged.length > 0
                        ? flagged.map((f) => f.code).join(', ')
                        : 'None above threshold'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/dashboard/results/${scan.id}`}
                          title="View Result"
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[var(--border-accent)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          title="Download Report"
                          onClick={() => {
                            if (backendOnline && !scan.is_demo) {
                              void api.downloadReport(scan.id);
                            } else {
                              window.print();
                            }
                          }}
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[var(--border-accent)]"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Scan"
                          onClick={() => openDeleteConfirm(scan)}
                          className="rounded-lg border border-[#EF4444]/30 p-1.5 text-[#EF4444] hover:bg-[#EF4444]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>
          Showing {currentItems.length} of {filtered.length}{' '}
          {filtered.length === 1 ? 'record' : 'records'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-[var(--border-subtle)] p-1.5 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono-tech">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-[var(--border-subtle)] p-1.5 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <dialog ref={deleteDialogRef} aria-labelledby="delete-dialog-title">
        <div className="p-6">
          <h1
            id="delete-dialog-title"
            className="font-display text-lg font-bold"
          >
            Delete scan record?
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            This will permanently remove{' '}
            <strong className="text-[var(--text-primary)]">
              {pendingDelete?.image_name}
            </strong>{' '}
            and any associated stored image, heatmap, and PDF report files.
          </p>
          <div className="mt-5 flex justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={() => deleteDialogRef.current?.close()}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white"
            >
              Delete Scan
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
