import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareDisk,resolveDisk} from '../src/workspaceSync.ts';
test('dirty editor alone is not an external change',()=>{
 const b={source:'local edit',saved:'base'};
 assert.equal(compareDisk('App.swift',b,'base'),null);
});
test('external changes preserve the local buffer until resolved',()=>{
 const b={source:'local edit',saved:'base'};
 const c=compareDisk('App.swift',b,'agent edit');
 assert.deepEqual(c,{path:'App.swift',disk:'agent edit'});
 assert.deepEqual(resolveDisk(b,c,'editor'),{source:'local edit',saved:'agent edit'});
 assert.deepEqual(resolveDisk(b,c,'disk'),{source:'agent edit',saved:'agent edit'});
 assert.deepEqual(b,{source:'local edit',saved:'base'});
});
test('missing file cannot be silently saved or reloaded',()=>{
 const b={source:'local edit',saved:'base'};
 const c=compareDisk('App.swift',b,null);
 assert.equal(resolveDisk(b,c,'editor'),null);
 assert.equal(resolveDisk(b,c,'disk'),null);
});
test('empty disk file differs from an unavailable file',()=>{
 const b={source:'local edit',saved:'base'};
 assert.deepEqual(resolveDisk(b,compareDisk('App.swift',b,''),'disk'),{source:'',saved:''});
});
