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
try {
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  window.disk='let value = 1\n';window.writes=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='recent_projects')return {entries:[],last:null};
   if(cmd==='set_workspace_dirty')return;
   if(cmd==='terminal_list')return [];
   if(cmd==='wireless_status')return {phase:'idle',message:'Not connected',pin:null,transport:null,slot:null};
   if(cmd==='refresh_folders')return [];
   if(cmd==='choose_project')return {root:'C:/Mock',files:['App.swift','Package.swift','xtool.yml']};
   if(cmd==='read_file')return window.disk;
   if(cmd==='refresh_files')return ['App.swift','Package.swift','xtool.yml','New.swift'];
   if(cmd==='save_file'){if(args.expected!==window.disk)throw Error('File changed on disk. Review external changes before saving.');window.disk=args.content;window.writes.push(args);return;}
   throw Error('Unexpected mocked command: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Open project folder',exact:true}).click();
 await page.locator('.editor-tab').getByText('App.swift',{exact:true}).waitFor();
 await page.locator('.monaco-editor .view-lines').first().click();await page.keyboard.press('Control+End');await page.keyboard.type('let local = 2');await page.keyboard.press('Enter');
 await page.evaluate(()=>window.disk='let agent = 3\n');
 await page.getByRole('button',{name:'Refresh files',exact:true}).click();
 await page.getByRole('button',{name:'Review changes',exact:true}).waitFor();
 await page.getByText('New.swift',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Review changes',exact:true}).click();
 await page.getByRole('dialog',{name:'External file change'}).waitFor();
 await page.getByText('On disk (external version)',{exact:true}).waitFor();
 await page.screenshot({path:'.tmp/workspace-sync.jpg',type:'jpeg'});
 await page.getByRole('button',{name:'Keep editor version',exact:true}).click();
 // A newer change after review must still prevent the write.
 await page.evaluate(()=>window.disk='let newer = 4\n');
 await (await revealControl(page,'Save',false)).click();
 await page.getByText(/Could not save file:.*File changed on disk/).waitFor();
 assert.equal(await page.evaluate(()=>window.disk),'let newer = 4\n');
 assert.equal(await page.evaluate(()=>window.writes.length),0);
 await page.getByRole('button',{name:'Refresh files',exact:true}).click();
 await page.getByRole('button',{name:'Review changes',exact:true}).click();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Use disk version',exact:true}).click();
 await page.getByText('Loaded the reviewed disk version.',{exact:true}).waitFor();
 assert.equal(await (await revealControl(page,'Save',false)).isDisabled(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: external edit discovery, new file discovery, diff, local retention, stale-save rejection, and disk reload');
} finally { await browser.close(); }
