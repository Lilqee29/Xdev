import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { Activity, ArrowRight, Check, ChevronRight, CircleAlert, CloudDownload, FolderOpen, LoaderCircle, LockKeyhole, Settings2, Smartphone, Wifi } from 'lucide-react';
import './SetupWizard.css';
import { DeviceLab } from './DeviceLab';
import { DeviceTools } from './DeviceTools';
import { SetupPrompt } from './SetupPrompt';

type Result = { name:string; ok:boolean; detail:string };
type StageResult = { state:'skipped'|'cancelled'|'staged'|'already_staged'; message:string; path:string|null; version:string|null; sha256:string|null };
type Props = { checks:Result[]|null; checking:boolean; demo:boolean; onScan:()=>void; onFinish:()=>void; onUpdates:()=>void; onConnections:()=>void };
const requiredNames = ['Host environment','Swift CLI','iOS SDK','xtool CLI','USB mux'];
const guides = [
  { name:'WSL', check:'Host environment', url:'https://learn.microsoft.com/windows/wsl/install', help:'If no WSL environment is available, install a supported Linux distribution using Microsoft’s instructions.' },
  { name:'Swift', check:'Swift CLI', url:'https://swift.org/install/linux/', help:'Install the Swift version required by the xtool release inside your WSL distribution.' },
  { name:'USB mux', check:'USB mux', url:'https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/Installation-Linux.md', help:'Use the package manager for your Linux distribution. XDev will not run administrator commands.' },
  { name:'USB passthrough', check:'USB passthrough', url:'https://learn.microsoft.com/windows/wsl/connect-usb', help:'Install USBIPD if you are using the Windows USB passthrough route. Pair and trust your iPhone manually.' },
];

