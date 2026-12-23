import {useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {Check,CloudDownload,Copy,ExternalLink,FolderOpen,LockKeyhole,Terminal} from 'lucide-react';

type Props={demo:boolean;xtoolReady:boolean;sdkReady:boolean;onScan:()=>void};
type Outcome={ok:boolean;message:string};
export function SetupPrompt({demo,xtoolReady,sdkReady,onScan}:Props){
 const [archive,setArchive]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const act=async(fn:()=>Promise<void>)=>{if(busy||demo)return;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(String(e));}finally{setBusy(false);}};
 const open=(page:string)=>void act(()=>invoke<void>('open_setup_page',{page}));
 const choose=()=>void act(async()=>{const path=await invoke<string|null>('choose_xcode_archive');if(path)setArchive(path);});
 const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setMessage('Copied. Paste into the official setup console when prompted.');}catch{setMessage('Select and copy the displayed text manually.');}};
 const launch=()=>{if(!window.confirm('Open the official xtool setup in a separate WSL console? Apple login, two-factor codes and keys must be entered only in that console, not in XDev.'))return;void act(async()=>{const r=await invoke<Outcome>('open_xtool_setup',{confirmed:true});setMessage(r.message);});};
 return <section className="setup-prompt" aria-label="SDK and signing prompts">
   <div className="setup-section-head"><div><h2><Terminal size={18}/> Setup prompts</h2><p>Complete missing prerequisites in order. Existing tools and SDK files are kept.</p></div><button className="button ghost" disabled={demo||busy} onClick={onScan}>Recheck tools</button></div>
   <div className="setup-guide-list">
    <div className="setup-guide"><CloudDownload size={20}/><div><strong>1. WSL and Swift</strong><p>Install Ubuntu in WSL and the Swift version required by the current xtool Linux guide. System installation may require a reboot or administrator approval.</p></div><button className="button" disabled={demo||busy} onClick={()=>open('wsl')}><ExternalLink size={14}/> WSL guide</button><button className="button" disabled={demo||busy} onClick={()=>open('swift')}>Swift guide</button></div>
    <div className="setup-guide"><Terminal size={20}/><div><strong>2. xtool CLI</strong><p>{xtoolReady?'Detected in the current WSL environment. No replacement needed.':'Fetch and activate the verified AppImage in Tools & location first. For AppImage or PATH errors, follow the upstream guide.'}</p></div>{xtoolReady?<span className="badge green"><Check size={14}/> Detected</span>:<button className="button" disabled={demo||busy} onClick={()=>open('xtool')}>xtool guide</button>}</div>
    <div className="setup-guide"><CloudDownload size={20}/><div><strong>3. Xcode archive</strong><p>{sdkReady?'An iOS SDK is already listed. Skip downloading another archive unless xtool requires a different version.':'The upstream Linux guide currently specifies Xcode 27.1. Check that guide for the version required by your xtool. Download the .xip directly from Apple; Xcode itself does not run on Windows.'}</p></div><button className="button" disabled={demo||busy} onClick={()=>open('xcode')}><ExternalLink size={14}/> Apple downloads</button></div>
    <div className="setup-guide"><FolderOpen size={20}/><div><strong>4. Select the downloaded .xip</strong><p>Translate its Windows location into a WSL path. You can paste it into xtool when it requests the archive. XDev does not extract or upload it.</p>{archive&&<div className="setup-path"><code>{archive}</code><button className="button ghost" onClick={()=>void copy(archive)}><Copy size={14}/> Copy WSL path</button></div>}</div><button className="button" disabled={demo||busy} onClick={choose}>Choose archive</button></div>
    <div className="setup-guide"><LockKeyhole size={20}/><div><strong>5. Configure SDK and signing</strong><p>Run the official interactive setup. It requests your Apple account or developer key, and the archive path. The console is separate so XDev never observes or saves your credentials. When it finishes, recheck tools and test a signed build.</p><code>xtool setup</code></div><button className="button primary" disabled={demo||busy||!xtoolReady} onClick={launch}><Terminal size={15}/> Open setup console</button></div>
   </div>
   <p className="page-note">Apple's download requires your own login and acceptance of its terms. SDK detection alone does not prove signing or compatibility.</p>
   {message&&<p role="status" className="setup-result">{message}</p>}
 </section>;
}
