import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try{
 await page.addInitScript(()=>{
  const id='a'.repeat(64),root='C:/Mock/Counter',files=['README.md','Sources/Main.swift','Package.swift','xtool.yml'];
  localStorage.setItem('xdev.onboarding.v1','done');
  if(!localStorage.getItem('test-seeded')){
   localStorage.setItem('test-seeded','yes');
   localStorage.setItem('xdev.workspace.sessions.v1',JSON.stringify({[id]:{tabs:['README.md','Sources/Main.swift','deleted.swift'],current:'Sources/Main.swift',line:1,column:1,recentFiles:['Sources/Main.swift','README.md']}}));
  }
  let history={entries:[{id,path:root,label:'Counter'}],last:id};
  window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd.startsWith('plugin:event|'))return 1;
   if(cmd==='recent_projects')return history;
   if(cmd==='open_recent'){if(args.id!==id)throw Error('not approved');return {root,files,folders:['Sources'],historyId:id};}
   if(cmd==='read_file')return args.path==='README.md'?'# Counter\n':'// Swift source\n';
   if(cmd==='set_workspace_dirty'||cmd==='close_project')return;
   if(cmd==='clear_recents'){history={entries:[],last:null};return;}
   if(cmd==='wireless_status')return {phase:'idle',devices:[],reachable:false};
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.locator('.editor-tab').getByText('Main.swift',{exact:true}).waitFor();
 await page.getByRole('tab',{name:'README.md',exact:true}).waitFor();
 assert.equal(await page.getByRole('tab',{name:'deleted.swift',exact:true}).count(),0);
 await page.getByRole('tab',{name:'README.md',exact:true}).click();
 await page.waitForTimeout(600);
 await page.reload({waitUntil:'networkidle'});
 await page.getByRole('tab',{name:'README.md',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('xdev.workspace.sessions.v1'))['a'.repeat(64)].current),'README.md');
 await page.locator('.project-menu summary').click();
 await page.getByText('Open recent',{exact:true}).waitFor();
 await page.getByRole('checkbox',{name:'Reopen last workspace on startup'}).uncheck();
 await page.reload({waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Open folder',exact:true}).first().waitFor();
 assert.equal(await page.evaluate(()=>window.__testCalls.filter(x=>x.cmd==='open_recent').length),0);
 console.log('PASS: mocked recent workspace restores available tabs and active file; startup preference disables reopen.');
}finally{await browser.close();}
