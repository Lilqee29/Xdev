import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeView,filterWorkspaceView,recentFirst,readWorkspaceView,saveWorkspaceView,forgetWorkspaceView,clearWorkspaceViews,readReopen,saveReopen} from '../src/workspaceSession.ts';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
const id='a'.repeat(64),view={tabs:['Sources/Main.swift','README.md'],current:'README.md',line:9,column:4,recentFiles:['README.md','Sources/Main.swift']};
test('persists workspace tabs and cursor without saving document source',()=>{
 const store=memory();assert.equal(saveWorkspaceView(id,{...view,source:'DO NOT STORE'},store),true);
 assert.deepEqual(readWorkspaceView(id,store),view);
 assert.ok(![...store.map.values()].join('').includes('DO NOT STORE'));
 assert.equal(saveWorkspaceView('C:/some/path',view,store),false);
 forgetWorkspaceView(id,store);assert.equal(readWorkspaceView(id,store),null);
});
test('restoration ignores missing files and invalid paths',()=>{
 assert.deepEqual(filterWorkspaceView(view,['Sources/Main.swift']).tabs,['Sources/Main.swift']);
 assert.equal(filterWorkspaceView(view,[]).current,'');
 assert.deepEqual(sanitizeView({...view,tabs:['../secret','/root','a\\b','README.md','README.md'],line:-2}).tabs,['README.md']);
 assert.deepEqual(recentFirst(['a','b','c'],['b','missing','a']),['b','a','c']);
});
test('storage has a twelve-project limit and handles disabled storage',()=>{
 const store=memory();for(let i=0;i<13;i++)saveWorkspaceView(i.toString(16).padStart(64,'0'),view,store);
 assert.equal(readWorkspaceView('0'.repeat(64),store),null);
 clearWorkspaceViews(store);assert.equal(store.map.size,0);
 assert.equal(readReopen(store),true);assert.equal(saveReopen(false,store),true);assert.equal(readReopen(store),false);
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');}};
 assert.equal(saveWorkspaceView(id,view,denied),false);assert.equal(readWorkspaceView(id,denied),null);assert.equal(readReopen(denied),false);
});
