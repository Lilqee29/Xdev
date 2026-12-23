import { APP_VERSION, APP_CHANNEL } from './appVersion';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor';
import {parse, printParseErrorCode, type ParseError} from 'jsonc-parser';
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  Activity, ArrowDownToLine, ArrowRight, Cable, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleHelp, Code2, Folder, FolderOpen,
  GitBranch, History, Layers3, LoaderCircle, LockKeyhole, Menu, Play, Save, Search,
  Settings2, Smartphone, Square, Terminal, Wifi, X, Puzzle, UserRound, RefreshCw, CloudDownload, WandSparkles, FolderPlus, FilePlus2, FileSearch, ListChecks, Hammer, Columns2, CornerDownRight, PanelLeft, PanelRight, PanelBottom, House, MoreHorizontal,
} from 'lucide-react';

import { Extensions, useSwiftSnippetProvider } from './ExtensionManager';
import { extensionEditorOptions } from './extensions.mjs';
import { Profile } from './Profile';
import { loadPreferences, savePreferences, type Preferences } from './preferences';
import { QuickOpen } from './QuickOpen';
import { ToolUpdates } from './ToolUpdates';
import { SetupWizard } from './SetupWizard';
import { EditorMigration, useImportedSnippets } from './EditorMigration';
import { CreateDialog, validFile, validFolder, type CreateKind } from './WorkspaceCreate';
import { Problems, readProblems, type Problem } from './Problems';
import { useSwiftEngine } from './useSwiftEngine';
import { type Location } from './swiftProtocol';
import { searchBuffers, type Buffer, type SearchHit } from './workspaceTools';
import { WorkspaceSearch } from './WorkspaceSearch';
import { ExternalChanges } from './ExternalChanges';
import { compareDisk, resolveDisk, type DiskChange } from './workspaceSync';
import { loadImportState, saveImportState, type ImportState } from './editorImport';

