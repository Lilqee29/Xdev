import { useEffect, useRef, useState } from 'react';
import { FileCode2, Search, X } from 'lucide-react';

type Props = { files: string[]; onSelect: (path: string) => void; onClose: () => void };
export function QuickOpen({files, onSelect, onClose}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const matches = files.filter(path => path.toLowerCase().includes(query.toLowerCase())).slice(0, 100);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => { dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'}); }, [active, query]);
  const select = (path: string) => { onClose(); onSelect(path); };
  return <dialog ref={dialog} className="quick-open" aria-label="Quick open file" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="quick-input"><Search size={20}/><input autoFocus aria-label="Search project files" placeholder="Type a filename or path" value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={e=>{
      if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>Math.min(i+1,Math.max(0,matches.length-1)));}
      if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1));}
      if(e.key==='Enter'&&matches[active]){e.preventDefault();select(matches[active]);}
    }}/><button className="icon-btn" aria-label="Close quick open" onClick={onClose}><X size={18}/></button></div>
    <div className="quick-results" role="listbox" aria-label="Matching files">{matches.map((path,i)=><button type="button" role="option" aria-selected={i===active} key={path} className={'quick-file '+(i===active?'active':'')} onClick={()=>select(path)}><FileCode2 size={16}/><span>{path}</span></button>)}{!matches.length&&<p>No matching files.</p>}</div>
    <div className="quick-footer">↑ ↓ Navigate · Enter Open · Esc Close</div>
  </dialog>;
}
