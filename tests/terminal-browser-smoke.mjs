import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try {
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');
  const shells=new Map();let next=0;const received=new Set();window.__testCalls=[];
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   window.__testCalls.push({cmd,args});
   if(cmd.startsWith('plugin:event|'))return 1;
   if(cmd==='wireless_status')return {phase:'idle',message:'Not connected',pin:null,transport:null,slot:null};
   if(cmd==='terminal_list')return [...shells.values()];
   if(cmd==='terminal_new'){const s={id:++next,label:args.kind==='wsl'?'WSL':'PowerShell',running:true};shells.set(s.id,s);return s;}
   if(cmd==='terminal_read'){const bytes=received.has(args.id)?[]:[...new TextEncoder().encode('Mock retained terminal\r\n')];received.add(args.id);return {bytes,dropped:false,running:shells.has(args.id)};}
   if(cmd==='terminal_write'||cmd==='terminal_resize')return;
   if(cmd==='terminal_close'){shells.delete(args.id);return;}
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto(process.env.XDEV_TEST_URL??'http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'TERMINAL',exact:true}).click();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'New terminal'}).click();
 await page.getByRole('button',{name:'PowerShell 1',exact:true}).waitFor();
 await page.locator('.terminal-screen:visible .xterm-helper-textarea').focus();await page.keyboard.type('echo XDev');await page.keyboard.press('Enter');
 await page.getByRole('combobox',{name:'Terminal shell'}).selectOption('wsl');
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'New terminal'}).click();
 await page.getByRole('button',{name:'WSL 2',exact:true}).waitFor();
 await page.getByRole('button',{name:'PowerShell 1',exact:true}).click();
 await page.getByRole('button',{name:'Close terminal 2'}).click();
 await page.getByRole('button',{name:'WSL 2',exact:true}).waitFor({state:'detached'});
 await page.locator('.terminal-screen:visible .xterm').waitFor();
 await page.evaluate(()=>{window.__terminalOriginal=document.querySelector('.terminal-screen');});
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
 await page.getByRole('button',{name:'Workspace',exact:true}).click();
 await page.getByRole('button',{name:'PowerShell 1',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__terminalOriginal===document.querySelector('.terminal-screen')),true);

 const calls=await page.evaluate(()=>window.__testCalls);
 assert.equal(calls.filter(c=>c.cmd==='terminal_new').length,2);
 assert.ok(calls.filter(c=>c.cmd==='terminal_write'&&c.args.id===1).map(c=>c.args.data).join('').includes('echo XDev'));
 assert.ok(calls.some(c=>c.cmd==='terminal_close'&&c.args.id===2));
 console.log('PASS: mock IPC terminal creation, shell selection, xterm typing, session switching, close. Windows PTY not tested.');
}finally{await browser.close();}
