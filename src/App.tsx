import { useCallback, useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor';
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  Activity, ArrowDownToLine, ArrowRight, Cable, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleHelp, Code2, FileCode2, FileText, Folder, FolderOpen,
  GitBranch, History, Layers3, LoaderCircle, Menu, Play, Save, Search,
  Settings2, Smartphone, Square, Terminal, Wifi, X, Puzzle, UserRound, RefreshCw,
} from 'lucide-react';

import { Extensions, useSwiftSnippetProvider } from './ExtensionManager';
import { extensionEditorOptions } from './extensions.mjs';
import { Profile } from './Profile';
import { loadPreferences, savePreferences, type Preferences } from './preferences';
import { QuickOpen } from './QuickOpen';

type Page = 'workspace' | 'setup' | 'releases' | 'progress' | 'extensions' | 'profile';
type Project = { root: string; files: string[] };
type CheckResult = { name: string; ok: boolean; detail: string };
type ActionResult = { ok: boolean; message: string };
type Log = { time: string; text: string };
const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const exampleFiles: Record<string,string> = {
  'Sources/Hello/ContentView.swift': 'import SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        VStack(spacing: 16) {\n            Image(systemName: "sparkles")\n                .font(.largeTitle)\n\n            Text("Hello, XDev!")\n                .font(.headline)\n\n            Text("Built on Windows.")\n                .foregroundStyle(.secondary)\n        }\n        .padding(32)\n    }\n}\n',
  'xtool.yml': '# Example configuration — not a buildable project\n',
  'README.md': '# XDev editor demo\n\nOpen a local xtool project in the desktop app to build it.\n',
};
const labels: Record<Page, string> = { workspace: 'Workspace', setup: 'Setup', releases: 'Releases', progress: 'Progress', extensions:'Extensions', profile:'Profile' };
const statusLabel = (status: string) => ({
  ready: 'Ready to build', running: 'Command running', completed: 'Command completed',
  failed: 'Command failed', cancelled: 'Command cancelled',
}[status] ?? status);
const basename = (value:string) => value.split(/[\\/]/).filter(Boolean).at(-1) ?? value;
const languageOf = (path: string) => {
  const ext = path.split('.').at(-1)?.toLowerCase();
  return ({ swift: 'swift', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', json: 'json', yml:'yaml', yaml: 'yaml', md: 'markdown', html:'html', css:'css', rs:'rust', toml:'ini', py:'python', sh:'shell' } as Record<string,string>)[ext ?? ''] || 'plaintext';
};
const editorTheme: BeforeMount = (m) => {
  m.editor.defineTheme('xdev', {
    base:'vs-dark', inherit:true, rules:[],
    colors: {
      'editor.background': '#171a20',
      'editor.foreground': '#e0e5ec',
      'editorLineNumber.foreground': '#566373',
      'editorLineNumber.activeForeground': '#9dadbf',
      'editorCursor.foreground': '#75e7c7',
      'editor.selectionBackground': '#2d4d55',
      'editor.lineHighlightBackground': '#1b2028',
      'editorIndentGuide.background1': '#252b33',
      'editorIndentGuide.activeBackground1': '#4a666a',
    },
  });
};

export default function App() {
  const [loadedPreferences] = useState(()=>loadPreferences());
  const [preferences, setPreferences] = useState(loadedPreferences.preferences);
  const [storageError, setStorageError] = useState(loadedPreferences.error);
  const updatePreferences = (next: Preferences) => { setPreferences(next); setStorageError(savePreferences(next)); };
  useSwiftSnippetProvider(preferences.enabledExtensions);
  const [quickOpen, setQuickOpen] = useState(false);
  const [page, setPage] = useState<Page>('workspace');
  const [project, setProject] = useState<Project | null>(null);
  const [current, setCurrent] = useState('');
  const [source, setSource] = useState('');
  const [saved, setSaved] = useState('');
  const [query, setQuery] = useState('');
  const [logs, setLogs] = useState<Log[]>([]);
  const [status, setStatus] = useState('ready');
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [logOpen, setLogOpen] = useState(true);
  const [deviceOpen, setDeviceOpen] = useState(true);
  const [line, setLine] = useState({line:1,col:1});
  const logRef = useRef<HTMLDivElement>(null);
  const fileSeq = useRef(0);
  const demo = !isDesktop;
  const dirty = source !== saved;
  const running = status === 'running' || busy;
  const appendLog = useCallback((text:string) => setLogs(prev => [...prev.slice(-499), {time:new Date().toLocaleTimeString([], {hour12:false}), text}]), []);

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
      } catch {
        if (!disposed) setNotice('Could not subscribe to build output. Restart XDev and try again.');
      }
    };
    void subscribe();
    return () => { disposed = true; unlisteners.forEach(stop => stop()); };
  }, [appendLog]);

  useEffect(() => { if(logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; },[logs, logOpen]);

  const openFile = async (path:string, preserveCheck = true) => {
    if (path === current && preserveCheck) return;
    if (dirty && preserveCheck && !window.confirm('Discard unsaved changes before opening another file?')) return;
    const sequence = ++fileSeq.current;
    setFileBusy(true);
    try {
      const text = demo ? exampleFiles[path] : await invoke<string>('read_file', {path});
      if (sequence !== fileSeq.current) return;
      if (typeof text !== 'string') throw new Error('File is unavailable.');
      setCurrent(path); setSource(text); setSaved(text); setLine({line:1,col:1}); setNotice('');
    } catch (error) {
      if (sequence === fileSeq.current) setNotice('Could not open file: ' + String(error));
    } finally { if (sequence === fileSeq.current) setFileBusy(false); }
  };

  const chooseProject = async () => {
    if (running) { setNotice('Stop the active command before changing projects.'); return; }
    if (dirty && !window.confirm('Discard unsaved changes before opening a project?')) return;
    setFileBusy(true);
    try {
      const result = demo ? {root:'Editor demo', files:Object.keys(exampleFiles)} : await invoke<Project | null>('choose_project');
      if (!result) return;
      ++fileSeq.current;
      setProject(result); setCurrent(''); setSource(''); setSaved(''); setQuery(''); setPage('workspace'); setNotice('');
      appendLog(demo ? 'Opened the browser editor demo. Build and device functions are unavailable.' : 'Project opened. Choose a file to edit, or Run to invoke xtool.');
      const first = result.files.find(file => file.endsWith('.swift')) ?? result.files[0];
      if (first) await openFile(first, false);
    } catch(error) { setNotice('Could not open project: ' + String(error)); }
    finally { setFileBusy(false); }
  };

  const refreshFiles = async () => {
    if (!project || fileBusy) return;
    setFileBusy(true);
    try {
      const files = demo ? Object.keys(exampleFiles) : await invoke<string[]>('refresh_files');
      setProject(prev=>prev ? {...prev, files} : prev);
      setNotice(current && !files.includes(current) ? 'The open file is no longer listed. Save may fail; copy any unsaved changes before switching files.' : 'Project files refreshed.');
    } catch (error) { setNotice('Could not refresh project: ' + String(error)); }
    finally { setFileBusy(false); }
  };

  const saveFile = async ():Promise<boolean> => {
    if (!current || fileBusy) return false;
    if (demo) {
      setNotice('Demo only — changes are not written to your computer.');
      return false;
    }
    const path = current, content = source;
    setFileBusy(true);
    try {
      await invoke('save_file', {path,content});
      setSaved(content); appendLog('Saved ' + path); setNotice('');
      return true;
    } catch(error) { setNotice('Could not save file: ' + String(error)); return false; }
    finally { setFileBusy(false); }
  };

  const runProject = async () => {
    if (demo || !project || running || fileBusy) return;
    if (!window.confirm('Run xtool for this local project? Swift package builds can execute code. Only run projects you trust.')) return;
    if (dirty && !await saveFile()) return;
    setPage('workspace'); setLogOpen(true); setBusy(true); setNotice(''); setStatus('running');
    try {
      const result = await invoke<ActionResult>('run');
      appendLog(result.message);
      if (!result.ok) setStatus('failed');
    } catch(error) { setStatus('failed'); appendLog('Unable to start: ' + String(error)); }
    finally {setBusy(false);}
  };
  const stop = async () => {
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

  useEffect(() => {
    const handler = (e:KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault(); if(project && !fileBusy) {setPage('workspace'); setQuickOpen(true);}
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault(); if(dirty) void saveFile();
      }
    };
    window.addEventListener('keydown',handler);
    return () => window.removeEventListener('keydown',handler);
  });
  const mount:OnMount = editor => {
    editor.onDidChangeCursorPosition(e => setLine({line:e.position.lineNumber,col:e.position.column}));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyP, () => {
      window.dispatchEvent(new KeyboardEvent('keydown', {key:'p', ctrlKey:true,cancelable:true}));
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      window.dispatchEvent(new KeyboardEvent('keydown', {key:'s', ctrlKey:true,cancelable:true}));
    });
  };

  const visibleFiles = project?.files.filter(file=>file.toLowerCase().includes(query.toLowerCase())) ?? [];
  const nav = (next:Page) => { setPage(next); setNotice(''); };

  return <div className="app-shell">
    <header className="titlebar">
      <div className="brand"><div className="brandmark">X<span>.</span></div><div className="wordmark">XDev<span>Studio</span></div></div>
      <span className="title-separator"/>
      <div className="top-project"><Folder size={15}/><span>{project ? basename(project.root) : 'No project open'}</span></div>
      <div className="top-spacer"/>
      {demo && <span className="badge amber">Browser demo</span>}
      <span className="version-badge">Preview 0.1.1</span>
      <button className="button ghost title-help" title="Profile and settings" aria-label="Profile and settings" onClick={()=>nav('profile')}><UserRound size={17}/>{preferences.nickname && <span className="profile-short">{preferences.nickname}</span>}</button>
      <button className="button ghost title-help" aria-label="Setup help" title="Setup help" onClick={()=>nav('setup')}><CircleHelp size={17}/></button>
    </header>
    <div className="main-shell">
      <nav className="rail" aria-label="Main navigation">
        <div className="rail-group">
          {([['workspace',Layers3],['extensions',Puzzle],['profile',UserRound],['setup',Settings2],['releases',ArrowDownToLine],['progress',History]] as const).map(([name,Icon])=>
            <button key={name} title={labels[name]} aria-label={labels[name]} aria-current={page===name?'page':undefined} className={'rail-button '+(page===name?'active':'')} onClick={()=>nav(name)}><Icon size={20} strokeWidth={1.7}/><span>{labels[name]}</span></button>)}
        </div>
        <div className="rail-bottom"><span className="rail-dot"/><span>LOCAL</span></div>
      </nav>
      {page==='workspace' && explorerOpen && <aside className="explorer">
        <div className="panel-title"><span>EXPLORER</span><div className="panel-actions"><button className="icon-btn" title="Refresh files" aria-label="Refresh files" disabled={!project||fileBusy} onClick={()=>void refreshFiles()}><RefreshCw size={15}/></button><button className="icon-btn" title="Hide explorer" aria-label="Hide explorer" onClick={()=>setExplorerOpen(false)}><X size={15}/></button></div></div>
        <button className="button folder-button" disabled={fileBusy || running} onClick={()=>void chooseProject()}><FolderOpen size={16}/> {demo?'Open demo files':'Open folder'}</button>
        <label className="searchbox"><Search size={14}/><input aria-label="Filter project files" placeholder="Filter files" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="project-tree">
          <div className="tree-root"><ChevronDown size={14}/><Folder size={15}/><strong>{project?basename(project.root):'Project'}</strong></div>
          {project ? <div className="files">{visibleFiles.map(path=><button key={path} className={'file-item '+(current===path?'selected':'')} title={path} disabled={fileBusy} onClick={()=>void openFile(path)}>{path.endsWith('.swift')?<FileCode2 size={16} className="swift"/>:<FileText size={15}/>}<span><strong>{basename(path)}</strong><small>{path.includes('/')?path.slice(0,path.lastIndexOf('/')):''}</small></span>{current===path&&dirty&&<i className="dirty-dot"/>}</button>)}
              {visibleFiles.length===0&&<p className="muted small">No matching files.</p>}</div>:
              <div className="tree-empty">Open your xtool project to browse and edit its files.</div>}
        </div>
        <div className="explorer-foot"><Code2 size={15}/> Swift Package workspace</div>
      </aside>}
      <main className="content">
        <div className="toolbar">
          <div className="breadcrumb">{page==='workspace'&&!explorerOpen&&<button className="icon-btn" onClick={()=>setExplorerOpen(true)} aria-label="Show explorer"><Menu size={18}/></button>}<span>{labels[page]}</span>{page==='workspace'&&current&&<><ChevronRight size={14}/><strong>{basename(current)}</strong></>}</div>
          <div className="toolbar-spacer"/>
          {page==='workspace'&&<>
              <button className="button ghost" title="Quick open (Ctrl+P)" aria-label="Quick open" disabled={!project||fileBusy} onClick={()=>setQuickOpen(true)}><Search size={16}/><span>Find file</span></button>
              <button className="button ghost save-btn" title="Save (Ctrl+S)" onClick={()=>void saveFile()} disabled={!dirty||fileBusy||demo}><Save size={16}/><span>Save</span></button>
              <button className="button stop-btn" onClick={()=>void stop()} disabled={!running||demo} title="Stop active command"><Square size={13} fill="currentColor"/><span>Stop</span></button>
              <button className="button primary run-btn" disabled={running||fileBusy||!project||demo} onClick={()=>void runProject()}>{running?<LoaderCircle size={16} className="spin"/>:<Play size={15} fill="currentColor"/>}<span>{running?'Running':'Run project'}</span></button>
            </>}
        </div>
        {notice&&<div role="status" className="notice"><CircleAlert size={16}/><span>{notice}</span><button aria-label="Dismiss" className="icon-btn" onClick={()=>setNotice('')}><X size={16}/></button></div>}
        {page==='workspace'?<>
          <div className="workspace-body">
            <section className="editor-region" aria-label="Code editor">
              {current?<><div className="editor-tab"><FileCode2 size={15} className="swift"/><span>{basename(current)}</span>{dirty&&<i className="dirty-dot"/>}<span className="tab-lang">{languageOf(current)}</span></div>
                {demo&&<div className="demo-strip">Browser demo · file changes are temporary; native build actions are disabled.</div>}
                <div className="editor-wrap"><Editor language={languageOf(current)} value={source} onChange={value=>setSource(value??'')} beforeMount={editorTheme} onMount={mount} theme={preferences.theme} options={{automaticLayout:true, fontSize:preferences.fontSize, fontFamily:'Cascadia Code, Consolas, monospace', fontLigatures:true, minimap:{enabled:preferences.minimap}, scrollbar:{verticalScrollbarSize:9,horizontalScrollbarSize:9}, smoothScrolling:true, padding:{top:16,bottom:16}, scrollBeyondLastLine:false, renderLineHighlight:'gutter', readOnly:fileBusy, tabSize:4, wordWrap:preferences.wordWrap?'on':'off',...extensionEditorOptions(preferences.enabledExtensions)}} loading={<div className="editor-loading"><LoaderCircle className="spin"/>Loading editor…</div>}/></div>
              </>:<div className="empty-editor">
                <div className="hero-symbol"><Code2 size={46} strokeWidth={1.25}/></div><h1>Your iOS workspace</h1><p>Open an existing xtool project to write Swift, build, and inspect command output in one place.</p>
                <button className="button primary" disabled={fileBusy || running} onClick={()=>void chooseProject()}><FolderOpen size={17}/>{demo?'Try editor demo':'Open project folder'}<ArrowRight size={16}/></button>
                <button className="text-button" onClick={()=>nav('setup')}>Check development setup <ChevronRight size={14}/></button>
              </div>}
            </section>
            {deviceOpen&&<aside className="device-panel">
              <div className="panel-title"><span>DEVICE PREVIEW</span><button className="icon-btn" aria-label="Hide device preview" onClick={()=>setDeviceOpen(false)}><X size={15}/></button></div>
              <div className="device-status"><span className="badge grey"><span className="dot"/>Not verified</span><span className="small muted">Physical iPhone</span></div>
              <div className="device-center"><div className="phone"><div className="phone-speaker"/><div className="phone-screen"><div className="phone-icon"><Smartphone size={31} strokeWidth={1.5}/></div><strong>Preview pending</strong><p>Screen streaming has not yet been validated.</p><div className="phone-home"/></div></div></div>
              <div className="transport"><div className="transport-item"><Cable size={17}/><div><strong>USB</strong><small>Owner's xtool CLI test passed</small></div><Check size={16} className="green"/></div><div className="transport-item"><Wifi size={17}/><div><strong>Wi-Fi</strong><small>Experimental · not integrated</small></div><span className="badge amber">Planned</span></div></div>
              <button className="button ghost setup-link" onClick={()=>nav('setup')}>Device setup<ArrowRight size={15}/></button>
            </aside>}
          </div>
          <section aria-label="Build output" className={'output '+(!logOpen?'collapsed':'')}>
            <div className="output-head"><button className="output-tab" onClick={()=>setLogOpen(!logOpen)} aria-expanded={logOpen}><Terminal size={15}/> OUTPUT <span className="count">{logs.length}</span></button><span className="output-status"><span className={'dot '+(status==='failed'?'red':status==='completed'?'green':running?'amber':'')}/>{statusLabel(status)}</span><div className="toolbar-spacer"/>{!deviceOpen&&<button className="icon-btn" title="Show device preview" aria-label="Show device preview" onClick={()=>setDeviceOpen(true)}><Smartphone size={15}/></button>}<button className="text-button muted" onClick={()=>setLogs([])} disabled={logs.length===0}>Clear</button><button className="icon-btn" aria-label={logOpen?'Collapse output':'Expand output'} onClick={()=>setLogOpen(!logOpen)}>{logOpen?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button></div>
            {logOpen&&<div className="output-lines" ref={logRef} role="log" aria-live="polite">{logs.length===0?<div className="log-empty"><span className="log-prompt">›</span> Open a project to begin. Build events appear here.</div>:logs.map((entry,i)=><div className="log-row" key={i}><time>{entry.time}</time><span>{entry.text}</span></div>)}</div>}
          </section>
        </>:<div className="page-scroll" key={page}><article className="info-page">
          {page==='extensions'&&storageError&&<p role="alert" className="page-note">{storageError}</p>}
          {page==='extensions'&&<Extensions enabled={preferences.enabledExtensions} onChange={ids=>updatePreferences({...preferences,enabledExtensions:ids})}/>}
          {page==='profile'&&<Profile preferences={preferences} onChange={updatePreferences} storageError={storageError}/>}
          {page==='setup'&&<><div className="page-kicker"><Settings2 size={16}/> ENVIRONMENT</div><h1>Set up XDev</h1><p className="page-intro">Verify the development environment on this Windows computer. XDev leaves SDK installation, authentication and USB trust in your control.</p>
            <div className="info-card scan-card"><div className="scan-icon"><Activity size={26}/></div><div><h2>Environment check</h2><p>{checks?checks.filter(result=>result.ok).length+' of '+checks.length+' checks passed':'Check the tools available to XDev.'}</p></div><button className="button primary" disabled={checking||demo} onClick={()=>void scanSetup()}>{checking?<LoaderCircle className="spin" size={16}/>:<Activity size={16}/>}{checking?'Checking…':'Check setup'}</button></div>
            {demo&&<p className="page-note">The browser demo cannot inspect WSL or devices. Use the installed app.</p>}
            {checks&&<div className="check-list">{checks.map(result=><div className="check-row" key={result.name}>{result.ok?<Check className="green" size={20}/>:<CircleAlert className="amber-text" size={20}/>}<div><strong>{result.name}</strong><p>{result.detail}</p></div><span className={'badge '+(result.ok?'green':'amber')}>{result.ok?'Passed':'Check required'}</span></div>)}</div>}
            <h2 className="subheading">Connection options</h2><div className="card-grid"><div className="info-card connection-card"><Cable size={23}/><h3>USB connection</h3><span className="badge green">Owner-tested CLI</span><p>The owner successfully installed and opened Hello World on iPhone using xtool. This desktop wrapper still requires a hardware test.</p><ol><li>Connect your unlocked iPhone.</li><li>Trust your PC and attach the device to WSL.</li><li>Open your xtool project and select Run.</li></ol></div><div className="info-card connection-card"><Wifi size={23}/><h3>Wireless connection</h3><span className="badge amber">Research only</span><p>Requires testing paired device communications separately from AirPlay screen streaming. No wireless install or control guarantee is made.</p><p>Keep using USB until validated.</p></div></div>
            <h2 className="subheading">Before running</h2><div className="simple-list"><p>Use your working xtool environment and iOS SDK. The owner reported iOS 27.2.1 / Xcode SDK 27.1.</p><p>Complete device trust and Apple sign-in outside XDev. Do not copy passwords or authentication codes into the editor or build output.</p><p>Developer Mode may be required on your phone. Screen preview and touch control require manual tests.</p></div>
          </>}
          {page==='releases'&&<><div className="page-kicker"><ArrowDownToLine size={16}/> RELEASES</div><h1>What's new</h1><p className="page-intro">Local build notes for the XDev development preview.</p><div className="info-card release-card"><div className="release-heading"><div><span className="badge green">Development preview</span><h2>v0.1.1</h2><p>Personal workspace update</p></div><div className="release-date">22 DEC 2026</div></div><h3>Included in this build</h3><ul><li>Local profile, editor preferences, and extension enables.</li><li>Quick file search and refresh.</li><li>Native desktop shell and local Monaco editor.</li><li>Project picker, file explorer and file editing.</li><li>Run and stop command controls with status output.</li><li>Setup, release notes and progress views.</li></ul><h3>Not yet validated</h3><ul><li>End-to-end desktop app deployment to a real iPhone.</li><li>Live screen preview, screenshots and touch control.</li><li>Wireless deployment and device discovery.</li></ul><p className="page-note">These notes describe the local source build, not a published release or a guarantee of installer availability.</p></div></>}
          {page==='progress'&&<><div className="page-kicker"><History size={16}/> DEVELOPMENT</div><h1>Build journal</h1><p className="page-intro">What is known, what has been built and what still needs the actual device.</p><div className="timeline"><div className="timeline-entry"><div className="timeline-dot verified"><Check size={14}/></div><div><span className="badge green">Owner-reported</span><h2>Phase 0 · Hello World</h2><p>The owner's Windows/WSL setup built, installed and launched a native Hello World app on the connected iPhone. The physical-device mirroring check is still open.</p></div></div><div className="timeline-entry"><div className="timeline-dot active"><Code2 size={15}/></div><div><span className="badge grey">Prototype</span><h2>Desktop workspace</h2><p>Open and edit a local xtool project, run a native command, view status and inspect setup. The owner still needs to test the installed desktop build.</p></div></div><div className="timeline-entry"><div className="timeline-dot"><Smartphone size={15}/></div><div><span className="badge amber">Pending hardware</span><h2>Live device preview</h2><p>Validate screen streaming and touch capability before adding a genuine interactive iPhone surface.</p></div></div><div className="timeline-entry"><div className="timeline-dot"><Wifi size={15}/></div><div><span className="badge amber">Research</span><h2>Wireless transport</h2><p>Establish a trusted network connection and verify installation independently of mirroring.</p></div></div></div><button className="button ghost" onClick={()=>nav('setup')}>View setup and manual checks<ArrowRight size={16}/></button></>}
        </article></div>}
      </main>
    </div>
    {quickOpen&&project&&<QuickOpen files={project.files} onClose={()=>setQuickOpen(false)} onSelect={path=>void openFile(path)}/>}
    <footer className="footer"><div><GitBranch size={13}/><span>Local workspace</span></div><div><span className={'dot '+(running?'amber':status==='failed'?'red':'green')}/>{statusLabel(status)}</div><div className="footer-end">{current&&<><span>Ln {line.line}, Col {line.col}</span><span>{languageOf(current)}</span><span>UTF-8</span></>}<span><Cable size={13}/> USB baseline</span></div></footer>
  </div>;
}
