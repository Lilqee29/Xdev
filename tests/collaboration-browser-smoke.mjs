import {chromium as pw} from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1180}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const shot=async n=>{if(process.env.XDEV_SCREENSHOTS==='1')await page.screenshot({path:'docs/screenshots/090-'+n+'.jpg',type:'jpeg',quality:86});};
try{
 await page.addInitScript(()=>{
  localStorage.setItem('xdev.onboarding.v1','done');window.__gitCalls=[];
  let s={installed:true,repository:true,branch:'feature/demo',remote:null,remoteConfigured:false,changes:[{path:'Demo.swift',index:' ',worktree:'M'}],blocked:0,blockedStaged:false,message:'Repository inspected.'};
  window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
  window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(cmd,args)=>{
   if(cmd==='plugin:event|listen'||cmd==='plugin:event|unlisten')return 1;
   if(cmd==='recent_projects')return {entries:[],last:null};
   if(cmd==='set_workspace_dirty')return;
   if(cmd==='choose_project')return {root:'C:/Mock',files:['Demo.swift','Package.swift','xtool.yml']};
   if(cmd==='read_file')return 'print("hello")';
   if(cmd==='wireless_status')return {phase:'idle',message:'Not connected'};
   if(cmd==='git_status'){if(!args.confirmed)throw Error('Missing trust');window.__gitCalls.push({cmd,args});return structuredClone(s);}
   if(cmd==='git_diff'){if(!args.confirmed)throw Error('Missing trust');window.__gitCalls.push({cmd,args});return '-old\n+new';}
   if(cmd==='git_action'){window.__gitCalls.push({cmd,args});if(!args.confirmed||args.expectedBranch!==s.branch)throw Error('Missing confirmation or branch');
    if(args.action==='stage')s.changes=[{path:args.value,index:'M',worktree:' '}];
    if(args.action==='commit')s.changes=[];
    if(args.action==='remote'){s.remote=args.value;s.remoteConfigured=true;}
    s.message='Mock '+args.action+' complete';return structuredClone(s);
   }
   throw Error('Unexpected mocked call: '+cmd);
  }};
 });
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Teams & GitHub',exact:true}).click();
 await page.getByLabel('Team name').fill('Mobile Studio');await page.getByRole('button',{name:'Create team'}).click();
 await page.getByLabel('GitHub repository URL').fill('https://github.com/example/demo');await page.getByRole('button',{name:'Add',exact:true}).click();
 await page.getByLabel('GitHub username').fill('example-dev');await page.getByLabel('Member role').selectOption('reviewer');await page.getByRole('button',{name:'Add member'}).click();
 await page.getByText('@example-dev',{exact:true}).waitFor();await shot('teams');
 await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Teams & GitHub',exact:true}).click();await page.getByText('@example-dev',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Workspace',exact:true}).click();await page.getByRole('button',{name:'Open project folder',exact:true}).click();await page.locator('.monaco-editor').waitFor();
 await page.getByRole('button',{name:'More navigation'}).click();await page.getByRole('button',{name:'Source control',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Inspect repository'}).isDisabled(),true);
 await page.getByLabel('I trust this repository and its Git configuration').check();await page.getByRole('button',{name:'Inspect repository'}).click();await page.getByRole('button',{name:'Stage Demo.swift'}).waitFor();
 await page.getByRole('button',{name:'Demo.swift',exact:true}).click();await page.getByText('+new',{exact:false}).waitFor();await shot('git');
 await page.getByRole('button',{name:'Stage Demo.swift'}).click();await page.getByRole('button',{name:'Unstage Demo.swift'}).waitFor();
 await page.getByLabel('Commit message').fill('Improve demo');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Commit',exact:true}).click();await page.getByText('Mock commit complete').waitFor();
 await page.getByLabel('GitHub origin URL').fill('https://github.com/example/demo');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Add origin'}).click();await page.getByText('Mock remote complete').waitFor();
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Publish branch'}).click();
 assert.equal(await page.evaluate(()=>window.__gitCalls.some(x=>x.args?.action==='push')),false);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Publish branch'}).click();await page.getByText('Mock push complete').waitFor();
 assert.deepEqual(errors,[]);console.log('PASS: local team repository/member persistence, Git trust gate, mock diff/stage/commit/origin/push and cancelled publish.');
}finally{await browser.close();}
