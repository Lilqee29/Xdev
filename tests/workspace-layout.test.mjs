import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultWorkspaceLayout,loadWorkspaceLayout,saveWorkspaceLayout,clampDimension,LAYOUT_KEY} from '../src/workspaceLayout.ts';
const memory=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};};
test('workspace layout persists dimensions, visibility and chosen deployment route',()=>{
 const store=memory(),layout={...defaultWorkspaceLayout(),explorerWidth:321,deviceWidth:350,outputHeight:399,explorerOpen:false,deviceOpen:true,outputOpen:true,connection:'wifi'};
 assert.equal(saveWorkspaceLayout(layout,store),true);assert.deepEqual(loadWorkspaceLayout(store),layout);
});
test('layout validation rejects extra personal data, unsupported connections and out-of-range values',()=>{
 const store=memory();for(const candidate of [{...defaultWorkspaceLayout(),pin:'123456'},{...defaultWorkspaceLayout(),connection:'unknown'},{...defaultWorkspaceLayout(),outputHeight:99},{...defaultWorkspaceLayout(),deviceOpen:'false'},{...defaultWorkspaceLayout(),deviceWidth:221.5}]){assert.equal(saveWorkspaceLayout(candidate,store),false);store.setItem(LAYOUT_KEY,JSON.stringify(candidate));assert.deepEqual(loadWorkspaceLayout(store),defaultWorkspaceLayout());}
});
test('resize bounds are finite and storage failure returns a safe fallback',()=>{
 assert.equal(clampDimension('explorerWidth',-10),170);assert.equal(clampDimension('deviceWidth',1000),460);assert.equal(clampDimension('outputHeight',185.6),186);assert.equal(clampDimension('outputHeight',NaN),220);
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};assert.deepEqual(loadWorkspaceLayout(denied),defaultWorkspaceLayout());assert.equal(saveWorkspaceLayout(defaultWorkspaceLayout(),denied),false);
});
