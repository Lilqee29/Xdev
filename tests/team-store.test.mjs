import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateTeams,githubRepository,loadTeams,saveTeams,TEAM_KEY} from '../src/teamStore.ts';
test('teams persist only allowed metadata and reject duplicates and credential URLs',()=>{
 const t={id:'team-12345678-1234-1234-1234-123456789abc',name:'Mobile team',repositories:['https://github.com/example/demo'],members:[{handle:'dev-one',role:'reviewer'}],token:'discard'};
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 assert.ok(saveTeams([t],storage));assert.equal(loadTeams(storage)[0].name,t.name);assert.equal(JSON.parse(m.get(TEAM_KEY))[0].token,undefined);
 assert.equal(validateTeams([t,t]),null);assert.equal(validateTeams([{...t,members:[...t.members,{handle:'DEV-ONE',role:'owner'}]}]),null);
 for(const u of ['https://user:token@github.com/a/b','https://github.com/a/b?token=foo','https://github.com/a/b/c','https://github.com/a/..'])assert.equal(githubRepository(u),false);
});
