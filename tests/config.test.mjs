import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const json=(p)=>JSON.parse(readFileSync(p,'utf8'));
test('standalone is Tauri without Electron',()=>{let p=json('package.json'); assert.ok(p.dependencies['@tauri-apps/api']); assert.ok(p.dependencies['monaco-editor']); assert.ok(!p.devDependencies.electron); assert.match(p.scripts['dist:win'],/tauri build --bundles nsis/)});
test('Tauri points to local frontend',()=>{let c=json('src-tauri/tauri.conf.json'); assert.equal(c.build.frontendDist,'../dist'); assert.equal(c.build.devUrl,'http://localhost:1420'); assert.ok(c.bundle.active);});
