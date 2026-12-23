export type WorkspaceView={tabs:string[];current:string;line:number;column:number;recentFiles:string[]};
export type RecentProject={id:string;path:string;label:string};
export type RecentList={entries:RecentProject[];last:string|null};
const KEY='xdev.workspace.sessions.v1';
const REOPEN='xdev.workspace.reopen.v1';
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
const validFile=(p:unknown):p is string=>typeof p==='string'&&p.length>0&&p.length<=1024&&!p.includes('\\')&&!/[\x00-\x1f\x7f]/.test(p)&&p.split('/').every(part=>part.length>0&&part!=='.'&&part!=='..'&&!part.startsWith('.'));
const list=(value:unknown,max:number):string[]=>Array.isArray(value)?[...new Set(value.filter(validFile))].slice(0,max):[];
const pos=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1?Math.min(n,10000000):1;
export function sanitizeView(value:unknown):WorkspaceView|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>;if(!Array.isArray(v.tabs)||typeof v.current!=='string')return null;
 const tabs=list(v.tabs,30),current=tabs.includes(v.current)?v.current:'';
 return {tabs,current,line:pos(v.line),column:pos(v.column),recentFiles:list(v.recentFiles,40)};
}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
function readAll(storage:Store):Record<string,WorkspaceView>{
 try{const raw=storage.getItem(KEY);if(!raw||raw.length>512*1024)return {};const parsed:unknown=JSON.parse(raw);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};
  return Object.fromEntries(Object.entries(parsed).filter(([id])=>validId(id)).slice(0,12).flatMap(([id,v])=>{const view=sanitizeView(v);return view?[[id,view]]:[];}));
 }catch{return {};}
}
export function readWorkspaceView(id:string|undefined,storage?:Store):WorkspaceView|null{if(!validId(id))return null;try{return readAll(storage??localStorage)[id]??null;}catch{return null;}}
export function saveWorkspaceView(id:string|undefined,view:WorkspaceView,storage?:Store):boolean{
 if(!validId(id))return false;
 try{const target=storage??localStorage;const safe=sanitizeView(view);if(!safe)return false;const all=readAll(target);delete all[id];
  const entries=[[id,safe] as const,...Object.entries(all)].slice(0,12);target.setItem(KEY,JSON.stringify(Object.fromEntries(entries)));return true;
 }catch{return false;}
}
export function forgetWorkspaceView(id:string,storage?:Store){try{const target=storage??localStorage;const all=readAll(target);delete all[id];target.setItem(KEY,JSON.stringify(all));}catch{/* metadata only */}}
export function clearWorkspaceViews(storage?:Store){try{(storage??localStorage).removeItem(KEY);}catch{/* metadata only */}}
export function readReopen(storage?:Store){try{return (storage??localStorage).getItem(REOPEN)!=='off';}catch{return false;}}
export function saveReopen(value:boolean,storage?:Store){try{(storage??localStorage).setItem(REOPEN,value?'on':'off');return true;}catch{return false;}}
export function filterWorkspaceView(view:WorkspaceView,files:string[]):WorkspaceView{
 const available=new Set(files),tabs=view.tabs.filter(p=>available.has(p));return {...view,tabs,current:tabs.includes(view.current)?view.current:tabs.at(-1)??'',recentFiles:view.recentFiles.filter(p=>available.has(p))};
}
export function recentFirst(files:string[],recents:string[]){const set=new Set(files);return [...new Set([...recents.filter(p=>set.has(p)),...files])];}
