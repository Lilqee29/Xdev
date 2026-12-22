import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  createProjectFile,
  createStarterProject,
  isEditableFile,
  isSafeComponent,
  isValidProjectName,
  listProjectFiles,
  readProjectFile,
  writeProjectFile,
} from '../dist/workspace.js';

test('project name and path component validation rejects unsafe names', () => {
  assert.equal(isValidProjectName('HelloApp'), true);
  assert.equal(isValidProjectName('My_App_2'), true);
  for (const bad of ['', '../other', '-bad', 'CON', 'a b', 'a/b', '1App']) {
    assert.equal(isValidProjectName(bad), false);
  }

  assert.equal(isSafeComponent('ContentView.swift'), true);
  assert.equal(isSafeComponent('.git'), false);
  assert.equal(isSafeComponent('secrets'), false);
  assert.equal(isSafeComponent('my_token.txt'), false);
  assert.equal(isSafeComponent('NUL.txt'), false);
  assert.equal(isEditableFile('Package.resolved'), true);
  assert.equal(isEditableFile('App.exe'), false);
});

test('createStarterProject creates valid SwiftUI starter and never overwrites', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'xdev-mcp-test-'));
  try {
    const created = await createStarterProject(tmp, 'DemoApp');
    assert.ok(created.files.includes('Package.swift'));
    assert.ok(created.files.includes('xtool.yml'));
    assert.ok(created.files.includes('Sources/DemoApp/DemoAppApp.swift'));
    assert.ok(created.files.includes('Sources/DemoApp/ContentView.swift'));

    await assert.rejects(() => createStarterProject(tmp, 'DemoApp'));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('confined file operations read, create, write, list, and block traversal', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'xdev-mcp-files-'));
  try {
    const { root } = await createStarterProject(tmp, 'FilesApp');

    await createProjectFile(root, 'Sources/FilesApp/Helper.swift', 'let answer = 42\n');
    assert.equal(
      await readProjectFile(root, 'Sources/FilesApp/Helper.swift'),
      'let answer = 42\n',
    );

    await writeProjectFile(root, 'Sources/FilesApp/Helper.swift', 'let answer = 99\n');
    assert.equal(
      await readProjectFile(root, 'Sources/FilesApp/Helper.swift'),
      'let answer = 99\n',
    );

    const files = await listProjectFiles(root);
    assert.ok(files.includes('Sources/FilesApp/Helper.swift'));

    await assert.rejects(() => createProjectFile(root, 'Sources/FilesApp/Helper.swift', 'overwrite'));
    await assert.rejects(() => readProjectFile(root, '../outside.swift'));
    await assert.rejects(() => createProjectFile(root, 'MissingDir/New.swift', ''));
    await assert.rejects(() => createProjectFile(root, 'Sources/FilesApp/secret_token.txt', 'x'));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
