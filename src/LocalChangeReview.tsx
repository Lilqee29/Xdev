import {useEffect,useRef,useState} from 'react';
import {SafeDiff} from './SafeDiff';
import {GitCompare,X} from 'lucide-react';

export function LocalChangeReview({path,original,modified,theme,onClose,onOpen}:{path:string;original:string;modified:string;theme:string;onClose:()=>void;onOpen:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [sideBySide,setSideBySide]=useState(true);
 useEffect(()=>{dialog.current?.showModal();},[]);
 return <dialog ref={dialog} className="external-dialog local-change-dialog" aria-label="Review unsaved change" onCancel={e=>{e.preventDefault();onClose();}}>
  <header><div><h2><GitCompare size={20}/> Unsaved changes</h2><p>{path}</p></div><button className="button ghost" onClick={()=>setSideBySide(!sideBySide)}>{sideBySide?'Unified view':'Side by side'}</button><button className="icon-btn" aria-label="Close unsaved change" onClick={onClose}><X size={18}/></button></header>
  <div className="external-labels"><span>Last saved</span><span>Current editor</span></div>
  <div className="external-diff"><SafeDiff path={path} original={original} modified={modified} theme={theme} sideBySide={sideBySide}/></div>
  <footer><button className="button ghost" onClick={onClose}>Close</button><button className="button primary" onClick={onOpen}>Open file</button></footer>
 </dialog>;
}
