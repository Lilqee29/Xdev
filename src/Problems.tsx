import * as monaco from 'monaco-editor';
import {AlertCircle,AlertTriangle,Info,CheckCircle2} from 'lucide-react';
export type Problem={line:number;column:number;severity:'error'|'warning'|'info';message:string};
export function readProblems(model:monaco.editor.ITextModel):Problem[]{
 const seen=new Set<string>();
 return monaco.editor.getModelMarkers({resource:model.uri}).filter(m=>{const key=[m.startLineNumber,m.startColumn,m.severity,m.message].join(':');if(seen.has(key))return false;seen.add(key);return true;}).slice(0,200).map(m=>({line:m.startLineNumber,column:m.startColumn,severity:m.severity===monaco.MarkerSeverity.Error?'error':m.severity===monaco.MarkerSeverity.Warning?'warning':'info',message:m.message}));
}
export function Problems({items,checked,language,onSelect}:{items:Problem[];checked:boolean;language:string;onSelect:(p:Problem)=>void}){
 return <div className="problems-list" aria-label="Code diagnostics">{items.length?items.map((p,i)=>{const Icon=p.severity==='error'?AlertCircle:p.severity==='warning'?AlertTriangle:Info;return <button key={i} className={'problem-row '+p.severity} onClick={()=>onSelect(p)}><Icon size={15}/><span>{p.message}</span><small>Ln {p.line}, Col {p.column}</small></button>}):<div className="problem-empty"><CheckCircle2 size={17}/>{language==='swift'&&!checked?'Swift: select Check code to run the native syntax parser.':checked?'No diagnostics reported by the selected check.':'No editor diagnostics reported yet.'}</div>}</div>;
}
