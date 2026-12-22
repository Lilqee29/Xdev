import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Search, Package, Copy } from 'lucide-react';
type Listing={namespace:string;name:string;version:string;display_name:string;description:string};
export function Marketplace({demo}:{demo:boolean}){
 const [query,setQuery]=useState('swift snippets'),[results,setResults]=useState<Listing[]|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const search=async()=>{if(busy||demo||!query.trim())return;setBusy(true);setMessage('');setResults(null);try{setResults(await invoke<Listing[]>('marketplace_search',{query:query.trim()}));}catch(e){setMessage(String(e));}finally{setBusy(false);}};
 return <section className="marketplace">
  <div className="page-kicker"><Package size={16}/> MARKETPLACE</div><h1>Discover extensions</h1>
  <p className="page-intro">Search Open VSX, review the publisher and import compatible static snippets below. XDev does not run VS Code extension code.</p>
  <form className="extension-toolbar" onSubmit={e=>{e.preventDefault();void search();}}><label className="searchbox extension-search"><Search size={16}/><input aria-label="Search Open VSX" value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/></label><button className="button primary" disabled={demo||busy||!query.trim()}>{busy?'Searching…':'Search Open VSX'}</button></form>
  <p className="page-note">{demo?'Live registry search requires the desktop application.':'Only the submitted search term is sent to Open VSX; no project or account data is sent.'}</p>
  {message&&<p role="status" className="page-note">{message}</p>}
  {results&&<div className="extension-list">{results.length===0?<p className="muted">No matching extensions.</p>:results.map(item=><div className="info-card extension-card" key={item.namespace+'.'+item.name}><div className="extension-icon"><Package size={22}/></div><div className="extension-body"><h2>{item.display_name}</h2><small>{item.namespace}.{item.name} · {item.version}</small><p>{item.description}</p><small className="muted">Compatibility unverified · review listing first</small></div><button className="button ghost" onClick={async()=>{try{await navigator.clipboard.writeText('https://open-vsx.org/extension/'+encodeURIComponent(item.namespace)+'/'+encodeURIComponent(item.name));setMessage('Listing link copied. Open it in your browser and download the VSIX manually if appropriate.');}catch{setMessage('Clipboard unavailable.');}}}><Copy size={14}/> Copy listing</button></div>)}</div>}
  <p className="page-note">To import, download a reviewed VSIX from its listing, then use Import VSIX below. Only supported static snippets are installed. Themes, debuggers, language servers and executable extensions are not installed.</p>
 </section>;
}
