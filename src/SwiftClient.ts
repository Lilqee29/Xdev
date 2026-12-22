import {invoke} from '@tauri-apps/api/core';
import {diagnostics,documentUri,fullRange,record,type SwiftDiagnostic,type Position} from './swiftProtocol';
type Transport=<T>(command:string,args?:Record<string,unknown>)=>Promise<T>;
type Pending={resolve:(value:unknown)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>};
type Document={text:string;version:number};
export class SwiftClient{
 private session:number|null=null;
 root='';
 private nextId=1;
 private timer:ReturnType<typeof setTimeout>|null=null;
 private pending=new Map<number,Pending>();
 private docs=new Map<string,Document>();
 private queue:Promise<unknown>=Promise.resolve();
 private epoch=0;
 private running=false;
 private syncKind=2;
 constructor(private onDiagnostics:(uri:string,items:SwiftDiagnostic[],text:string)=>void,private onStatus:(status:'connecting'|'ready'|'off'|'error',message:string)=>void,private transport:Transport=invoke){}
 get ready(){return this.running;}
 async start(){
  const epoch=++this.epoch;this.onStatus('connecting','Starting SourceKit-LSP…');
  try{
   const result=await this.transport<{sessionId:number;rootUri:string}>('lsp_start');
   if(epoch!==this.epoch){await this.transport('lsp_stop',{sessionId:result.sessionId});return;}
   if(!Number.isSafeInteger(result.sessionId)||!result.rootUri.startsWith('file:///'))throw Error('Invalid language server root.');
   this.session=result.sessionId;this.root=result.rootUri;this.poll(epoch);
   const init=record(await this.request('initialize',{processId:null,rootUri:this.root,workspaceFolders:[{uri:this.root,name:'XDev'}],capabilities:{general:{positionEncodings:['utf-16']},textDocument:{synchronization:{didSave:true},completion:{completionItem:{snippetSupport:true}},publishDiagnostics:{versionSupport:true},definition:{linkSupport:true},hover:{contentFormat:['plaintext','markdown']}}},clientInfo:{name:'XDev',version:'0.4.0'}}));
   if(epoch!==this.epoch)return;
   const caps=record(init?.capabilities);const sync=caps?.textDocumentSync;this.syncKind=typeof sync==='number'?sync:typeof record(sync)?.change==='number'?Number(record(sync)?.change):2;
   const encoding=caps?.positionEncoding;
   if(encoding&&encoding!=='utf-16')throw Error('Unsupported language server position encoding.');
   await this.notify('initialized',{});
   if(epoch!==this.epoch)return;
   this.running=true;this.onStatus('ready','SourceKit-LSP connected. Index accuracy depends on your project build configuration.');
  }catch{if(epoch===this.epoch){await this.stop(false);this.onStatus('error','Could not initialize SourceKit-LSP. Verify the WSL Swift toolchain and trusted project configuration.');}}
 }
 private async send(message:Record<string,unknown>){if(this.session===null)throw Error('Language server is not connected.');await this.transport('lsp_send',{sessionId:this.session,message:{jsonrpc:'2.0',...message}});}
 private notify(method:string,params:unknown){return this.send({method,params});}
 private request(method:string,params:unknown):Promise<unknown>{
  const id=this.nextId++;
  if(this.pending.size>=32)return Promise.reject(Error('Language server is busy.'));
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Language server request timed out.'));},12000);
   this.pending.set(id,{resolve,reject,timer});
   void this.send({id,method,params}).catch(()=>{const p=this.pending.get(id);if(p){clearTimeout(p.timer);this.pending.delete(id);p.reject(Error('Language server request failed.'));}});
  });
 }
 private poll(epoch:number){
  const tick=async()=>{
   if(epoch!==this.epoch||this.session===null)return;
   try{
    const result=await this.transport<{messages:unknown[];running:boolean}>('lsp_poll',{sessionId:this.session});
    if(epoch!==this.epoch)return;
    for(const item of result.messages){const m=record(item);if(!m)continue;
     if(typeof m.id==='number'){const p=this.pending.get(m.id);if(p){clearTimeout(p.timer);this.pending.delete(m.id);if(m.error)p.reject(Error('Language server returned an error.'));else p.resolve(m.result);}}
     else if(m.method==='textDocument/publishDiagnostics'){const p=record(m.params);const uri=p?.uri;if(typeof uri==='string'){const d=this.docs.get(uri);if(d&&(p?.version===undefined||p.version===null||p.version===d.version))this.onDiagnostics(uri,diagnostics(p?.diagnostics),d.text);}}
    }
    if(!result.running)throw Error('Language server ended.');
    this.timer=setTimeout(()=>void tick(),125);
   }catch{if(epoch===this.epoch){await this.stop(false);this.onStatus('error','SourceKit-LSP disconnected. Reconnect for Swift intelligence.');}}
  };void tick();
 }
 sync(path:string,text:string):Promise<void>{
  if(!this.running||!path.endsWith('.swift'))return Promise.resolve();
  if(text.length>2*1024*1024)return Promise.reject(Error('Document too large.'));
  const epoch=this.epoch;
  const task=this.queue.catch(()=>{}).then(async()=>{
   if(epoch!==this.epoch||!this.running)return;
   const uri=documentUri(this.root,path),old=this.docs.get(uri);
   if(old?.text===text)return;
   const next={text,version:(old?.version??0)+1};this.docs.set(uri,next);
   this.onDiagnostics(uri,[],text);
   try{
    if(!old)await this.notify('textDocument/didOpen',{textDocument:{uri,languageId:'swift',version:next.version,text}});
    else await this.notify('textDocument/didChange',{textDocument:{uri,version:next.version},contentChanges:[this.syncKind===1?{text}:{range:fullRange(old.text),text}]});
   }catch(e){if(epoch===this.epoch){if(old)this.docs.set(uri,old);else this.docs.delete(uri);}throw e;}
  });this.queue=task;return task;
 }
 async close(path:string){if(!this.running||!path.endsWith('.swift'))return;await this.queue.catch(()=>{});if(!this.running)return;const uri=documentUri(this.root,path);if(this.docs.delete(uri))await this.notify('textDocument/didClose',{textDocument:{uri}});}
 async save(path:string,text:string){if(!this.running||!path.endsWith('.swift'))return;await this.sync(path,text);if(this.running)await this.notify('textDocument/didSave',{textDocument:{uri:documentUri(this.root,path)}});}
 async query(method:'completion'|'definition'|'references'|'hover',path:string,text:string,position:Position):Promise<unknown>{
  if(!this.running)throw Error('Connect SourceKit-LSP first.');
  await this.sync(path,text);if(!this.running)throw Error('Language server disconnected.');
  return this.request('textDocument/'+method,{textDocument:{uri:documentUri(this.root,path)},position,...(method==='references'?{context:{includeDeclaration:true}}:{})});
 }
 async stop(notify=true){const id=this.session;this.session=null;this.running=false;this.epoch++;if(this.timer!==null)clearTimeout(this.timer);this.timer=null;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Language server stopped.'));}this.pending.clear();this.docs.clear();this.root='';this.queue=Promise.resolve();if(notify)this.onStatus('off','SourceKit-LSP disconnected.');if(id!==null)await this.transport('lsp_stop',{sessionId:id}).catch(()=>{});}
}
