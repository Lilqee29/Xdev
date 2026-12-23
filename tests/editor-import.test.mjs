import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {defaultImportState,mapSettings,parseSnippets,importVsix,addPack,loadImportState,saveImportState} from '../src/editorImport.ts';
import {defaultPreferences} from '../src/preferences.ts';
const packBytes=(manifest,files={})=>zipSync({'extension/package.json':strToU8(JSON.stringify(manifest)),...Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)]))});
const manifest=(path='./snippets/swift.json')=>({publisher:'demo',name:'swift-pack',main:'./evil.js',contributes:{snippets:[{language:'swift',path}]}});
test('settings import accepts JSONC and maps only allowed values',()=>{const r=mapSettings('{//comment\n"editor.fontSize":18,"editor.wordWrap":"on","editor.minimap.enabled":false,"editor.tabSize":2,"editor.formatOnSave":true,"terminal.integrated.shell.windows":"ignored","editor.insertSpaces":false,}',defaultPreferences(),defaultImportState().options);assert.equal(r.preferences.fontSize,18);assert.equal(r.options.tabSize,2);assert.equal(r.options.formatOnSave,true);assert.equal(r.options.insertSpaces,false);assert.equal(r.ignored,1);assert.throws(()=>mapSettings('{bad}',defaultPreferences(),defaultImportState().options));});
test('snippet import retains numbered placeholders; rejects dynamic variables',()=>{const r=parseSnippets(JSON.stringify({hello:{prefix:['hi','hello'],body:['Text("${1:Hello}")','$0']},private:{prefix:'bad',body:'$CLIPBOARD'}}),'swift');assert.equal(r.length,2);assert.equal(r[0].body,'Text("${1:Hello}")\n$0');});
test('VSIX imports only contributed snippet JSON, not executable scripts',()=>{const p=importVsix(packBytes(manifest(),{'extension/snippets/swift.json':JSON.stringify({view:{prefix:'demoView',body:'Text("hello")'}}),'extension/evil.js':'throw new Error("must not execute")'}));assert.equal(p.id,'demo.swift-pack');assert.equal(p.snippets[0].label,'demoView');assert.equal(p.snippets[0].language,'swift');assert.equal(p.snippets.length,1);});
test('unsafe path, absent data, oversized entries and archives are rejected',()=>{assert.throws(()=>importVsix(packBytes(manifest('../unsafe.json'),{'extension/../unsafe.json':'{}'})));assert.throws(()=>importVsix(packBytes(manifest())));assert.throws(()=>importVsix(packBytes(manifest(),{'extension/snippets/swift.json':'x'.repeat(260*1024)})));assert.throws(()=>importVsix(new Uint8Array(17*1024*1024)));});
test('imported settings and snippet packs persist, replacement uses same ID',()=>{const pack=importVsix(packBytes(manifest(),{'extension/snippets/swift.json':JSON.stringify({hello:{prefix:'hi',body:'Text("hi")'}})}));let state=addPack(defaultImportState(),pack);state=addPack(state,pack);assert.equal(state.packs.length,1);let raw;const storage={setItem:(_,v)=>{raw=v;},getItem:()=>raw};assert.ok(saveImportState(state,storage));assert.deepEqual(loadImportState(storage),state);});
test('marketplace import pins publisher, name, reviewed version and license and retains provenance',()=>{
 const expected={namespace:'Demo',name:'swift-pack',version:'1.2.3',license:'MIT',checksum:'a'.repeat(64)};
 const m={...manifest(),version:'1.2.3',license:'MIT'};
 const files={'extension/snippets/swift.json':JSON.stringify({view:{prefix:'demo',body:'Text("$1")'}}),'extension/evil.js':'throw new Error("never execute")'};
 const pack=importVsix(packBytes(m,files),expected);
 assert.equal(pack.id,'demo.swift-pack');
 assert.deepEqual(pack.registry,{version:'1.2.3',license:'MIT',checksum:'a'.repeat(64)});
 assert.equal(pack.snippets.length,1);
 for(const wrong of [{namespace:'other'},{name:'other'},{version:'1.2.4'},{license:'BSD-2-Clause'},{checksum:'bad'}])assert.throws(()=>importVsix(packBytes(m,files),{...expected,...wrong}),/reviewed Open VSX/);
 assert.throws(()=>importVsix(packBytes({...m,license:'GPL-3.0'},files),{...expected,license:'GPL-3.0'}),/reviewed Open VSX/);
 let raw;
 const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
 const state=addPack(defaultImportState(),pack);
 assert.ok(saveImportState(state,storage));
 assert.deepEqual(loadImportState(storage),state);
 assert.equal(saveImportState({...state,packs:[{...pack,registry:{...pack.registry,license:'Unknown'}}]},storage),false);
});
test('marketplace review rejects executable-only extension even with permitted metadata',()=>{
 const m={publisher:'demo',name:'swift-pack',version:'1.0.0',license:'MIT',main:'evil.js',contributes:{commands:[{command:'run'}]}};
 const expected={namespace:'demo',name:'swift-pack',version:'1.0.0',license:'MIT',checksum:'a'.repeat(64)};
 assert.throws(()=>importVsix(packBytes(m,{'extension/evil.js':'throw Error("never execute")'}),expected),/No supported snippet/);
});

test('language-scoped code-snippets contributions are supported',()=>{const p=importVsix(packBytes(manifest('./snippets/swift.code-snippets'),{'extension/snippets/swift.code-snippets':JSON.stringify({view:{prefix:'demoView',body:'Text(\"hello\")'}})}));assert.equal(p.snippets[0].label,'demoView');assert.equal(p.snippets[0].language,'swift');});
