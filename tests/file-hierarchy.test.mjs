import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTree} from '../src/fileHierarchy.ts';
test('tree integrates nested files and empty folders, sorting folders first',()=>{
 const tree=buildTree(['Package.swift','Sources/App/Main.swift','Sources/App/Helper.ts'],['Sources','Sources/Empty','Resources']);
 assert.deepEqual(tree.map(n=>n.name),['Resources','Sources','Package.swift']);
 const sources=tree[1];assert.deepEqual(sources.children.map(n=>n.name),['App','Empty']);
 assert.deepEqual(sources.children[0].children.map(n=>n.name),['Helper.ts','Main.swift']);
 assert.equal(sources.children[1].folder,true);assert.deepEqual(sources.children[1].children,[]);
});
test('equal filenames in separate folders remain independent',()=>{
 const tree=buildTree(['A/Test.swift','B/Test.swift'],[]);
 assert.equal(tree[0].children[0].path,'A/Test.swift');assert.equal(tree[1].children[0].path,'B/Test.swift');
});
