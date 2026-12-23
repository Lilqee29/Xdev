import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultStudio,validateStudio,loadStudio,saveStudio,shortcutForEvent,STUDIO_KEY} from '../src/studioSettings.ts';
test('studio settings roundtrip, whitelist, bounded validation',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const value={...defaultStudio(),fullToolbar:true,lineHeight:30,cursor:'block',private:'discarded'};
 assert.equal(saveStudio(value,storage),true);
 assert.equal(loadStudio(storage).lineHeight,30);
 assert.equal(JSON.parse(map.get(STUDIO_KEY)).private,undefined);
 assert.equal(validateStudio({...value,lineHeight:100}),null);
 assert.equal(validateStudio({...value,shortcuts:{...value.shortcuts,find:'Ctrl+S'}}),null);
 assert.equal(validateStudio({...value,shortcuts:{...value.shortcuts,find:'Ctrl+Shift+F2',save:'Ctrl+Shift+F2'}}),null);
 assert.deepEqual(loadStudio({getItem:()=>'{invalid'}),defaultStudio());
});
test('shortcut resolver handles exact modifiers, alternates and unassigned',()=>{
 const event={key:'p',ctrlKey:true,metaKey:false,shiftKey:false,altKey:false};
 assert.equal(shortcutForEvent(event,defaultStudio().shortcuts),'find');
 assert.equal(shortcutForEvent({...event,shiftKey:true},defaultStudio().shortcuts),'commands');
 assert.equal(shortcutForEvent({...event,altKey:true},defaultStudio().shortcuts),undefined);
 const shortcuts={...defaultStudio().shortcuts,find:'Ctrl+Shift+F2',save:'Unassigned'};
 assert.equal(shortcutForEvent(event,shortcuts),undefined);
 assert.equal(shortcutForEvent({...event,key:'F2',shiftKey:true},shortcuts),'find');
 assert.equal(shortcutForEvent({...event,key:'s'},shortcuts),undefined);
});
