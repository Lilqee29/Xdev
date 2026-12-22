import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { zipSync, strToU8 } from 'fflate';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Mock only native IPC; the renderer really parses the archive, persists the pack,
// displays snippets, and controls their enabled state.
const archive=zipSync({
 'extension/package.json':strToU8(JSON.stringify({publisher:'demo',name:'swift-pack',version:'1.0.0',license:'MIT',main:'evil.js',contributes:{snippets:[{language:'swift',path:'./snippets.json'}]}})),
 'extension/snippets.json':strToU8(JSON.stringify({example:{prefix:'demoView',body:'Text("$1")'}})),
 'extension/evil.js':strToU8('throw Error("extension JS must never execute")'),
});
const checksum=createHash('sha256').update(archive).digest('hex');
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[],outside=[];
page.on('pageerror',e=>errors.push(String(e)));
const base=process.env.XDEV_TEST_URL??'http://127.0.0.1:4189/';
page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:'))outside.push(req.url());});
try{
 await page.addInitScript(({archive,checksum})=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='marketplace_search')return [
    {namespace:'demo',name:'swift-pack',version:'1.0.0',display_name:'Demo Swift',description:'Example snippets.'},
    {namespace:'demo',name:'restricted-pack',version:'1.0.0',display_name:'Restricted demo',description:'Example unsupported package.'}
   ];
   if(cmd==='marketplace_details')return {namespace:args.namespace,name:args.name,version:args.version,license:args.name==='swift-pack'?'MIT':'Unknown',target_platform:'universal',checksum:args.name==='swift-pack'?checksum:null,blocked_reason:args.name==='swift-pack'?null:'Automatic import requires a supported explicit permissive license.'};
   if(cmd==='marketplace_download')return Uint8Array.from(archive).buffer;
   throw Error('Unexpected mocked call: '+cmd);
  }};
 },{archive:Array.from(archive),checksum});
 await page.goto(base,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Extensions',exact:true}).click();
 await page.getByRole('button',{name:'Search Open VSX',exact:true}).click();
 await page.getByRole('heading',{name:'Restricted demo'}).waitFor();
 await page.locator('.extension-card').filter({hasText:'Restricted demo'}).getByRole('button',{name:'Review package'}).click();
 await page.getByText('Automatic import requires a supported explicit permissive license.').waitFor();
 assert.equal(await page.getByRole('button',{name:'Download & inspect'}).count(),0);
 await page.locator('.extension-card').filter({hasText:'Demo Swift'}).getByRole('button',{name:'Review package'}).click();
 await page.getByRole('button',{name:'Download & inspect'}).click();
 await page.getByRole('heading',{name:'1 supported snippets'}).waitFor();
 assert.equal(await page.locator('.migration-pack').count(),0,'Download alone must not install');
 await page.getByText('Inspect snippets before installing').click();
 await page.locator('.marketplace-snippet-list').getByText('Text("$1")',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Install snippet pack'}).click();
 await page.getByText('Installed 1 static snippets from demo.swift-pack. No extension code was installed or run.').waitFor();
 await page.locator('.migration-pack').getByText('demo.swift-pack',{exact:true}).waitFor();
 await page.locator('.migration-pack').getByRole('button',{name:'Disable',exact:true}).click();
 await page.locator('.migration-pack').getByRole('button',{name:'Enable',exact:true}).waitFor();
 const calls=await page.evaluate(()=>window.__testCalls);
 assert.equal(calls.filter(x=>x.cmd==='marketplace_download').length,1);
 assert.equal(calls.find(x=>x.cmd==='marketplace_download').args.checksum,checksum);
 await page.reload({waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Extensions',exact:true}).click();
 await page.locator('.migration-pack').getByText('demo.swift-pack',{exact:true}).waitFor();
 await page.locator('.migration-pack').getByRole('button',{name:'Enable',exact:true}).click();
 await page.getByRole('button',{name:'Remove demo.swift-pack'}).click();
 await page.locator('.migration-pack').waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 assert.deepEqual(outside,[]);
 console.log('PASS: mocked Open VSX review denies unsupported license, downloads reviewed checksum, inspects, installs only after confirmation, persists, enables/disables, and removes static packs.');
}finally{await browser.close();}
