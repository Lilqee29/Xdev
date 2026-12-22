import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Cable,CloudDownload,Code2,FolderTree,LockKeyhole,PanelBottom,PanelRight,Puzzle,RotateCcw,Settings2,Smartphone,Terminal,UserRound,Wifi} from 'lucide-react';
import {DeviceLab} from './DeviceLab';
import {DeviceTools} from './DeviceTools';
import {WirelessConnection,type WirelessStatus} from './WirelessConnection';
import {defaultWorkspaceLayout,layoutBounds,type ConnectionMode,type LayoutDimension,type WorkspaceLayout} from './workspaceLayout';
import {Profile} from './Profile';
import type {Preferences} from './preferences';

type Destination='profile'|'setup'|'extensions'|'mcp'|'updates'|'releases'|'progress';
type Section='connections'|'usb'|'layout'|'editor'|'tools';
type Props={demo:boolean;running:boolean;layout:WorkspaceLayout;onLayout:(next:WorkspaceLayout)=>void;layoutStorageError:boolean;wireless:WirelessStatus;onRefresh:()=>Promise<unknown>;preferences:Preferences;onPreferences:(next:Preferences)=>void;storageError:string|null;onNavigate:(page:Destination)=>void};
const sections=[['connections','Devices & deployment',Smartphone],['usb','USB connection',Cable],['layout','Workspace & terminal',PanelBottom],['editor','Editor & profile',UserRound],['tools','Tools & integrations',Puzzle]] as const;
const dimensions:[LayoutDimension,string][]=[['explorerWidth','Explorer width'],['deviceWidth','Device panel width'],['outputHeight','Output panel height']];
const links=[['setup','Development setup','Detect tools, stage missing xtool and inspect prerequisites.',Settings2],['extensions','Extensions','Browse and manage supported editor contributions.',Puzzle],['mcp','MCP guide','Configure an external agent client and read the connection guide.',Code2],['updates','Tool updates','Check the official xtool release source.',CloudDownload],['releases','Release notes','See the local development preview changes.',FolderTree],['progress','Build journal','Review verified results and open hardware tests.',PanelRight]] as const;
export function SettingsPage({demo,running,layout,onLayout,layoutStorageError,wireless,onRefresh,preferences,onPreferences,storageError,onNavigate}:Props){
  const [section,setSection]=useState<Section>('connections');
  const settingsRef=useRef<HTMLElement|null>(null);
  useEffect(()=>{settingsRef.current?.closest('.page-scroll')?.scrollTo({top:0});},[section]);
  const setMode=(mode:ConnectionMode)=>onLayout({...layout,connection:mode});
  return <section ref={settingsRef} className="xdev-settings" aria-label="Settings">
    <header className="settings-header"><div><div className="page-kicker"><Settings2 size={16}/> DEVELOPMENT ENVIRONMENT</div><h1>Settings</h1><p className="page-intro">Configure your development workflow, devices and workspace from one place.</p></div><span className="badge grey">Local settings</span></header>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">{sections.map(([key,label,Icon])=><button type="button" className={section===key?'current':''} aria-current={section===key?'page':undefined} key={key} onClick={()=>setSection(key)}><Icon size={17}/><span>{label}</span></button>)}</nav>
      <div className="settings-main">
        {layoutStorageError&&<p className="page-note" role="alert">Workspace preferences could not be saved. Changes apply for this session only.</p>}
        {section==='connections'&&<>
          <div className="settings-section-heading"><Smartphone size={20}/><div><h2>Run destination</h2><p>Choose which connection XDev uses when you press Run. Build alone does not require the iPhone.</p></div></div>
          <fieldset className="run-destination"><legend>Preferred connection</legend>{([['usb','USB cable','WSL USB passthrough',Cable],['wifi','Wi-Fi','Wireless developer connection',Wifi]] as const).map(([key,title,description,Icon])=><label key={key} className={layout.connection===key?'selected':''}><input type="radio" name="preferred-connection" value={key} checked={layout.connection===key} disabled={running} onChange={()=>setMode(key)}/><Icon size={22}/><div><strong>{title}</strong><p>{description}</p></div></label>)}</fieldset>
          <WirelessConnection demo={demo} running={running} status={wireless} onRefresh={onRefresh}/>
          <div className="settings-card settings-links"><button className="settings-link" onClick={()=>setSection('usb')}><Cable size={20}/><div><strong>Manage USB connection</strong><p>Inspect USB ownership, pairing and WSL service health separately.</p></div><ArrowRight size={16}/></button><button className="settings-link" onClick={()=>setSection('tools')}><Settings2 size={20}/><div><strong>Windows device tools</strong><p>Detect or install a missing device CLI.</p></div><ArrowRight size={16}/></button></div>
        </>}
        {section==='usb'&&<><div className="settings-section-heading"><Cable size={20}/><div><h2>USB connection</h2><p>Inspect each Windows and WSL layer. Change ownership only when you intend to use USB.</p></div></div><div className="settings-card"><DeviceLab demo={demo}/></div></>}
        {section==='layout'&&<>
          <div className="settings-section-heading"><PanelRight size={20}/><div><h2>Workspace layout</h2><p>Resize the three panels by dragging their dividers or using arrow keys. Sizes and visibility are saved locally.</p></div></div>
          <div className="settings-card">
            {dimensions.map(([key,label])=><label key={key} className="settings-field"><div><strong>{label}</strong><p>{layout[key]} px · adapts to window size</p></div><input aria-label={label} type="range" min={layoutBounds[key][0]} max={layoutBounds[key][1]} step={1} value={layout[key]} onChange={event=>onLayout({...layout,[key]:Number(event.currentTarget.value)})}/></label>)}
            {([['explorerOpen','Show file explorer'],['deviceOpen','Show device panel'],['outputOpen','Expand output panel']] as const).map(([key,label])=><label key={key} className="settings-check"><input type="checkbox" checked={layout[key]} onChange={event=>onLayout({...layout,[key]:event.currentTarget.checked})}/><strong>{label}</strong></label>)}
            <button type="button" className="button ghost" onClick={()=>onLayout({...defaultWorkspaceLayout(),connection:layout.connection})}><RotateCcw size={15}/> Reset panel layout</button>
          </div>
          <div className="settings-section-heading"><Terminal size={20}/><div><h2>System output</h2><p>Build and device-management messages are shown inside the workspace.</p></div></div>
          <div className="settings-card settings-lock"><LockKeyhole size={21}/><div><strong>Managed output is read-only</strong><p>Commands are started by XDev's own build and connection controls. System output stays protected. Open the separate Terminal tab for your own PowerShell and WSL commands. Apple account authentication is kept outside the app.</p></div></div>
        </>}
        {section==='editor'&&<Profile preferences={preferences} onChange={onPreferences} storageError={storageError}/>}
        {section==='tools'&&<><div className="settings-section-heading"><Puzzle size={20}/><div><h2>Tools &amp; integrations</h2><p>Inspect your toolchain, configure editor extensions and connect external development tools.</p></div></div><div className="settings-card"><DeviceTools demo={demo}/></div><div className="settings-card settings-links">{links.map(([page,title,description,Icon])=><button type="button" key={page} className="settings-link" onClick={()=>onNavigate(page)}><Icon size={20}/><div><strong>{title}</strong><p>{description}</p></div><ArrowRight size={16}/></button>)}</div></>}
      </div>
    </div>
  </section>;
}
