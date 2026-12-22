#!/usr/bin/env node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const clientArgIdx = args.indexOf('--client');
const client = clientArgIdx !== -1 ? args[clientArgIdx + 1] : 'antigravity';
const shouldWrite = args.includes('--write');

const mcpRoot = path.resolve(import.meta.dirname, '..');
const entrypoint = path.join(mcpRoot, 'dist', 'index.js').replace(/\\/g, '/');

const serverEntry = {
  command: 'node',
  args: [entrypoint],
  env: {
    XDEV_MCP_POLICY: 'require-approval',
  },
};

const targets = {
  antigravity: path.join(os.homedir(), '.gemini', 'antigravity', 'mcp_config.json'),
  claude: path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json'),
  cursor: path.join(os.homedir(), '.cursor', 'mcp.json'),
  vscode: path.join(process.cwd(), '.vscode', 'mcp.json'),
};

if (!client || !(client in targets)) {
  console.error(`Unsupported --client "${client}". Use one of: ${Object.keys(targets).join(', ')}`);
  process.exit(1);
}

const configPath = targets[client];
const snippet =
  client === 'vscode'
    ? { servers: { xdev: { type: 'stdio', ...serverEntry } } }
    : { mcpServers: { xdev: serverEntry } };

if (!shouldWrite) {
  console.log(`Target config path: ${configPath}`);
  console.log('Preview (pass --write to merge into the target config file):');
  console.log(JSON.stringify(snippet, null, 2));
  process.exit(0);
}

let existing = {};
try {
  const raw = await fs.readFile(configPath, 'utf8');
  existing = JSON.parse(raw);
} catch {
  existing = {};
}

const key = client === 'vscode' ? 'servers' : 'mcpServers';
const merged = {
  ...existing,
  [key]: {
    ...(existing[key] ?? {}),
    xdev: client === 'vscode' ? { type: 'stdio', ...serverEntry } : serverEntry,
  },
};

await fs.mkdir(path.dirname(configPath), { recursive: true });
await fs.writeFile(configPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
console.log(`Updated ${configPath} with xdev MCP server.`);
