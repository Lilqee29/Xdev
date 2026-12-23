import { parse, type ParseError } from 'jsonc-parser';
import { unzipSync } from 'fflate';
import type { Preferences } from './preferences';

export const languages = ['swift','javascript','typescript','json','html','css','markdown','yaml','rust','python','shell','plaintext'] as const;
export type Language = typeof languages[number];
export type Snippet = { label:string; body:string; language:Language };
export type RegistryProvenance = {version:string; license:string; checksum:string};
export type RegistryIdentity = RegistryProvenance & {namespace:string; name:string};
export type Pack = { id:string; name:string; enabled:boolean; snippets:Snippet[]; registry?:RegistryProvenance };
export type EditorOptions = { tabSize:number; insertSpaces:boolean; lineNumbers:'on'|'off'|'relative'; formatOnSave:boolean; autoClosingBrackets:'languageDefined'|'always'|'never' };
export type ImportState = { options:EditorOptions; packs:Pack[] };
const KEY='xdev.editor-import.v1';
export const defaultImportState=():ImportState=>({options:{tabSize:4,insertSpaces:true,lineNumbers:'on',formatOnSave:false,autoClosingBrackets:'languageDefined'},packs:[]});
const object=(value:unknown):Record<string,unknown>=>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected a JSON object.');return value as Record<string,unknown>;};
const own=(o:Record<string,unknown>,k:string)=>Object.hasOwn(o,k)?o[k]:undefined;
const limit=256*1024;
export function parseJsonc(text:string):Record<string,unknown>{if(text.length>limit)throw Error('JSON file exceeds 256 KiB.');const errors:ParseError[]=[];const value:unknown=parse(text,errors,{allowTrailingComma:true});if(errors.length)throw Error('Invalid JSON or JSON with comments.');return object(value);}
export function mapSettings(text:string,prefs:Preferences,options:EditorOptions){
 const value=parseJsonc(text);const next={...prefs};const extra={...options};const applied:string[]=[];
 const assign=(key:string,valid:(v:unknown)=>boolean,apply:(v:unknown)=>void)=>{const v=own(value,key);if(valid(v)){apply(v);applied.push(key);}};
 assign('editor.fontSize',v=>typeof v==='number'&&Number.isInteger(v)&&v>=10&&v<=24,v=>next.fontSize=v as number);
 assign('editor.wordWrap',v=>v==='on'||v==='off',v=>next.wordWrap=v==='on');
 assign('editor.minimap.enabled',v=>typeof v==='boolean',v=>next.minimap=v as boolean);
 assign('editor.tabSize',v=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=8,v=>extra.tabSize=v as number);
 assign('editor.insertSpaces',v=>typeof v==='boolean',v=>extra.insertSpaces=v as boolean);
 assign('editor.lineNumbers',v=>v==='on'||v==='off'||v==='relative',v=>extra.lineNumbers=v as EditorOptions['lineNumbers']);
 assign('editor.formatOnSave',v=>typeof v==='boolean',v=>extra.formatOnSave=v as boolean);
 assign('editor.autoClosingBrackets',v=>v==='languageDefined'||v==='always'||v==='never',v=>extra.autoClosingBrackets=v as EditorOptions['autoClosingBrackets']);
 return {preferences:next,options:extra,applied,ignored:Object.keys(value).length-applied.length};
}
function snippetBody(body:unknown):string|null {
 const s=typeof body==='string'?body:Array.isArray(body)&&body.every(x=>typeof x==='string')?body.join('\n'):null;
 // Only numbered tab stops/placeholders/choices. No dynamic variables, clipboard or file-path substitution.
 return s&&s.length<=4096&&!/\$(?:[a-zA-Z_]|\{[a-zA-Z_]|\{\d+\/)/.test(s)?s:null;
}
export function parseSnippets(text:string,language:Language):Snippet[]{
 const data=parseJsonc(text);const out:Snippet[]=[];
 for(const val of Object.values(data)){
  if(!val||typeof val!=='object'||Array.isArray(val))continue;
  const entry=val as Record<string,unknown>;const body=snippetBody(own(entry,'body'));if(!body)continue;
  const prefix=own(entry,'prefix');const prefixes=typeof prefix==='string'?[prefix]:Array.isArray(prefix)?prefix:[];
  for(const p of prefixes){if(typeof p==='string'&&p.length>0&&p.length<=80&&!/[\x00-\x1f\x7f]/.test(p)&&out.length<100)out.push({label:p,body,language});}
 }
 return out;
}
const safePath=(p:string)=>p.length<=200&&!p.startsWith('/')&&!p.includes('\\')&&p.split('/').every(s=>s!==''&&s!=='.'&&s!=='..'&&!s.includes(':'));
function readZipEntries(data:Uint8Array, wanted:Set<string>):Record<string,Uint8Array>{
 let bytes=0;const seen=new Set<string>();let entries=0;
 const result=unzipSync(data,{filter:f=>{if(++entries>5000)throw Error('Archive has too many entries.');if(!wanted.has(f.name))return false;if(seen.has(f.name))throw Error('Duplicate archive entry.');seen.add(f.name);bytes+=f.originalSize;if(f.originalSize>limit||bytes>512*1024||f.size>limit)throw Error('Snippet archive exceeds extraction limits.');return true;}});
 for(const name of wanted){if(!Object.hasOwn(result,name)||result[name].length>limit)throw Error('Required snippet file missing or too large.');}return result;
}
const decode=(b:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const itemName=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9._ -]{1,80}$/.test(value)?value:null;
const registryLicenses = ['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','CC0-1.0','Unlicense','0BSD'] as const;
const registryVersion = (value:unknown):value is string => typeof value==='string' && value.length<=50 && /^[0-9]+\.[0-9]+\.[0-9]+(?:-[a-zA-Z0-9.-]+)?(?:\+[a-zA-Z0-9.-]+)?$/.test(value);
function validRegistryProvenance(value:unknown):value is RegistryProvenance {
 try{const p=object(value);return registryVersion(p.version)&&registryLicenses.includes(p.license as typeof registryLicenses[number])&&typeof p.checksum==='string'&&/^[a-f0-9]{64}$/.test(p.checksum);}catch{return false;}
}
export function importVsix(bytes:Uint8Array,expected?:RegistryIdentity):Pack {
 if(bytes.length>16*1024*1024)throw Error('VSIX exceeds 16 MiB. Import a snippet JSON file instead.');
 const manifestPath='extension/package.json';const manifest=parseJsonc(decode(readZipEntries(bytes,new Set([manifestPath]))[manifestPath]));
 const publisher=itemName(own(manifest,'publisher')),name=itemName(own(manifest,'name'));if(!publisher||!name||publisher.length+name.length+1>80)throw Error('Invalid extension identity.');
 if(expected){
  if(!validRegistryProvenance(expected)||publisher.toLowerCase()!==expected.namespace.toLowerCase()||name.toLowerCase()!==expected.name.toLowerCase()||own(manifest,'version')!==expected.version||own(manifest,'license')!==expected.license){
   throw Error('VSIX manifest identity, version or license does not match the reviewed Open VSX metadata.');
  }
 }
 const contributions=own(manifest,'contributes');if(!contributions||typeof contributions!=='object'||Array.isArray(contributions))throw Error('No supported snippet contributions. Executable extensions are not installed.');
 const contributes=object(contributions);const list=own(contributes,'snippets');if(!Array.isArray(list)||!list.length||list.length>32)throw Error('No supported snippet contributions. Executable extensions are not installed.');
 const sources:{path:string;language:Language}[]=[];
 for(const entry of list){const s=object(entry);let path=own(s,'path');const lang=own(s,'language');if(typeof path!=='string'||!languages.includes(lang as Language))continue;path=path.replace(/^\.\//,'');if(!safePath(path as string)||! /\.(json|code-snippets)$/i.test(path as string))throw Error('Unsafe or unsupported snippet path.');sources.push({path:'extension/'+path,language:lang as Language});}
 if(!sources.length)throw Error('No compatible language snippets.');
 const files=readZipEntries(bytes,new Set(sources.map(s=>s.path)));const snippets=sources.flatMap(s=>parseSnippets(decode(files[s.path]),s.language)).slice(0,100);if(!snippets.length)throw Error('No supported static snippets.');
 return {id:`${publisher}.${name}`.toLowerCase(),name:`${publisher}.${name}`,enabled:true,snippets,...(expected?{registry:{version:expected.version,license:expected.license,checksum:expected.checksum}}:{})};
}
export function addPack(state:ImportState,pack:Pack):ImportState {
 const packs=state.packs.filter(p=>p.id!==pack.id);if(packs.length>=20)throw Error('Maximum 20 imported packs. Remove one first.');const next={...state,packs:[...packs,pack]};if(JSON.stringify(next).length>512*1024)throw Error('Imported snippets exceed local storage limit.');return next;
}
function isState(v:unknown):v is ImportState {
 try{const x=object(v),o=object(own(x,'options')),p=own(x,'packs');return typeof o.tabSize==='number'&&Number.isInteger(o.tabSize)&&o.tabSize>=1&&o.tabSize<=8&&typeof o.insertSpaces==='boolean'&&['on','off','relative'].includes(o.lineNumbers as string)&&typeof o.formatOnSave==='boolean'&&['languageDefined','always','never'].includes(o.autoClosingBrackets as string)&&Array.isArray(p)&&p.length<=20&&p.every(q=>{const a=object(q);return itemName(a.id)&&itemName(a.name)&&typeof a.enabled==='boolean'&&(!Object.hasOwn(a,'registry')||validRegistryProvenance(a.registry))&&Array.isArray(a.snippets)&&a.snippets.length<=100&&a.snippets.every((s:unknown)=>{const t=object(s);return typeof t.label==='string'&&t.label.length>0&&t.label.length<=80&&!/[\x00-\x1f\x7f]/.test(t.label)&&typeof t.body==='string'&&snippetBody(t.body)===t.body&&languages.includes(t.language as Language);});});}catch{return false;}
}
export function loadImportState(storage?:Pick<Storage,'getItem'>):ImportState {try{const raw=(storage??window.localStorage).getItem(KEY);if(raw&&raw.length<=512*1024){const x:unknown=JSON.parse(raw);if(isState(x))return x;}}catch{/* safe defaults */}return defaultImportState();}
export function saveImportState(state:ImportState,storage?:Pick<Storage,'setItem'>):boolean{try{const raw=JSON.stringify(state);if(raw.length>512*1024||!isState(state))return false;(storage??window.localStorage).setItem(KEY,raw);return true;}catch{return false;}}
