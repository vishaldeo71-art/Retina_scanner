import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { DEMO_ANALYTICS } from '../data/demoFixtures';
import type { AnalyticsResponse } from '../types';

export function AnalyticsPage() {
  const { mode, backendOnline } = useApp();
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
      .catch(() => {
        setFailed(true);
      });
  }, [mode, backendOnline]);

  if (!data) return (
    <div className="surface-card p-6" role="status">
      {!backendOnline || failed
        ? 'Your account data is unavailable. Retry later or select Demo to explore sample scans.'
        : 'Loading account data…'}
    </div>
  );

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

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h3 className="mb-4 text-sm font-semibold">Daily Screening Volume</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.activity_over_time}>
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
                <Bar dataKey="scans" fill="#00D4C8" radius={[6, 6, 0, 0]} name="Scans" />
                <Bar
                  dataKey="flagged"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  name="Flagged"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="mb-4 text-sm font-semibold">Findings Frequency by Label</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.findings_distribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis type="number" stroke="#94A3B8" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#94A3B8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111C2E',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="count" fill="#4F8CFF" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
