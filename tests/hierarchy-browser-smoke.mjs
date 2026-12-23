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
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
try{
 await page.goto('http://127.0.0.1:4182/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Create project',exact:true}).click();
 await page.getByLabel('Project name').fill('TreeApp');
 await page.getByRole('button',{name:'Choose location & create'}).click();
 await page.getByRole('button',{name:'New folder',exact:true}).click();
 await page.getByLabel('Folder path').fill('Sources/TreeApp/Nested');
 await page.getByRole('button',{name:'Create folder',exact:true}).click();
 await page.getByRole('button',{name:'Nested',exact:true}).waitFor();
 await page.getByRole('button',{name:'New file',exact:true}).click();
 assert.equal(await page.getByLabel('File name').inputValue(),'Sources/TreeApp/Nested/NewFile.swift');
 await page.getByLabel('File name').fill('Sources/TreeApp/Nested/Example.ts');
 await page.getByRole('button',{name:'Create file',exact:true}).click();
 await page.getByRole('button',{name:'Delete Sources/TreeApp/Nested/Example.ts'}).waitFor();
 await page.getByRole('button',{name:'Delete Sources/TreeApp/Nested/Example.ts'}).click();
 await page.getByRole('button',{name:'Delete Sources/TreeApp/Nested/Example.ts'}).waitFor({state:'detached'});
 assert.equal(await page.getByRole('button',{name:'Nested',exact:true}).count(),1);
 await page.getByRole('button',{name:'Extensions',exact:true}).click();
 await page.getByRole('heading',{name:'Discover extensions'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Search Open VSX'}).isDisabled(),true);
 await (await revealControl(page,'MCP',true)).click();
 await page.getByRole('heading',{name:'Connect your AI tools'}).waitFor();
 await page.getByRole('button',{name:'Copy setup prompt'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS: nested folder, prefilled file path, deletion leaves empty folder, marketplace demo boundary, MCP guide.');
}finally{await browser.close();}
