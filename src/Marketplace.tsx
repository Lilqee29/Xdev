import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Check, Copy, Download, Package, Search, ShieldCheck, X } from 'lucide-react';
import { addPack, importVsix, type ImportState, type Pack, type RegistryIdentity } from './editorImport';

type Listing={namespace:string;name:string;version:string;display_name:string;description:string};
type Details={namespace:string;name:string;version:string;license:string;target_platform:string;checksum:string|null;blocked_reason:string|null};
type Props={demo:boolean;state:ImportState;onChange:(state:ImportState)=>void};
const idOf=(item:Listing|Details)=>`${item.namespace}.${item.name}`.toLowerCase();

export function Marketplace({demo,state,onChange}:Props){
 const [query,setQuery]=useState('swift snippets');
 const [results,setResults]=useState<Listing[]|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [review,setReview]=useState<Details|null>(null);
 const [preview,setPreview]=useState<Pack|null>(null);
 const reviewPanel=useRef<HTMLElement>(null);
 useEffect(()=>{if(review)reviewPanel.current?.scrollIntoView({block:'nearest',behavior:'smooth'});},[review,preview]);
 const clearReview=()=>{setPreview(null);setReview(null);};
 const search=async()=>{
  if(busy||demo||!query.trim())return;
  setBusy(true);setMessage('');setResults(null);clearReview();
  try{setResults(await invoke<Listing[]>('marketplace_search',{query:query.trim()}));}
  catch(e){setMessage(String(e));}finally{setBusy(false);}
 };
 const reviewPackage=async(item:Listing)=>{
  if(busy||demo)return;
  setBusy(true);setMessage('');clearReview();
  try{
   const next=await invoke<Details>('marketplace_details',{namespace:item.namespace,name:item.name,version:item.version});
   setReview(next);
   if(next.blocked_reason)return;
   if(!next.checksum){setMessage('No verified checksum is available for this package.');return;}
   await inspect(next);
  }catch(e){setMessage(String(e));}finally{setBusy(false);}
 };
 const inspect=async(details:Details)=>{
  if(!details.checksum||details.blocked_reason)return;
  const expected:RegistryIdentity={namespace:details.namespace,name:details.name,version:details.version,license:details.license,checksum:details.checksum};
  const bytes=await invoke<ArrayBuffer>('marketplace_download',expected);
  if(!(bytes instanceof ArrayBuffer))throw Error('Registry download returned an unexpected response.');
  const pack=importVsix(new Uint8Array(bytes),expected);
  setPreview(pack);
  setMessage(`${pack.snippets.length} compatible snippets found. Confirm installation below.`);
 };
 const download=async()=>{
  if(!review||busy||demo)return;
  setBusy(true);setMessage('');
  try{await inspect(review);}catch(e){setMessage(String(e));}finally{setBusy(false);}
 };
 const install=()=>{
  if(!preview)return;
  try{
   if(state.packs.some(p=>p.id===preview.id)&&!window.confirm(`Replace the installed snippet pack ${preview.name}?`))return;
   onChange(addPack(state,preview));
   setMessage(`Installed ${preview.snippets.length} static snippets from ${preview.name}. No extension code was installed or run.`);
   clearReview();
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}
 };
 const copyListing=async(item:Listing)=>{
  try{await navigator.clipboard.writeText('https://open-vsx.org/extension/'+encodeURIComponent(item.namespace)+'/'+encodeURIComponent(item.name));setMessage('Listing link copied. Review the package in your browser if desired.');}catch{setMessage('Clipboard unavailable.');}
 };
 const installed=(item:Listing)=>state.packs.find(p=>p.id===idOf(item));
 return <section className="marketplace">
  <div className="page-kicker"><Package size={16}/> MARKETPLACE</div><h1>Discover extensions</h1>
  <p className="page-intro">Find Open VSX extensions and install compatible snippet packs directly in XDev.</p>
  <form className="extension-toolbar" onSubmit={e=>{e.preventDefault();void search();}}><label className="searchbox extension-search"><Search size={16}/><input aria-label="Search Open VSX" value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/></label><button className="button primary" disabled={demo||busy||!query.trim()}>{busy?'Working…':'Search Open VSX'}</button></form>
  <p className="page-note">{demo?'Live registry search and downloads require the desktop application.':'Search terms and selected extension identifiers are sent to Open VSX. No project or account data is sent.'}</p>
  <div className="marketplace-boundary"><ShieldCheck size={18}/><span>Up to 100 static snippets per pack. No scripts, debuggers, language servers, commands, themes or extension dependencies are installed. Package metadata and SHA-256 are checked before import.</span></div>
  {message&&<p role="status" aria-live="polite" className="page-note">{message}</p>}
  {review&&<section className="info-card marketplace-review" ref={reviewPanel} aria-label="Review selected extension">
   <div className="marketplace-review-heading"><div><h2>{review.namespace}.{review.name}</h2><p className="muted">{review.version} · {review.target_platform||'Registry default'} · {review.license}</p></div><button className="icon-btn" aria-label="Cancel extension review" disabled={busy} onClick={clearReview}><X size={18}/></button></div>
   {review.blocked_reason?<p role="alert">{review.blocked_reason}</p>:<><p>Registry SHA-256 available. XDev downloads and checks the package (maximum 16 MiB) before offering installation. Nothing runs and no archive is extracted to disk.</p><details className="marketplace-hash"><summary>Package checksum</summary><code>{review.checksum}</code></details><button className="button" disabled={busy||!review.checksum||!!preview} onClick={()=>void download()}><Download size={15}/> Retry download &amp; inspect</button></>}
   {preview&&<div className="marketplace-preview">
    <h3>{preview.snippets.length} supported snippets</h3><p className="muted">Languages: {[...new Set(preview.snippets.map(s=>s.language))].join(', ')}</p>
    <details><summary>Inspect snippets before installing</summary><div className="marketplace-snippet-list">{preview.snippets.map((s,i)=><div key={i}><strong>{s.label}</strong> <small className="muted">{s.language}</small><pre>{s.body}</pre></div>)}</div></details>
    <p className="page-note">Review snippet content before using it in a project. XDev will offer these snippets on completion; it will never run them automatically.</p>
    <button className="button primary" disabled={busy} onClick={install}><Check size={15}/> Install snippet pack</button>
   </div>}
  </section>}
  {results&&<div className="extension-list">{results.length===0?<p className="muted">No matching extensions.</p>:results.map(item=><div className="info-card extension-card" key={item.namespace+'.'+item.name+'.'+item.version}><div className="extension-icon"><Package size={22}/></div><div className="extension-body"><h2>{item.display_name}</h2><small>{item.namespace}.{item.name} · {item.version}</small><p>{item.description}</p>{installed(item)?<small className="badge green"><Check size={12}/> {installed(item)?.enabled?'Installed':'Installed · disabled'}{installed(item)?.registry?.version?' · '+installed(item)?.registry?.version:''}</small>:<small className="muted">Compatibility checked before installation</small>}</div><div className="extension-action"><button className="button primary" disabled={busy} onClick={()=>void reviewPackage(item)}>{installed(item)?'Update / reinstall':'Install'}</button><button className="button ghost" disabled={busy} onClick={()=>void copyListing(item)}><Copy size={14}/> Copy listing</button></div></div>)}</div>}
  <p className="page-note">Installed packs can be enabled, disabled, or removed in Imported snippet packs below. You can also import a reviewed local VSIX from its publisher.</p>
 </section>;
}
