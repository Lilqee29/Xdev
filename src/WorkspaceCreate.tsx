import {useEffect,useRef,useState} from 'react';
import {X,FolderPlus,FilePlus2,Code2} from 'lucide-react';
export type CreateKind='project'|'file'|'folder'|'scratch';
export const allowedFile=/^[a-zA-Z0-9_][a-zA-Z0-9_. /-]*\.(swift|json|js|jsx|ts|tsx|css|html|md|txt|yaml|yml|rs|py|sh|toml|ps1|c|h|cpp|hpp|cs|java|go|sql|xml|kt|vue|scss|bat|rb|php)$/i;
export function validFile(path:string){return path.length<=180&&allowedFile.test(path)&&path.split('/').every(p=>p.length>0&&!p.startsWith('.')&&!p.endsWith('.')&&!p.endsWith(' ')&&!/password|credential|secret|token|keychain/i.test(p)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p));}
export function validFolder(path:string){return path.length<=180&&path.split("/").every(p=>/^[A-Za-z0-9_][A-Za-z0-9_. -]*$/.test(p)&&!p.endsWith(".")&&!p.endsWith(" ")&&!/password|credential|secret|token|keychain/i.test(p)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9]|xtool|node_modules|build|dist|target)(?:\.|$)/i.test(p));}
export function CreateDialog({kind,initialName,onClose,onCreate,busy}:{kind:CreateKind;initialName:string;onClose:()=>void;onCreate:(name:string)=>void;busy:boolean}){
 const [name,setName]=useState(initialName);const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{input.current?.focus();input.current?.select();},[]);
 const valid=kind==='project'?/^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(name)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name):kind==='folder'?validFolder(name):validFile(name)&&(kind!=='scratch'||!name.includes('/'));
 const Icon=kind==='project'||kind==='folder'?FolderPlus:kind==='file'?FilePlus2:Code2;
 return <div className="create-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();}}><form className="create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title" onSubmit={e=>{e.preventDefault();if(valid&&!busy)onCreate(name);}}>
 <div className="create-heading"><Icon size={20}/><h2 id="create-title">{kind==='project'?'New SwiftUI project':kind==='folder'?'New folder':kind==='file'?'New project file':'New scratch file'}</h2><button type="button" className="icon-btn" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={18}/></button></div>
 <label htmlFor="create-name">{kind==='project'?'Project name':kind==='folder'?'Folder path':'File name'}</label><input id="create-name" ref={input} value={name} onChange={e=>setName(e.target.value)} disabled={busy} maxLength={180}/>
 <p>{kind==='project'?'Choose a parent folder next. XDev creates a SwiftUI starter in a new folder.':kind==='folder'?'Create a folder within an existing project directory.':kind==='file'?'Use a relative path inside an existing folder. Existing files are never overwritten.':'Try code in a temporary workspace. Scratch files stay in memory until you leave the workspace.'}</p>
 <div className="create-actions"><button type="button" className="button ghost" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="button primary" disabled={!valid||busy}>{busy?'Creating…':kind==='project'?'Choose location & create' :kind==='folder'?'Create folder':'Create file'}</button></div>
 </form></div>;
}
