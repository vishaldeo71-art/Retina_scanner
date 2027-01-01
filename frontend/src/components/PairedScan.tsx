import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LatticeLoader from './LatticeLoader';
import { isAxiosError } from 'axios';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

function EyeInput({ side, file, select, busy }: {
  side: string; file: File | null; select: (file: File | null) => void; busy: boolean;
}) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = file ? URL.createObjectURL(file) : '';
    setUrl(src);
    return () => { if (src) URL.revokeObjectURL(src); };
  }, [file]);
  return (
    <label className="surface-card block min-w-0 space-y-3 p-5 text-sm">
      <strong>{side} eye</strong>
      <span className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[var(--border-accent)] bg-[var(--bg-secondary)]">
        {url ? <img className="h-full w-full object-contain" alt={side + ' eye preview'} src={url} /> : 'Select a fundus photo'}
      </span>
      <input type="file" disabled={busy} accept="image/jpeg,image/png" className="w-full cursor-pointer text-xs file:mr-3 file:rounded-lg file:bg-[#00D4C8] file:px-3 file:py-2 file:text-black"
        onChange={e => select(e.target.files?.[0] ?? null)} />
    </label>
  );
}

export function PairedScan({ busy, setBusy }: { busy: boolean; setBusy: (value: boolean) => void }) {
  const { user } = useAuth();
  const { backendOnline, addScanRecord, refreshStatus, modelStatus } = useApp();
  const [left, setLeft] = useState<File | null>(null);
  const [right, setRight] = useState<File | null>(null);
  const [model, setModel] = useState<'odir' | 'retfound'>('odir');
  const experiment = modelStatus.retfound_paired;
  const ready = backendOnline && experiment?.ready === true;
  const blocked = model === 'retfound' && !ready;
  const [save, setSave] = useState(false);

  const [error, setError] = useState('');
  const navigate = useNavigate();
  const run = async () => {
    if (!left || !right || blocked || busy) return;
    if (Math.max(left.size, right.size) > 15 * 1024 * 1024) {
      setError('Each photo must be 15 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const scan = await api.pairedScan(left, right, save, model);
      addScanRecord(scan);
      navigate('/dashboard/results/' + scan.id);
    } catch (e) {
      const detail = isAxiosError(e) && e.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Could not process both photos. Check the files and try again.');
      void refreshStatus();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-4">
      <div className="space-y-2 text-sm">
        <h3 className="font-semibold">Two eyes, one research report</h3>
        <p>Use different photos from the same person, labelled by their left and right. Keep the dark borders and original orientation. JPEG or PNG, up to 6 megapixels and 15 MB each.</p>
        <p className="text-[var(--text-secondary)]">Checks patterns associated with diabetic retinopathy, glaucoma, cataract, age-related macular degeneration, hypertensive retinopathy and pathological myopia. Scores apply to the pair and cannot diagnose disease.</p>
      </div>
      <fieldset className="surface-card p-5 text-sm" disabled={busy}>
        <legend className="px-2 font-semibold">Paired analysis model</legend>
        <div className="flex flex-wrap gap-5">
          <label><input type="radio" name="pairedModel" checked={model==='odir'} onChange={()=>setModel('odir')}/> ODIR-5K · Default</label>
          <label className={ready?'':'text-[var(--text-secondary)]'}><input type="radio" name="pairedModel" checked={model==='retfound'} disabled={!ready} onChange={()=>setModel('retfound')}/> RETFound-DINOv3 · {ready?'Experimental':'Unavailable'}</label>
        </div>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">{backendOnline?experiment?.message ?? 'RETFound-DINOv3 is unavailable on this server.':'Waiting for the server to confirm model availability.'}</p>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <EyeInput side="Left" file={left} select={f => { setLeft(f); setError(''); }} busy={busy} />
        <EyeInput side="Right" file={right} select={f => { setRight(f); setError(''); }} busy={busy} />
      </div>
      {user && <label className="flex gap-2 text-sm"><input type="checkbox" checked={save} disabled={busy} onChange={e => setSave(e.target.checked)} />Save the combined preview and report in my private history</label>}
      <p className="text-xs text-[var(--text-secondary)]">Both photos go to the scan server. Unsaved reports are temporary. Download a copy before leaving.</p>
      {busy && (
        <div className="surface-card flex justify-center p-4">
          <LatticeLoader
            status="working"
            label="Computing six scores and checking 18 regions. This can take several minutes."
            pattern="orbit"
            grid={3}
            shape="round"
            color="var(--text-secondary)"
            showTimer
          />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <button type="button" disabled={!left || !right || blocked || busy || !backendOnline} onClick={run}
        className="rounded-xl bg-[#00D4C8] px-5 py-3 text-sm font-semibold text-[#060B14] disabled:opacity-50">
        {busy ? 'Checking both eyes...' : backendOnline ? 'Generate paired report' : 'Waiting for server'}
      </button>
    </section>
  );
}
