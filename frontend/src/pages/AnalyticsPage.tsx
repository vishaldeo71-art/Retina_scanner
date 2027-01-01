import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { DEMO_ANALYTICS } from '../data/demoFixtures';
import ActivityRibbon from '../components/ActivityRibbon';
import CountUp from '../components/CountUp';
import type { AnalyticsResponse } from '../types';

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
  const maxFinding = Math.max(1, ...data.findings_distribution.map((row) => row.count));
  const accent = resolvedTheme === 'dark' ? '#30d1b2' : '#007462';

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-[var(--text-secondary)]">
          {data.is_demo ? 'Demonstration fixture' : 'Stored account data'}
        </p>
        <h2 className="font-display mt-2 text-2xl font-medium">
          Screening volume and findings
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-secondary)]">Total screenings</p>
          <p className="font-mono-tech mt-3 text-3xl font-medium tabular-nums">
            <CountUp to={totals.scans} duration={1.2} separator="," />
          </p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">over {totals.days} days</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-secondary)]">Flagged for review</p>
          <p className="font-mono-tech mt-3 text-3xl font-medium tabular-nums">
            <CountUp to={totals.flagged} duration={1.2} separator="," />
          </p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">scores above threshold</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-secondary)]">Flag rate</p>
          <p className="font-mono-tech mt-3 text-3xl font-medium tabular-nums">
            <CountUp to={totals.rate} decimals={1} suffix="%" duration={1.2} />
          </p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">of all screenings</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-secondary)]">Active days</p>
          <p className="font-mono-tech mt-3 text-3xl font-medium tabular-nums">
            <CountUp to={totals.days} duration={1.2} />
          </p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">with recorded activity</p>
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-medium">Daily screening volume</h3>
          <p className="text-xs text-[var(--text-secondary)]">Scrub or use arrow keys to inspect a day</p>
        </div>
        <ActivityRibbon
          data={ribbonData}
          label="Screenings"
          unit="scans"
          color={accent}
          width="100%"
          height={160}
        />
      </div>

      <div className="surface-card max-w-3xl p-5">
        <h3 className="text-base font-medium">Findings frequency by label</h3>
        <ul className="mt-4 space-y-3">
          {data.findings_distribution.map((row, idx) => (
            <li key={row.name} className="grid grid-cols-[minmax(0,140px)_1fr_56px] items-center gap-4 text-xs">
              <span className="truncate text-[var(--text-secondary)]">{row.name}</span>
              <span className="h-2 rounded-sm bg-[var(--bg-elevated)]">
                <span
                  className="block h-full rounded-sm"
                  style={{
                    width: `${(row.count / maxFinding) * 100}%`,
                    background: idx === 0 ? accent : 'var(--text-secondary)',
                    opacity: idx === 0 ? 1 : 0.55,
                  }}
                />
              </span>
              <span className="font-mono-tech text-right tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
