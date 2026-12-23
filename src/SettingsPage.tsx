import { APP_VERSION, APP_CHANNEL } from './appVersion';
import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Cable,CloudDownload,Code2,FolderTree,LockKeyhole,PanelBottom,PanelRight,Palette,Search,Puzzle,RotateCcw,Settings2,Smartphone,Terminal,UserRound,Wifi} from 'lucide-react';
import {DeviceLab} from './DeviceLab';
import {DeviceTools} from './DeviceTools';
import {WirelessConnection,type WirelessStatus} from './WirelessConnection';
import {defaultWorkspaceLayout,layoutBounds,type ConnectionMode,type LayoutDimension,type WorkspaceLayout} from './workspaceLayout';
import {Profile} from './Profile';
import {defaultPreferences,type Preferences} from './preferences';
import {defaultAppearance,type Appearance} from './appearance';
import {ChromeSettings,EditorSettings,ShortcutSettings} from './StudioSettingsPanel';
import {defaultStudio,type StudioSettings} from './studioSettings';
import {defaultImportState,type EditorOptions} from './editorImport';
import {TeamSettings} from './TeamSettings';
import {DeploymentHelp,RegistrationCheck} from './DeploymentHelp';
import type {FaqId} from './deploymentSupport';

type Destination='git'|'profile'|'setup'|'extensions'|'mcp'|'updates'|'releases'|'progress';
type Section='help'|'teams'|'connections'|'usb'|'layout'|'editor'|'shortcuts'|'general'|'tools'|'appearance'|'about';
type Props={projectKey:string|null;helpFocus?:FaqId;demo:boolean;running:boolean;layout:WorkspaceLayout;onLayout:(next:WorkspaceLayout)=>void;layoutStorageError:boolean;wireless:WirelessStatus;onRefresh:()=>Promise<unknown>;preferences:Preferences;onPreferences:(next:Preferences)=>void;storageError:string|null;onNavigate:(page:Destination)=>void;onTerminal:()=>void;appearance:Appearance;onAppearance:(next:Appearance)=>void;studio:StudioSettings;onStudio:(s:StudioSettings)=>void;editorOptions:EditorOptions;onEditorOptions:(o:EditorOptions)=>void;reopen:boolean;onReopen:(v:boolean)=>void};
const sections=[['general','General',Settings2],['appearance','Appearance',Palette],['editor','Editor',Code2],['shortcuts','Keyboard shortcuts',Terminal],['teams','Teams & GitHub',Code2],['connections','Devices & deployment',Smartphone],['usb','USB connection',Cable],['layout','Workspace & terminal',PanelBottom],['tools','Tools & integrations',Puzzle],['help','Help & FAQ',BookOpen],['about','About XDev',Code2]] as const;
const dimensions:[LayoutDimension,string][]=[['explorerWidth','Explorer width'],['deviceWidth','Device panel width'],['outputHeight','Output panel height']];
const links=[['setup','Development setup','Detect tools, stage missing xtool and inspect prerequisites.',Settings2],['extensions','Extensions','Browse and manage supported editor contributions.',Puzzle],['mcp','MCP guide','Configure an external agent client and read the connection guide.',Code2],['updates','Tool updates','Check the official xtool release source.',CloudDownload],['releases','Release notes','See the local development preview changes.',FolderTree],['progress','Build journal','Review verified results and open hardware tests.',PanelRight]] as const;
export function SettingsPage({projectKey,helpFocus,demo,running,layout,onLayout,layoutStorageError,wireless,onRefresh,preferences,onPreferences,storageError,onNavigate,onTerminal,appearance,onAppearance,studio,onStudio,editorOptions,onEditorOptions,reopen,onReopen}:Props){
  const [section,setSection]=useState<Section>(helpFocus?'help':'connections');
  const [localHelpFocus,setLocalHelpFocus]=useState<FaqId|undefined>(helpFocus);
  const [query,setQuery]=useState('');
  const [scope,setScope]=useState<'all'|'basic'|'customized'>('all');
  const keywords:Record<Section,string>={help:'faq help questions answers troubleshooting 409 provisioning signing registered device registration widgets hotspot',teams:'teams collaboration github git repository source control members credentials',general:'startup reopen recent project profile nickname privacy',shortcuts:'keyboard shortcuts keybindings commands save find format toggle',connections:'wifi wireless pair connect iphone hotspot run device deployment',usb:'cable usb wsl usbipd scan pairing',layout:'panels explorer output terminal dimensions resize reset visibility',editor:'font theme minimap word wrap line height ligatures smooth scrolling whitespace cursor line numbers tabs indentation format on save brackets',appearance:'density compact comfortable accent navigation labels color colour toolbar controls status bar hide',tools:'xtool setup install prerequisites python extensions mcp integration updates',about:'version license release notes diagnostics build journal privacy'};
  const defaults=defaultWorkspaceLayout();
  const ds=defaultStudio();
  const customized:Partial<Record<Section,boolean>>={general:!reopen,shortcuts:JSON.stringify(studio.shortcuts)!==JSON.stringify(ds.shortcuts),connections:layout.connection!==defaults.connection,layout:dimensions.some(([key])=>layout[key]!==defaults[key])||layout.explorerOpen!==defaults.explorerOpen||layout.deviceOpen!==defaults.deviceOpen||layout.outputOpen!==defaults.outputOpen,editor:JSON.stringify(editorOptions)!==JSON.stringify(defaultImportState().options)||JSON.stringify(preferences)!==JSON.stringify(defaultPreferences())||['lineHeight','ligatures','smoothScroll','whitespace','cursor'].some(k=>studio[k as keyof StudioSettings]!==ds[k as keyof StudioSettings]),appearance:JSON.stringify(appearance)!==JSON.stringify(defaultAppearance())||['secondaryNav','fullToolbar','panelControls','statusBar'].some(k=>studio[k as keyof StudioSettings]!==ds[k as keyof StudioSettings])};
  const basic:Section[]=['general','connections','layout','editor','appearance','shortcuts','teams','help'];
  const matches=sections.filter(([key,label])=>(scope==='all'||scope==='basic'&&basic.includes(key)||scope==='customized'&&customized[key])&&query.trim().toLowerCase().split(/\s+/).every(word=>(label+' '+keywords[key]).toLowerCase().includes(word)));
  const selectSection=(key:Section)=>{setSection(key);setQuery('');setScope('all');};
  useEffect(()=>{if(helpFocus){setLocalHelpFocus(helpFocus);selectSection('help');}},[helpFocus]);
  useEffect(()=>{if(query.trim()&&matches.length&&!matches.some(([key])=>key===section))setSection(matches[0][0]);},[query,scope,section]);
  const settingsRef=useRef<HTMLElement|null>(null);
  useEffect(()=>{settingsRef.current?.closest('.page-scroll')?.scrollTo({top:0});},[section]);
  const setMode=(mode:ConnectionMode)=>onLayout({...layout,connection:mode});
  return <section ref={settingsRef} className="xdev-settings" aria-label="Settings">
    <header className="settings-header"><div><h1>Settings</h1><p className="page-intro">Configure your development workflow, devices and workspace from one place.</p></div><span className="badge grey">Local settings</span></header>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections"><label className="settings-search"><Search size={16}/><input aria-label="Search settings" placeholder="Find settings" value={query} onChange={event=>setQuery(event.currentTarget.value)}/></label><div className="settings-scope" role="group" aria-label="Settings filter">{(['all','basic','customized'] as const).map(value=><button key={value} aria-pressed={scope===value} onClick={()=>setScope(value)}>{value==='all'?'All':value==='basic'?'Basic':'Changed'}</button>)}</div>{matches.map(([key,label,Icon])=><button type="button" className={section===key?'current':''} aria-current={section===key?'page':undefined} key={key} onClick={()=>selectSection(key)}><span>{label}</span></button>)}{matches.length===0&&<p className="settings-no-results">No matching sections. Choose All to browse every setting.</p>}</nav>
      <div className="settings-main">
        {layoutStorageError&&<p className="page-note" role="alert">Workspace preferences could not be saved. Changes apply for this session only.</p>}
        {section==='connections'&&<>
          <div className="settings-section-heading"><Smartphone size={20}/><div><h2>Run destination</h2><p>Choose which connection XDev uses when you press Run. Build alone does not require the iPhone.</p></div></div>
          <fieldset className="run-destination"><legend>Preferred connection</legend>{([['usb','USB cable','WSL USB passthrough',Cable],['wifi','Wi-Fi','Wireless developer connection',Wifi]] as const).map(([key,title,description,Icon])=><label key={key} className={layout.connection===key?'selected':''}><input type="radio" name="preferred-connection" value={key} checked={layout.connection===key} disabled={running} onChange={()=>setMode(key)}/><Icon size={22}/><div><strong>{title}</strong><p>{description}</p></div></label>)}</fieldset>
          <WirelessConnection demo={demo} running={running} status={wireless} onRefresh={onRefresh}/>
          <RegistrationCheck key={projectKey??'none'} demo={demo} running={running} projectKey={projectKey} onHelp={()=>{setLocalHelpFocus('registration');selectSection('help');}}/>
          <div className="settings-card settings-links"><button className="settings-link" onClick={()=>setSection('usb')}><Cable size={20}/><div><strong>Manage USB connection</strong><p>Inspect USB ownership, pairing and WSL service health separately.</p></div><ArrowRight size={16}/></button><button className="settings-link" onClick={()=>setSection('tools')}><Settings2 size={20}/><div><strong>Windows device tools</strong><p>Detect or install a missing device CLI.</p></div><ArrowRight size={16}/></button></div>
        </>}
        {section==='help'&&<DeploymentHelp focus={localHelpFocus} onAction={action=>action==='setup'?onNavigate('setup'):selectSection(action==='registration'?'connections':action)}/>}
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
        {section==='appearance'&&<><div className="settings-section-heading"><Palette size={20}/><div><h2>Appearance</h2><p>Personalize the XDev workspace.</p></div></div><div className="settings-card appearance-settings">
          <label className="settings-field"><div><strong>Interface density</strong><p>Adjust navigation and toolbar spacing.</p></div><select aria-label="Interface density" value={appearance.density} onChange={e=>onAppearance({...appearance,density:e.currentTarget.value as Appearance['density']})}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
          <label className="settings-field"><div><strong>Accent color</strong><p>Selection and primary action color.</p></div><select aria-label="Accent color" value={appearance.accent} onChange={e=>onAppearance({...appearance,accent:e.currentTarget.value as Appearance['accent']})}><option value="ice">Mineral blue</option><option value="blue">Blue</option><option value="violet">Violet</option><option value="graphite">Graphite</option><option value="teal">Sea glass</option></select></label>
          <label className="settings-check"><input type="checkbox" checked={appearance.navigationLabels} onChange={e=>onAppearance({...appearance,navigationLabels:e.currentTarget.checked})}/><strong>Show navigation labels</strong></label>
          <button className="button ghost" onClick={()=>onAppearance(defaultAppearance())}><RotateCcw size={15}/> Reset appearance</button>
        </div><h3>Visible controls</h3><ChromeSettings studio={studio} onStudio={onStudio}/></>}
        {section==='about'&&<><div className="settings-section-heading"><Code2 size={20}/><div><h2>About XDev</h2><p>Windows development workspace · {APP_VERSION} · {APP_CHANNEL}</p></div></div><div className="settings-card"><h3>Local development, by design</h3><p>Your source, pairing records and signing credentials are not uploaded by XDev. The editor uses your existing local development environment.</p></div><div className="settings-card settings-links">{links.filter(([key])=>key==='releases'||key==='progress'||key==='setup').map(([key,title,description,Icon])=><button key={key} className="settings-link" onClick={()=>onNavigate(key)}><Icon size={20}/><div><strong>{title}</strong><p>{description}</p></div><ArrowRight size={16}/></button>)}</div></>}
        {section==='editor'&&<EditorSettings studio={studio} onStudio={onStudio} preferences={preferences} onPreferences={onPreferences} options={editorOptions} onOptions={onEditorOptions}/>}
        {section==='teams'&&<TeamSettings onSourceControl={()=>onNavigate('git')} onTerminal={onTerminal}/>}
        {section==='shortcuts'&&<ShortcutSettings studio={studio} onStudio={onStudio}/>}
        {section==='general'&&<><h2>Startup</h2><div className="settings-card"><label className="settings-field"><div><strong>Reopen last project</strong><p>Restore the last project after setup is complete.</p></div><input type="checkbox" checked={reopen} onChange={e=>onReopen(e.currentTarget.checked)}/></label></div><h2>Local profile</h2><div className="settings-card settings-links"><button className="settings-link" onClick={()=>onNavigate('profile')}><div><strong>Manage local profile</strong><p>Display name and local preference storage. No sign-in required.</p></div><ArrowRight size={16}/></button></div></>}
        {section==='tools'&&<><div className="settings-section-heading"><Puzzle size={20}/><div><h2>Tools &amp; integrations</h2><p>Inspect your toolchain, configure editor extensions and connect external development tools.</p></div></div><div className="settings-card"><DeviceTools demo={demo}/></div><div className="settings-card settings-links">{links.map(([page,title,description,Icon])=><button type="button" key={page} className="settings-link" onClick={()=>onNavigate(page)}><Icon size={20}/><div><strong>{title}</strong><p>{description}</p></div><ArrowRight size={16}/></button>)}</div></>}
      </div>
    </div>
  </section>;
}
