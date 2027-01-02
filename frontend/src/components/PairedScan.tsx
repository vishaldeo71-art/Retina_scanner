import { UploadCloud, ImagePlus, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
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
    <label className="eye-drop surface-card" data-ready={!!file}
      onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault(); const f=e.dataTransfer.files[0]; if(!busy && f)select(f);}}>
      <span className="flex items-center justify-between"><strong>{side} eye</strong><small>{file?'Replace photo':side==='Left'?'OS':'OD'}</small></span>
      <span className="drop-area">
        {url ? <motion.img initial={{opacity:0}} animate={{opacity:1}} key={url} src={url} alt={side+' eye preview'} /> :
          <><UploadCloud size={26} strokeWidth={1.5}/><strong>Drop a photo or browse</strong><small>JPEG or PNG · 15 MB max</small></>}
      </span>
      {file && <span className="flex gap-2 items-center"><ImagePlus size={16}/><span className="truncate">{file.name}</span></span>}
      <input type="file" disabled={busy} accept="image/jpeg,image/png" className="sr-only" aria-label={side+' eye photo'}
        onChange={e => {const file = e.target.files?.[0]; if(file) select(file); e.target.value='';}} />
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
      <p className="text-sm">Use both eyes from the same person. Keep the original orientation and dark borders. Limit each photo to 6 megapixels.</p>
      <details className="model-options surface-card">
        <summary><span>Analysis model <strong>{model==='odir'?'ODIR-5K':'RETFound-DINOv3'}</strong></span><ChevronDown size={16}/></summary>
      <fieldset className="surface-card p-5 text-sm" disabled={busy}>
        <legend className="px-2 font-semibold">Paired analysis model</legend>
        <div className="flex flex-wrap gap-5">
          <label><input type="radio" name="pairedModel" checked={model==='odir'} onChange={()=>setModel('odir')}/> ODIR-5K · Default</label>
          <label className={ready?'':'text-[var(--text-secondary)]'}><input type="radio" name="pairedModel" checked={model==='retfound'} disabled={!ready} onChange={()=>setModel('retfound')}/> RETFound-DINOv3 · {ready?'Experimental':'Unavailable'}</label>
        </div>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">{backendOnline?experiment?.message ?? 'RETFound-DINOv3 is unavailable on this server.':'Waiting for the server to confirm model availability.'}</p>
      </fieldset>
        <p className="px-5 pb-4 text-xs">The paired model scores diabetic retinopathy, glaucoma, cataract, age-related macular degeneration, hypertensive retinopathy and pathological myopia. Scores cannot diagnose disease.</p>
      </details>
      <div className="grid gap-4 sm:grid-cols-2">
        <EyeInput side="Left" file={left} select={f => { setLeft(f); setError(''); }} busy={busy} />
        <EyeInput side="Right" file={right} select={f => { setRight(f); setError(''); }} busy={busy} />
      </div>
      <div className="flex items-center justify-between text-xs">
        <span>{Number(!!left)+Number(!!right)} of 2 photos selected</span>
        <button disabled={busy || (!left && !right)} className="secondary disabled:opacity-40" onClick={()=>{setLeft(right);setRight(left);setError('')}}>Swap eyes</button>
      </div>
      {user && <label className="flex gap-2 text-sm"><input type="checkbox" checked={save} disabled={busy} onChange={e => setSave(e.target.checked)} />Save the combined preview and report in my private history</label>}
      <p className="text-xs text-[var(--text-secondary)]">Both photos go to the scan server. Unsaved reports are temporary. Download a copy before leaving.</p>
      {busy && (
        <div className="surface-card flex justify-center p-4">
          <LatticeLoader
            status="working"
            label="Computing six scores and mapping model responses for both eyes."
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
