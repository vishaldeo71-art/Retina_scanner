import SpotlightCard from '../components/SpotlightCard';
import CountUp from '../components/CountUp';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,

  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import { PageHead } from '../layouts/DashboardLayout';
import { ChartTooltip } from '../components/charts/ChartTooltip';

function day(date: Date) {
  return new Date(+date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function shift(date: Date, n: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function OverviewPage() {
  const { mode, scans } = useApp();
  const { displayName, isGuestDemo } = useAuth();
  const now = new Date();
  const end =
    mode === 'demo' && scans.length
      ? new Date(Math.max(...scans.map((s) => Date.parse(s.created_at))))
      : now;
  const [days, setDays] = useState(30);
  const [start, from] = useState(day(shift(end, -29)));
  const [finish, to] = useState(day(end));
  const [filter, setFilter] = useState('');
  const [expanded, expand] = useState(false);
  const first = days ? day(shift(end, 1 - days)) : start;
  const last = days ? day(end) : finish;
  const rows = scans.filter((s) => {
    const date = day(new Date(s.created_at));
    return (
      date >= first && date <= last && (!filter || s.model_name === filter)
    );
  });
  const cards = [
    [Activity, 'Total scans', rows.length, 'In selected period', '#579bff'],
    [
      CheckCircle2,
      'Quality passed',
      rows.filter((s) => s.quality_status === 'passed').length,
      'Passed image checks',
      '#24c8ab',
    ],
    [
      AlertTriangle,
      'Flagged for review',
      rows.filter((s) => s.analysis_status === 'flagged_for_review').length,
      'For manual review',
      '#f9ae43',
    ],
    [
      RefreshCw,
      'Quality rejected',
      rows.filter((s) => s.quality_status === 'rejected').length,
      'Recapture required',
      '#fb757d',
    ],
  ] as const;
  const count =
    Math.max(0, (Date.parse(last) - Date.parse(first)) / 86400000 + 1) || 0;
  const step = Math.max(1, Math.ceil(count / 90));
  const data = Array.from({ length: Math.ceil(count / step) }, (_, i) => {
    const date = shift(new Date(first + 'T12:00:00'), i * step);
    const group = rows.filter(
      (s) =>
        day(new Date(s.created_at)) >= day(date) &&
        day(new Date(s.created_at)) < day(shift(date, step)),
    );
    return {
      date: date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      'Total scans': group.length,
      'Quality passed': group.filter((s) => s.quality_status === 'passed')
        .length,
    };
  });
  return (
    <div className="space-y-6">
      <PageHead
        tag={now.toLocaleDateString('en-US', { dateStyle: 'full' })}
        title={
          'Good ' +
          (now.getHours() < 12
            ? 'morning'
            : now.getHours() < 18
              ? 'afternoon'
              : 'evening') +
          ', ' +
          (isGuestDemo ? 'Researcher' : displayName)
        }
        description={
          mode === 'demo'
            ? 'Explore simulated scans. Date ranges end on ' + day(end) + '.'
            : 'Your screening activity across the latest 50 scans.'
        }
      />
      <div className="flex flex-wrap justify-between gap-2">
        <div className="segments">
          {[7, 30, 90, 0].map((n) => (
            <button
              key={n}
              aria-pressed={n === days}
              onClick={() => setDays(n)}
            >
              {n ? n + ' days' : 'Custom'}
            </button>
          ))}
        </div>
        <button className="secondary" onClick={() => expand(!expanded)}>
          <SlidersHorizontal size={15} />
          Filters{filter ? ' (1)' : ''}
        </button>
      </div>
      {(!days || expanded) && (
        <div className="flex flex-wrap gap-3 text-sm">
          {!days && (
            <>
              <input
                aria-label="From"
                type="date"
                max={finish}
                value={start}
                onChange={(e) => from(e.target.value)}
              />
              <input
                aria-label="To"
                type="date"
                min={start}
                value={finish}
                onChange={(e) => to(e.target.value)}
              />
            </>
          )}
          {expanded && (
            <select
              aria-label="Model"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All models</option>
              {Array.from(new Set(scans.map((s) => s.model_name))).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
        </div>
      )}
      <div className="metrics grid grid-cols-2 gap-3">
        {cards.map(([Icon, label, value, note, color]) => (
          <SpotlightCard key={label} className="surface-card kpi" spotlightColor="#42bda4" intensity={0.12} flare={false} grain={0} borderGlow={0.15}>
            <div className="flex justify-between">
              <span className="tile" style={{ color }}>
                <Icon size={19} />
              </span>
            </div>
            <p>{label}</p>
            <strong><CountUp to={value} duration={0.55} separator="," /></strong>
            <small>{note}</small>
          </SpotlightCard>
        ))}
      </div>
      <div className="activity grid gap-4">
        <section className="surface-card min-w-0 p-5">
          <h2>Scan activity</h2>
          <p className="my-4 text-xs">
            <span className="text-[#5596ff]">●</span> Total scans {' · '}
            <span className="text-[var(--text-secondary)]">●</span> Quality passed{' '}
            {step > 1 && ' • ' + step + ' day intervals'}
          </p>
          <ResponsiveContainer width="100%" height={190}>
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="overview-total" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5596ff" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#5596ff" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="overview-passed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--text-secondary)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--text-secondary)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis
                dataKey="date"
                minTickGap={34}
                tickLine={false}
                axisLine={false}
                stroke="var(--text-secondary)"
                fontSize={11}
              />
              <YAxis
                allowDecimals={false}
                width={25}
                tickLine={false}
                axisLine={false}
                stroke="var(--text-secondary)"
                fontSize={11}
              />
              <Tooltip content={<ChartTooltip />} />
              {[
                { name: 'Total scans', stroke: '#5596ff', fill: 'url(#overview-total)' },
                { name: 'Quality passed', stroke: 'var(--text-secondary)', fill: 'url(#overview-passed)' },
              ].map((series) => (
                <Area
                  key={series.name}
                  dataKey={series.name}
                  type="monotone"
                  strokeWidth={2.25}
                  stroke={series.stroke}
                  fill={series.fill}
                  activeDot={{ r: 4 }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="surface-card p-5">
          <h2>Review queue</h2>
          {cards
            .slice(1)
            .reverse()
            .map(([Icon, label, value, , color], i) => (
              <Link
                key={label}
                className="insight"
                to={
                  '/dashboard/history?filter=' +
                  ['rejected', 'review', 'passed'][i]
                }
              >
                <span className="tile" style={{ color }}>
                  <Icon size={17} />
                </span>
                {label}
                <b className="ml-auto">{value}</b>
                <ChevronRight size={16} />
              </Link>
            ))}
          <small>Links open all matching scans in the library.</small>
        </section>
      </div>
      <section className="surface-card p-5">
        <h2>Recent scans</h2>
        {!rows.length && <p className="mt-4">No scans in this period.</p>}
        {rows.slice(0, 5).map((s) => (
          <Link
            className="insight"
            key={s.id}
            to={'/dashboard/results/' + s.id}
          >
            <span className="truncate">{s.image_name}</span>
            <span className="ml-auto">{s.quality_status}</span>
            <ChevronRight size={16} />
          </Link>
        ))}
      </section>
    </div>
  );
}
