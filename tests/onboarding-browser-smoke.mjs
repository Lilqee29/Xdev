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
const url='http://127.0.0.1:4173/';
const errors=[];const outside=[];
const observe=page=>{page.on('pageerror',e=>errors.push(String(e)));page.on('request',req=>{if(!req.url().startsWith(url)&&!req.url().startsWith('data:')&&!req.url().startsWith('blob:'))outside.push(req.url());});};
try {
 const demo=await browser.newPage({viewport:{width:1440,height:900}});observe(demo);
 await demo.goto(url,{waitUntil:'networkidle'});
 await (await revealControl(demo,'Setup',true)).click();
 await demo.getByRole('heading',{name:'Set up XDev'}).waitFor();
 assert.ok(await demo.getByRole('button',{name:'Check setup',exact:true}).isDisabled());
 await demo.getByRole('button',{name:'Continue'}).click();
 assert.ok(await demo.getByRole('button',{name:'Choose folder & fetch'}).isDisabled());
 await demo.getByRole('button',{name:'Continue'}).click();
 await demo.getByRole('heading',{name:'Connect your iPhone'}).waitFor();
 await demo.getByRole('button',{name:'xtool updates',exact:true}).click();
 await demo.getByRole('heading',{name:'Tool updates'}).waitFor();
 assert.ok(await demo.getByRole('button',{name:'Check for updates'}).isDisabled());
 assert.ok(await demo.getByLabel('Live release monitoring').isDisabled());
 await demo.screenshot({path:'.tmp/updates-midnight.jpg',type:'jpeg',quality:85});
 await demo.close();
 // A mocked Tauri interface tests renderer state only. It never calls real native APIs.
 for(const installed of [true,false]) {
  const page=await browser.newPage({viewport:{width:1440,height:900}});observe(page);
  await page.addInitScript(installed=>{
   window.__testCalls=[];
   window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
   window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd)=>{
    window.__testCalls.push(cmd);
    if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
    if(cmd==='setup_check')return [
      {name:'Host environment',ok:true,detail:'Mock WSL detected'},
      {name:'Swift CLI',ok:true,detail:'Mock Swift detected'},
      {name:'Swift SDK command',ok:true,detail:'Mock SDK command detected'},
      {name:'iOS SDK',ok:true,detail:'Mock darwin SDK detected'},
      {name:'xtool CLI',ok:installed,detail:installed?'Mock xtool detected':'Mock xtool missing'},
      {name:'USB mux',ok:true,detail:'Mock mux detected'}];
    if(cmd==='activate_xtool')return {ok:true,message:'Mock activated xtool'};
    if(cmd==='open_setup_page')return;
    if(cmd==='choose_xcode_archive')return '/mnt/c/Example/Xcode.xip';
    if(cmd==='open_xtool_setup')return {ok:true,message:'Mock secure console opened'};
    if(cmd==='stage_xtool')return {state:'staged',path:'C:\\Example\\xtool-1.0.0-x86_64.AppImage',message:'Mock verified staged result',version:'1.0.0',sha256:'a'.repeat(64)};
    if(cmd==='check_xtool_updates')return {installed:'1.0.0',stable:'1.1.0',prerelease:'2.0.0-beta.1',state:'available',message:'Mock update found'};
    throw new Error('Unknown mock command: '+cmd);
   }};
  },installed);
  await page.goto(url,{waitUntil:'networkidle'});
  await page.getByText('Mock WSL detected',{exact:true}).waitFor();
  await page.screenshot({path:'.tmp/setup-detect-midnight.jpg',type:'jpeg',quality:85});
  await page.getByRole('button',{name:'Continue'}).click();
  if(installed){
   assert.ok(await page.getByRole('button',{name:'Skipped',exact:true}).isDisabled());
   assert.equal(await page.evaluate(()=>window.__testCalls.filter(c=>c==='stage_xtool').length),0);
   await page.getByRole('button',{name:'Open setup prompts'}).click();
   await page.getByRole('button',{name:'Apple downloads'}).click();
   await page.getByRole('button',{name:'Choose archive'}).click();
   await page.getByText('/mnt/c/Example/Xcode.xip',{exact:true}).waitFor();
   page.once('dialog',d=>d.accept());
   await page.getByRole('button',{name:'Open setup console'}).click();
   await page.getByText('Mock secure console opened').waitFor();
  }else{
   await page.screenshot({path:'.tmp/setup-tools-midnight.jpg',type:'jpeg',quality:85});
   page.once('dialog',d=>d.accept());
   await page.getByRole('button',{name:'Choose folder & fetch'}).click();
   await page.getByText('Mock verified staged result',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.__testCalls.filter(c=>c==='stage_xtool').length),1);
   page.once('dialog',d=>d.accept());
   await page.getByRole('button',{name:'Activate verified xtool'}).click();
   await page.getByText('Mock activated xtool').waitFor();
   assert.equal(await page.evaluate(()=>window.__testCalls.filter(c=>c==='activate_xtool').length),1);
  }
  await page.getByRole('button',{name:'Continue'}).click();
  await page.getByRole('button',{name:'Open workspace'}).click();
  await page.getByText('Your iOS workspace',{exact:true}).waitFor();
  await page.reload({waitUntil:'networkidle'});
  await page.getByText('Your iOS workspace',{exact:true}).waitFor();
  await (await revealControl(page,'Updates',true)).click();
  await page.getByRole('button',{name:'Check for updates'}).click();
  await page.getByText('Mock update found',{exact:true}).waitFor();
  await page.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS: browser setup gating, mocked native first-run scan, skip existing, stage missing, completion persistence, mock update UI; no external requests or page errors. Native IPC and downloads not tested.');
}finally{await browser.close();}
