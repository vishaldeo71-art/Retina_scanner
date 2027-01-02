import { useEffect, useState } from 'react';
import type { ScanRecord } from '../types';
import { api } from '../services/api';

function PdfPreview({ id }: { id: string }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let url = '';
    api.reportBlob(id).then(blob => {
      if (active) {
        url = URL.createObjectURL(blob);
        setSrc(url);
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  if (failed) return <p role="alert">PDF unavailable. The temporary report may have expired.</p>;
  return src ? <iframe title="PDF report" className="h-[75vh] w-full rounded-lg" src={src} /> : <p role="status">Loading PDF...</p>;
}

export function ReportHeader({ scan }: { scan: ScanRecord }) {
  const [show, setShow] = useState(false);
  return (
    <header className="surface-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--text-secondary)]">{new Date(scan.created_at).toLocaleString()} · {scan.model_name}</p>
          <h1 className="font-display mt-1 text-xl font-bold">{scan.right_quality_metrics ? 'Paired-eye' : 'Single-image'} research report</h1>
        </div>
        {!scan.is_demo && <div className="flex gap-2 text-xs font-semibold">
          <button className="rounded-xl border border-[var(--border-subtle)] px-4 py-2" aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'Hide PDF' : 'Preview PDF'}</button>
          <button className="rounded-xl bg-[#00D4C8] px-4 py-2 text-[#060B14]" onClick={() => void api.downloadReport(scan.id)}>Download PDF</button>
        </div>}
      </div>
      {show && <PdfPreview id={scan.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {[scan.quality_metrics, scan.right_quality_metrics].map((q,i) => q && (
          <div key={i} className="rounded-xl bg-[var(--bg-secondary)] p-3 text-xs leading-relaxed">
            <strong>{scan.right_quality_metrics ? (i ? 'Right eye' : 'Left eye') : 'Image quality'} · {q.status.toUpperCase()}</strong>
            <p>{q.width} × {q.height} px · {q.format} · Sharpness {q.blur_score.toFixed(1)} · Brightness {q.brightness_mean.toFixed(1)}</p>
            {q.issues.map(issue => <p key={issue}>{issue}</p>)}
          </div>
        ))}
      </div>
    </header>
  );
}

export function PairFindings({ scan }: { scan: ScanRecord }) {
  return (
    <section className="surface-card space-y-4 p-5">
      <h3 className="font-semibold">Six condition scores</h3>
      <p className="text-xs leading-relaxed">Each score is compared with its own research cutoff. These scores are not probabilities. A low score cannot rule out disease.</p>
      <table className="w-full text-left text-xs">
        <thead><tr className="text-[var(--text-secondary)]"><th>Condition</th><th className="text-right">Score</th><th className="text-right">Cutoff</th></tr></thead>
        <tbody>{scan.predictions.map(p => (
          <tr key={p.code} className="border-t border-[var(--border-subtle)]">
            <td className="py-3 pr-2 font-semibold">{p.class_name}
              <div className={p.flagged ? 'mt-1 text-amber-500' : 'mt-1 font-normal text-[var(--text-secondary)]'}>{p.interpretation}</div>
            </td>
            <td className="text-right tabular-nums">{p.model_score.toPrecision(4)}</td>
            <td className="pl-3 text-right tabular-nums">{p.threshold.toPrecision(4)}</td>
          </tr>
        ))}</tbody>
      </table>
      {scan.model_version.startsWith('retfound-') ? <p className="text-xs">Experimental RETFound scores require independent validation. For research only.</p> :
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">This model has no external clinical validation. Its test performance was particularly weak for hypertensive retinopathy. <a href="https://huggingface.co/sally77/odir5k-dual-eye-convnext" target="_blank" rel="noreferrer" className="underline">Read the model limitations</a>.</p>}
    </section>
  );
}
