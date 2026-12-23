import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Activity, Cable, RefreshCw } from 'lucide-react';
type Device = {busId:string;vidPid:string;state:string};
type Report = {supported:boolean;usbipdReady:boolean;devices:Device[];windowsMux:string;windowsUsbCount:number|null;wslUsb:string;wslMux:string;wslDeviceCount:number|null;wslPairing:string;wslIos:string|null;wslTransportNote:string;detail:string};
type Action = {ok:boolean;message:string};
export function DeviceLab({demo}:{demo:boolean}){
  const [report,setReport]=useState<Report|null>(null);
  const [busy,setBusy]=useState(false),[poll,setPoll]=useState(false),[message,setMessage]=useState(''),[dropped,setDropped]=useState(false);
  const lock=useRef(false),mounted=useRef(false),previous=useRef<Report|null>(null);
  const scan=useCallback(async()=>{
    const next=await invoke<Report>('device_report');
    if(!mounted.current)return;
    const old=previous.current;
    if(old && ((old.windowsUsbCount||0)>0 && next.windowsUsbCount===0 || old.wslUsb==='detected' && next.wslUsb!=='detected' || (old.wslDeviceCount||0)>0 && next.wslDeviceCount===0))setDropped(true);
    else if((next.windowsUsbCount||0)>0||(next.wslDeviceCount||0)>0)setDropped(false);
    previous.current=next;setReport(next);
  },[]);
  const refresh=useCallback(async()=>{
    if(demo||lock.current)return;
    lock.current=true;setBusy(true);
    try{await scan();}catch{if(mounted.current)setMessage('Connection scan failed. Retry or use the local diagnostic commands.');}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  },[demo,scan]);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(!poll||demo)return;const timer=window.setInterval(()=>void refresh(),15000);return()=>window.clearInterval(timer);},[poll,demo,refresh]);
  const change=async(d:Device,attach:boolean)=>{
    if(demo||lock.current||!window.confirm(attach?'Attach this iPhone to WSL? Windows apps may temporarily lose USB access. Stop other device operations first.':'Detach this iPhone from WSL? This interrupts WSL USB access. Stop other device operations first.'))return;
    lock.current=true;setBusy(true);setMessage('');
    try{const result=await invoke<Action>('device_switch',{busId:d.busId,attach});if(mounted.current)setMessage((result.ok?'':'Not verified: ')+result.message);await scan();}
    catch(e){if(mounted.current)setMessage(String(e));}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  };
  const share=async(d:Device,enable:boolean)=>{
    if(demo||lock.current||!window.confirm(enable?'Share this iPhone with WSL? USBIPD may require administrator privileges. This enables persistent sharing but does not attach it.':'Remove persistent WSL sharing for this iPhone?'))return;
    lock.current=true;setBusy(true);setMessage('');
    try{const result=await invoke<Action>('device_share',{busId:d.busId,share:enable});if(mounted.current)setMessage((result.ok?'':'Not verified: ')+result.message);await scan();}
    catch(e){if(mounted.current)setMessage(String(e));}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  };
  const copy=async()=>{if(!report)return;try{await navigator.clipboard.writeText(JSON.stringify(report,null,2));setMessage('Redacted connection summary copied.');}catch{setMessage('Clipboard unavailable.');}};
  return <section className="device-lab">
    <div className="setup-section-head"><div><h3><Cable size={17}/> USB connection lab</h3><p>Choose the USB host, then verify each connection layer.</p></div><button className="button primary" disabled={busy||demo} onClick={()=>void refresh()}><RefreshCw size={15} className={busy?'spin':''}/>{busy?'Checking…':'Scan USB'}</button></div>
    <div className="device-controls"><label><input type="checkbox" checked={poll} disabled={demo} onChange={e=>setPoll(e.target.checked)}/> Monitor every 15 seconds</label><button className="button ghost" disabled={!report||busy} onClick={()=>void copy()}>Copy redacted report</button></div>
    {dropped&&<p role="alert" className="page-note">A previously detected connection was lost. Check USB ownership and reconnect before running.</p>}
    {report?<><p className="page-note">{report.detail}</p><div className="device-grid">{[['USBIPD',report.usbipdReady?'Available':'Unavailable'],['Windows USB mux',report.windowsMux+(report.windowsUsbCount===null?'': ' · '+report.windowsUsbCount+' iPhone(s)')],['WSL USB',report.wslUsb],['WSL usbmuxd',report.wslMux],['WSL device list',report.wslDeviceCount===null?'Not checked / unavailable':report.wslDeviceCount+' device(s)'],['WSL pairing',report.wslPairing??'Not checked'],['iOS version',report.wslIos??'Not verified']].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {report.wslTransportNote&&<p role="alert" className="page-note">{report.wslTransportNote}</p>}
    {report.devices.length===0&&<p className="page-note">No recognized iPhone in the USBIPD list. Unlock the phone, use a data cable and refresh.</p>}
    {report.devices.map(d=><div key={d.busId} className="setup-guide"><Activity size={20}/><div><strong>iPhone · BUSID {d.busId}</strong><p>{d.vidPid} · {d.state}</p>{d.state==='Not shared'&&<p>Share once to enable WSL attachment. USBIPD requires administrative rights.</p>}{d.state==='Shared'&&<p>Sharing remains enabled until you remove it.</p>}</div><div className="device-controls">{d.state!=='Attached'&&<button className="button ghost" disabled={busy} onClick={()=>void share(d,d.state==='Not shared')}>{d.state==='Not shared'?'Share for WSL':'Remove sharing'}</button>}<button className="button ghost" disabled={busy||d.state==='Not shared'} onClick={()=>void change(d,d.state!=='Attached')}>{d.state==='Attached'?'Return to Windows':'Attach to WSL'}</button></div></div>)}</>:<p className="page-note">{demo?'Connection scans need the installed application.':'Start a scan. No drivers or services will be changed.'}</p>}
    {message&&<p role="status" className="page-note">{message}</p>}
    <p className="page-note">USB visibility alone does not prove pairing. Pairing is validated separately; signing and deployment still need a real test. The monitor never attaches a device automatically.</p>
  </section>;
}
