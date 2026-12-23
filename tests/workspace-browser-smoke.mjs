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
const errors=[],outside=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:'))outside.push(req.url());});
try{
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByText('Your iOS workspace',{exact:true}).waitFor();
 await page.screenshot({path:'.tmp/ink-home.jpg',type:'jpeg',quality:90});
 await page.getByRole('button',{name:'Create project',exact:true}).click();
 await page.getByLabel('Project name').fill('DemoApp');
 await page.getByRole('button',{name:'Choose location & create'}).click();
 await page.locator('.editor-tab').getByText('ContentView.swift',{exact:true}).waitFor();
 await page.getByRole('button',{name:'New file',exact:true}).click();
 await page.getByLabel('File name').fill('Sources/DemoApp/QuickTest.ts');
 await page.getByRole('button',{name:'Create file',exact:true}).click();
 await page.locator('.editor-tab').getByText('QuickTest.ts',{exact:true}).waitFor();
 await page.locator('.monaco-editor .view-lines').click();
 await page.keyboard.type('const count: number = "broken";');
 await (await revealControl(page,'Check code',false)).click();
 await page.locator('.problem-row.error').filter({hasText:"Type 'string' is not assignable to type 'number'."}).first().waitFor({timeout:20000});
 await page.locator('.problem-row.error').first().click();
 await page.screenshot({path:'.tmp/ink-editor.jpg',type:'jpeg',quality:90});
 await (await revealControl(page,'Save',false)).click();
 await page.getByText('Saved in memory only.').waitFor();
 await page.getByRole('button',{name:'Scratch file',exact:true}).click();
 await page.getByLabel('File name').fill('sample.json');
 await page.getByRole('button',{name:'Create file',exact:true}).click();
 await page.locator('.editor-tab').getByText('sample.json',{exact:true}).waitFor();
 await page.locator('.monaco-editor .view-lines').click();
 await page.keyboard.press('Control+Home');await page.keyboard.press('Control+Shift+End');await page.keyboard.press('Backspace');await page.keyboard.insertText('{"broken":}');
 await (await revealControl(page,'Check code',false)).click();
 await page.getByText('JSON syntax errors found.').waitFor();
 assert.ok(await page.locator('.problem-row.error').count()>0);
 await page.locator('.monaco-editor .view-lines').click();await page.keyboard.press('Control+Home');await page.keyboard.press('Control+Shift+End');await page.keyboard.press('Backspace');await page.keyboard.insertText('{"fixed":true}');
 await (await revealControl(page,'Check code',false)).click();
 await page.getByText('JSON syntax check passed.').waitFor();
 assert.equal(await page.getByRole('button',{name:'Run project'}).isDisabled(),true);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS: new project, new file, actual TS type error, click problem, memory save, JSON scratch error and fix, no page errors or external requests');
}finally{await browser.close();}
