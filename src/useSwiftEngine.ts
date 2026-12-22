import {useEffect,useRef,useState} from 'react';
import * as monaco from 'monaco-editor';
import {SwiftClient} from './SwiftClient';
import {completions,hoverText,locations,pathFromUri,type SwiftDiagnostic,type Location} from './swiftProtocol';
import {readProblems,type Problem} from './Problems';
type Props={current:string;source:string;files:string[];virtual:boolean;editorRef:React.RefObject<monaco.editor.IStandaloneCodeEditor|null>;onProblems:(items:Problem[])=>void};
export function useSwiftEngine(props:Props){
 const active=useRef(props);active.current=props;
 const client=useRef<SwiftClient|null>(null);
 const [status,setStatus]=useState<'off'|'connecting'|'ready'|'error'>('off');
 const [message,setMessage]=useState('Connect SourceKit-LSP for Swift intelligence.');
 const markers=useRef(new Map<string,{text:string;items:SwiftDiagnostic[]}>());
 const apply=(items:SwiftDiagnostic[])=>{const p=active.current,m=p.editorRef.current?.getModel();if(!m)return;monaco.editor.setModelMarkers(m,'xdev-sourcekit',items.map(d=>({startLineNumber:d.range.start.line+1,startColumn:d.range.start.character+1,endLineNumber:d.range.end.line+1,endColumn:d.range.end.character+1,message:d.message,severity:d.severity===1?monaco.MarkerSeverity.Error:d.severity===2?monaco.MarkerSeverity.Warning:monaco.MarkerSeverity.Info})));p.onProblems(readProblems(m));};
 const reset=()=>{void client.current?.stop();markers.current.clear();setStatus('off');apply([]);};
 const toggle=async()=>{if(props.virtual||status==='connecting')return;if(status==='ready'){reset();return;}
 if(!window.confirm('Start SourceKit-LSP for this trusted project? Swift package and build-server configuration may execute local tools.'))return;
 if(!client.current)client.current=new SwiftClient((uri,items,text)=>{const c=client.current,p=active.current;if(!c)return;const path=pathFromUri(c.root,uri,p.files);if(path){markers.current.set(path,{text,items});if(path===p.current&&text===p.source)apply(items);}},(s,m)=>{setStatus(s);setMessage(m);if(s==='error'||s==='off'){markers.current.clear();apply([]);}});
 await client.current.start();};
 useEffect(()=>()=>{void client.current?.stop(false);},[]);
 useEffect(()=>{if(status!=='ready'||props.virtual||!props.current.endsWith('.swift'))return;const t=setTimeout(()=>{const cached=markers.current.get(props.current);if(cached?.text===props.source)apply(cached.items);void client.current?.sync(props.current,props.source).catch(()=>setMessage('Could not synchronize Swift document.'));},300);return()=>clearTimeout(t);},[status,props.current,props.source,props.virtual]);
 useEffect(()=>{
 const provider=monaco.languages.registerCompletionItemProvider('swift',{triggerCharacters:['.'],async provideCompletionItems(model,pos,_,token){
 const c=client.current,p=active.current;if(!c?.ready||p.virtual||model!==p.editorRef.current?.getModel())return {suggestions:[]};
 const version=model.getVersionId(),word=model.getWordUntilPosition(pos);
 try{const items=completions(await c.query('completion',p.current,model.getValue(),{line:pos.lineNumber-1,character:pos.column-1}));if(token.isCancellationRequested||model.isDisposed()||model.getVersionId()!==version||p.current!==active.current.current)return {suggestions:[]};return {suggestions:items.map(i=>({label:i.label,kind:monaco.languages.CompletionItemKind.Function,detail:i.detail,insertText:i.insertText,insertTextRules:i.snippet?monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet:undefined,range:i.range&&i.range.start.line===pos.lineNumber-1&&i.range.end.line===pos.lineNumber-1&&i.range.start.character<=pos.column-1&&i.range.end.character>=pos.column-1?model.validateRange(new monaco.Range(i.range.start.line+1,i.range.start.character+1,i.range.end.line+1,i.range.end.character+1)):new monaco.Range(pos.lineNumber,word.startColumn,pos.lineNumber,word.endColumn)}))};}catch{return {suggestions:[]};}
 }});
 const hover=monaco.languages.registerHoverProvider('swift',{async provideHover(model,pos,token){const c=client.current,p=active.current;if(!c?.ready||p.virtual||model!==p.editorRef.current?.getModel())return null;const version=model.getVersionId();try{const text=hoverText(await c.query('hover',p.current,model.getValue(),{line:pos.lineNumber-1,character:pos.column-1}));return !text||token.isCancellationRequested||model.isDisposed()||model.getVersionId()!==version||p.current!==active.current.current?null:{contents:[{value:text,isTrusted:false,supportHtml:false}]};}catch{return null;}}});
 return()=>{provider.dispose();hover.dispose();};
 },[]);
 const navigate=async(method:'definition'|'references'):Promise<Location[]>=>{const c=client.current,p=active.current,pos=p.editorRef.current?.getPosition();if(!c?.ready||!pos||!p.current.endsWith('.swift'))return [];const result=await c.query(method,p.current,p.source,{line:pos.lineNumber-1,character:pos.column-1});return p.current===active.current.current?locations(c.root,result,p.files):[];};
 return {status,message,toggle,reset,navigate,close:(path:string)=>{markers.current.delete(path);void client.current?.close(path).catch(()=>{});},save:(path:string,text:string)=>{void client.current?.save(path,text).catch(()=>{});}};
}
