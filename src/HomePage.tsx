import {Activity,ArrowRight,Cable,Code2,FolderOpen,FolderPlus,History,Settings2,Smartphone,Wifi} from 'lucide-react';
import {RecentProjects} from './ProjectMenu';
import type {RecentProject} from './workspaceSession';
type Props={demo:boolean;projectName:string|null;connection:string;wirelessReady:boolean;status:string;logs:{time:string;text:string}[];recents:RecentProject[];busy:boolean;onChoose:()=>void;onNew:()=>void;onScratch:()=>void;onWorkspace:()=>void;onSettings:()=>void;onSetup:()=>void;onOutput:()=>void;onRecent:(id:string)=>void;onForget:(id:string)=>void};
export function HomePage(p:Props){
 return <section className="home-page" aria-label="XDev home">
  <div className="home-launch"><header className="home-header"><img src="/xdev-mark.png" alt=""/><div><h1>Your development space</h1><p>Build for iPhone. Make something new.</p></div></header>
  <div className="home-actions-grid">
   <button className="home-action primary-home" onClick={p.onNew} disabled={p.busy}><FolderPlus size={23}/><span><strong>Create project</strong><small>Start a new SwiftUI app</small></span><ArrowRight size={17}/></button>
   <button className="home-action" onClick={p.onChoose} disabled={p.busy}><FolderOpen size={23}/><span><strong>{p.demo?'Try editor demo':'Open folder'}</strong><small>Continue an existing workspace</small></span><ArrowRight size={17}/></button>
   <button className="home-action" onClick={p.onScratch} disabled={p.busy}><Code2 size={23}/><span><strong>Scratch file</strong><small>Try out a small code idea</small></span><ArrowRight size={17}/></button>
  </div></div>
  <div className="home-detail-grid">
   <div><h2><History size={17}/> Recent projects</h2><div className="home-section">{p.projectName&&<button className="home-link" onClick={p.onWorkspace}><FolderOpen size={19}/><span><strong>{p.projectName}</strong><small>Current workspace</small></span><ArrowRight size={15}/></button>}{!p.demo?<RecentProjects entries={p.recents} disabled={p.busy} onRecent={p.onRecent} onForget={p.onForget}/>:<p className="page-note">Recent projects are available in the desktop app.</p>}</div></div>
   <div><h2><Smartphone size={17}/> Development environment</h2><div className="home-section"><button className="home-link" onClick={p.onSettings}>{p.connection==='wifi'?<Wifi size={19}/>:<Cable size={19}/>}<span><strong>{p.connection==='wifi'?'Wi-Fi destination':'USB destination'}</strong><small>{p.connection==='wifi'&&p.wirelessReady?'Wireless developer services verified':'Inspect device connection'}</small></span><ArrowRight size={15}/></button><button className="home-link" onClick={p.onSetup}><Settings2 size={19}/><span><strong>Development setup</strong><small>Check existing tools and missing prerequisites</small></span><ArrowRight size={15}/></button></div></div>
  </div>
  <h2><Activity size={17}/> Current session</h2>
  <div className="home-section"><button className="home-link" onClick={p.onOutput}><Activity size={19}/><span><strong>{p.status}</strong><small>Open managed output</small></span><ArrowRight size={15}/></button>{p.logs.length?<div className="home-events">{p.logs.slice(-5).reverse().map((entry,i)=><div key={i}><time>{entry.time}</time><span>{entry.text}</span></div>)}</div>:<p className="page-note">No build or connection events in this session.</p>}</div>
 </section>;
}
