import { chromium as pw } from 'playwright-core';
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
  window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='create_project')return {root:'C:/Mock/MyApp',files:['Package.swift','Sources/MyApp/ContentView.swift','xtool.yml']};
   if(cmd==='read_file')return 'import SwiftUI\n';
   if(cmd==='create_file')return ['Package.swift','Sources/MyApp/ContentView.swift','Sources/MyApp/Test.swift','xtool.yml'];
   if(cmd==='check_swift')return {ok:false,diagnostics:[{line:1,column:1,severity:'error',message:'expected expression'}]};
   if(cmd==='build_project')return {ok:true,message:'Mock build started'};
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Create project',exact:true}).click();
 await page.getByRole('button',{name:'Choose location & create'}).click();
 await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();
 await page.getByRole('button',{name:'New file',exact:true}).click();
 await page.getByLabel('File name').fill('Sources/MyApp/Test.swift');
 await page.getByRole('button',{name:'Create file',exact:true}).click();
 await page.locator('.editor-tab').getByText('Test.swift',{exact:true}).waitFor();
 await page.locator(".monaco-editor").waitFor();
 await (await revealControl(page,'Check code',false)).click();
 await page.locator('.problem-row.error').getByText('expected expression').waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Build only',exact:true}).click();
 await page.getByText('Mock build started').waitFor();
 const calls=await page.evaluate(()=>window.__testCalls);
 assert.equal(calls.find(x=>x.cmd==='create_project').args.name,'MyApp');
 assert.equal(calls.find(x=>x.cmd==='create_file').args.path,'Sources/MyApp/Test.swift');
 assert.equal(calls.find(x=>x.cmd==='check_swift').args.scratch,false);
 assert.equal(calls.filter(x=>x.cmd==='run').length,0);
 assert.deepEqual(errors,[]);
 console.log('PASS: mocked native create project and file, Swift diagnostic and build-only IPC; no real native toolchain invoked');
}finally{await browser.close();}
