import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
// The quiet workspace keeps advanced actions and secondary destinations behind More.
async function revealControl(page,name,navigation){
 const control=page.getByRole('button',{name,exact:true});
 if(!await control.isVisible()){
  const trigger=navigation?page.getByRole('button',{name:'More navigation'}):page.locator('summary[aria-label="More editor actions"]');
  await trigger.click();
 }
 return control;
}
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
try{
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  const root='file:///mnt/c/Mock',uri=root+'/Sources/MyApp/ContentView.swift';
  const queue=[];window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='choose_project')return {root:'C:/Mock',files:['Sources/MyApp/ContentView.swift','Sources/MyApp/Other.swift','Package.swift','xtool.yml']};
   if(cmd==='read_file')return args.path.endsWith('Other.swift')?'let other = 1\n':'let test = 1\n';
   if(cmd==='lsp_start')return {sessionId:1,rootUri:root};
   if(cmd==='lsp_stop')return;
   if(cmd==='lsp_poll')return {messages:queue.splice(0),running:true};
   if(cmd==='lsp_send'){
    const m=args.message;const r={start:{line:0,character:0},end:{line:0,character:3}};
    if(m.method==='initialize')queue.push({jsonrpc:'2.0',id:m.id,result:{capabilities:{textDocumentSync:2,completionProvider:{},definitionProvider:true,referencesProvider:true}}});
    if(m.method==='textDocument/didOpen'||m.method==='textDocument/didChange'){queue.push({jsonrpc:'2.0',method:'textDocument/publishDiagnostics',params:{uri:m.params.textDocument.uri,version:m.params.textDocument.version,diagnostics:[{range:r,severity:1,message:'Mock Swift diagnostic'}]}});}
    if(m.method==='textDocument/completion')queue.push({jsonrpc:'2.0',id:m.id,result:{items:[{label:'serverCompletion',insertText:'serverCompletion()'}]}});
    if(m.method==='textDocument/definition'||m.method==='textDocument/references')queue.push({jsonrpc:'2.0',id:m.id,result:[{uri:root+'/Sources/MyApp/Other.swift',range:r}]});
    if(m.method==='textDocument/hover')queue.push({jsonrpc:'2.0',id:m.id,result:{contents:'Mock hover'}});
    return;
   }
   if(cmd==='search_project')return {hits:[{path:'Sources/MyApp/Other.swift',line:1,column:5}],limited:false};
   if(cmd==='close_project'){if(args?.forgetLast!==false)throw Error('Expected to preserve project history');return;}
   if(cmd==='run_swift_scratch')return {ok:true,output:'Hello, XDev!',message:'Script completed.'};
   throw Error('Unexpected mocked command: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Open project folder',exact:true}).click();
 await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();await page.locator('.monaco-editor').waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Connect SourceKit',exact:true}).click();
 await page.getByRole('button',{name:'Disconnect SourceKit',exact:true}).waitFor();
 await page.getByRole('button',{name:'Problems',exact:true}).click();await page.getByText('Mock Swift diagnostic',{exact:true}).waitFor();
 await page.locator('.monaco-editor .view-lines').click();await page.keyboard.press('Control+End');await page.keyboard.press('Enter');await page.keyboard.type('serverCompletion');
 await page.keyboard.press('Control+Space');await page.locator('.suggest-widget.visible').getByText('serverCompletion',{exact:true}).first().waitFor({timeout:15000});await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Definition',exact:true}).click();await page.locator('.editor-tab').getByText('Other.swift',{exact:true}).waitFor();
 await page.getByRole('tab',{name:'ContentView.swift'}).click();await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();
 await page.getByText('serverCompletion',{exact:true}).first().waitFor();
 await page.getByRole('button',{name:'Split reference view'}).click();await page.getByText('Reference · Other.swift').waitFor();await page.screenshot({path:'.tmp/swift-engine.jpg',type:'jpeg',quality:90});await page.getByRole('button',{name:'Collapse split'}).click();
 await page.getByRole('button',{name:'References',exact:true}).click();await page.locator('[aria-label="Swift references"]').getByText('Sources/MyApp/Other.swift').click();
 await page.locator('.editor-tab').getByText('Other.swift',{exact:true}).waitFor();
 await (await revealControl(page,'Search project',false)).click();await page.getByRole('textbox',{name:'Search text'}).fill('other');await page.getByRole('button',{name:'Search',exact:true}).click();await page.locator('.search-result').getByText('Sources/MyApp/Other.swift').click();
 await page.getByRole('button',{name:'Scratch file',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Create file',exact:true}).click();
 await page.locator('.editor-tab').getByText('Scratch.swift',{exact:true}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Run script',exact:true}).click();await page.locator('[aria-label="Scratch console"]').getByText('Hello, XDev!',{exact:true}).waitFor();
 const calls=await page.evaluate(()=>window.__testCalls);
 assert.ok(calls.some(x=>x.cmd==='lsp_send'&&x.args.message.method==='textDocument/didChange'));
 assert.ok(calls.some(x=>x.cmd==='close_project'&&x.args.forgetLast===false));assert.ok(calls.some(x=>x.cmd==='lsp_stop'));assert.ok(calls.some(x=>x.cmd==='run_swift_scratch'));
 assert.deepEqual(errors,[]);
 console.log('PASS: mocked SourceKit handshake, diagnostic, completion, definition, references, dirty tab retention, reference split, project search, scratch output and disconnect');
}finally{await browser.close();}