import { FileTree, FileIcon } from './FileTree';
import { McpGuide } from './McpGuide';
import { Marketplace } from './Marketplace';
import { UserTerminal } from './UserTerminal';
import { DevicePreview } from './DevicePreview';
import { SettingsPage } from './SettingsPage';
import {faqForLog,type FaqId} from './deploymentSupport';
import { SourceControl } from './SourceControl';
import { ResizeHandle } from './ResizeHandle';
import { loadWorkspaceLayout, saveWorkspaceLayout, type ConnectionMode } from './workspaceLayout';
import { useWirelessStatus } from './WirelessConnection';
import { ProjectMenu, RecentProjects } from './ProjectMenu';
import {readWorkspaceView,saveWorkspaceView,filterWorkspaceView,forgetWorkspaceView,clearWorkspaceViews,readReopen,saveReopen,recentFirst,type RecentList} from './workspaceSession';
import './WorkspaceLayout.css';
import {HomePage} from './HomePage';
import {LocalChangeReview} from './LocalChangeReview';
import {CommandCenter,type CommandItem} from './CommandCenter';
import {loadStudio,saveStudio,shortcutForEvent,type StudioSettings} from './studioSettings';
import {loadAppearance,saveAppearance,type Appearance} from './appearance';
type Page = 'git' | 'home' | 'settings' | 'mcp' | 'workspace' | 'setup' | 'releases' | 'progress' | 'extensions' | 'profile' | 'updates';
type Project = { root: string; files: string[]; folders?: string[]; historyId?:string };
type CheckResult = { name: string; ok: boolean; detail: string };
type ActionResult = { ok: boolean; message: string };
type DeploymentProgress={stage:string;elapsedSecs:number;timeoutSecs:number;cancelling:boolean};
type Log = { time: string; text: string };
const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const exampleFiles: Record<string,string> = {
  'Sources/Hello/ContentView.swift': 'import SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        VStack(spacing: 16) {\n            Image(systemName: "sparkles")\n                .font(.largeTitle)\n\n            Text("Hello, XDev!")\n                .font(.headline)\n\n            Text("Built on Windows.")\n                .foregroundStyle(.secondary)\n        }\n        .padding(32)\n    }\n}\n',
  'example.json': '{"name":"XDev","items":[1,2,3]}',
  'xtool.yml': '# Example configuration — not a buildable project\n',
  'README.md': '# XDev editor demo\n\nOpen a local xtool project in the desktop app to build it.\n',
};
const labels: Record<Page, string> = { git:'Source control',home:'Home', settings:'Settings', mcp:'MCP', workspace: 'Workspace', setup: 'Setup', releases: 'Releases', progress: 'Progress', extensions:'Extensions', profile:'Profile', updates:'Updates' };
const statusLabel = (status: string) => ({
  ready: 'Ready to build', running: 'Command running', completed: 'Command completed',
  failed: 'Command failed', cancelled: 'Command cancelled',
}[status] ?? status);
const basename = (value:string) => value.split(/[\\/]/).filter(Boolean).at(-1) ?? value;
const languageOf = (path: string) => {
  if(basename(path)==='Dockerfile')return 'dockerfile';
  const ext = path.split('.').at(-1)?.toLowerCase();
  return ({ swift: 'swift', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', json: 'json', yml:'yaml', yaml: 'yaml', md: 'markdown', html:'html', css:'css', rs:'rust', toml:'ini', py:'python', sh:'shell',ps1:'powershell',c:'c',h:'c',cpp:'cpp',hpp:'cpp',cs:'csharp',java:'java',go:'go',sql:'sql',xml:'xml',kt:'kotlin',vue:'html',scss:'scss',bat:'bat',rb:'ruby',php:'php' } as Record<string,string>)[ext ?? ''] || 'plaintext';
};
const editorTheme: BeforeMount = (m) => {
  m.editor.defineTheme('xdev', {
    base:'vs-dark', inherit:true, rules:[{token:'comment',foreground:'777f89'},{token:'keyword',foreground:'e6a3d8'},{token:'string',foreground:'f0b2a1'},{token:'number',foreground:'e5bb86'},{token:'type',foreground:'8cd4ce'},{token:'delimiter',foreground:'a9b0ba'},{token:'operator',foreground:'b7c8e0'}],
    colors: {
      'editor.background': '#151619',
      'editor.foreground': '#e6e8ed',
      'editorLineNumber.foreground': '#666b75',
      'editorLineNumber.activeForeground': '#c3c9d2',
      'editorCursor.foreground': '#8fc5ff',
      'editor.selectionBackground': '#253c51',
      'editor.lineHighlightBackground': '#232529',
      'editorIndentGuide.background1': '#24262b',
      'editorIndentGuide.activeBackground1': '#466681',
    },
  });
};

export default function App() {
  const [loadedPreferences] = useState(()=>loadPreferences());
  const [preferences, setPreferences] = useState(loadedPreferences.preferences);
  const [storageError, setStorageError] = useState(loadedPreferences.error);
  const updatePreferences = (next: Preferences) => { setPreferences(next); setStorageError(savePreferences(next)); };
  useSwiftSnippetProvider(preferences.enabledExtensions);
  const [editorImport,setEditorImport]=useState(loadImportState);
  const updateEditorImport=(next:ImportState)=>{setEditorImport(next);if(!saveImportState(next))setNotice('Editor settings could not be persisted.');};
  useImportedSnippets(editorImport);
  const [quickOpen, setQuickOpen] = useState(false);
  const [commandOpen,setCommandOpen]=useState(false);
  const [localReview,setLocalReview]=useState('');
  const [explorerView,setExplorerView]=useState<'files'|'changes'>('files');
  const [appearance,setAppearance]=useState(loadAppearance);
  const [studio,setStudio]=useState(loadStudio);
  const [moreNav,setMoreNav]=useState(false);
  const updateStudio=(next:StudioSettings)=>{if(saveStudio(next))setStudio(next);else setNotice("Settings could not be saved.");};
  const updateAppearance=(next:Appearance)=>{setAppearance(next);if(!saveAppearance(next))setNotice('Appearance could not be saved.');};
  const [page, setPage] = useState<Page>(()=>{
    if (!isDesktop) return 'workspace';
    try { return window.localStorage.getItem('xdev.onboarding.v1')==='done'?'workspace':'setup'; }
    catch { return 'setup'; }
  });
  const [project, setProject] = useState<Project | null>(null);
  const [history,setHistory]=useState<RecentList>({entries:[],last:null});
  const [historyError,setHistoryError]=useState('');
  const [reopen,setReopen]=useState(readReopen);
  const [recentFiles,setRecentFiles]=useState<string[]>([]);
  const openingWorkspace=useRef(false);
  const startupDone=useRef(false);
  const [current, setCurrent] = useState('');
  const [source, setSource] = useState('');
  const [saved, setSaved] = useState('');
  const [query, setQuery] = useState('');
  const [logs, setLogs] = useState<Log[]>([]);
  const [failureHelp,setFailureHelp]=useState<FaqId>('connected');
  const [helpFocus,setHelpFocus]=useState<FaqId|undefined>();
  const [status, setStatus] = useState('ready');
  const [deploymentProgress,setDeploymentProgress]=useState<DeploymentProgress|null>(null);
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [formatting,setFormatting]=useState(false);
  const editorRef=useRef<monaco.editor.IStandaloneCodeEditor|null>(null);
  const formatLock=useRef(false);
  const [notice, setNotice] = useState('');
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [layout,setLayout]=useState(loadWorkspaceLayout);
  const [layoutStorageError,setLayoutStorageError]=useState(false);
  useEffect(()=>{setLayoutStorageError(!saveWorkspaceLayout(layout));},[layout]);
  const explorerOpen=layout.explorerOpen, logOpen=layout.outputOpen, deviceOpen=layout.deviceOpen;
  const setExplorerOpen=(value:boolean)=>setLayout(prev=>({...prev,explorerOpen:value}));
  const setLogOpen=(value:boolean)=>setLayout(prev=>({...prev,outputOpen:value}));
  const setDeviceOpen=(value:boolean)=>setLayout(prev=>({...prev,deviceOpen:value}));
  const setConnection=(value:ConnectionMode)=>setLayout(prev=>({...prev,connection:value}));
  const {status:wireless,refresh:refreshWireless}=useWirelessStatus(!isDesktop,true);
  const [outputTab,setOutputTab]=useState<'logs'|'problems'|'references'|'scratch'|'terminal'>('problems');
  const [diskChanges,setDiskChanges]=useState<Record<string,DiskChange>>({});
  const [reviewPath,setReviewPath]=useState('');
  const syncEpoch=useRef(0);
  const pollBusy=useRef(false);
  const [tabs,setTabs]=useState<string[]>([]);const buffers=useRef(new Map<string,Buffer>());
  const [splitPath,setSplitPath]=useState('');const [searchOpen,setSearchOpen]=useState(false);const [jump,setJump]=useState<SearchHit|null>(null);
  const [references,setReferences]=useState<Location[]>([]);const [scratchResult,setScratchResult]=useState<{ok:boolean;output:string;message:string}|null>(null);const [scratchBusy,setScratchBusy]=useState(false);
  const [problemItems,setProblemItems]=useState<Problem[]>([]);
  const [checked,setChecked]=useState(false);
  const [checkBusy,setCheckBusy]=useState(false);
  const [createKind,setCreateKind]=useState<CreateKind|null>(null);
  const [selectedFolder,setSelectedFolder]=useState('');
  const parentOf=(path:string)=>path.includes('/')?path.slice(0,path.lastIndexOf('/')):'';
  const [scratch,setScratch]=useState(false);
  const memoryFiles=useRef<Record<string,string>>({...exampleFiles});
 
  const checkSequence=useRef(0);
  const [line, setLine] = useState({line:1,col:1});
  const autoScanned = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);
  const fileSeq = useRef(0);
  const demo = !isDesktop;
  const dirty = source !== saved;
  const running = status === 'running' || busy;
  useEffect(()=>{
    if(!isDesktop||status!=='running'){setDeploymentProgress(null);return;}
    let active=true,pending=false;
    const poll=async()=>{if(pending)return;pending=true;try{
      const progress=await invoke<DeploymentProgress|null>('deployment_progress');
      if(active)setDeploymentProgress(progress&&typeof progress.stage==='string'&&Number.isFinite(progress.elapsedSecs)&&Number.isFinite(progress.timeoutSecs)?progress:null);
    }catch{if(active)setDeploymentProgress(null);}finally{pending=false;}};
    void poll();const timer=setInterval(()=>void poll(),1000);
    return()=>{active=false;clearInterval(timer);};
  },[status]);
  const virtual = demo || scratch;
  const iosProject=!!project?.files.includes('Package.swift')&&!!project?.files.includes('xtool.yml');
  const engine=useSwiftEngine({current,source,files:project?.files??[],virtual,editorRef,onProblems:setProblemItems});
  const hasDirtyTabs=dirty||tabs.some(p=>p!==current&&buffers.current.get(p)?.source!==buffers.current.get(p)?.saved);
  const localChanges=tabs.filter(p=>p===current?dirty:buffers.current.get(p)?.source!==buffers.current.get(p)?.saved);
  const changePaths=[...new Set([...Object.keys(diskChanges),...localChanges])];
  const allowClose=useRef(false);
  useEffect(()=>{
    if(!isDesktop)return;
    void invoke('set_workspace_dirty',{dirty:hasDirtyTabs||scratch}).catch(()=>{});
  },[hasDirtyTabs,scratch]);
  useEffect(()=>{
    const protect=(e:BeforeUnloadEvent)=>{if(!allowClose.current&&(hasDirtyTabs||scratch||running)){e.preventDefault();e.returnValue='';}};
    window.addEventListener('beforeunload',protect);return()=>window.removeEventListener('beforeunload',protect);
  },[hasDirtyTabs,scratch,running]);
  const remember=()=>{if(current)buffers.current.set(current,{source,saved});};
  const clearTabs=()=>{setRecentFiles([]);setSelectedFolder('');syncEpoch.current++;setDiskChanges({});setReviewPath('');setLocalReview('');engine.reset();buffers.current.clear();setTabs([]);setSplitPath('');setReferences([]);setScratchResult(null);};
  const setDocument=(path:string,b:Buffer)=>{setRecentFiles(prev=>[path,...prev.filter(p=>p!==path)].slice(0,40));setSelectedFolder(parentOf(path));checkSequence.current++;setChecked(false);setProblemItems([]);setCurrent(path);setSource(b.source);setSaved(b.saved);setLine({line:1,col:1});setTabs(prev=>prev.includes(path)?prev:[...prev,path]);const m=editorRef.current?.getModel();if(m){for(const owner of ['xdev-sourcekit','xdev-swift-parser','xdev-quick-check'])monaco.editor.setModelMarkers(m,owner,[]);}};
  const appendLog = useCallback((text:string) => {setLogs(prev => [...prev.slice(-499), {time:new Date().toLocaleTimeString([], {hour12:false}), text}]);const help=faqForLog(text);if(help&&help!=='connected')setFailureHelp(help);}, []);

  useEffect(() => {
    if (!isDesktop) return;
    let disposed = false;
    const unlisteners: (()=>void)[] = [];
    const subscribe = async () => {
      try {
        const a = await listen<string>('xdev-log', e => appendLog(e.payload));
        if (disposed) { a(); return; }
        unlisteners.push(a);
        const b = await listen<string>('xdev-status', e => setStatus(e.payload));
        if (disposed) { b(); return; }
        unlisteners.push(b);
        const c=await listen('xdev-close-requested',()=>{
          if(window.confirm('Close XDev? Unsaved edits and active managed commands may be lost.')){
            allowClose.current=true;void invoke('confirm_exit').catch(()=>{allowClose.current=false;setNotice('Unable to close XDev. Please try again.');});
          }
        });
        if(disposed){c();return;}unlisteners.push(c);
      } catch {
        if (!disposed) setNotice('Could not subscribe to build output. Restart XDev and try again.');
      }
    };
    void subscribe();
    return () => { disposed = true; unlisteners.forEach(stop => stop()); };
  }, [appendLog]);

  useEffect(() => { if(logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; },[logs, logOpen]);

  const openFile = async (path:string, preserveCheck = true):Promise<boolean> => {
    if(formatLock.current||fileBusy)return false;
    if(path===current&&preserveCheck)return true;
    if(preserveCheck&&!tabs.includes(path)&&tabs.length>=30){setNotice('Close a tab before opening another (30 tab limit).');return false;}
    if(preserveCheck)remember();
    const sequence=++fileSeq.current;setFileBusy(true);
    try{let b=buffers.current.get(path);if(!b){const text=virtual?memoryFiles.current[path]:await invoke<string>('read_file',{path});if(typeof text!=='string')throw Error('File is unavailable.');b={source:text,saved:text};buffers.current.set(path,b);}if(sequence!==fileSeq.current)return false;setDocument(path,b);setNotice('');return true;}
    catch(error){if(sequence===fileSeq.current)setNotice('Could not open file: '+String(error));return false;}
    finally{if(sequence===fileSeq.current)setFileBusy(false);}
  };
  const closeTab=async(path:string)=>{if(fileBusy||formatLock.current)return;const b=path===current?{source,saved}:buffers.current.get(path);if(b&&b.source!==b.saved&&!window.confirm('Discard unsaved changes in this tab?'))return;
    if(path===current){const next=tabs.filter(p=>p!==path).at(-1);if(next&&!await openFile(next,false))return;if(!next){setCurrent('');setSource('');setSaved('');setProblemItems([]);}}
    syncEpoch.current++;setDiskChanges(prev=>{const next={...prev};delete next[path];return next;});buffers.current.delete(path);setTabs(prev=>prev.filter(p=>p!==path));if(splitPath===path)setSplitPath('');engine.close(path);};
  const jumpTo=async(hit:SearchHit)=>{if(await openFile(hit.path)){setPage('workspace');setJump(hit);}};
  useEffect(()=>{if(!jump||jump.path!==current)return;const timer=setTimeout(()=>{const e=editorRef.current,pos=e?.getModel()?.validatePosition({lineNumber:jump.line,column:jump.column});if(e&&pos){e.setPosition(pos);e.revealPositionInCenter(pos);e.focus();setJump(null);}},100);return()=>clearTimeout(timer);},[jump,current,page]);

  const refreshHistory=async()=>{
    if(demo)return null;
    try{const next=await invoke<RecentList>('recent_projects');if(!next||!Array.isArray(next.entries))return null;setHistory(next);setHistoryError('');return next;}
    catch(e){setHistoryError(typeof e==='string'?e:'Recent project history is unavailable.');return null;}
  };
  const saveCurrentView=()=>{
    if(!virtual&&project?.historyId)saveWorkspaceView(project.historyId,{tabs,current,line:line.line,column:line.col,recentFiles});
  };
  // Only metadata is persisted. Source buffers and terminal contents never enter history.
  useEffect(()=>{if(!project?.historyId||virtual||fileBusy)return;const timer=setTimeout(saveCurrentView,200);return()=>clearTimeout(timer);},[project?.historyId,tabs,current,line.line,line.col,recentFiles,fileBusy,virtual]);
  useEffect(()=>{
    if(!project?.historyId||virtual||fileBusy)return;
    window.addEventListener('pagehide',saveCurrentView);
    return()=>window.removeEventListener('pagehide',saveCurrentView);
  },[project?.historyId,tabs,current,line.line,line.col,recentFiles,fileBusy,virtual]);
  const loadProject=async(result:Project,created=false)=>{
    ++fileSeq.current;clearTabs();setScratch(false);setProject(result);setChecks(null);autoScanned.current=false;
    setCurrent('');setSource('');setSaved('');setQuery('');setPage('workspace');setNotice('');
    const remembered=!demo&&result.historyId?readWorkspaceView(result.historyId):null;
    const view=remembered?filterWorkspaceView(remembered,result.files):null;
    const first=view?view.current:created?(result.files.find(p=>p.endsWith('ContentView.swift'))??result.files[0]):(result.files.find(p=>p.endsWith('.swift'))??result.files[0]);
    if(view){setTabs(view.tabs);setRecentFiles(view.recentFiles);}
    if(first){
      try{const text=demo?memoryFiles.current[first]:await invoke<string>('read_file',{path:first});if(typeof text!=='string')throw Error('File is unavailable.');setDocument(first,{source:text,saved:text});buffers.current.set(first,{source:text,saved:text});if(view)setJump({path:first,line:view.line,column:view.column});}
      catch{setNotice('Workspace opened, but its last file is unavailable. Choose another file.');}
    }
    appendLog(demo?'Opened the browser editor demo.':result.files.includes('Package.swift')&&result.files.includes('xtool.yml')?'iOS workspace opened. Run uses xtool.':'General workspace opened. Use Terminal for its own development commands.');
    void refreshHistory();
  };
  const changeWorkspace=async(select:()=>Promise<Project|null>,automatic=false)=>{
    if(openingWorkspace.current||formatLock.current||fileBusy||running)return;
    if(!automatic&&(hasDirtyTabs||scratch)&&!window.confirm('Discard temporary or unsaved changes before opening a project?'))return;
    openingWorkspace.current=true;saveCurrentView();setFileBusy(true);
    try{const result=await select();if(result)await loadProject(result);}
    catch(e){setNotice('Could not open project: '+String(e));}
    finally{openingWorkspace.current=false;setFileBusy(false);}
  };
  const chooseProject=()=>changeWorkspace(async()=>{if(demo){memoryFiles.current={...exampleFiles};return {root:'Editor demo',files:Object.keys(exampleFiles)};}return invoke<Project|null>('choose_project');});
  const openRecent=(id:string)=>changeWorkspace(()=>invoke<Project>('open_recent',{id}));
  const forgetRecent=async(id:string)=>{try{await invoke('forget_recent',{id});forgetWorkspaceView(id);setProject(prev=>prev?.historyId===id?{...prev,historyId:undefined}:prev);await refreshHistory();}catch(e){setNotice(String(e));}};
  const clearRecents=async()=>{if(!window.confirm('Clear recent project history and saved tab locations? Project files will not be deleted.'))return;try{await invoke('clear_recents');clearWorkspaceViews();setProject(prev=>prev?{...prev,historyId:undefined}:prev);await refreshHistory();}catch(e){setNotice(String(e));}};
  const closeWorkspace=async()=>{
    if(fileBusy||running||formatLock.current||!project)return;
    if((hasDirtyTabs||scratch)&&!window.confirm('Discard temporary or unsaved changes and close this workspace?'))return;
    saveCurrentView();setFileBusy(true);
    try{if(!demo)await invoke('close_project',{forgetLast:!scratch});clearTabs();setProject(null);setScratch(false);setCurrent('');setSource('');setSaved('');setPage('workspace');void refreshHistory();}
    catch(e){setNotice(String(e));}finally{setFileBusy(false);}
  };
  useEffect(()=>{
    if(demo||startupDone.current)return;startupDone.current=true;
    // Do not reopen on the first-run onboarding screen.
    if(page!=='workspace'){void refreshHistory();return;}
    setFileBusy(true);openingWorkspace.current=true;
    void (async()=>{try{const next=await refreshHistory();if(reopen&&next?.last){const result=await invoke<Project>('open_recent',{id:next.last});if(result)await loadProject(result);}}catch(e){setNotice('Last workspace unavailable: '+String(e));}finally{openingWorkspace.current=false;setFileBusy(false);}})();
  },[]);

  const removeDiskChange=(path:string)=>setDiskChanges(prev=>{if(!Object.hasOwn(prev,path))return prev;const next={...prev};delete next[path];return next;});
  const inspectDisk=async(path:string,baseline:string,epoch:number)=>{
    let disk:string|null=null;
    try{disk=await invoke<string>('read_file',{path});if(typeof disk!=='string')disk=null;}catch{/* Keep the editor version when disk is unavailable. */}
    if(epoch!==syncEpoch.current||!buffers.current.has(path))return;
    const change=compareDisk(path,{source:baseline,saved:baseline},disk);
    if(change)setDiskChanges(prev=>{if(prev[path]?.disk===change.disk)return prev;return {...prev,[path]:change};});
    else removeDiskChange(path);
  };
  // Poll the open document, and recheck when focus returns. Never reload text automatically.
  useEffect(()=>{
    if(virtual||!project||!current||fileBusy||formatting||running||reviewPath||page!=='workspace')return;
    const epoch=++syncEpoch.current;
    const scan=async()=>{if(pollBusy.current||document.hidden)return;pollBusy.current=true;try{await inspectDisk(current,saved,epoch);}finally{pollBusy.current=false;}};
    const timer=window.setInterval(()=>void scan(),5000);
    const focus=()=>{void scan();void Promise.all([invoke<string[]>('refresh_files'),invoke<string[]>('refresh_folders')]).then(([files,folders])=>{if(epoch===syncEpoch.current&&Array.isArray(files)&&Array.isArray(folders))setProject(prev=>prev?.root===project.root?{...prev,files,folders}:prev);}).catch(()=>{});};window.addEventListener('focus',focus);
    return()=>{syncEpoch.current++;window.clearInterval(timer);window.removeEventListener('focus',focus);};
  },[project?.root,current,saved,virtual,fileBusy,formatting,running,reviewPath,page]);
  const reviewChange=async(path:string)=>{
    if(fileBusy||formatLock.current)return;
    if(path!==current&&!await openFile(path))return;
    setReviewPath(path);
  };
  const applyDiskChoice=(choice:'disk'|'editor')=>{
    const change=diskChanges[reviewPath];if(!change||reviewPath!==current)return;
    if(choice==='disk'&&dirty&&!window.confirm('Replace your unsaved editor changes with the reviewed disk version?'))return;
    const result=resolveDisk({source,saved},change,choice);if(!result)return;
    syncEpoch.current++;buffers.current.set(current,result);setSource(result.source);setSaved(result.saved);removeDiskChange(current);setReviewPath('');
    if(choice==='disk'){engine.save(current,result.saved);setNotice('Loaded the reviewed disk version.');}
    else setNotice('Editor version kept. Save to replace the reviewed disk version; newer changes will still be blocked.');
  };
  const refreshFiles = async () => {
    if (!project || fileBusy) return;
    setFileBusy(true);
    try {
      const files = virtual ? Object.keys(memoryFiles.current) : await invoke<string[]>('refresh_files');
      const folders=virtual?project.folders??[]:await invoke<string[]>('refresh_folders');
      setProject(prev=>prev ? {...prev, files,folders} : prev);
      if(!virtual){
        // Sequential reads preserve the current project scope and bound each IPC payload.
        const epoch=++syncEpoch.current;
        for(const [path,b] of buffers.current){const baseline=path===current?saved:b.saved;await inspectDisk(path,baseline,epoch);}
      }
      setNotice(current && !files.includes(current) ? 'The open file is no longer listed. Save may fail; copy any unsaved changes before switching files.' : 'Project files refreshed.');
    } catch (error) { setNotice('Could not refresh project: ' + String(error)); }
    finally { setFileBusy(false); }
  };

  const canFormat = ['swift','json','javascript','typescript','html','css'].includes(languageOf(current));
  const formatDocument = async ():Promise<string|null> => {
    const editor=editorRef.current;const model=editor?.getModel();if(!editor||!model||!current||formatLock.current||fileBusy||!canFormat)return null;
    const sequence=fileSeq.current;const before=model.getValue();const revision=model.getVersionId();formatLock.current=true;setFormatting(true);setNotice('');
    try {
      if(languageOf(current)==='swift'){
        if(demo)throw Error('Swift formatting requires the native Windows app with Swift 6+ in WSL. Try example.json in the browser demo.');
        const formatted=await invoke<string>('format_swift',{content:before,scratch});
        if(fileSeq.current!==sequence||model.isDisposed()||model.getVersionId()!==revision)throw Error('The document changed while formatting. Try again.');
        if(formatted!==before){editor.pushUndoStop();editor.executeEdits('xdev.swift-format',[{range:model.getFullModelRange(),text:formatted}]);editor.pushUndoStop();}
      }else{const action=editor.getAction('editor.action.formatDocument');if(!action?.isSupported())throw Error('No formatter is available for this document.');await action.run();}
      if(fileSeq.current!==sequence||model.isDisposed())throw Error('The document changed while formatting.');
      const value=model.getValue();setSource(value);setNotice(value===before?'No formatting changes.':'Document formatted. Save to write changes.');return value;
    }catch(error){setNotice('Formatting unavailable: '+String(error));return null;}finally{formatLock.current=false;setFormatting(false);}
  };

  const saveFile = async ():Promise<boolean> => {
    if (!current || fileBusy || formatLock.current) return false;
    if (virtual) {memoryFiles.current[current]=source;buffers.current.set(current,{source,saved:source});setSaved(source);setNotice('Saved in memory only.');return true;}
    const path = current;
    let content=source;
    if(editorImport.options.formatOnSave&&canFormat&&editorRef.current?.getModel()&&page==='workspace'){const formatted=await formatDocument();if(formatted===null)return false;content=formatted;}
    setFileBusy(true);
    try {
      syncEpoch.current++;
      await invoke('save_file', {path,content,expected:saved});
      removeDiskChange(path);
      setSaved(content);buffers.current.set(path,{source:content,saved:content});engine.save(path,content);appendLog('Saved ' + path); setNotice('');
      return true;
    } catch(error) { setNotice('Could not save file: ' + String(error)); if(String(error).includes('File changed on disk')){const epoch=++syncEpoch.current;await inspectDisk(path,saved,epoch);} return false; }
    finally { setFileBusy(false); }
  };

  const createWorkspace = async (name:string) => {
    if(!createKind||fileBusy||formatLock.current||running)return;
    if(createKind==='folder'?!validFolder(name):createKind!=='project'&&!validFile(name))return;
    if(createKind!=='file'&&createKind!=='folder'&&(hasDirtyTabs||scratch&&project)&&!window.confirm('Leave or replace the current unsaved workspace content?'))return;
    setFileBusy(true);setNotice('');
    const kind=createKind;
    try{
      if(kind==='folder'){
        if(!project)return;
        let folders=project.folders??[];
        if(virtual){const parent=parentOf(name);if(parent&&!folders.includes(parent)&&!project.files.some(p=>p.startsWith(parent+'/')))throw Error('Parent folder does not exist.');if(folders.includes(name)||project.files.some(p=>p===name||p.startsWith(name+'/')))throw Error('Folder already exists.');folders=[...folders,name];}
        else folders=await invoke<string[]>('create_folder',{path:name});
        setProject({...project,folders});setSelectedFolder(name);
      }else if(kind==='file'){
        if(!project)return;if(tabs.length>=30)throw Error('Close a tab before creating another (30 tab limit).');remember();
        let files:string[];
        if(virtual){if(Object.hasOwn(memoryFiles.current,name))throw Error('File already exists.');if(name.includes('/')&&!Object.keys(memoryFiles.current).some(p=>p.startsWith(name.slice(0,name.lastIndexOf('/')+1)))&&!(project.folders??[]).includes(parentOf(name)))throw Error('Parent folder does not exist.');memoryFiles.current[name]='';files=Object.keys(memoryFiles.current);}
        else files=await invoke<string[]>('create_file',{path:name});
        setProject({...project,files});setDocument(name,{source:'',saved:''});buffers.current.set(name,{source:'',saved:''});
      }else if(kind==='scratch'){
        saveCurrentView();if(!demo&&project&&!scratch)await invoke('close_project',{forgetLast:false});
        clearTabs();memoryFiles.current={[name]:name.endsWith('.swift')?'print("Hello, XDev!")\n':name.endsWith('.json')?'{"hello": true}':'// Start coding\n'};
        setScratch(true);setProject({root:'Scratch workspace',files:[name]});setDocument(name,{source:memoryFiles.current[name],saved:memoryFiles.current[name]});buffers.current.set(name,{source:memoryFiles.current[name],saved:memoryFiles.current[name]});setQuery('');
      }else{
        saveCurrentView();
        const result=demo?{root:name,files:['Sources/'+name+'/ContentView.swift','Package.swift','xtool.yml']}:await invoke<Project|null>('create_project',{name});
        if(!result)return;
        if(demo)memoryFiles.current={[result.files[0]]:exampleFiles['Sources/Hello/ContentView.swift'],'Package.swift':'// Browser demonstration only\n','xtool.yml':'version: 1\n'};
        await loadProject(result,true);
      }
      if(kind!=='folder'){fileSeq.current++;checkSequence.current++;setChecked(false);setProblemItems([]);}setCreateKind(null);setPage('workspace');setExplorerOpen(true);setNotice(kind==='scratch'?'Scratch file ready. Changes stay in memory.':demo?'Created in browser demo memory.':'Created successfully.');
    }catch(error){setNotice('Could not create: '+String(error));setCreateKind(null);}
    finally{setFileBusy(false);}
  };
  const deleteProjectFile=async(path:string)=>{
    if(!project||fileBusy||formatLock.current||running)return;
    const b=path===current?{source,saved}:buffers.current.get(path);
    if(b&&b.source!==b.saved){setNotice('Save or discard unsaved changes before deleting this file.');return;}
    setFileBusy(true);
    try{
      const expected=b?.saved??(virtual?memoryFiles.current[path]:await invoke<string>('read_file',{path}));
      if(typeof expected!=='string')throw Error('File is unavailable.');
      if(!window.confirm('Permanently delete '+path+'? This cannot be undone.'))return;
      let files:string[];
      if(virtual){delete memoryFiles.current[path];files=Object.keys(memoryFiles.current);}
      else files=await invoke<string[]>('delete_file',{path,expected});
      ++syncEpoch.current;++fileSeq.current;
      setProject({...project,files});buffers.current.delete(path);setTabs(prev=>prev.filter(p=>p!==path));removeDiskChange(path);engine.close(path);
      if(reviewPath===path)setReviewPath('');if(splitPath===path)setSplitPath('');
      if(current===path){setCurrent('');setSource('');setSaved('');setProblemItems([]);setSelectedFolder(parentOf(path));}
      setNotice('Deleted '+path);
    }catch(error){setNotice('Could not delete: '+String(error));}finally{setFileBusy(false);}
  };
  const navigateSwift=async(method:'definition'|'references')=>{try{const result=await engine.navigate(method);if(method==='definition'&&result.length===1){const r=result[0];await jumpTo({path:r.path,line:r.range.start.line+1,column:r.range.start.character+1});}else{setReferences(result);setOutputTab('references');setLogOpen(true);if(!result.length)setNotice('No matching location inside the open project.');}}catch{setNotice('Language server navigation unavailable.');}};
  const searchProject=async(query:string)=>{remember();const local=new Map(buffers.current);if(virtual){for(const [path,text] of Object.entries(memoryFiles.current))if(!local.has(path))local.set(path,{source:text,saved:text});const hits=searchBuffers(local,query);return {hits,limited:hits.length>=200};}const r=await invoke<{hits:SearchHit[];limited:boolean}>('search_project',{query});const unsaved=new Map([...local].filter(([,b])=>b.source!==b.saved));const hits=[...searchBuffers(unsaved,query),...r.hits.filter(h=>!unsaved.has(h.path))];return {hits:hits.slice(0,200),limited:r.limited||hits.length>=200};};
  const runScratch=async()=>{if(!scratch||demo||!current.endsWith('.swift')||scratchBusy)return;if(!window.confirm('Run this trusted Swift script in default WSL? It has your WSL user permissions and is not sandboxed. Output is temporary.'))return;const seq=fileSeq.current;setScratchBusy(true);setScratchResult(null);setOutputTab('scratch');setLogOpen(true);try{const r=await invoke<{ok:boolean;output:string;message:string}>('run_swift_scratch',{content:source});if(seq===fileSeq.current)setScratchResult(r);}catch{if(seq===fileSeq.current)setScratchResult({ok:false,output:'',message:'Scratch execution unavailable. Verify Swift and GNU timeout in WSL.'});}finally{setScratchBusy(false);}};
  const saveAllForBuild=async()=>{remember();const others=[...buffers.current].filter(([p,b])=>p!==current&&b.source!==b.saved);if(others.length&&!window.confirm('Save all other modified tabs before building? Format-on-save applies only to the active editor.'))return false;try{if(dirty&&!await saveFile())return false;setFileBusy(true);for(const [path,b] of others){syncEpoch.current++;await invoke('save_file',{path,content:b.source,expected:b.saved});removeDiskChange(path);buffers.current.set(path,{source:b.source,saved:b.source});engine.save(path,b.source);}return true;}catch{setNotice('Could not save all tabs. Build cancelled.');return false;}finally{setFileBusy(false);}};
  const checkCode=async()=>{
    const model=editorRef.current?.getModel();if(!model||checkBusy||fileBusy)return;
    const seq=++checkSequence.current;const revision=model.getVersionId();const language=languageOf(current);
    setCheckBusy(true);setLogOpen(true);setOutputTab('problems');setNotice('');
    try{
      if(language==='swift'){
        if(demo)throw Error('Swift syntax checking needs the installed desktop app and WSL Swift. Use a JSON or TypeScript scratch file in the browser.');
        const result=await invoke<{ok:boolean;diagnostics:Problem[]}>('check_swift',{content:model.getValue(),scratch});
        if(seq!==checkSequence.current||model.isDisposed()||model.getVersionId()!==revision)return;
        monaco.editor.setModelMarkers(model,'xdev-swift-parser',result.diagnostics.map(p=>({startLineNumber:p.line,startColumn:p.column,endLineNumber:p.line,endColumn:p.column+1,message:p.message,severity:p.severity==='error'?monaco.MarkerSeverity.Error:monaco.MarkerSeverity.Warning})));
        setProblemItems(readProblems(model));setChecked(true);setNotice(result.ok?'Swift syntax parsed successfully. Types and iOS SDK were not checked.':'Swift syntax errors found. Select a problem to jump to it.');
      }else if(language==='json'){
        const errors:ParseError[]=[];parse(model.getValue(),errors,{allowTrailingComma:false,disallowComments:true});
        const markers=errors.slice(0,200).map(e=>{const start=model.getPositionAt(e.offset),end=model.getPositionAt(e.offset+Math.max(1,e.length));return {startLineNumber:start.lineNumber,startColumn:start.column,endLineNumber:end.lineNumber,endColumn:end.column,message:printParseErrorCode(e.error),severity:monaco.MarkerSeverity.Error};});
        monaco.editor.setModelMarkers(model,'xdev-quick-check',markers);setProblemItems(readProblems(model));setChecked(true);setNotice(errors.length?'JSON syntax errors found.':'JSON syntax check passed.');
      }else if(language==='typescript'||language==='javascript'){
        const worker=await (language==='typescript'?monaco.languages.typescript.getTypeScriptWorker():monaco.languages.typescript.getJavaScriptWorker());
        const client=await worker(model.uri);const [syntax,semantic]=await Promise.all([client.getSyntacticDiagnostics(model.uri.toString()),client.getSemanticDiagnostics(model.uri.toString())]);
        if(seq!==checkSequence.current||model.isDisposed()||model.getVersionId()!==revision)return;
        const markers=[...syntax,...semantic].slice(0,200).map(d=>{const start=model.getPositionAt(d.start??0),end=model.getPositionAt((d.start??0)+(d.length??1));return {startLineNumber:start.lineNumber,startColumn:start.column,endLineNumber:end.lineNumber,endColumn:end.column,message:typeof d.messageText==='string'?d.messageText:d.messageText.messageText,severity:d.category===1?monaco.MarkerSeverity.Error:monaco.MarkerSeverity.Warning};});
        monaco.editor.setModelMarkers(model,'xdev-quick-check',markers);setProblemItems(readProblems(model));setChecked(true);setNotice('TypeScript language worker check finished.');
      }else{
        setProblemItems(readProblems(model));setChecked(true);setNotice('Showing current editor diagnostics; this is not a build or runtime test.');
      }
    }catch(error){if(seq===checkSequence.current)setNotice('Check unavailable: '+String(error));}
    finally{setCheckBusy(false);}
  };
  const selectProblem=(p:Problem)=>{const editor=editorRef.current;if(editor){editor.setPosition({lineNumber:p.line,column:p.column});editor.revealPositionInCenter({lineNumber:p.line,column:p.column});editor.focus();}};
  const pendingWirelessRun=useRef<{cancelled:boolean}|null>(null);
  const runProject = async (buildOnly=false,packageOnly=false) => {
    if (virtual || !project || running || fileBusy || formatLock.current) return;
    if(!iosProject){setNotice('This is a general workspace. Use Terminal for its own build or run commands. iOS Run requires Package.swift and xtool.yml.');return;}
    if(Object.keys(diskChanges).length){setNotice('Review external file changes before building or running.');return;}
    if(!buildOnly&&!packageOnly&&layout.connection==='wifi'){
      // Recheck native authority at click time; do not rely on the renderer's last poll.
      const pending={cancelled:false};pendingWirelessRun.current=pending;
      setBusy(true);setNotice('Checking wireless connection…');
      try{
        let live=await refreshWireless();
        if(live?.canReconnect&&!pending.cancelled){
          setNotice('Reconnecting to the last verified iPhone…');
          try{const result=await invoke<ActionResult>('wireless_reconnect');if(!result.ok)throw Error(result.message);live=await refreshWireless();}
          catch{setNotice('Reconnect could not start. Open Settings → Devices & deployment to reconnect.');return;}
        }
        const deadline=Date.now()+85000;
        while(!pending.cancelled&&live?.phase==='connecting'&&Date.now()<deadline){
          setNotice('Connecting to paired iPhone… Run will continue once developer services are verified.');
          await new Promise(resolve=>setTimeout(resolve,750));
          live=await refreshWireless();
        }
        if(pending.cancelled){setNotice('Pending Wi-Fi run cancelled. Connection may continue in Settings.');return;}
        if(live?.phase!=='connected'){
          const message=live?.message??'Wireless status unavailable. Check your Windows device tools.';
          setNotice(message+' Open Settings → Devices & deployment to reconnect; existing pairing is kept.');
          appendLog(message);setLogOpen(true);setOutputTab('logs');return;
        }
      }finally{pendingWirelessRun.current=null;setBusy(false);}
    }
    if (!window.confirm((packageOnly?'Build, sign and package an IPA without installing it?':buildOnly?'Build without deploying to an iPhone?':layout.connection==='wifi'?'Build, sign and install this app over Wi-Fi?':'Run xtool for this local project over USB?')+' Swift package builds can execute code. Only run projects you trust.')) return;
    if (hasDirtyTabs && !await saveAllForBuild()) return;
    setPage('workspace'); setLogOpen(true);setOutputTab('logs'); setBusy(true); setNotice(''); setFailureHelp('connected');setStatus('running');
    try {
      const result = await invoke<ActionResult>(packageOnly?'build_signed_ipa':buildOnly?'build_project':layout.connection==='wifi'?'run_wireless':'run');
      appendLog(result.message);
      if (!result.ok) setStatus(result.message.startsWith('Wireless verification cancelled')?'cancelled':'failed');
    } catch(error) { setStatus('failed'); appendLog('Unable to start: ' + String(error)); }
    finally {setBusy(false);}
  };
  const stop = async () => {
    if(pendingWirelessRun.current){pendingWirelessRun.current.cancelled=true;setNotice('Cancelling pending Wi-Fi run…');return;}
    try {
      const result = await invoke<ActionResult>('stop');
      appendLog(result.message);
      if (!result.ok) setNotice(result.message);
    } catch(error) { setNotice('Could not stop command: ' + String(error)); }
  };
  const scanSetup = async () => {
    if (demo) { setNotice('Setup checks require the installed desktop application.'); return; }
    setChecking(true); setNotice('');
    try { setChecks(await invoke<CheckResult[]>('setup_check')); }
    catch(error) { setNotice('Setup scan failed: ' + String(error)); }
    finally { setChecking(false); }
  };

  useEffect(()=>{
    if(page==='setup' && isDesktop && !autoScanned.current){autoScanned.current=true;void scanSetup();}
  },[page]);
  const finishSetup = () => {
    if(isDesktop){try{window.localStorage.setItem('xdev.onboarding.v1','done');}catch{setNotice('Setup completion could not be saved; onboarding may appear again.');}}
    setPage('workspace');
  };

  useEffect(() => {
    const handler = (e:KeyboardEvent) => {
      if(e.defaultPrevented||e.repeat||e.isComposing||createKind||searchOpen||reviewPath||localReview||commandOpen||document.querySelector('dialog[open]')||(e.target instanceof Element&&e.target.closest(".user-terminal")))return;
      const action=shortcutForEvent(e,studio.shortcuts);if(!action)return;
      if(action==='definition'&&engine.status!=='ready')return;
      e.preventDefault();e.stopPropagation();
      switch(action){
        case 'commands':setQuickOpen(false);setCommandOpen(true);break;
        case 'settings':nav('settings');break;
        case 'open':if(!fileBusy&&!running)void chooseProject();break;
        case 'new':case 'scratch':if(!fileBusy&&!running)setCreateKind(action==='new'?'project':'scratch');break;
        case 'search':if(project&&!fileBusy){nav('workspace');setSearchOpen(true);}break;
        case 'find':if(project&&!fileBusy){nav('workspace');setQuickOpen(true);}break;
        case 'definition':void navigateSwift('definition');break;
        case 'format':if(page==='workspace')void formatDocument();break;
        case 'save':if(dirty)void saveFile();break;
        case 'explorer':nav('workspace');setExplorerOpen(!explorerOpen);break;
        case 'terminal':nav('workspace');setLogOpen(!(logOpen&&outputTab==='terminal'));setOutputTab('terminal');break;
        case 'device':nav('workspace');setDeviceOpen(!deviceOpen);break;
      }
    };
    window.addEventListener('keydown',handler,true);
    return () => window.removeEventListener('keydown',handler,true);
  });
  const mount:OnMount = editor => {
    editorRef.current=editor;editor.onDidDispose(()=>{if(editorRef.current===editor)editorRef.current=null;});
    editor.onDidChangeCursorPosition(e => setLine({line:e.position.lineNumber,col:e.position.column}));
  };

  const nav = (next:Page) => { setHelpFocus(undefined); setPage(next); setNotice(''); };
  const openHelp=(focus:FaqId='connected')=>{nav('settings');setHelpFocus(focus);};

  const commandItems:CommandItem[]=[
      ...Object.entries(labels).map(([key,label])=>({id:key,label:'Open '+label,group:'Pages',keywords:key==='settings'?'appearance device wifi usb terminal editor profile keyboard shortcuts controls':key==='setup'?'installation prerequisites':undefined,run:()=>nav(key as Page)})),
      {id:'open-project',label:'Open project folder',group:'Project',shortcut:studio.shortcuts.open,disabled:fileBusy||running,run:()=>void chooseProject()},
      {id:'new-project',label:'Create project',group:'Project',shortcut:studio.shortcuts.new,disabled:fileBusy||running,run:()=>setCreateKind('project')},
      {id:'scratch',label:'New scratch file',group:'Project',shortcut:studio.shortcuts.scratch,disabled:fileBusy||running,run:()=>setCreateKind('scratch')},
      {id:'find',label:'Find file',group:'Workspace',shortcut:studio.shortcuts.find,disabled:!project||fileBusy,run:()=>{nav('workspace');setQuickOpen(true);}},
      {id:'search',label:'Search project contents',group:'Workspace',shortcut:studio.shortcuts.search,disabled:!project||fileBusy,run:()=>{nav('workspace');setSearchOpen(true);}},
      {id:'save',label:'Save file',group:'Editor',shortcut:studio.shortcuts.save,disabled:!dirty||fileBusy||formatting,run:()=>void saveFile()},
      {id:'format',label:'Format document',group:'Editor',shortcut:studio.shortcuts.format,disabled:!current||fileBusy||formatting||!canFormat,run:()=>void formatDocument()},
      {id:'check',label:'Check code',group:'Editor',disabled:!current||fileBusy||checkBusy,run:()=>void checkCode()},
      {id:'deployment-help',label:'Open Help & FAQ',group:'Pages',keywords:'troubleshooting provisioning 409 registration signing',run:()=>openHelp()},
      {id:'ipa',label:'Package signed IPA',group:'Project',disabled:running||fileBusy||formatting||!project||virtual||!iosProject,run:()=>void runProject(false,true)},
      {id:'toggle-explorer',label:'Toggle explorer',group:'Workspace',shortcut:studio.shortcuts.explorer,run:()=>{nav('workspace');setExplorerOpen(!explorerOpen);}},
      {id:'toggle-output',label:'Toggle output',group:'Workspace',run:()=>{nav('workspace');setLogOpen(!logOpen);}},
      {id:'changes',label:'Review workspace changes',group:'Workspace',run:()=>{nav('workspace');setExplorerOpen(true);setExplorerView('changes');}},
      {id:'preview',label:'Show device preview',group:'Workspace',run:()=>{nav('workspace');setDeviceOpen(true);}},
      {id:'terminal',label:'Open terminal',group:'Workspace',run:()=>{nav('workspace');setOutputTab('terminal');setLogOpen(true);}},
      ...(project?.files??[]).slice(0,1000).map(path=>({id:'file:'+path,label:path,group:'Files',disabled:fileBusy||running,run:()=>{nav('workspace');void openFile(path);}})),
    ];
  return <div className="app-shell" data-density={appearance.density} data-accent={appearance.accent} data-nav-labels={appearance.navigationLabels} data-full-toolbar={studio.fullToolbar} data-status-bar={studio.statusBar}>
    <header className="titlebar">
      <div className="brand"><img className="brandmark" src="/xdev-mark.png" alt="" aria-hidden="true"/><div className="wordmark">XDev</div></div>
      <span className="title-separator"/>
      <ProjectMenu demo={demo} disabled={running||fileBusy||formatting} history={history} error={historyError} reopen={reopen} hasProject={!!project} onReopen={v=>{setReopen(v);if(!saveReopen(v))setNotice('Could not save startup preference.');}} onChoose={()=>void chooseProject()} onNew={()=>setCreateKind('project')} onRecent={id=>void openRecent(id)} onForget={id=>void forgetRecent(id)} onClear={()=>void clearRecents()} onCloseProject={()=>void closeWorkspace()}/>
      <div className="top-project"><Folder size={15}/><span>{project ? basename(project.root) : 'No project open'}</span></div>
      <div className="top-spacer"/><button className="command-trigger" aria-label="Open command center" onClick={()=>setCommandOpen(true)}><Search size={15}/><span>Search commands</span><kbd>{studio.shortcuts.commands}</kbd></button><div className="top-spacer"/>
      {demo && <span className="badge amber">Browser demo</span>}
      <span className="version-badge">{APP_VERSION}</span>{page==='workspace'&&studio.panelControls&&<div className="workspace-view-controls" role="group" aria-label="Workspace panels"><button className="icon-btn" title="Toggle explorer" aria-label="Toggle explorer" aria-pressed={explorerOpen} onClick={()=>setExplorerOpen(!explorerOpen)}><PanelLeft size={17}/></button><button className="icon-btn" title="Toggle output" aria-label="Toggle output" aria-pressed={logOpen} onClick={()=>setLogOpen(!logOpen)}><PanelBottom size={17}/></button><button className="icon-btn" title="Toggle device preview" aria-label="Toggle device preview" aria-pressed={deviceOpen} onClick={()=>setDeviceOpen(!deviceOpen)}><PanelRight size={17}/></button></div>}
      {studio.secondaryNav&&<button className="button ghost title-help" title="Profile and settings" aria-label="Profile and settings" onClick={()=>nav('settings')}><Settings2 size={17}/>{preferences.nickname && <span className="profile-short">{preferences.nickname}</span>}</button>}
      {studio.secondaryNav&&<button className="button ghost title-help" aria-label="Setup help" title="Setup help" onClick={()=>nav('setup')}><CircleHelp size={17}/></button>}
    </header>
    <div className="main-shell">
      <nav className="rail" aria-label="Main navigation">
        <div className="rail-group">
          {([['home',House],['workspace',Layers3],['extensions',Puzzle],['settings',Settings2],['git',GitBranch],['mcp',Code2],['profile',UserRound],['setup',CircleHelp],['updates',CloudDownload],['releases',ArrowDownToLine],['progress',History]] as const).filter(([name])=>studio.secondaryNav||moreNav||['home','workspace','extensions','settings'].includes(name)||page===name).map(([name,Icon])=>
            <button key={name} title={labels[name]} aria-label={labels[name]} aria-current={page===name?'page':undefined} className={'rail-button '+(page===name?'active':'')} onClick={()=>nav(name)}><Icon size={20} strokeWidth={1.7}/><span>{labels[name]}</span></button>)}
          {!studio.secondaryNav&&<button className="rail-button" aria-label="More navigation" title="More navigation" aria-expanded={moreNav} onClick={()=>setMoreNav(v=>!v)}><MoreHorizontal size={20}/><span>More</span></button>}
        </div>
        <div className="rail-bottom"><span className="rail-dot"/><span>LOCAL</span></div>
      </nav>
      {page==='workspace' && explorerOpen && <><aside id="xdev-explorer" className="explorer" style={{width:layout.explorerWidth,flexBasis:layout.explorerWidth}}>
        <div className="panel-title"><span>Navigator</span><div className="panel-actions"><button className="icon-btn" title="New file" aria-label="New file" disabled={!project||fileBusy||running} onClick={()=>setCreateKind('file')}><FilePlus2 size={16}/></button><button className="icon-btn" title="New folder" aria-label="New folder" disabled={!project||fileBusy||running} onClick={()=>setCreateKind('folder')}><FolderPlus size={16}/></button><button className="icon-btn" title="Refresh files" aria-label="Refresh files" disabled={!project||fileBusy} onClick={()=>void refreshFiles()}><RefreshCw size={15}/></button><button className="icon-btn" title="Hide explorer" aria-label="Hide explorer" onClick={()=>setExplorerOpen(false)}><X size={15}/></button></div></div>
        <button className="button folder-button" disabled={fileBusy || running} onClick={()=>void chooseProject()}><FolderOpen size={16}/> {demo?'Open demo files':'Open folder'}</button>
        <button className="button ghost project-create-button" disabled={fileBusy||running} onClick={()=>setCreateKind('project')}><FolderPlus size={16}/> New project</button><button className="button ghost project-create-button" disabled={fileBusy||running} onClick={()=>setCreateKind('scratch')}><Code2 size={16}/> Scratch file</button>
        <div className="navigator-switch" role="group" aria-label="Navigator view"><button aria-pressed={explorerView==='files'} onClick={()=>setExplorerView('files')}><Folder size={14}/> Files</button><button aria-pressed={explorerView==='changes'} onClick={()=>setExplorerView('changes')}><GitBranch size={14}/> Changes{changePaths.length>0&&<span className="count">{changePaths.length}</span>}</button></div>
        {explorerView==='files'?<><label className="searchbox"><Search size={14}/><input aria-label="Filter project files" placeholder="Filter files" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="project-tree">
          <button className="tree-row tree-root" onClick={()=>setSelectedFolder('')} title="Select project root"><ChevronDown size={14}/><Folder size={15}/><strong>{project?basename(project.root):'Project'}</strong></button>
          {project ? <FileTree key={project.root} files={project.files} folders={project.folders??[]} query={query} current={current} selectedFolder={selectedFolder} dirty={dirty} disabled={fileBusy||running} onOpen={p=>void openFile(p)} onFolder={setSelectedFolder} onDelete={p=>void deleteProjectFile(p)}/>:
              <div className="tree-empty">Open an iOS project or any supported source folder to browse and edit its files.</div>}
        </div>
        </>:<div className="project-tree changes-list"><div className="changes-heading"><strong>Workspace changes</strong><small>Unsaved editor changes and external file updates. Not Git history.</small></div>{changePaths.length?changePaths.map(path=><button key={path} className="change-row" disabled={fileBusy} onClick={()=>diskChanges[path]?void reviewChange(path):setLocalReview(path)}><FileIcon path={path} size={16}/><span><strong>{basename(path)}</strong><small>{path}</small></span><i className={diskChanges[path]?'external-mark':'dirty-dot'}>{diskChanges[path]?'!':''}</i></button>):<div className="tree-empty"><Check size={18}/> No pending changes.</div>}</div>}
        <div className="swift-engine"><div className="engine-label"><span className={'dot '+(engine.status==='ready'?'green':engine.status==='error'?'red':engine.status==='connecting'?'amber':'')}/><span>Swift intelligence</span></div><button className="button ghost" title={engine.message} disabled={!project||virtual||engine.status==='connecting'} onClick={()=>void engine.toggle()}>{engine.status==='ready'?'Disconnect SourceKit':engine.status==='connecting'?'Connecting…':'Connect SourceKit'}</button>{engine.status==='ready'&&<div className="engine-actions"><button className="button ghost" disabled={!current.endsWith('.swift')} onClick={()=>void navigateSwift('definition')}>Definition</button><button className="button ghost" disabled={!current.endsWith('.swift')} onClick={()=>void navigateSwift('references')}>References</button></div>}{engine.status==='error'&&<small>{engine.message}</small>}</div><div className="explorer-foot"><Code2 size={15}/> Swift Package workspace</div>
      </aside><ResizeHandle dimension="explorerWidth" value={layout.explorerWidth} onChange={value=>setLayout(prev=>({...prev,explorerWidth:value}))} label="Resize explorer" controls="xdev-explorer"/></>}
      <main className="content">
        <div className={"toolbar "+(page==="workspace"?"workspace-toolbar":"section-toolbar")}>
          <div className="breadcrumb">{page==='workspace'&&!explorerOpen&&<button className="icon-btn" onClick={()=>setExplorerOpen(true)} aria-label="Show explorer"><Menu size={18}/></button>}<span>{labels[page]}</span>{page==='workspace'&&current&&<><ChevronRight size={14}/><strong>{basename(current)}</strong></>}</div>
          <div className="toolbar-spacer"/>
          {page==='workspace'&&<>
              <details className="editor-actions" open={studio.fullToolbar||undefined}><summary aria-label="More editor actions" title="More editor actions"><MoreHorizontal size={20}/></summary><div className="editor-actions-list" onClick={e=>{if(!studio.fullToolbar&&e.target instanceof Element&&e.target.closest("button")){const details=e.currentTarget.closest("details");if(details)details.open=false;}}}>
              {project&&!virtual&&!iosProject&&<button className="button ghost" title="General workspace: run commands using its own terminal" onClick={()=>{setLogOpen(true);setOutputTab('terminal');}}><Terminal size={15}/> Workspace terminal</button>}
              <button className="button ghost" title={"Quick open ("+studio.shortcuts.find+")"} aria-label="Quick open" disabled={!project||fileBusy} onClick={()=>setQuickOpen(true)}><FileSearch size={16}/><span>Find file</span></button>
              <button className="button ghost" title={"Search project ("+studio.shortcuts.search+")"} aria-label="Search project" disabled={!project||fileBusy} onClick={()=>setSearchOpen(true)}><Search size={16}/><span>Search project</span></button>
              <button className="button ghost" title={"Format document ("+studio.shortcuts.format+")"} aria-label="Format document" disabled={!current||fileBusy||formatting||!canFormat} onClick={()=>void formatDocument()}>{formatting?<LoaderCircle size={16} className="spin"/>:<WandSparkles size={16}/>}<span>Format</span></button>
              <button className="button ghost save-btn" title={"Save ("+studio.shortcuts.save+")"} aria-label="Save" onClick={()=>void saveFile()} disabled={!dirty||fileBusy||formatting}><Save size={16}/><span>Save</span></button>
              <button className="button ghost" aria-label="Check code" title="Check code" disabled={!current||fileBusy||checkBusy} onClick={()=>void checkCode()}>{checkBusy?<LoaderCircle className="spin" size={16}/>:<ListChecks size={16}/>}<span>Check code</span></button>
              <button className="button ghost" aria-label="Package signed IPA" title="Build signed IPA without connecting an iPhone" disabled={running||fileBusy||formatting||!project||virtual||!iosProject} onClick={()=>void runProject(false,true)}><ArrowDownToLine size={15}/><span>IPA</span></button>
              </div></details>
              {scratch&&!demo&&current.endsWith('.swift')&&<button className="button primary" disabled={scratchBusy} onClick={()=>void runScratch()}><Play size={15}/>{scratchBusy?'Running script…':'Run script'}</button>}
              <button className="button ghost" aria-label="Build only" title="Build only" disabled={running||fileBusy||formatting||!project||virtual||!iosProject} onClick={()=>void runProject(true)}><Hammer size={15}/><span>Build</span></button>

              {running&&<button className="button stop-btn" onClick={()=>void stop()} disabled={demo} title="Stop active command" aria-label="Stop"><Square size={13} fill="currentColor"/><span>Stop</span></button>}
              <label className="connection-picker">{layout.connection==='wifi'?<Wifi size={14}/>:<Cable size={14}/>}<select aria-label="Run connection" value={layout.connection} disabled={running} onChange={event=>setConnection(event.currentTarget.value as ConnectionMode)}><option value="usb">USB</option><option value="wifi">Wi-Fi</option></select></label><button className="button primary run-btn" aria-label="Run project" title={layout.connection==='wifi'?'Build, sign and install via Wi-Fi':'Build and deploy via USB'} disabled={running||fileBusy||formatting||!project||virtual||!iosProject} onClick={()=>void runProject()}>{running?<LoaderCircle size={16} className="spin"/>:<Play size={15} fill="currentColor"/>}<span>{running?'Running':'Run project'}</span></button>
            </>}
        </div>
        {notice&&<div role="status" className="notice"><CircleAlert size={16}/><span>{notice}</span><button aria-label="Dismiss" className="icon-btn" onClick={()=>setNotice('')}><X size={16}/></button></div>}
        <div style={{display:page==='workspace'?'contents':'none'}}>
          <div className="workspace-body">
            <section className="editor-region" aria-label="Code editor">
              {Object.keys(diskChanges).length>0&&<div className="external-strip"><CircleAlert size={16}/><span>{Object.keys(diskChanges).length} external file change{Object.keys(diskChanges).length===1?'':'s'} · editor content preserved</span><button className="button ghost" disabled={fileBusy} onClick={()=>void reviewChange(Object.hasOwn(diskChanges,current)?current:Object.keys(diskChanges)[0])}>Review changes</button></div>}
              {current?<><div className="editor-tabs"><div className="tab-scroll" role="tablist" aria-label="Open files">{tabs.map(path=><div key={path} className={'editor-file-tab '+(path===current?'active editor-tab':'')}><button role="tab" aria-selected={path===current} onClick={()=>void openFile(path)}><FileIcon path={path} size={14}/><span>{basename(path)}</span>{diskChanges[path]&&<span className="external-mark" title="Changed outside XDev">!</span>}{(path===current?dirty:buffers.current.get(path)?.source!==buffers.current.get(path)?.saved)&&<i className="dirty-dot"/>}</button><button className="icon-btn tab-close" aria-label={'Close '+basename(path)} onClick={()=>void closeTab(path)}><X size={13}/></button></div>)}</div><button className="icon-btn" title="Split reference view" aria-label="Split reference view" disabled={tabs.length<2&&!splitPath} onClick={()=>setSplitPath(splitPath?'':tabs.find(p=>p!==current)??'')}><Columns2 size={16}/></button><span className="tab-lang">{languageOf(current)}</span></div>
                {virtual&&<div className="demo-strip">{scratch?'Scratch workspace · in-memory files only.':'Browser demo · file changes are temporary; native build actions are disabled.'}</div>}
                <div className="editor-split-area"><div className="editor-wrap"><Editor language={languageOf(current)} value={source} onValidate={()=>{const m=editorRef.current?.getModel();if(m)setProblemItems(readProblems(m));}} onChange={value=>{setSource(value??'');setChecked(false);checkSequence.current++;const m=editorRef.current?.getModel();if(m){monaco.editor.setModelMarkers(m,'xdev-swift-parser',[]);monaco.editor.setModelMarkers(m,'xdev-quick-check',[]);monaco.editor.setModelMarkers(m,'xdev-sourcekit',[]);setProblemItems(readProblems(m));}}} beforeMount={editorTheme} onMount={mount} theme={preferences.theme} options={{automaticLayout:true, fontSize:preferences.fontSize, fontFamily:'Cascadia Code, Consolas, monospace', fontLigatures:studio.ligatures, cursorStyle:studio.cursor, minimap:{enabled:preferences.minimap}, scrollbar:{verticalScrollbarSize:9,horizontalScrollbarSize:9}, smoothScrolling:studio.smoothScroll, lineHeight:studio.lineHeight, padding:{top:22,bottom:22}, scrollBeyondLastLine:false, renderLineHighlight:'gutter', readOnly:fileBusy, tabSize:editorImport.options.tabSize,insertSpaces:editorImport.options.insertSpaces,detectIndentation:false,lineNumbers:editorImport.options.lineNumbers,autoClosingBrackets:editorImport.options.autoClosingBrackets, wordWrap:preferences.wordWrap?'on':'off',...extensionEditorOptions(preferences.enabledExtensions),...(studio.whitespace!=="selection"?{renderWhitespace:studio.whitespace}:{})}} loading={<div className="editor-loading"><LoaderCircle className="spin"/>Loading editor…</div>}/></div>{splitPath&&<aside className="split-reference"><div className="split-head"><span>Reference · {basename(splitPath)}</span><button className="icon-btn" aria-label="Collapse split" onClick={()=>setSplitPath('')}><X size={15}/></button></div><div className="split-code"><Editor language={languageOf(splitPath)} value={splitPath===current?source:buffers.current.get(splitPath)?.source??''} theme={preferences.theme} options={{readOnly:true,domReadOnly:true,automaticLayout:true,minimap:{enabled:false},fontSize:preferences.fontSize,scrollBeyondLastLine:false,wordWrap:'on'}}/></div></aside>}</div>
              </>:<div className="empty-editor">
                <div className="hero-symbol"><img src="/xdev-mark.png" alt="" /></div><h1>Your iOS workspace</h1><p>Start a new SwiftUI app, open an existing project, or try a quick code experiment.</p>
                <button className="button primary" disabled={fileBusy || running} onClick={()=>void chooseProject()}><FolderOpen size={17}/>{demo?'Try editor demo':'Open project folder'}<ArrowRight size={16}/></button>
                {!demo&&history.entries.length>0&&<div className="welcome-recent"><h3>Recent projects</h3><RecentProjects entries={history.entries} disabled={running||fileBusy} onRecent={id=>void openRecent(id)} onForget={id=>void forgetRecent(id)}/></div>}<div className="welcome-create"><button className="button" disabled={fileBusy||running} onClick={()=>setCreateKind('project')}><FolderPlus size={17}/> Create project</button><button className="button" disabled={fileBusy||running} onClick={()=>setCreateKind('scratch')}><Code2 size={17}/> New scratch file</button></div><div className="welcome-actions"><button className="text-button" onClick={()=>nav('setup')}><Settings2 size={15}/> Check setup <ChevronRight size={14}/></button><button className="text-button" onClick={()=>nav('updates')}><CloudDownload size={15}/> xtool updates <ChevronRight size={14}/></button></div>
              </div>}
            </section>
            {deviceOpen&&<><ResizeHandle dimension="deviceWidth" value={layout.deviceWidth} onChange={value=>setLayout(prev=>({...prev,deviceWidth:value}))} label="Resize device panel" controls="xdev-device-panel"/><aside id="xdev-device-panel" className="device-panel" style={{flexBasis:layout.deviceWidth}}>
              <div className="panel-title"><span>Device preview</span><button className="icon-btn" aria-label="Hide device preview" onClick={()=>setDeviceOpen(false)}><X size={15}/></button></div>
              {page==='workspace'&&<DevicePreview demo={demo} connected={wireless.phase==='connected'&&layout.connection==='wifi'} running={running}/>}
              <div className="transport"><div className="transport-item">{layout.connection==='wifi'?<Wifi size={17}/>:<Cable size={17}/>}<div><strong>{layout.connection==='wifi'?'Wi-Fi destination':'USB destination'}</strong><small>{layout.connection==='usb'?'Inspect USB in Settings':wireless.phase==='connected'?'Developer services verified':wireless.phase==='connecting'?'Verifying device…':wireless.phase==='failed'?'Connection needs attention':'Connect in Settings'}</small></div></div></div>
              <button className="button ghost setup-link" onClick={()=>nav('settings')}>Device settings<ArrowRight size={15}/></button>
            </aside></>}
          </div>
          {logOpen&&<ResizeHandle dimension="outputHeight" value={layout.outputHeight} onChange={value=>setLayout(prev=>({...prev,outputHeight:value}))} label="Resize output panel" controls="xdev-output"/>}
          <section id="xdev-output" aria-label="Build output" className={'output '+(!logOpen?'collapsed':'')} style={logOpen?{height:layout.outputHeight,flexBasis:layout.outputHeight}:undefined}>
            <div className="output-head"><button aria-label="Problems" className={'output-tab '+(outputTab==='problems'?'chosen':'')} onClick={()=>{setOutputTab('problems');setLogOpen(true);}}><CircleAlert size={15}/> PROBLEMS <span className="count">{problemItems.length}</span></button><button className={'output-tab '+(outputTab==='logs'?'chosen':'')} onClick={()=>{setOutputTab('logs');setLogOpen(true);}} aria-expanded={logOpen}><Terminal size={15}/> OUTPUT <span className="count">{logs.length}</span></button><button className={'output-tab '+(outputTab==='terminal'?'chosen':'')} onClick={()=>{setOutputTab('terminal');setLogOpen(true);}}><Terminal size={15}/> TERMINAL</button>{outputTab==='logs'&&<span className="output-lock" title="System-managed output; no interactive shell input"><LockKeyhole size={13}/> Read-only</span>}{references.length>0&&<button className="output-tab" onClick={()=>{setOutputTab('references');setLogOpen(true);}}>REFERENCES</button>}{(scratchResult||scratchBusy)&&<button className="output-tab" onClick={()=>{setOutputTab('scratch');setLogOpen(true);}}>SCRIPT</button>}<span className="output-status"><span className={'dot '+(status==='failed'?'red':status==='completed'?'green':running?'amber':'')}/>{deploymentProgress?deploymentProgress.cancelling?'Cancelling…':deploymentProgress.stage+' · '+deploymentProgress.elapsedSecs+'s / '+deploymentProgress.timeoutSecs+'s':statusLabel(status)}</span><div className="toolbar-spacer"/>{status==='failed'&&outputTab==='logs'&&<button className="text-button output-help" onClick={()=>openHelp(failureHelp)}>Troubleshoot</button>}{!deviceOpen&&<button className="icon-btn" title="Show device preview" aria-label="Show device preview" onClick={()=>setDeviceOpen(true)}><Smartphone size={15}/></button>}<button className="text-button muted" onClick={()=>setLogs([])} disabled={logs.length===0}>Clear</button><button className="icon-btn" aria-label={logOpen?'Collapse output':'Expand output'} onClick={()=>setLogOpen(!logOpen)}>{logOpen?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button></div>
            <UserTerminal demo={demo} visible={page==='workspace'&&logOpen&&outputTab==='terminal'}/>
            {logOpen&&outputTab==='references'&&<div className="problems-list" aria-label="Swift references">{references.length?references.map((r,i)=><button className="problem-row" key={i} onClick={()=>void jumpTo({path:r.path,line:r.range.start.line+1,column:r.range.start.character+1})}><CornerDownRight size={15}/><span>{r.path}</span><small>{r.range.start.line+1}:{r.range.start.character+1}</small></button>):<div className="problem-empty">No project-local references.</div>}</div>}
            {logOpen&&outputTab==='scratch'&&<div className="output-lines" aria-label="Scratch console"><div>{scratchBusy?'Executing trusted Swift script…':scratchResult?.message??'Run a Swift scratch script.'}</div><pre className="scratch-console">{scratchResult?.output??''}</pre></div>}
            {logOpen&&outputTab==='problems'&&<Problems items={problemItems} checked={checked} language={languageOf(current)} onSelect={selectProblem}/>}
            {logOpen&&outputTab==='logs'&&<div className="output-lines" ref={logRef} role="log" aria-live="polite">{logs.length===0?<div className="log-empty"><span className="log-prompt">›</span> Open a project to begin. Build events appear here.</div>:logs.map((entry,i)=><div className="log-row" key={i}><time>{entry.time}</time><span>{entry.text}</span></div>)}</div>}
          </section>
        </div>{page!=='workspace'&&<div className="page-scroll" key={page}><article className={'info-page '+(page==='settings'?'settings-page-host':'')}>
          {page==='home'&&<HomePage demo={demo} projectName={project?basename(project.root):null} connection={layout.connection} wirelessReady={wireless.phase==='connected'} status={statusLabel(status)} logs={logs} recents={history.entries} busy={fileBusy||running||formatting} onChoose={()=>void chooseProject()} onNew={()=>setCreateKind('project')} onScratch={()=>setCreateKind('scratch')} onWorkspace={()=>nav('workspace')} onSettings={()=>nav('settings')} onSetup={()=>nav('setup')} onOutput={()=>{nav('workspace');setOutputTab('logs');setLogOpen(true);}} onRecent={id=>void openRecent(id)} onForget={id=>void forgetRecent(id)}/>}
          {page==='settings'&&<SettingsPage projectKey={project&&!virtual&&iosProject?project.root:null} helpFocus={helpFocus} demo={demo} running={running} layout={layout} onLayout={setLayout} layoutStorageError={layoutStorageError} wireless={wireless} onRefresh={refreshWireless} preferences={preferences} onPreferences={updatePreferences} storageError={storageError} onNavigate={nav} onTerminal={()=>{nav('workspace');setOutputTab('terminal');setLogOpen(true);}} appearance={appearance} onAppearance={updateAppearance} studio={studio} onStudio={updateStudio} editorOptions={editorImport.options} onEditorOptions={options=>updateEditorImport({...editorImport,options})} reopen={reopen} onReopen={v=>{setReopen(v);if(!saveReopen(v))setNotice("Could not save startup preference.");}}/>}
          {page==='git'&&<SourceControl key={project?.root??'none'} project={project?.root??null} virtual={virtual} dirty={hasDirtyTabs} running={running} onTerminal={()=>{nav('workspace');setOutputTab('terminal');setLogOpen(true);}}/>}
          {page==='extensions'&&storageError&&<p role="alert" className="page-note">{storageError}</p>}
          {page==='mcp'&&<McpGuide/>}
          {page==='extensions'&&<><Marketplace demo={demo} state={editorImport} onChange={updateEditorImport}/><Extensions enabled={preferences.enabledExtensions} onChange={ids=>updatePreferences({...preferences,enabledExtensions:ids})}/><EditorMigration state={editorImport} preferences={preferences} onChange={updateEditorImport} onPreferences={updatePreferences}/></>}
          {page==='profile'&&<Profile preferences={preferences} onChange={updatePreferences} storageError={storageError}/>}
          {page==='updates'&&<ToolUpdates/>}
          {page==='setup'&&<SetupWizard checks={checks} checking={checking} demo={demo} onScan={()=>void scanSetup()} onFinish={finishSetup} onUpdates={()=>nav('updates')} onConnections={()=>nav('settings')}/>}
          {page==='releases'&&<><div className="page-kicker"><ArrowDownToLine size={16}/> RELEASES</div><h1>What's new</h1><p className="page-intro">Local build notes for the XDev release candidate.</p><div className="info-card release-card"><div className="release-heading"><div><span className="badge grey">{APP_CHANNEL}</span><h2>v{APP_VERSION}</h2><p>Release candidate · refined workspace and deployment reliability</p></div><div className="release-date">23 DEC 2026</div></div><h3>Included in this source build</h3><ul><li>Original graphite workspace, searchable settings, command center and dedicated local changes view.</li><li>On-demand wireless iPhone screenshot and terminal scrollback across workspace navigation.</li><li>Standalone signed IPA packaging, reconnect last verified iPhone, stage timers and safer cancellation.</li><li>File menu, recent projects, restore tabs and last file, optional startup reopening, unsaved close warning.</li><li>Verified xtool activation in WSL, official SDK download and signing prompts, and general source-folder editing.</li><li>Live wireless status across pages; Run waits for connection verification instead of repeatedly opening Settings.</li><li>User-operated PowerShell and WSL terminal sessions with a sidebar, while managed output remains protected.</li><li>Install buttons inspect compatible Open VSX snippet packages before confirmation.</li><li>Central device, workspace, profile, editor and integration settings.</li><li>Managed wireless pairing, discovery, tunnel connection and a Wi-Fi run path using a signed IPA.</li><li>Adjustable explorer, device and output panel sizes; persistent layout and connection selection.</li><li>Protected system output with build and deployment status.</li><li>USB ownership controls, local device checks, connection monitoring and redacted reports.</li><li>File explorer, Open VSX marketplace, MCP setup guide and earlier editor features.</li></ul><h3>Manually validated by the owner</h3><p>On December 22, wireless pairing, TCP tunnel, developer information, signed IPA build and wireless installation succeeded on the real iPhone through the tool CLIs. The owner also confirmed the GUI workflow worked using an iPhone hotspot, and verified wireless screen capture on December 23.</p><h3>Still requires hardware testing in XDev</h3><ul><li>New graphical wireless pairing, reconnect, deployment and failure recovery flow.</li><li>App launch, screen streaming and touch control.</li><li>Native clean-install and update path for this candidate.</li></ul><p className="page-note">These are release candidate notes. Prior hardware results are not validation of this exact installer.</p></div></>}
          {page==='progress'&&<><div className="page-kicker"><History size={16}/> DEVELOPMENT</div><h1>Build journal</h1><p className="page-intro">What is known, what has been built and what still needs the actual device.</p><div className="timeline"><div className="timeline-entry"><div className="timeline-dot verified"><Check size={14}/></div><div><span className="badge green">Owner-reported</span><h2>Phase 0 · Hello World</h2><p>The owner's Windows/WSL setup built, installed and launched a native Hello World app on the connected iPhone. The physical-device mirroring check is still open.</p></div></div><div className="timeline-entry"><div className="timeline-dot active"><Code2 size={15}/></div><div><span className="badge grey">Prototype</span><h2>Desktop workspace</h2><p>Open and edit a local xtool project, run a native command, view status and inspect setup. The owner still needs to test the installed desktop build.</p></div></div><div className="timeline-entry"><div className="timeline-dot"><Smartphone size={15}/></div><div><span className="badge amber">Pending hardware</span><h2>Live device preview</h2><p>Validate screen streaming and touch capability before adding a genuine interactive iPhone surface.</p></div></div><div className="timeline-entry"><div className="timeline-dot"><Wifi size={15}/></div><div><span className="badge green">Owner-reported CLI pass</span><h2>Wireless transport</h2><p>Wireless pairing, tunnel, developer services, signed IPA and installation passed manually. The new managed UI and app launch still require device verification.</p></div></div></div><button className="button ghost" onClick={()=>nav('setup')}>View setup and manual checks<ArrowRight size={16}/></button></>}
        </article></div>}
      </main>
    </div>
    {localReview&&<LocalChangeReview path={localReview} original={localReview===current?saved:buffers.current.get(localReview)?.saved??''} modified={localReview===current?source:buffers.current.get(localReview)?.source??''} theme={preferences.theme} onClose={()=>setLocalReview('')} onOpen={()=>{setLocalReview('');void openFile(localReview);}}/>}
    {commandOpen&&<CommandCenter items={commandItems} onClose={()=>setCommandOpen(false)}/>}
    {reviewPath&&diskChanges[reviewPath]&&<ExternalChanges change={diskChanges[reviewPath]} source={source} theme={preferences.theme} onClose={()=>setReviewPath('')} onResolve={applyDiskChoice}/>}
    {searchOpen&&<WorkspaceSearch onClose={()=>setSearchOpen(false)} onSearch={searchProject} onSelect={hit=>{setSearchOpen(false);void jumpTo(hit);}}/>}
    {createKind&&<CreateDialog kind={createKind} initialName={createKind==='project'?'MyApp':createKind==='scratch'?'Scratch.swift':(selectedFolder?selectedFolder+'/':'')+(createKind==='folder'?'NewFolder':'NewFile.swift')} busy={fileBusy} onClose={()=>setCreateKind(null)} onCreate={name=>void createWorkspace(name)}/>}
    {quickOpen&&project&&<QuickOpen files={recentFirst(project.files,recentFiles)} onClose={()=>setQuickOpen(false)} onSelect={path=>void openFile(path)}/>}
    <footer className="footer" data-running={running}><div><GitBranch size={13}/><span>Local workspace</span></div><div><span className={'dot '+(running?'amber':status==='failed'?'red':'green')}/>{statusLabel(status)}</div><div className="footer-end">{current&&<><span>Ln {line.line}, Col {line.col}</span><span>{languageOf(current)}</span><span>UTF-8</span></>}<button className="mode-link" aria-label="Connection settings" title="Open device connection settings" onClick={()=>nav('settings')}>{layout.connection==='wifi'?<Wifi size={13}/>:<Cable size={13}/>} {layout.connection==='wifi'?(wireless.phase==='connected'?'Wi-Fi ready':wireless.phase==='connecting'?'Wi-Fi connecting…':wireless.phase==='failed'?'Wi-Fi needs attention':'Wi-Fi selected'):'USB selected'}</button></div></footer>
  </div>;
}
