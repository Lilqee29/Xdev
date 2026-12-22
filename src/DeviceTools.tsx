import {useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {CloudDownload, RefreshCw, ShieldCheck} from 'lucide-react';

type Status={supported:boolean;installed:boolean;compatible:boolean;pythonReady:boolean;managed:boolean;location:string|null;message:string};
export function DeviceTools({demo}:{demo:boolean}){
  const [status,setStatus]=useState<Status|null>(null);
  const [busy,setBusy]=useState<'scan'|'install'|null>(null);
  const [error,setError]=useState('');
  const scan=async()=>{
    setBusy('scan');setError('');
    try{setStatus(await invoke<Status>('device_tools_status'));}
    catch(e){setError(String(e));}
    finally{setBusy(null);}
  };
  const install=async()=>{
    if(!status?.pythonReady||status.installed||!window.confirm('Download the external pymobiledevice3 11.82.0 package and its dependencies from PyPI into the isolated, per-user XDev tools folder? No global Python packages or PATH will be changed.'))return;
    setBusy('install');setError('');
    try{setStatus(await invoke<Status>('install_device_tools',{confirmed:true}));}
    catch(e){setError(String(e));}
    finally{setBusy(null);}
  };
  return <section className="device-lab">
    <div className="setup-section-head"><div><h3><ShieldCheck size={17}/> Windows device tools</h3><p>Keep working tools. Install a missing device CLI into an isolated environment, without using a terminal.</p></div><button className="button ghost" disabled={demo||!!busy} onClick={()=>void scan()}><RefreshCw size={15} className={busy==='scan'?'spin':''}/>{busy==='scan'?'Scanning…':'Detect'}</button></div>
    {status&&<><p className="page-note">{status.message}</p><div className="device-grid"><div><span>pymobiledevice3</span><strong>{status.compatible?'Ready · skipped':status.installed?'Review existing':'Missing'}</strong></div><div><span>Install scope</span><strong>{status.managed?'XDev managed':status.installed?'Existing tools':'Per-user isolated'}</strong></div></div>{status.location&&!status.installed&&<p className="page-note">Destination: <code>{status.location}</code></p>}
    <button className="button primary" disabled={demo||!!busy||status.installed||!status.pythonReady} onClick={()=>void install()}><CloudDownload size={15}/>{busy==='install'?'Installing…':status.compatible?'Already installed':'Install missing tool'}</button></>}
    {busy==='install'&&<p role="status" className="page-note">Creating an isolated environment and downloading the pinned device package from PyPI. This can take several minutes; no system PATH changes are made.</p>}
    {error&&<p role="alert" className="page-note">{error}</p>}
    <p className="page-note">{demo?'Installation is disabled in the browser demo.':'The external CLI is downloaded only with your permission. Python itself and Apple signing setup remain prerequisites.'}</p>
  </section>;
}
