import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { zipSync, strToU8 } from 'fflate';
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
page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('data:')&&!req.url().startsWith('blob:'))outside.push(req.url());});
async function upload(button,name,buffer){const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name,exact:true}).click()]);await chooser.setFiles({name:button,mimeType:'application/octet-stream',buffer:Buffer.from(buffer)});}
try {
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Extensions',exact:true}).click();
 await upload('settings.json','Import settings.json',Buffer.from('{// preferences\n"editor.fontSize":18,"editor.tabSize":2,"editor.formatOnSave":true,"editor.wordWrap":"on","unknown":true,}'));
 await page.getByText('Applied 4 supported settings; ignored 1 unsupported or invalid settings.').waitFor();
 assert.equal(await page.getByLabel('Indent size').inputValue(),'2');
 assert.ok(await page.getByLabel('Format on save').isChecked());
 const vsix=zipSync({'extension/package.json':strToU8(JSON.stringify({publisher:'demo',name:'swift-pack',main:'evil.js',contributes:{snippets:[{language:'swift',path:'./snippets.json'}]}})),'extension/snippets.json':strToU8(JSON.stringify({View:{prefix:'demoView',body:'Text("$1")'}})),'extension/evil.js':strToU8('throw Error("must never execute")')});
 await upload('demo.vsix','Import VSIX',vsix);
 await page.getByText('Imported 1 snippets from demo.swift-pack. Extension scripts were not installed.').waitFor();
 await page.locator('.migration-pack').getByRole('button',{name:'Disable',exact:true}).click();
 await page.locator('.migration-pack').getByRole('button',{name:'Enable',exact:true}).click();
 await page.reload({waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Extensions',exact:true}).click();
 await page.locator('.migration-pack').getByText('demo.swift-pack',{exact:true}).waitFor();
 assert.equal(await page.getByLabel('Indent size').inputValue(),'2');
 await page.getByRole('button',{name:'Workspace',exact:true}).click();
 await page.getByRole('button',{name:'Try editor demo'}).click();
 await page.locator('.monaco-editor').waitFor();
 await page.locator('.monaco-editor .view-lines').click();
 await page.keyboard.press('Control+End');await page.keyboard.press('Enter');await page.keyboard.type('demoView');await page.keyboard.press('Control+Space');
 await page.locator('.suggest-widget.visible').getByText('demoView',{exact:true}).first().waitFor({timeout:10000});
 await page.keyboard.press('Enter');
 assert.match(await page.locator('.monaco-editor .view-lines').innerText(),/Text\(/);
 await page.keyboard.press('Escape');page.once('dialog',d=>d.accept());
 await page.getByText('example.json',{exact:true}).first().click();await page.locator('.editor-tab').getByText('example.json',{exact:true}).waitFor();
 await (await revealControl(page,'Format document',false)).waitFor();
 await page.waitForTimeout(1000);
 await (await revealControl(page,'Format document',false)).click();
 await page.getByText('Document formatted. Save to write changes.').waitFor();
 assert.ok(await page.locator('.monaco-editor .view-line').count()>1);
 await page.screenshot({path:'.tmp/editor020.jpg',type:'jpeg',quality:80});
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS: settings import, static VSIX import, disable/enable, persistence, real Monaco snippet completion and JSON formatting, no JS errors or external requests');
}finally{await browser.close();}
