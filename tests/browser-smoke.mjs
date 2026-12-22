import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];const outside=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('data:')&&!req.url().startsWith('blob:'))outside.push(req.url());});
try {
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
 await page.getByText('Your iOS workspace',{exact:true}).waitFor();
 await page.screenshot({path:'.tmp/welcome.png'});
 await page.getByRole('button',{name:'Try editor demo'}).click();
 await page.locator('.monaco-editor').waitFor({timeout:20000});
 await page.getByText('ContentView.swift',{exact:true}).first().waitFor();
 assert.ok(await page.getByRole('button',{name:'Run project'}).isDisabled());
 await page.screenshot({path:'.tmp/editor.jpg',type:'jpeg',quality:75});
 await page.getByRole('button',{name:'Setup',exact:true}).click();
 await page.getByText('Set up XDev',{exact:true}).waitFor();
 assert.ok(await page.getByRole('button',{name:'Check setup'}).isDisabled());
 await page.screenshot({path:'.tmp/setup.jpg',type:'jpeg',quality:75});
 await page.getByRole('button',{name:'Releases',exact:true}).click();
 await page.getByText("What's new",{exact:true}).waitFor();
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await page.getByText('Build journal',{exact:true}).waitFor();
 assert.deepEqual(errors,[]); assert.deepEqual(outside,[]);
 console.log('PASS: welcome, demo Monaco editor, no native actions in demo, setup, releases, progress, no JS page errors, no external requests');
} finally { await browser.close(); }
