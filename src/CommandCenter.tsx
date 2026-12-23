import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Search,X} from 'lucide-react';

export type CommandItem={id:string;label:string;group:string;keywords?:string;shortcut?:string;disabled?:boolean;run:()=>void};
export function CommandCenter({items,onClose}:{items:CommandItem[];onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState(''),[active,setActive]=useState(0);
  const matches=items.filter(item=>!item.disabled&&query.trim().toLowerCase().split(/\s+/).every(word=>(item.label+' '+item.group+' '+(item.keywords??'')).toLowerCase().includes(word))).slice(0,40);
  useEffect(()=>{dialog.current?.showModal();},[]);
  useEffect(()=>{dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'});},[active,query]);
  function select(item:CommandItem){onClose();item.run();}
  return <dialog ref={dialog} className="quick-open command-center" aria-label="Command center" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="quick-input"><Search size={20}/><input autoFocus aria-label="Search commands and pages" placeholder="Search pages, actions and settings…" value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={e=>{
      if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>Math.min(i+1,Math.max(0,matches.length-1)));}
      if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1));}
      if(e.key==='Enter'&&matches[active]){e.preventDefault();select(matches[active]);}
    }}/><button className="icon-btn" aria-label="Close command center" onClick={onClose}><X size={18}/></button></div>
    <div className="quick-results" role="listbox" aria-label="Matching commands">{matches.map((item,i)=><button type="button" className={'quick-file command-result '+(i===active?'active':'')} role="option" aria-selected={i===active} key={item.id} onClick={()=>select(item)}><ArrowRight size={15}/><span><strong>{item.label}</strong><small>{item.group}</small></span>{item.shortcut&&<kbd>{item.shortcut}</kbd>}</button>)}{!matches.length&&<p>No matching commands. Try a different search.</p>}</div>
    <div className="quick-footer">↑ ↓ Navigate · Enter Select · Esc Close</div>
  </dialog>;
}
