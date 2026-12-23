import {useCallback,useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {CircleAlert,Link2,LoaderCircle,Radio,RefreshCw,ShieldCheck,Smartphone,Unplug,Wifi} from 'lucide-react';

type Phase='idle'|'pairing'|'paired'|'discovering'|'connecting'|'connected'|'failed';
type Transport='userspace'|'classic';
export type WirelessStatus={phase:Phase;message:string;pin:string|null;transport:Transport|null;slot:number|null;canReconnect?:boolean};
export const initialStatus:WirelessStatus={phase:'idle',message:'Wireless connection is not active.',pin:null,transport:null,slot:null};
type Device={slot:number;label:string};
type Discover={devices:Device[];message:string};
type Action={ok:boolean;message:string};
const phaseNames:Record<Phase,string>={idle:'Not connected',pairing:'Pairing',paired:'Pairing complete',discovering:'Discovering',connecting:'Connecting',connected:'Connected',failed:'Needs attention'};

/** Poll only native status. Pairing code is ephemeral renderer state, never included in logs or localStorage. */
export function useWirelessStatus(demo:boolean,active:boolean){
  const [status,setStatus]=useState<WirelessStatus>(initialStatus);
  const epoch=useRef(0),enabled=useRef(active);
  enabled.current=active;
  const refresh=useCallback(async()=>{
    const id=++epoch.current;
    if(demo||!enabled.current)return null;
    try{const next=await invoke<WirelessStatus>('wireless_status');if(id!==epoch.current||!enabled.current)return next;if(next&&Object.hasOwn(phaseNames,next.phase)){setStatus({...next,pin:next.phase==='pairing'&&typeof next.pin==='string'&&/^\d{6}$/.test(next.pin)?next.pin:null});return next;}else {setStatus({...initialStatus,phase:'failed',message:'Wireless status is unavailable.'});return null;}}
    catch{if(id===epoch.current)setStatus({ ...initialStatus,phase:'failed',message:'Wireless status is unavailable. Reopen connection settings and retry.'});return null;}
  },[demo]);
  useEffect(()=>{
    if(demo||!active){epoch.current++;setStatus(initialStatus);return;}
    let pending=false;
    const tick=async()=>{if(pending)return;pending=true;try{await refresh();}finally{pending=false;}};
    void tick();const timer=window.setInterval(()=>void tick(),1000);
    return()=>{window.clearInterval(timer);epoch.current++;};
  },[demo,active,refresh]);
  return {status,refresh};
}

type Props={demo:boolean;running:boolean;status:WirelessStatus;onRefresh:()=>Promise<unknown>};
export function WirelessConnection({demo,running,status,onRefresh}:Props){
  const [devices,setDevices]=useState<Device[]>([]),[selected,setSelected]=useState<number|null>(null);
  const [transport,setTransport]=useState<Transport>(()=>{try{return localStorage.getItem('xdev.wireless.transport')==='userspace'?'userspace':'classic';}catch{return 'classic';}});
  const chooseTransport=(value:Transport)=>{setTransport(value);try{localStorage.setItem('xdev.wireless.transport',value);}catch{/* preference only */}};
  const [firewall,setFirewall]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const [actionFailed,setActionFailed]=useState(false);
  const lock=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const working=['pairing','discovering','connecting'].includes(status.phase);
  const available=!demo&&!running&&!busy&&!working;
  const perform=async(action:()=>Promise<void>)=>{
    if(lock.current||demo||running)return;lock.current=true;setBusy(true);setMessage('');setActionFailed(false);
    try{await action();}catch{if(mounted.current){setActionFailed(true);setMessage('The wireless operation could not start or complete. Check that the Windows device tools are installed and retry.');}}
    finally{lock.current=false;if(mounted.current)setBusy(false);void onRefresh();}
  };
  const report=(result:Action)=>{if(mounted.current){setMessage(result.message);setActionFailed(!result.ok);}};
  const discover=()=>perform(async()=>{setDevices([]);setSelected(null);const result=await invoke<Discover>('wireless_discover');if(mounted.current){const found=Array.isArray(result.devices)?result.devices:[];setDevices(found);setSelected(found.length===1?found[0].slot:null);setMessage(result.message);}});
  const pair=()=>{
    if(firewall&&!window.confirm('Allow XDev to add a temporary inbound TCP rule for local private Wi-Fi pairing on port 49160? This may require Administrator permission. The rule must be removed after pairing ends.'))return;
    void perform(async()=>{const result=await invoke<Action>('wireless_pair',{allowFirewall:firewall});report(result);if(mounted.current){setDevices([]);setSelected(null);}});
  };
  const connect=()=>{if(selected===null)return;void perform(async()=>{report(await invoke<Action>('wireless_connect',{slot:selected,transport}));await onRefresh();});};
  const reconnect=()=>{void perform(async()=>report(await invoke<Action>('wireless_reconnect')));};
  const disconnect=()=>{void perform(async()=>report(await invoke<Action>('wireless_disconnect')));};
  return <section className="wireless-settings" aria-label="Wireless connection manager">
    <div className="settings-section-heading"><Wifi size={20}/><div><h2>Wireless device connection</h2><p>Pair once, then reconnect on the same trusted Wi-Fi network. Unplug USB to test Wi-Fi independently.</p></div></div>
    <div className="settings-card wireless-current">
      <div className="wireless-state"><span className={'wireless-icon '+(status.phase==='connected'?'connected':'')}><Smartphone size={25}/></span><div><h3>{demo?'Desktop required':status.phase==='connected'&&status.transport==='userspace'?'Ready on demand':phaseNames[status.phase]}</h3><p role="status">{demo?'Pairing and device detection are available in the installed Windows app.':status.message}</p>{status.transport&&<p className="small muted">{status.transport==='userspace'?'Userspace transport':'Classic Windows tunnel'}</p>}</div><span className={'badge '+(status.phase==='connected'?'green':status.phase==='failed'?'amber':'grey')}>{status.phase==='connected'?'Verified service':'Local session'}</span></div>
      {status.phase==='connecting'&&<div className="settings-message" role="status"><LoaderCircle className="spin" size={16}/> Establishing the tunnel and verifying the phone. You may return to the workspace; Run will wait for this connection rather than ask you to pair again.</div>}
      {status.phase==='pairing'&&<div className="pairing-code" role="status"><strong>{status.pin??'Waiting for iPhone…'}</strong><p>{status.pin?'Enter this one-time code on the iPhone. Do not copy or share it.':'Open the developer pairing screen on your iPhone and select XDev.'}</p></div>}
      {status.canReconnect&&<button className="button" disabled={!available} onClick={reconnect}><RefreshCw size={15}/> Reconnect last device</button>}
      {(working||status.phase==='connected')&&<button className="button ghost" disabled={demo||running||busy} onClick={disconnect}><Unplug size={15}/>{working?'Cancel connection operation':'Disconnect wireless'}</button>}
    </div>
    <div className="settings-card">
      <div className="settings-card-header"><div><h3><Link2 size={16}/> First-time pairing</h3><p>Use this only when a device has not already been paired with this computer.</p></div><button className="button" disabled={!available||status.phase==='connected'} onClick={pair}><Radio size={16}/>{busy?'Working…':'Start pairing'}</button></div>
      <ol className="connection-steps"><li>Keep the iPhone and PC on the same trusted private network and enable Developer Mode on the iPhone.</li><li>Start pairing here, then open <strong>Settings → Developer → Paired Macs</strong> on the iPhone and select XDev.</li><li>Enter the iPhone passcode on the phone if prompted, then the temporary pairing code displayed here.</li></ol>
      <label className="settings-check"><input type="checkbox" checked={firewall} disabled={!available||status.phase==='connected'} onChange={e=>setFirewall(e.currentTarget.checked)}/><div><strong>Allow a temporary pairing firewall rule</strong><p>TCP 49160 on Private Wi-Fi, local subnet only. Use if the iPhone discovers XDev but cannot start pairing. Requires permission to manage Windows Firewall. No public-profile rule.</p></div></label>
    </div>
    <div className="settings-card">
      <div className="settings-card-header"><div><h3><Wifi size={16}/> Discover &amp; connect</h3><p>Existing paired devices do not need a new pairing code.</p></div><button className="button" disabled={!available||status.phase==='connected'} onClick={()=>void discover()}>{busy?<LoaderCircle className="spin" size={15}/>:<RefreshCw size={15}/>} Discover</button></div>
      {devices.length>0?<fieldset className="device-choices"><legend>Choose a device</legend>{devices.map(device=><label key={device.slot}><input type="radio" name="wireless-device" value={device.slot} disabled={!available||status.phase==='connected'} checked={selected===device.slot} onChange={()=>setSelected(device.slot)}/><Smartphone size={17}/>{device.label}</label>)}</fieldset>:<p className="page-note">Refresh discovery to find your paired iPhone. Device addresses and the last verified connection are kept only in the current app session.</p>}
      <label className="settings-field"><div><strong>Connection transport</strong><p>{transport==='userspace'?'Experimental no-administrator route. Validate on your device.':'The owner tested the classic tunnel successfully from Administrator PowerShell. XDev may need to be reopened as Administrator.'}</p></div><select aria-label="Wireless connection transport" value={transport} disabled={!available||status.phase==='connected'} onChange={e=>chooseTransport(e.currentTarget.value as Transport)}><option value="classic">Classic TCP tunnel</option><option value="userspace">Userspace (experimental)</option></select></label>
      <div className="settings-actions"><button className="button primary" disabled={!available||selected===null||status.phase==='connected'} onClick={connect}><Wifi size={15}/>Connect &amp; verify</button></div>
    </div>
    {message&&<p role={actionFailed?'alert':'status'} className="settings-message">{actionFailed?<CircleAlert size={16}/>:<ShieldCheck size={16}/>}<span>{message}</span></p>}
    {running&&<p className="page-note">Connection changes are blocked while a project command is running.</p>}
    <p className="page-note">Wireless pairing records remain with the local device tools. Successful connection verifies developer-service access, not app launch or screen streaming. XDev never automatically changes device ownership or firewall permissions.</p>
  </section>;
}
