import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try{
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  window.__testCalls=[];window.__connected=true;window.__fail=false;
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd.startsWith('plugin:event|'))return 1;
   if(cmd==='recent_projects')return {entries:[],last:null};
   if(cmd==='terminal_list')return [];
   if(cmd==='set_workspace_dirty')return;
   if(cmd==='wireless_status')return {phase:window.__connected?'connected':'idle',message:'Mock device',pin:null,transport:'classic',slot:0};
   if(cmd==='capture_device_screen'){
    if(window.__fail)throw 'Mock screenshot timed out.';
    return Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII='),v=>v.charCodeAt(0)).buffer;
   }
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByLabel('Run connection').selectOption('wifi');
 await page.getByRole('button',{name:'Show device preview'}).click();
 const capture=page.getByRole('button',{name:'Capture screen'});
 assert.equal(await page.evaluate(()=>window.__testCalls.filter(c=>c.cmd==='capture_device_screen').length),0);
 page.once('dialog',d=>d.dismiss());await capture.click();
 assert.equal(await page.evaluate(()=>window.__testCalls.filter(c=>c.cmd==='capture_device_screen').length),0);
 page.once('dialog',d=>d.accept());await capture.click();
 const image=page.getByAltText('Captured iPhone screen');await image.waitFor();
 await page.waitForFunction(()=>document.querySelector('.device-screenshot')?.naturalWidth===1);
 assert.equal(await page.evaluate(()=>window.__testCalls.find(c=>c.cmd==='capture_device_screen').args.confirmed),true);
 assert.match(await image.getAttribute('src'),/^blob:/);
 await page.getByRole('button',{name:'Clear screenshot'}).click();await image.waitFor({state:'detached'});
 await page.evaluate(()=>window.__fail=true);
 page.once('dialog',d=>d.accept());await capture.click();await page.getByText('Mock screenshot timed out.').waitFor();
 await page.evaluate(()=>window.__fail=false);
 page.once('dialog',d=>d.accept());await capture.click();await image.waitFor();
 await page.evaluate(()=>window.__connected=false);await image.waitFor({state:'detached'});
 assert.equal(await capture.isDisabled(),true);
 console.log('PASS: consent, local binary screenshot rendering, clear, failure, disconnect; no physical iPhone invoked.');
}finally{await browser.close();}
