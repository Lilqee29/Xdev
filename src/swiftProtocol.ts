export type Position={line:number;character:number};
export type Range={start:Position;end:Position};
export type Location={path:string;range:Range};
export type SwiftDiagnostic={range:Range;severity:number;message:string};
export type Completion={label:string;insertText:string;snippet:boolean;detail?:string;range?:Range};
export const record=(value:unknown):Record<string,unknown>|null=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
function position(v:unknown):Position|null{const p=record(v);return p&&typeof p.line==='number'&&Number.isInteger(p.line)&&p.line>=0&&p.line<1000000&&typeof p.character==='number'&&Number.isInteger(p.character)&&p.character>=0&&p.character<1000000?{line:p.line,character:p.character}:null;}
export function range(v:unknown):Range|null{const r=record(v),start=position(r?.start),end=position(r?.end);return start&&end&&(end.line>start.line||end.line===start.line&&end.character>=start.character)?{start,end}:null;}
export function documentUri(root:string,path:string):string{
 if(!path.endsWith('.swift')||path.split('/').some(p=>!p||p.startsWith('.')||/[\\:\x00-\x1f]/.test(p)))throw Error('Unsupported Swift document.');
 return root+'/'+path.split('/').map(encodeURIComponent).join('/');
}
export function pathFromUri(root:string,uri:unknown,files:readonly string[]):string|null{
 if(typeof uri!=='string'||!uri.startsWith(root+'/'))return null;
 try{const p=decodeURIComponent(uri.slice(root.length+1));if(!files.includes(p))return null;documentUri(root,p);return p;}catch{return null;}
}
export function fullRange(text:string):Range{const lines=text.split(/\r\n|\n|\r/);return {start:{line:0,character:0},end:{line:lines.length-1,character:lines.at(-1)!.length}};}
export function diagnostics(value:unknown):SwiftDiagnostic[]{
 if(!Array.isArray(value))return [];
 return value.slice(0,200).flatMap(x=>{const d=record(x),r=range(d?.range);return r&&typeof d?.message==='string'?[{range:r,severity:typeof d.severity==='number'?d.severity:1,message:d.message.slice(0,1000)}]:[];});
}
export function locations(root:string,value:unknown,files:readonly string[]):Location[]{
 return (Array.isArray(value)?value:[value]).slice(0,100).flatMap(x=>{const v=record(x),p=pathFromUri(root,v?.uri??v?.targetUri,files),r=range(v?.range??v?.targetSelectionRange);return p&&r?[{path:p,range:r}]:[];});
}
export function completions(value:unknown):Completion[]{
 const arr=Array.isArray(value)?value:record(value)?.items;
 if(!Array.isArray(arr))return [];
 return arr.slice(0,200).flatMap(x=>{const v=record(x);if(!v||typeof v.label!=='string'||v.label.length>300)return [];
 const edit=record(v.textEdit),text=edit?.newText??v.insertText??v.label;
 if(typeof text!=='string'||text.length>10000||v.additionalTextEdits||v.command)return [];
 const r=range(edit?.range??edit?.replace);
 return [{label:v.label,insertText:text,snippet:v.insertTextFormat===2,detail:typeof v.detail==='string'?v.detail.slice(0,250):undefined,range:r??undefined}];});
}
export function hoverText(value:unknown):string{
 const c=record(value)?.contents;return (Array.isArray(c)?c:[c]).map(x=>typeof x==='string'?x:typeof record(x)?.value==='string'?String(record(x)?.value):'').join('\n\n').slice(0,4000);
}
