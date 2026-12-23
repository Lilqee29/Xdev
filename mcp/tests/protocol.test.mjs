import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

function createMcpClient(env = {}) {
  const child = spawn(process.execPath, ['dist/index.js'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...process.env, ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let buffer = '';
  const pending = new Map();
  let nextId = 1;

  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    while (true) {
      const nl = buffer.indexOf('\n');
      if (nl === -1) break;
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const resolve = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });

  const request = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`MCP request timed out: ${method}`));
      }, 10_000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  const notify = (method, params = {}) => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  };

  const close = () => {
    child.kill();
  };

  return { request, notify, close };
}

test('MCP stdio protocol enforces approvals, workspace confinement, and exposes all 21 tools', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'xdev-mcp-proto-'));
  const client = createMcpClient({ XDEV_MCP_POLICY: 'require-approval' });
  try {
    const init = await client.request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'protocol-test', version: '0.2.0' },
    });
    assert.equal(init.result.serverInfo.name, 'xdev-mcp');
    const pkg = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(init.result.serverInfo.version, pkg.version);
    client.notify('notifications/initialized');

    const listed = await client.request('tools/list');
    const names = listed.result.tools.map((t) => t.name);
    for (const expected of [
      'xdev_open_project',
      'xdev_create_project',
      'xdev_list_files',
      'xdev_read_file',
      'xdev_create_file',
      'xdev_write_file',
      'xdev_check_setup',
      'xdev_check_swift',
      'xdev_format_swift',
      'xdev_build',
      'xdev_run',
      'xdev_job_status',
      'xdev_cancel_job',
      'xdev_device_status',
      'xdev_usb_list',
      'xdev_usb_attach',
      'xdev_usb_detach',
      'xdev_screenshot',
      'xdev_lsp_definition',
      'xdev_lsp_hover',
      'xdev_lsp_completion',
    ]) {
      assert.ok(names.includes(expected), `Missing tool: ${expected}`);
    }

    // Unapproved workspace read must fail
    const noProj = await client.request('tools/call', {
      name: 'xdev_list_files',
      arguments: {},
    });
    assert.equal(noProj.result.isError, true);

    // Create and approve starter project
    const created = await client.request('tools/call', {
      name: 'xdev_create_project',
      arguments: { parentDir: tmp, name: 'ProtoApp' },
    });
    assert.equal(created.result.isError, false);
    assert.equal(created.result.structuredContent.approved, true);

    // Sensitive write without approval must fail
    const deniedWrite = await client.request('tools/call', {
      name: 'xdev_create_file',
      arguments: { relativePath: 'Sources/ProtoApp/Notes.swift', content: '// hi\n' },
    });
    assert.equal(deniedWrite.result.isError, true);
    assert.equal(deniedWrite.result.structuredContent.approvalRequired, true);

    // Sensitive write with approved: true succeeds
    const okWrite = await client.request('tools/call', {
      name: 'xdev_create_file',
      arguments: {
        relativePath: 'Sources/ProtoApp/Notes.swift',
        content: '// hi\n',
        approved: true,
      },
    });
    assert.equal(okWrite.result.isError, false);

    // Build without approval must fail
    const deniedBuild = await client.request('tools/call', {
      name: 'xdev_build',
      arguments: {},
    });
    assert.equal(deniedBuild.result.isError, true);
    assert.equal(deniedBuild.result.structuredContent.approvalRequired, true);

    // Screenshot outside approved directory must fail even when approved
    const escapedShot = await client.request('tools/call', {
      name: 'xdev_screenshot',
      arguments: { outputPath: '../escape.png', approved: true },
    });
    assert.equal(escapedShot.result.isError, true);
  } finally {
    client.close();
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
