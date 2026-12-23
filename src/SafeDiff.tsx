import {useEffect,useRef} from 'react';
import * as monaco from 'monaco-editor';

/** Own the two temporary models; detach before disposal to avoid stale editor references. */
export function SafeDiff({original,modified,theme,sideBySide=true,path}:{original:string;modified:string;theme:string;sideBySide?:boolean;path:string}){
 const host=useRef<HTMLDivElement>(null);
 const editor=useRef<monaco.editor.IStandaloneDiffEditor|null>(null);
 const side=useRef(sideBySide);
 side.current=sideBySide;
 useEffect(()=>{
  if(!host.current)return;
  const extension=path.split('.').at(-1)?.toLowerCase()??'';
  const language=({swift:'swift',js:'javascript',ts:'typescript',json:'json',md:'markdown',rs:'rust',py:'python',html:'html',css:'css'} as Record<string,string>)[extension]??'plaintext';
  const before=monaco.editor.createModel(original,language),after=monaco.editor.createModel(modified,language);
  const instance=monaco.editor.createDiffEditor(host.current,{theme,readOnly:true,originalEditable:false,renderSideBySide:side.current,automaticLayout:true,minimap:{enabled:false},scrollBeyondLastLine:false,wordWrap:'on'});
  editor.current=instance;instance.setModel({original:before,modified:after});
  return()=>{editor.current=null;instance.setModel(null);instance.dispose();before.dispose();after.dispose();};
 },[original,modified,theme,path]);
 useEffect(()=>{editor.current?.updateOptions({renderSideBySide:sideBySide});},[sideBySide]);
 return <div ref={host} style={{width:'100%',height:'100%'}}/>;
}
