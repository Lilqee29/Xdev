import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultAppearance,parseAppearance,loadAppearance,saveAppearance,APPEARANCE_KEY} from '../src/appearance.ts';
test('appearance saves only three bounded presentation choices',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const value={density:'compact',accent:'violet',navigationLabels:false};
 assert.equal(saveAppearance({...value,privateData:'not persisted'},storage),true);
 assert.deepEqual(loadAppearance(storage),value);
 assert.deepEqual(JSON.parse(map.get(APPEARANCE_KEY)),value);
});
test('invalid, oversized or unavailable appearance storage falls back',()=>{
 for(const value of [null,{},[],{...defaultAppearance(),accent:'other'},{...defaultAppearance(),navigationLabels:'false'}])assert.equal(parseAppearance(value),null);
 assert.deepEqual(loadAppearance({getItem:()=> 'x'.repeat(257)}),defaultAppearance());
 assert.deepEqual(loadAppearance({getItem(){throw Error('denied')}}),defaultAppearance());
 assert.equal(saveAppearance(defaultAppearance(),{setItem(){throw Error('denied')}}),false);
});
