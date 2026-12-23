import {useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {Terminal as Xterm} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
import {Plus,Terminal,X,Trash2} from 'lucide-react';
import '@xterm/xterm/css/xterm.css';
import './UserTerminal.css';
type Session={id:number;label:string;running:boolean;workspace?:string|null};
type Packet={bytes:number[];dropped:boolean;running:boolean};
type View={term:Xterm;fit:FitAddon;node:HTMLDivElement};
export function UserTerminal({demo,visible}:{demo:boolean;visible:boolean}){
 const [sessions,setSessions]=useState<Session[]>([]),[selected,setSelected]=useState<number|null>(null);
 const [kind,setKind]=useState<'powershell'|'wsl'>('powershell'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const host=useRef<HTMLDivElement>(null),views=useRef(new Map<number,View>()),live=useRef(true);
 const sessionsRef=useRef(sessions);sessionsRef.current=sessions;
 const report=(e:unknown)=>{if(live.current)setMessage(String(e));};
 const makeView=(session:Session)=>{
   if(views.current.has(session.id))return;
   const node=document.createElement('div');node.className='terminal-screen';node.style.display='none';
   const term=new Xterm({scrollback:2000,convertEol:false,fontSize:13,fontFamily:'Cascadia Mono, Consolas, monospace',cursorBlink:true,theme:{background:'#0b1019',foreground:'#e1e9f4',cursor:'#8fc5ff'},allowProposedApi:false});
   const fit=new FitAddon();term.loadAddon(fit);host.current?.appendChild(node);term.open(node);
   term.onData(data=>{void invoke('terminal_write',{id:session.id,data}).catch(report);});
   term.onResize(({rows,cols})=>{void invoke('terminal_resize',{id:session.id,rows,cols}).catch(report);});
   // Do not register link/clipboard integrations; shell output is not app telemetry.
   views.current.set(session.id,{term,fit,node});
 };
 useEffect(()=>{
   live.current=true;if(demo)return;
   void invoke<Session[]>('terminal_list').then(list=>{if(!live.current)return;setSessions(list);list.forEach(makeView);setSelected(list[0]?.id??null);}).catch(report);
   return()=>{live.current=false;views.current.forEach(v=>v.term.dispose());views.current.clear();};
 },[demo]);
 useEffect(()=>{
   if(!visible||demo)return;const view=selected===null?null:views.current.get(selected);
   views.current.forEach((v,id)=>v.node.style.display=id===selected?'block':'none');
   if(!view||!host.current)return;
   const fit=()=>{if(host.current&&host.current.clientWidth>10&&host.current.clientHeight>10)view.fit.fit();};
   const observer=new ResizeObserver(fit);observer.observe(host.current);fit();view.term.focus();
   return()=>observer.disconnect();
 },[visible,selected,demo,sessions.length]);
 useEffect(()=>{
   if(demo)return;let pending=false,disposed=false;
   const timer=setInterval(async()=>{
     if(pending||disposed||sessionsRef.current.length===0)return;pending=true;
     try{
       for(const session of sessionsRef.current){
         const view=views.current.get(session.id);if(!view)continue;
         const packet=await invoke<Packet>('terminal_read',{id:session.id});if(disposed)return;if(views.current.get(session.id)!==view)continue;
         if(packet.dropped)view.term.writeln('\r\n[Terminal output truncated while inactive]\r\n');
         if(packet.bytes.length)view.term.write(Uint8Array.from(packet.bytes));
         if(session.running!==packet.running)setSessions(prev=>prev.map(s=>s.id===session.id?{...s,running:packet.running}:s));
       }
     }catch(e){if(!disposed)report(e);}finally{pending=false;}
   },120);
   return()=>{disposed=true;clearInterval(timer);};
 },[demo]);
 const create=async()=>{
   if(busy||demo||!window.confirm('Open an interactive local shell? Commands run with your Windows/WSL account privileges, including administrator rights if XDev is elevated. Only run trusted commands; do not enter Apple credentials or pairing codes here.'))return;
   setBusy(true);setMessage('');
   try{const session=await invoke<Session>('terminal_new',{kind,confirmed:true,rows:24,cols:80});makeView(session);setSessions(prev=>[...prev,session]);setSelected(session.id);}
   catch(e){report(e);}finally{setBusy(false);}
 };
 const close=async(id:number)=>{
   try{await invoke('terminal_close',{id});const view=views.current.get(id);view?.term.dispose();view?.node.remove();views.current.delete(id);const rest=sessions.filter(s=>s.id!==id);setSessions(rest);if(selected===id)setSelected(rest[0]?.id??null);}
   catch(e){report(e);}
 };
 return <div className="user-terminal" style={{display:visible?'flex':'none'}}>
  <div className="terminal-main">
   <div ref={host} className="terminal-host"/>
   {!sessions.length&&<div className="terminal-placeholder"><Terminal size={24}/><p>{demo?'Interactive terminals require the installed app.':'Open a PowerShell or WSL terminal to run your own commands.'}</p></div>}
   {message&&<div className="terminal-error" role="alert">{message}<button className="icon-btn" aria-label="Dismiss terminal message" onClick={()=>setMessage('')}><X size={14}/></button></div>}
  </div>
  <aside className="terminal-sidebar" aria-label="Terminal sessions">
   <div className="terminal-sidebar-head"><strong>TERMINALS</strong><button className="icon-btn" title="New terminal" aria-label="New terminal" disabled={demo||busy||sessions.length>=6} onClick={()=>void create()}><Plus size={16}/></button></div>
   <select aria-label="Terminal shell" value={kind} onChange={e=>setKind(e.currentTarget.value as typeof kind)}><option value="powershell">PowerShell</option><option value="wsl">WSL</option></select>
   {sessions.map(s=><div key={s.id} className={'terminal-session '+(selected===s.id?'selected':'')}><button className="terminal-select" aria-label={s.label+' '+s.id+(s.running?'':' · exited')} title={s.workspace?'Started in workspace: '+s.workspace:'Started in home folder'} onClick={()=>setSelected(s.id)}><Terminal size={14}/><span>{s.label} {s.id}{!s.running?' · exited':''}{s.workspace&&<small className="terminal-origin" aria-hidden="true">{s.workspace}</small>}</span></button><button className="icon-btn" title="Close terminal" aria-label={'Close terminal '+s.id} onClick={()=>void close(s.id)}><Trash2 size={13}/></button></div>)}
  </aside>
 </div>;
}
