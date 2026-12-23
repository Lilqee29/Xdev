import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const packages = ['react','react-dom','monaco-editor','@monaco-editor/react','@monaco-editor/loader','@tauri-apps/api','lucide-react','scheduler','jsonc-parser','fflate','@xterm/xterm','@xterm/addon-fit'];
const out = [`=== XDev ===\n${await readFile("LICENSE","utf8")}`];
for (const name of packages) {
  const dir = join('node_modules',name);
  for (const candidate of ['LICENSE','LICENSE.txt','LICENSE.md','license','license.md','LICENSE-MIT','LICENSE-APACHE-2.0']) {
    try { out.push(`=== ${name} ===\n${await readFile(join(dir,candidate),'utf8')}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (!out.some(entry=>entry.startsWith(`=== ${name} ===`))) throw new Error(`Missing license notice for ${name}`);
}
for (const name of ['monaco-editor','lucide-react']) {
  for (const candidate of ['ThirdPartyNotices.txt','NOTICE','NOTICE.md','THIRD_PARTY_NOTICES.md']) {
    try { out.push(`=== ${name} ${candidate} ===\n${await readFile(join('node_modules',name,candidate),'utf8')}`); }
    catch(error) { if(error.code !== 'ENOENT') throw error; }
  }
}
await mkdir('dist',{recursive:true}); await writeFile('dist/THIRD_PARTY_NOTICES.txt',out.join('\n\n'));
