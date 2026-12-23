import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1180}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
try{
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');window.__registrationCalls=0;window.__registrationState='empty';
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='recent_projects')return {entries:[],last:null};
   if(cmd==='set_workspace_dirty')return;
   if(cmd==='choose_project')return {root:'C:/Mock',files:['Demo.swift','Package.swift','xtool.yml']};
   if(cmd==='read_file')return 'print("hello")';
   if(cmd==='wireless_status')return {phase:'idle',message:'Not connected'};
   if(cmd==='check_registration'){if(!args.confirmed)throw Error('Missing consent');window.__registrationCalls++;const state=window.__registrationState;return {state,total:state==='eligible'?1:0,eligible:state==='eligible'?1:0,disabled:0,other:0,unknown:0};}
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Check registration',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Workspace',exact:true}).click();await page.getByRole('button',{name:'Open project folder',exact:true}).click();await page.locator('.monaco-editor').waitFor();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 const check=page.getByRole('button',{name:'Check registration',exact:true});
 assert.equal(await page.evaluate(()=>window.__registrationCalls),0);
 page.once('dialog',d=>d.dismiss());await check.click();assert.equal(await page.evaluate(()=>window.__registrationCalls),0);
 page.once('dialog',d=>d.accept());await check.click();await page.getByText('No registered devices returned for this signing team.').waitFor();
 if(process.env.XDEV_SCREENSHOTS==='1')await page.screenshot({path:'docs/screenshots/090-reliability-registration.jpg',type:'jpeg',quality:86});
 await page.evaluate(()=>window.__registrationState='eligible');page.once('dialog',d=>d.accept());await check.click();await page.getByText('Eligible iOS device registrations found.').waitFor();
 await page.evaluate(()=>window.__registrationState='unavailable');page.once('dialog',d=>d.accept());await check.click();await page.getByText('Registration check unavailable.',{exact:true}).waitFor();
 await page.evaluate(()=>window.__registrationState='invalid');page.once('dialog',d=>d.accept());await check.click();await page.getByText('Registration check unavailable.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__registrationCalls),4);
 await page.getByRole('button',{name:'Registration help',exact:true}).click();
 await page.getByText('xtool ds devices',{exact:true}).waitFor();
 if(process.env.XDEV_SCREENSHOTS==='1')await page.screenshot({path:'docs/screenshots/090-reliability-faq.jpg',type:'jpeg',quality:86});
 await page.getByLabel('Search FAQ').fill('hotspot');await page.getByRole('button',{name:/Does Wi-Fi deployment work on a hotspot/}).click();await page.getByText(/It has worked on the owner/).waitFor();
 await page.getByLabel('Search FAQ').fill('unmatched');await page.getByText(/No matching answers/).waitFor();
 await page.getByLabel('Search FAQ').fill('409');await page.getByRole('button',{name:/How do I fix HTTP 409/}).click();await page.getByRole('button',{name:'Open registration check'}).click();await check.waitFor();
 assert.deepEqual(errors,[]);console.log('PASS: consent, registration result states, FAQ focus/search and navigation (mock IPC).');
}finally{await browser.close();}
