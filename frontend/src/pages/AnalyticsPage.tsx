import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CalendarDays, TrendingUp } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { DEMO_ANALYTICS } from '../data/demoFixtures';
import ActivityRibbon from '../components/ActivityRibbon';
import CountUp from '../components/CountUp';
import SpotlightCard from '../components/SpotlightCard';
import { ChartTooltip } from '../components/charts/ChartTooltip';
import { chartAxis, chartGrid } from '../components/charts/chartTheme';
import type { AnalyticsResponse } from '../types';

const BAR_COLORS = ['#00d4c8', '#4f8cff', '#f59e0b', '#a78bfa', '#fb7185', '#34d399'];

export function AnalyticsPage() {
  const { mode, backendOnline } = useApp();
  const { resolvedTheme } = useTheme();
  const [data, setData] = useState<AnalyticsResponse | null>(mode === 'demo' ? DEMO_ANALYTICS : null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (mode === 'real' && !backendOnline) return;
    setFailed(false);
    if (mode === 'demo') {
      setData(DEMO_ANALYTICS);
      return;
    }
    api
      .getAnalytics()
      .then(setData)
      .catch(() => setFailed(true));
  }, [mode, backendOnline]);

  const spotlightProps = {
    theme: resolvedTheme,
    spotlightColor: resolvedTheme === 'dark' ? '#00d4c8' : '#007462',
    intensity: 0.18,
    spotlightSize: 280,
    className: 'surface-card p-5',
    style: { '--spotlight-card-surface': 'var(--bg-card)', padding: '1.25rem', borderRadius: '16px' } as React.CSSProperties,
  };

  const totals = useMemo(() => {
    if (!data) return { scans: 0, flagged: 0, rate: 0, days: 0 };
    const scans = data.activity_over_time.reduce((sum, row) => sum + row.scans, 0);
    const flagged = data.activity_over_time.reduce((sum, row) => sum + row.flagged, 0);
    return {
      scans,
      flagged,
      rate: scans ? (flagged / scans) * 100 : 0,
      days: data.activity_over_time.length,
    };
  }, [data]);

  if (!data) return (
    <div className="surface-card p-6" role="status">
      {!backendOnline || failed
        ? 'Your account data is unavailable. Retry later or select Demo to explore sample scans.'
        : 'Loading account data…'}
    </div>
  );

  const ribbonData = data.activity_over_time.map((row) => ({
    label: row.date,
    value: row.scans,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
          {data.is_demo ? 'Demonstration Fixture Analytics' : 'Live Stored Analytics'}
        </p>
        <h2 className="font-display mt-1 text-2xl font-bold">
          Screening Volume &amp; Pattern Breakdown
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SpotlightCard {...spotlightProps}>
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Total screenings</span>
            <Activity size={16} className="text-[var(--jade)]" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold">
            <CountUp to={totals.scans} duration={1.4} separator="," />
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Across recorded activity</p>
        </SpotlightCard>

        <SpotlightCard {...spotlightProps}>
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Flagged for review</span>
            <AlertTriangle size={16} className="text-[#f59e0b]" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold">
            <CountUp to={totals.flagged} duration={1.4} separator="," />
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Scores above threshold</p>
        </SpotlightCard>

        <SpotlightCard {...spotlightProps}>
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Flag rate</span>
            <TrendingUp size={16} className="text-[var(--blue)]" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold">
            <CountUp to={totals.rate} decimals={1} suffix="%" duration={1.4} />
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Flagged / total screenings</p>
        </SpotlightCard>

        <SpotlightCard {...spotlightProps}>
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Active days</span>
            <CalendarDays size={16} className="text-[var(--jade)]" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold">
            <CountUp to={totals.days} duration={1.4} />
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Days with recorded scans</p>
        </SpotlightCard>
      </div>

      <SpotlightCard {...spotlightProps}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Screening Activity Trend</h3>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Scrub or use arrow keys to read each day
          </p>
        </div>
        <ActivityRibbon
          data={ribbonData}
          label="Daily screening volume"
          unit="scans"
          color={resolvedTheme === 'dark' ? '#30d1b2' : '#007462'}
          width="100%"
          height={120}
        />
      </SpotlightCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SpotlightCard {...spotlightProps}>
          <h3 className="mb-4 text-sm font-semibold">Daily Screening Volume</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.activity_over_time} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="analytics-scans" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00d4c8" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#00d4c8" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="analytics-flagged" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.55} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...chartGrid} />
                <XAxis dataKey="date" {...chartAxis} />
                <YAxis allowDecimals={false} {...chartAxis} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--bg-elevated)', opacity: 0.6 }} />
                <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-secondary)' }} />
                <Area
                  type="monotone"
                  dataKey="scans"
                  name="Total scans"
                  stroke={resolvedTheme === 'dark' ? '#00d4c8' : '#007462'}
                  strokeWidth={2.5}
                  fill="url(#analytics-scans)"
                  activeDot={{ r: 5 }}
                />
                <Bar
                  dataKey="flagged"
                  name="Flagged"
                  fill="url(#analytics-flagged)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={22}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>

        <SpotlightCard {...spotlightProps}>
          <h3 className="mb-4 text-sm font-semibold">Findings Frequency by Label</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.findings_distribution}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 8, bottom: 0 }}
                barCategoryGap="28%"
              >
                <CartesianGrid {...chartGrid} />
                <XAxis type="number" allowDecimals={false} {...chartAxis} />
                <YAxis dataKey="name" type="category" width={110} {...chartAxis} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--bg-elevated)', opacity: 0.6 }} />
                <Bar dataKey="count" name="Findings" radius={[0, 6, 6, 0]} maxBarSize={18}>
                  {data.findings_distribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