export function SetupWizard({checks,checking,demo,onScan,onFinish,onUpdates,onConnections}: Props) {
  const [step,setStep] = useState(0);
  useEffect(()=>{document.querySelector('.page-scroll')?.scrollTo({top:0});},[step]);
  const [prompts,setPrompts]=useState(false);
  const [activating,setActivating]=useState(false);
  const [activation,setActivation]=useState('');
  const [fetching,setFetching] = useState(false);
  const [staged,setStaged] = useState<StageResult|null>(null);
  const [error,setError] = useState('');
  const [copied,setCopied] = useState('');
  const [progress,setProgress] = useState<{received:number,total:number}|null>(null);
  useEffect(()=>{
    if(demo)return;
    let disposed=false;let stop:(()=>void)|undefined;
    void listen<{received:number,total:number}>('xdev-setup-progress',event=>{if(!disposed)setProgress(event.payload);}).then(unlisten=>{if(disposed)unlisten();else stop=unlisten;}).catch(()=>{});
    return ()=>{disposed=true;stop?.();};
  },[demo]);
  const xtool = checks?.find(item=>item.name==='xtool CLI');
  const host = checks?.find(item=>item.name==='Host environment');
  const sdk = checks?.find(item=>item.name==='iOS SDK');
  const ready = checks ? requiredNames.filter(name=>checks.some(item=>item.name===name&&item.ok)).length : 0;
  const download = async () => {
    if (demo || fetching || !host?.ok || xtool?.ok) return;
    if (!window.confirm('Download the official xtool AppImage into a folder you choose? XDev will verify the GitHub SHA-256 digest and will not run or overwrite the download. Activation is a separate step.')) return;
    setFetching(true);setError('');setActivation('');setStaged(null);setProgress(null);
    try { setStaged(await invoke<StageResult>('stage_xtool')); }
    catch(e){setError(String(e));}
    finally {setFetching(false);}
  };
  const activate=async()=>{
    if(demo||activating||!staged?.path||!window.confirm('Install this verified xtool AppImage into your current WSL user’s ~/.local/bin? Existing files are never replaced. No administrator access or shell profile changes.'))return;
    setActivating(true);setActivation('');setError('');
    try{const r=await invoke<{ok:boolean;message:string}>('activate_xtool',{confirmed:true});setActivation(r.message);setStaged(null);onScan();}
    catch(e){setError(String(e));setStaged(null);}
    finally{setActivating(false);}
  };
  const copy = async (value:string, name:string) => {
    try { await navigator.clipboard.writeText(value);setCopied(name); }
    catch {setError('Could not copy. Select the displayed text and copy it manually.');}
  };
  return <section className="setup-wizard">
    <div className="page-kicker"><Settings2 size={16}/> DEVELOPMENT SETUP</div>
    <h1>Set up XDev</h1>
    <p className="page-intro">Check your existing environment first. Keep working tools and fetch only when a prerequisite is missing.</p>
    <div className="setup-steps" aria-label="Setup steps">{['Detect','Tools & location','Connect'].map((name,i)=><button type="button" className={step===i?'current':''} aria-current={step===i?'step':undefined} onClick={()=>setStep(i)} key={name}><span className="setup-step-number">{i+1}</span><span>{name}</span>{i<2&&<ChevronRight size={14}/>}</button>)}</div>
    {demo&&<p className="page-note">Browser demo: scans and downloads require the installed Windows application.</p>}
    {step===0&&<>
      <div className="setup-section-head"><div><h2>Check your environment</h2><p>{checks?`${ready} of ${requiredNames.length} core command checks passed`:'Detect WSL, Swift, SDK commands and device utilities.'}</p></div><button className="button primary" disabled={checking||demo} onClick={onScan}>{checking?<LoaderCircle className="spin" size={16}/>:<Activity size={16}/>} {checking?'Checking…':'Check setup'}</button></div>
      {checks ? <div className="setup-check-list">{checks.map(item=><div className="setup-check-row" key={item.name}>{item.ok?<Check className="green" size={19}/>:<CircleAlert className="amber-text" size={19}/>}<div><strong>{item.name}</strong><p>{item.detail}</p></div><span className={'badge '+(item.ok?'green':'amber')}>{item.ok?'Detected · skip':'Review'}</span></div>)}</div>:<div className="setup-blank"><Activity size={28}/><p>{checking?'Checking the local toolchain. This may take a minute.':'Run the scan to see what is already installed.'}</p></div>}
      <div className="setup-bottom"><button className="button ghost" onClick={onFinish}>Skip for now</button><button className="button primary" disabled={checking} onClick={()=>setStep(1)}>Continue <ArrowRight size={16}/></button></div>
    </>}
    {step===1&&<>
      <div className="setup-section-head"><div><h2>Tools &amp; download location</h2><p>Existing tools are kept. Download xtool only if its command was not detected.</p></div><button className="button ghost" onClick={()=>{setStep(0);onScan();}} disabled={demo||checking||fetching}>Rescan</button></div>
      <div className="setup-install"><div className="setup-tool-icon"><CloudDownload size={25}/></div><div><h3>xtool</h3><p>{xtool?.ok?'Detected in your environment. No download or replacement is needed.':host?.ok?'Fetch the current stable AppImage for your WSL architecture. Choose the folder in the native dialog; XDev verifies the published SHA-256.':'Run the environment check first. XDev must be able to inspect WSL before fetching a missing tool.'}</p></div><button className="button primary" disabled={demo||fetching||activating||checking||!host?.ok||!!xtool?.ok} onClick={()=>void download()}>{fetching?<LoaderCircle size={16} className="spin"/>:xtool?.ok?<Check size={16}/>:<FolderOpen size={16}/>} {xtool?.ok?'Skipped':fetching?'Fetching…':'Choose folder & fetch'}</button></div>
      {fetching&&<div className="setup-download-progress" role="status"><progress max={progress?.total||1} value={progress?Math.min(progress.received,progress.total):undefined}/><span>{progress?Math.floor(Math.min(1,progress.received/Math.max(1,progress.total))*100)+'% downloaded':'Preparing download…'}</span></div>}
      {staged&&<div role="status" className="setup-result"><strong>{staged.state==='staged'||staged.state==='already_staged'?'Verified file ready':staged.state==='skipped'?'Existing xtool kept':'Download cancelled'}</strong><p>{staged.message}</p>{staged.path&&<div className="setup-path"><code>{staged.path}</code><button className="button ghost" onClick={()=>void copy(staged.path!,'Path')}>{copied==='Path'?'Copied':'Copy path'}</button></div>}{staged.version&&<p>Release: {staged.version}</p>}{staged.sha256&&<p>SHA-256 verified against GitHub release metadata.</p>}{staged.path&&<div><p>Activate into your WSL user’s local bin. XDev checks the file again, never overwrites an existing executable, and tests the CLI. Python 3 is required in WSL.</p><button className="button primary" disabled={demo||activating||checking} onClick={()=>void activate()}>{activating?"Activating…":"Activate verified xtool"}</button></div>}</div>}
      {error&&<p role="alert" className="page-note">{error}</p>}
      {activation&&<p role="status" className="setup-result">{activation}</p>}
      <div className="setup-guide"><div><strong>SDK and signing prompts</strong><p>Open the checklist for downloading the correct Apple archive, translating its path, and running the official setup securely.</p></div><button className="button primary" onClick={()=>setPrompts(v=>!v)}>{prompts?'Hide setup prompts':'Open setup prompts'}</button></div>
      {prompts&&<SetupPrompt demo={demo} xtoolReady={!!xtool?.ok} sdkReady={!!sdk?.ok} onScan={onScan}/>}
      <DeviceTools demo={demo}/><h3 className="subheading">Other prerequisites</h3>
      <div className="setup-guide-list">{guides.map(guide=>{const detected=checks?.find(item=>item.name===guide.check)?.ok;return <div className="setup-guide" key={guide.name}><div><strong>{guide.name}</strong><p>{detected?'Detected · no download needed.':guide.help}</p>{!detected&&<code className="setup-url">{guide.url}</code>}</div>{detected?<span className="badge green">Skipped</span>:<button className="button ghost" onClick={()=>void copy(guide.url,guide.name)}>{copied===guide.name?'Copied':'Copy guide link'}</button>}</div>})}</div>
      <div className="setup-guide"><div><strong>iOS SDK &amp; signing</strong><p>{sdk?.ok?'The darwin SDK is listed. Keep your existing SDK; compatibility and signing still need a real build check.':'Use your existing SDK if available, or follow xtool’s official interactive setup. A custom SDK identifier may require manual verification.'} Apple credentials remain outside XDev.</p><code className="setup-url">https://developer.apple.com/download/all/?q=Xcode</code></div><LockKeyhole size={20}/></div>
      <div className="setup-bottom"><button className="button ghost" onClick={()=>setStep(0)}>Back</button><button className="button primary" disabled={fetching||activating} onClick={()=>setStep(2)}>Continue <ArrowRight size={16}/></button></div>
    </>}
    {step===2&&<>
      <div className="setup-section-head"><div><h2>Connect your iPhone</h2><p>Reuse your existing USB or Wi-Fi setup. The owner verified wireless installation through XDev 0.8.1. Retest your own connection and deployment.</p></div><Smartphone size={30}/></div>
      <DeviceLab demo={demo}/><div className="setup-guide-list"><div className="setup-guide"><Wifi size={24}/><div><strong>Wi-Fi</strong><p>Pair, discover and connect from the dedicated device settings. USB remains available as a fallback.</p></div><button className="button primary" onClick={onConnections}>Wireless settings <ArrowRight size={15}/></button></div></div>
      <p className="page-note">Finishing setup opens the workspace. It does not mark untested hardware features as working or install missing system software.</p>
      <div className="setup-bottom"><button className="button ghost" onClick={()=>setStep(1)}>Back</button><button className="button ghost" onClick={onUpdates}>xtool updates</button><button className="button primary" onClick={onFinish}>Open workspace <ArrowRight size={16}/></button></div>
    </>}
  </section>;
}
