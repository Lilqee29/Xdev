import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { requireApproval } from '../dist/permissions.js';
import { parseBuildDiagnostics, parseConnectedDevices } from '../dist/parsers.js';
import {
  ApprovedProjectRegistry,
  confineScreenshotPath,
  createStarterProject,
} from '../dist/workspace.js';

test('ApprovedProjectRegistry blocks unapproved project roots', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'xdev-mcp-sec-'));
  try {
    const { root } = await createStarterProject(tmp, 'ApprovedApp');
    const other = await createStarterProject(tmp, 'UnapprovedApp');

    const registry = new ApprovedProjectRegistry();
    await assert.rejects(() => registry.resolveApproved());
    await assert.rejects(() => registry.resolveApproved(other.root), /not approved/i);

    registry.approve(root);
    assert.equal(await registry.resolveApproved(), root);
    await assert.rejects(() => registry.resolveApproved(other.root), /not approved/i);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('confineScreenshotPath restricts destinations to approved directory and .png', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'xdev-mcp-shot-'));
  const approvedDir = path.join(tmp, 'shots');
  try {
    const okPath = await confineScreenshotPath('screen1.png', approvedDir);
    assert.ok(okPath.startsWith(await fs.realpath(approvedDir)));
    assert.ok(okPath.endsWith('screen1.png'));

    await assert.rejects(() => confineScreenshotPath('../outside.png', approvedDir));
    await assert.rejects(() => confineScreenshotPath('screen.jpg', approvedDir));
    await assert.rejects(() => confineScreenshotPath(path.join(tmp, 'outside.png'), approvedDir));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('requireApproval enforces explicit approval unless policy or flag allows it', async () => {
  const prev = process.env.XDEV_MCP_POLICY;
  delete process.env.XDEV_MCP_POLICY;
  try {
    const denied = await requireApproval({ action: 'build', summary: 'xtool dev build' });
    assert.equal(denied.allowed, false);

    const flagged = await requireApproval({
      action: 'build',
      summary: 'xtool dev build',
      approved: true,
    });
    assert.equal(flagged.allowed, true);

    const elicited = await requireApproval({
      action: 'deploy',
      summary: 'xtool dev',
      elicit: async () => true,
    });
    assert.equal(elicited.allowed, true);
  } finally {
    if (prev !== undefined) process.env.XDEV_MCP_POLICY = prev;
  }
});

test('parseBuildDiagnostics and parseConnectedDevices extract safe, actionable info without UDIDs', () => {
  const diags = parseBuildDiagnostics([
    'Sources/App/ContentView.swift:14:9: error: cannot find foo in scope',
    'error: No device found for deployment',
  ]);
  assert.equal(diags.length, 2);
  assert.equal(diags[0]?.file, 'Sources/App/ContentView.swift');
  assert.equal(diags[0]?.line, 14);
  assert.ok(diags[1]?.hint?.includes('USB'));

  const devices = parseConnectedDevices(
    JSON.stringify([
      {
        UniqueDeviceID: '00008120-SECRET-UDID-1234',
        SerialNumber: 'SECRET_SERIAL',
        DeviceName: 'Private Phone',
        ConnectionType: 'USB',
        ProductType: 'iPhone16,1',
        ProductVersion: '27.2.1',
      },
    ]),
  );
  assert.equal(devices.length, 1);
  assert.deepEqual(devices[0], {
    connectionType: 'USB',
    productType: 'iPhone16,1',
    productVersion: '27.2.1',
  });
  assert.ok(!JSON.stringify(devices).includes('SECRET'));
});
