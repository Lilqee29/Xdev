import {useEffect,useRef} from 'react';
import {ChevronDown,Folder,FolderOpen,History,Trash2,X} from 'lucide-react';
import type {RecentList,RecentProject} from './workspaceSession';
type Props={demo:boolean;disabled:boolean;history:RecentList;error:string;reopen:boolean;hasProject:boolean;onReopen:(v:boolean)=>void;onChoose:()=>void;onNew:()=>void;onRecent:(id:string)=>void;onForget:(id:string)=>void;onClear:()=>void;onCloseProject:()=>void};
export function RecentProjects({entries,disabled,onRecent,onForget}:{entries:RecentProject[];disabled:boolean;onRecent:(id:string)=>void;onForget:(id:string)=>void}){
 return <div className="recent-project-list">{entries.length?entries.map(e=><div className="recent-project" key={e.id}><button className="recent-open" disabled={disabled} onClick={()=>onRecent(e.id)} title={e.path}><Folder size={16}/><div><strong>{e.label}</strong><small>{e.path}</small></div></button><button className="icon-btn" disabled={disabled} aria-label={'Forget '+e.label} title="Remove from recents only" onClick={()=>onForget(e.id)}><X size={14}/></button></div>):<p className="page-note">No recent projects yet.</p>}</div>;
}
export function ProjectMenu(p:Props){
 const details=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{const close=(e:PointerEvent)=>{if(details.current?.open&&!details.current.contains(e.target as Node))details.current.open=false;};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&details.current?.open)details.current.open=false;};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);};},[]);
 const act=(fn:()=>void)=>{if(details.current)details.current.open=false;fn();};
 return <details className="project-menu" ref={details}><summary>File <ChevronDown size={12}/></summary><div className="project-menu-panel">
 <button className="file-menu-action" disabled={p.disabled} onClick={()=>act(p.onChoose)}><FolderOpen size={16}/> Open folder <small>Ctrl+O</small></button>
 <button className="file-menu-action" disabled={p.disabled} onClick={()=>act(p.onNew)}><Folder size={16}/> New iOS project</button>
 <button className="file-menu-action" disabled={!p.hasProject||p.disabled} onClick={()=>act(p.onCloseProject)}><X size={16}/> Close workspace</button>
 {!p.demo&&<><div className="project-menu-heading"><History size={14}/> Open recent</div><RecentProjects entries={p.history.entries} disabled={p.disabled} onRecent={id=>act(()=>p.onRecent(id))} onForget={p.onForget}/>{p.error&&<p role="status" className="page-note">{p.error}</p>}
 <label className="file-menu-check"><input type="checkbox" checked={p.reopen} onChange={e=>p.onReopen(e.target.checked)}/> Reopen last workspace on startup</label>
 <button className="file-menu-action" disabled={p.disabled} onClick={p.onClear}><Trash2 size={15}/> Clear recent projects</button></>}
 </div></details>;
}
