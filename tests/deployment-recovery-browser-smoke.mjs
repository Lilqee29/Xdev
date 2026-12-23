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
const context=await browser.newContext({viewport:{width:1440,height:900}});
let page=await context.newPage();
try{
 await context.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  let phase='idle',packaging=false;
  window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd.startsWith('plugin:event|'))return 1;
   if(cmd==='recent_projects')return {entries:[],last:null};
   if(cmd==='set_workspace_dirty')return;
   if(cmd==='wireless_status')return {phase,pin:null,transport:'classic',slot:null,canReconnect:phase==='idle',message:'Mock '+phase};
   if(cmd==='wireless_reconnect'){phase='connecting';setTimeout(()=>{phase='connected';},3500);return {ok:true,message:'Reconnecting'};}
   if(cmd==='create_project')return {root:'C:/Mock/MyApp',files:['Package.swift','Sources/MyApp/ContentView.swift','xtool.yml']};
   if(cmd==='read_file')return 'import SwiftUI\n';
   if(cmd==='build_signed_ipa'){packaging=true;return {ok:true,message:'Mock package started'};}
   if(cmd==='deployment_progress')return {stage:packaging?'Signing and packaging':'Verifying wireless services',elapsedSecs:3,timeoutSecs:600,cancelling:false};
   if(cmd==='run_wireless')return {ok:true,message:'Mock wireless run started'};
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 const create=async()=>{await page.getByRole('button',{name:'Create project',exact:true}).click();await page.getByRole('button',{name:'Choose location & create'}).click();await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();await page.getByLabel('Run connection').selectOption('wifi');};
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});await create();
 page.once('dialog',d=>{assert.match(d.message(),/package an IPA without installing/);void d.accept();});
 await (await revealControl(page,'Package signed IPA',false)).click();await page.getByText('Mock package started').waitFor();
 await page.getByText('Signing and packaging · 3s / 600s',{exact:true}).waitFor();
 let calls=await page.evaluate(()=>window.__testCalls.map(c=>c.cmd));
 assert.equal(calls.filter(c=>c==='build_signed_ipa').length,1);assert.ok(!calls.includes('run_wireless'));assert.ok(!calls.includes('wireless_reconnect'));
 await page.close();page=await context.newPage();await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});await create();
 await page.getByRole('button',{name:'Run project'}).click();
 await page.waitForFunction(()=>window.__testCalls.some(c=>c.cmd==='wireless_reconnect'));
 await page.getByText('Connecting to paired iPhone… Run will continue once developer services are verified.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Stop',exact:true}).click();
 await page.getByText(/Pending Wi-Fi run cancelled/).waitFor();
 calls=await page.evaluate(()=>window.__testCalls.map(c=>c.cmd));assert.ok(!calls.includes('run_wireless'));
 await page.waitForTimeout(3500);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Run project'}).click();
 await page.getByText('Mock wireless run started').waitFor();
 calls=await page.evaluate(()=>window.__testCalls.map(c=>c.cmd));assert.equal(calls.filter(c=>c==='wireless_reconnect').length,1);assert.equal(calls.filter(c=>c==='run_wireless').length,1);assert.ok(!calls.includes('wireless_pair'));assert.ok(!calls.includes('run'));
 console.log('PASS: standalone signed IPA routing, native progress display, reconnect and cancel without deployment, then explicit wireless Run. Mock IPC only.');
}finally{await browser.close();}
