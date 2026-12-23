import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];const outside=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:'))outside.push(req.url());});
try{
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');window.__testCalls=[];
  let phase='idle',pin=null,transport=null,slot=null;
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='wireless_status')return {phase,pin,transport,slot,message:`Mock wireless ${phase}`};
   if(cmd==='wireless_pair'){phase='pairing';pin='123456';return {ok:true,message:'Mock pairing started'};}
   if(cmd==='wireless_disconnect'){phase='idle';pin=null;slot=null;transport=null;return {ok:true,message:'Mock disconnected'};}
   if(cmd==='wireless_discover')return {devices:[{slot:0,label:'iPhone 1'}],message:'Mock device found'};
   if(cmd==='wireless_connect'){phase='connecting';slot=args.slot;transport=args.transport;setTimeout(()=>{phase='connected';},3500);return {ok:true,message:'Mock connection started'};}
   if(cmd==='create_project')return {root:'C:/Mock/MyApp',files:['Package.swift','Sources/MyApp/ContentView.swift','xtool.yml']};
   if(cmd==='read_file')return 'import SwiftUI\n';
   if(cmd==='run_wireless')return {ok:true,message:'Mock wireless run started'};
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 const explorer=page.getByRole('separator',{name:'Resize explorer'});await explorer.focus();await explorer.press('ArrowRight');assert.equal(await explorer.getAttribute('aria-valuenow'),'238');
 const rect=await explorer.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.x+70,rect.y+rect.height/2,{steps:5});await page.mouse.up();assert.ok(Number(await explorer.getAttribute('aria-valuenow'))>270);
 await page.getByRole('button',{name:'Hide explorer'}).click();await page.getByRole('button',{name:'Show explorer'}).click();
 await page.getByRole('button',{name:'Show device preview'}).click();const splitter=page.getByRole('separator',{name:'Resize device panel'});await splitter.press('ArrowLeft');assert.equal(await splitter.getAttribute('aria-valuenow'),'290');
 await page.getByRole('button',{name:'Expand output'}).click();const output=page.getByRole('separator',{name:'Resize output panel'});await output.press('ArrowUp');assert.equal(await output.getAttribute('aria-valuenow'),'230');
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
 await page.getByRole('radio',{name:'Wi-Fi Wireless developer connection'}).check();
 await page.getByRole('button',{name:'Start pairing'}).click();await page.getByText('123456',{exact:true}).waitFor();
 assert.ok(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes('123456'));
 await page.getByRole('button',{name:'Cancel connection operation'}).click();await page.getByText('Mock wireless idle',{exact:true}).waitFor();assert.equal(await page.getByText('123456',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Discover',exact:true}).click();await page.getByRole('radio',{name:'iPhone 1'}).waitFor();
 await page.getByLabel('Wireless connection transport').selectOption('classic');await page.getByRole('button',{name:'Connect & verify'}).click();await page.getByText('Mock wireless connected',{exact:true}).waitFor();
 await page.screenshot({path:'.tmp/settings080-connections.jpg',type:'jpeg',quality:90});
 await page.getByRole('button',{name:'Workspace & terminal',exact:true}).click();await page.getByRole('heading',{name:'Workspace layout'}).waitFor();
 await page.screenshot({path:'.tmp/settings080-layout.jpg',type:'jpeg',quality:90});
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.getByRole('separator',{name:'Resize device panel'}).getAttribute('aria-valuenow'),'290');assert.equal(await page.getByRole('separator',{name:'Resize output panel'}).getAttribute('aria-valuenow'),'230');assert.equal(await page.getByLabel('Run connection').inputValue(),'wifi');
 // Mock state is process-local to this page; after a browser reload reconnect before Run.
 await page.getByRole('button',{name:'Connection settings'}).click();await page.getByRole('button',{name:'Discover',exact:true}).click();await page.getByRole('radio',{name:'iPhone 1'}).waitFor();await page.getByRole('button',{name:'Connect & verify'}).click();await page.getByText('Mock wireless connecting',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Workspace',exact:true}).click();
 await page.getByRole('button',{name:'Create project',exact:true}).click();await page.getByRole('button',{name:'Choose location & create'}).click();await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Run project'}).click();await page.getByText('Mock wireless run started').waitFor();
 const calls=await page.evaluate(()=>window.__testCalls);assert.equal(calls.filter(x=>x.cmd==='run_wireless').length,1);assert.equal(calls.filter(x=>x.cmd==='run').length,0);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS: pointer and keyboard panel resizing, visibility and mode persistence, mock local pairing-code lifecycle, discover/connect controls and Wi-Fi Run routing. No actual native commands or hardware tested.');
}finally{await browser.close();}
