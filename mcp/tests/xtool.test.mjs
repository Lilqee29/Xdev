import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWslCommand,
  buildXtoolCommand,
  XtoolJobManager,
} from '../dist/xtool.js';

test('buildWslCommand builds argument arrays for Windows drive and WSL UNC paths', () => {
  const winDrive = buildWslCommand('swift', ['format'], 'C:\\Users\\dev\\Hello', false, 'win32');
  assert.equal(winDrive.command, 'wsl.exe');
  assert.deepEqual(winDrive.args, ['--exec', 'swift', 'format']);

  const wslUnc = buildWslCommand(
    'xtool',
    ['dev', 'build'],
    '\\\\wsl.localhost\\Ubuntu\\home\\dev\\Hello',
    true,
    'win32',
  );
  assert.equal(wslUnc.command, 'wsl.exe');
  assert.deepEqual(wslUnc.args, [
    '--distribution',
    'Ubuntu',
    '--cd',
    '/home/dev/Hello',
    '--exec',
    'xtool',
    'dev',
    'build',
  ]);
});

test('buildXtoolCommand selects build-only vs run arguments', () => {
  const buildSpec = buildXtoolCommand('build', '/tmp/Hello', 'linux');
  assert.equal(buildSpec.command, 'xtool');
  assert.deepEqual(buildSpec.args, ['dev', 'build']);
  assert.equal(buildSpec.cwd, '/tmp/Hello');

  const runSpec = buildXtoolCommand('run', '/tmp/Hello', 'linux');
  assert.equal(runSpec.command, 'xtool');
  assert.deepEqual(runSpec.args, ['dev']);
});

test('XtoolJobManager starts in idle state', () => {
  const manager = new XtoolJobManager();
  const status = manager.getStatus();
  assert.equal(status.state, 'idle');
  assert.equal(status.mode, null);
  assert.deepEqual(status.logs, []);
});
