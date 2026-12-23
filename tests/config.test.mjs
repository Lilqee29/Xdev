import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const json=(p)=>JSON.parse(readFileSync(p,'utf8'));
test('standalone is Tauri without Electron',()=>{let p=json('package.json'); assert.ok(p.dependencies['@tauri-apps/api']); assert.ok(p.dependencies['monaco-editor']); assert.ok(!p.devDependencies.electron); assert.match(p.scripts['dist:win'],/tauri build --bundles nsis/)});
test('Tauri points to local frontend',()=>{let c=json('src-tauri/tauri.conf.json'); assert.equal(c.build.frontendDist,'../dist'); assert.equal(c.build.devUrl,'http://localhost:1420'); assert.ok(c.bundle.active);});
test('desktop and installer versions agree',()=>{let p=json('package.json');let c=json('src-tauri/tauri.conf.json');assert.equal(p.version,c.version);assert.match(readFileSync('src-tauri/Cargo.toml','utf8'),new RegExp(`version = "${c.version.replaceAll('.','\\.')}"`));});
test('renderer source module basenames are unique on Windows',async()=>{const {readdirSync}=await import('node:fs');const names=readdirSync('src').filter(n=>/\.(?:tsx?|mjs|jsx?)$/.test(n)&&!n.endsWith('.d.ts')).map(n=>n.replace(/\.(?:tsx?|mjs|jsx?)$/,'').toLowerCase());assert.equal(new Set(names).size,names.length);});

test('installer lockfile and UI version use the desktop package version',()=>{const p=json('package.json'),lock=json('package-lock.json');assert.equal(lock.version,p.version);assert.equal(lock.packages[''].version,p.version);assert.match(readFileSync('src/appVersion.ts','utf8'),/from ['"]\.\.\/package\.json['"]/);for(const path of ['src/App.tsx','src/SettingsPage.tsx'])assert.match(readFileSync(path,'utf8'),/\{APP_VERSION\}/);});
