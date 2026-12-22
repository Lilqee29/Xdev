import { useState } from 'react';
import { Braces, ChevronDown, ChevronRight, Code2, FileText, Folder, FolderOpen, Terminal, Trash2 } from 'lucide-react';
import {buildTree, type TreeNode} from './fileHierarchy';
export function FileIcon({path,size=15}:{path:string;size?:number}){
 const ext=path.split('.').at(-1)?.toLowerCase();
 const named:Record<string,{label:string;color:string}>={go:{label:'Go',color:'#70cbe4'},java:{label:'J',color:'#eaa77b'},cpp:{label:'C+',color:'#82aaff'},c:{label:'C',color:'#82aaff'},cs:{label:'C#',color:'#c7a5ed'},sql:{label:'DB',color:'#e3c18d'},kt:{label:'K',color:'#b8a4ff'},swift:{label:'S',color:'#ff9464'},ts:{label:'TS',color:'#63a9ff'},tsx:{label:'TS',color:'#63a9ff'},js:{label:'JS',color:'#ebcf6f'},jsx:{label:'JS',color:'#ebcf6f'},py:{label:'Py',color:'#79b8ef'},rs:{label:'Rs',color:'#e4a77b'},html:{label:'<>',color:'#f08f78'},css:{label:'#',color:'#a7a5ff'},md:{label:'M↓',color:'#a4b8ce'}};
 const item=ext&&named[ext];if(item)return <span className="lang-icon" style={{color:item.color,width:size}} aria-hidden="true">{item.label}</span>;
 const Icon=['json','plist','yml','yaml','toml'].includes(ext??'')?Braces:ext==='sh'?Terminal:ext==='txt'?FileText:Code2;
 return <Icon size={size} className={ext==='json'?'json-icon':'muted'}/>;
}
export function FileTree({files,folders,query,current,selectedFolder,dirty,disabled,onOpen,onFolder,onDelete}:{files:string[];folders:string[];query:string;current:string;selectedFolder:string;dirty:boolean;disabled:boolean;onOpen:(path:string)=>void;onFolder:(path:string)=>void;onDelete:(path:string)=>void}){
 const [closed,setClosed]=useState<Set<string>>(new Set());
 const filtered=files.filter(p=>p.toLowerCase().includes(query.toLowerCase()));
 const nodes=buildTree(filtered,query?folders.filter(p=>p.toLowerCase().includes(query.toLowerCase())):folders);
 const render=(ns:TreeNode[],depth:number)=>ns.map(n=>{const open=!!query||!closed.has(n.path);return n.folder?<div key={n.path}><button title={n.path} className={'tree-row folder-row '+(selectedFolder===n.path?'tree-folder-selected':'')} style={{paddingLeft:8+depth*15}} aria-expanded={open} onClick={()=>{onFolder(n.path);setClosed(prev=>{const next=new Set(prev);if(next.has(n.path))next.delete(n.path);else next.add(n.path);return next;});}} disabled={disabled}>{open?<ChevronDown size={13}/>:<ChevronRight size={13}/>} {open?<FolderOpen size={16}/>:<Folder size={16}/>}<span>{n.name}</span></button>{open&&render(n.children,depth+1)}</div>:<div key={n.path} className={'tree-file-wrap '+(current===n.path?'selected':'')}><button className="tree-row" style={{paddingLeft:22+depth*15}} title={n.path} disabled={disabled} onClick={()=>onOpen(n.path)}><FileIcon path={n.path}/><span>{n.name}</span>{current===n.path&&dirty&&<i className="dirty-dot"/>}</button><button className="icon-btn tree-delete" title={'Delete '+n.name} aria-label={'Delete '+n.path} disabled={disabled} onClick={()=>onDelete(n.path)}><Trash2 size={13}/></button></div>;});
 return <div className="file-hierarchy">{render(nodes,0)}{!nodes.length&&<p className="muted small">No matching files or folders.</p>}</div>;
}
