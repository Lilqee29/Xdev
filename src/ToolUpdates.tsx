import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Check, CircleAlert, Clipboard, GitBranch, History, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import './ToolUpdates.css';

type UpdateStatus = {
  installed: string | null;
  stable: string | null;
  prerelease: string | null;
  state: 'available' | 'ahead' | 'current' | 'unknown';
  message: string;
};
const native = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const releasesUrl = 'https://github.com/xtool-org/xtool/releases';
const monitorInterval = 10 * 60 * 1000;
const stateLabels = { available: 'Update available', current: 'Version matches', ahead: 'Installed version ahead', unknown: 'Comparison unavailable' } as const;

export function ToolUpdates() {
  const [result, setResult] = useState<UpdateStatus | null>(null);
  const [checked, setChecked] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);
  const [monitor, setMonitor] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const refresh = useCallback(async () => {
    if (!native || inFlight.current) return;
    inFlight.current = true;
    setChecking(true); setError('');
    try {
      const metadata = await invoke<UpdateStatus>('check_xtool_updates');
      if (mounted.current) { setResult(metadata); setChecked(new Date()); }
    } catch (reason) {
      if (mounted.current) setError(typeof reason === 'string' ? reason : 'The release check did not complete. Try again later.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setChecking(false);
    }
  }, []);
  useEffect(() => {
    if (!monitor || !native) return;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, monitorInterval);
    return () => window.clearInterval(timer);
  }, [monitor, refresh]);

  const copyUrl = async () => {
    try { await navigator.clipboard.writeText(releasesUrl); setCopied(true); }
    catch { setCopied(false); setError('Clipboard is unavailable. Select and copy the upstream URL manually.'); }
  };
  const displayVersion = (value: string | null | undefined) => value ?? 'Not available';

  return <section className="tool-updates">
    <div className="page-kicker"><GitBranch size={16}/> DEVELOPMENT TOOLCHAIN</div>
    <h1>Tool updates</h1>
    <p className="page-intro">Check published xtool releases against your installed version without changing your development environment.</p>

    <div className="info-card update-header">
      <div className="update-symbol"><ArrowDownToLine size={25}/></div>
      <div><h2>xtool</h2><p>Official GitHub release feed · public metadata</p></div>
      <button className="button primary" onClick={() => void refresh()} disabled={!native || checking}>
        {checking ? <LoaderCircle size={16} className="spin"/> : <RefreshCw size={16}/>} {checking ? 'Checking…' : 'Check for updates'}
      </button>
    </div>
    {!native && <p className="page-note">Browser demo only. Release checks require the installed XDev desktop app; no GitHub request is made here.</p>}
    <div className="info-card update-monitor">
      <div><h3>Live release monitoring</h3><p>Opt in to a check every 10 minutes while this page is open and visible. Monitoring stops when you leave.</p></div>
      <label className="update-switch"><input aria-label="Live release monitoring" type="checkbox" checked={monitor} disabled={!native} onChange={event => setMonitor(event.currentTarget.checked)}/><span>{monitor ? 'On' : 'Off'}</span></label>
    </div>

    <div className="update-versions">
      <div className="info-card"><span>Installed xtool</span><strong>{result ? displayVersion(result.installed) : 'Not checked'}</strong><p>Selected WSL distribution or Linux host</p></div>
      <div className="info-card"><span>Stable release</span><strong>{result ? displayVersion(result.stable) : 'Not checked'}</strong><p>Newest stable version in release list</p></div>
      <div className="info-card"><span>Prerelease</span><strong>{result ? displayVersion(result.prerelease) : 'Not checked'}</strong><p>Beta and experimental versions</p></div>
    </div>
    {result && <div role="status" className={'update-result ' + (result.state === 'available' ? 'update-available' : '')}>
      {result.state === 'current' ? <Check size={19}/> : result.state === 'available' ? <ArrowDownToLine size={19}/> : <CircleAlert size={19}/>}
      <div><h3>{stateLabels[result.state]}</h3><p>{result.message}</p>{error && <p>Showing last successful result.</p>}</div>
    </div>}
    {error && <div className="update-error" role="alert"><CircleAlert size={17}/><span>{error}</span></div>}
    <div className="update-time"><History size={15}/><span>{checked ? `Last successful check: ${checked.toLocaleString()}` : 'No successful check yet'}</span></div>

    <div className="info-card update-safety">
      <ShieldCheck size={23}/><div><h3>Updates stay under your control</h3><p>The monitor only reads public release metadata and the output of the installed tool’s version command. It never downloads, executes or replaces xtool, requests authentication, or changes your signing setup. Stable installations are not prompted to install beta releases. Read the upstream notes and installation instructions before updating manually.</p></div>
    </div>
    <div className="info-card update-source"><div><h3>Upstream source</h3><code>{releasesUrl}</code></div><button className="button ghost" onClick={() => void copyUrl()}><Clipboard size={15}/>{copied ? 'Copied' : 'Copy URL'}</button></div>
  </section>;
}
