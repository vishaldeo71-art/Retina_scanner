import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { DEMO_ANALYTICS } from '../data/demoFixtures';
import type { AnalyticsResponse } from '../types';

const QUALITY_COLORS = ['#00D4C8', '#F59E0B', '#EF4444'];

export function OverviewPage() {
  const { mode, backendOnline, scans } = useApp();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(mode === 'demo' ? DEMO_ANALYTICS : null);

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (mode === 'real' && !backendOnline) return;
    setFailed(false);
    let active = true;
    const load = async () => {
      if (mode === 'demo') {
        setAnalytics({
          ...DEMO_ANALYTICS,
          recent_scans: scans.slice(0, 5),
        });
        return;
      }
      try {
        const res = await api.getAnalytics();
        if (active) setAnalytics(res);
      } catch {
        if (active) setFailed(true);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [mode, backendOnline, scans]);

  if (!analytics) return (
    <div className="surface-card p-6" role="status">
      {!backendOnline || failed
        ? 'Your account data is unavailable. Retry later or select Demo to explore sample scans.'
        : 'Loading account data…'}
    </div>
  );

  const cards = [
    {
      label: 'Total Scans',
      value: analytics.total_scans,
      icon: Activity,
      accent: 'text-[#4F8CFF]',
    },
    {
      label: 'Completed Analyses',
      value: analytics.completed_analyses,
      icon: CheckCircle2,
      accent: 'text-[#00D4C8]',
    },
    {
      label: 'Flagged for Review',
      value: analytics.flagged_for_review,
      icon: AlertTriangle,
      accent: 'text-[#F59E0B]',
    },
    {
      label: 'Recapture Required',
      value: analytics.recapture_required,
      icon: RefreshCw,
      accent: 'text-[#EF4444]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            {analytics.is_demo
              ? 'Demonstration Fixture Metrics (Simulated)'
              : 'Stored Screening Metrics'}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold">
            Clinical Research Overview
          </h2>
        </div>

        <Link
          to="/dashboard/new-scan"
          className="inline-flex items-center gap-2 rounded-2xl bg-[#00D4C8] px-5 py-2.5 text-sm font-semibold text-[#060B14] transition-opacity hover:opacity-90"
        >
          <PlusCircle className="h-4 w-4" />
          New Scan
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <p className="font-mono-tech mt-3 text-3xl font-bold">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Scan Activity Over Time</h3>
            {analytics.is_demo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#00D4C8]/12 px-2.5 py-0.5 font-mono-tech text-[10px] text-[#00D4C8]">
                <FlaskConical className="h-3 w-3" /> DEMO
              </span>
            )}
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.activity_over_time}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111C2E',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="scans"
                  stroke="#00D4C8"
                  fill="#00D4C8"
                  fillOpacity={0.18}
                  name="Total Scans"
                />
                <Area
                  type="monotone"
                  dataKey="flagged"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.14}
                  name="Flagged"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5 lg:col-span-5">
          <h3 className="mb-4 text-sm font-semibold">Image Quality Distribution</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.quality_distribution}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {analytics.quality_distribution.map((entry, idx) => (
                    <Cell
                      key={entry.status}
                      fill={QUALITY_COLORS[idx % QUALITY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111C2E',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Findings Distribution + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card p-5 lg:col-span-5">
          <h3 className="mb-4 text-sm font-semibold">
            Distribution of Flagged Model Findings
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.findings_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111C2E',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="count" fill="#4F8CFF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent Screening Activity</h3>
            <Link
              to="/dashboard/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#00D4C8] hover:underline"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {analytics.recent_scans.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
              No screening records yet. Start a New Scan to analyze an image.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {analytics.recent_scans.map((scan) => (
                <div
                  key={scan.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{scan.image_name}</p>
                    <p className="font-mono-tech text-xs text-[var(--text-secondary)]">
                      {scan.id} · {new Date(scan.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] ${
                        scan.analysis_status === 'flagged_for_review'
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          : scan.analysis_status === 'recapture_required'
                            ? 'bg-[#EF4444]/15 text-[#EF4444]'
                            : 'bg-[#00D4C8]/15 text-[#00D4C8]'
                      }`}
                    >
                      {scan.analysis_status.replace(/_/g, ' ')}
                    </span>
                    <Link
                      to={`/dashboard/results/${scan.id}`}
                      className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium hover:border-[var(--border-accent)]"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
