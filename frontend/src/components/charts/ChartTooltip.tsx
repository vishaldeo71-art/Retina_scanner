import type { TooltipProps } from 'recharts';
import { chartTooltipStyle } from './chartTheme';

export function ChartTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;

  return (
    <div style={chartTooltipStyle} className="min-w-[140px] px-3 py-2.5">
      {label !== undefined && (
        <div className="mb-1.5 font-semibold text-[var(--text-primary)]">{label}</div>
      )}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color ?? entry.stroke }}
            />
            {entry.name}
          </span>
          <strong className="font-mono-tech text-[var(--text-primary)]">
            {Number(entry.value ?? 0).toLocaleString('en-US')}
          </strong>
        </div>
      ))}
    </div>
  );
}
