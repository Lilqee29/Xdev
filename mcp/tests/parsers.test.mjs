import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsDarwinSdk,
  parseBuildDiagnostics,
  parseSwiftDiagnostics,
  parseUsbipdList,
  parseWslTarget,
  sanitizeLogLine,
} from '../dist/parsers.js';

test('parseSwiftDiagnostics extracts line/column/severity without leaking source literals', () => {
  const stderr = [
    '<stdin>:2:7: error: expected expression in list of expressions',
    'let x = "secretLiteralValue"',
    '<other>:9:1: error: ignored file',
    '-:5:12: warning: custom secret detail here',
  ].join('\n');

  const diags = parseSwiftDiagnostics(stderr);
  assert.equal(diags.length, 2);
  assert.deepEqual(diags[0], {
    line: 2,
    column: 7,
    severity: 'error',
    message: 'expected expression',
  });
  assert.deepEqual(diags[1], {
    line: 5,
    column: 12,
    severity: 'warning',
    message: 'Swift parser reported a warning here.',
  });
  assert.ok(!diags[1].message.includes('secret'));
});

test('containsDarwinSdk matches exact darwin line and rejects oversized output', () => {
  assert.equal(containsDarwinSdk('other-sdk\ndarwin\n'), true);
  assert.equal(containsDarwinSdk('darwin-extra\n'), false);
  assert.equal(containsDarwinSdk('a'.repeat(4097)), false);
});

test('parseWslTarget handles Windows drive paths, UNC extended paths, and WSL UNC shares', () => {
  assert.deepEqual(parseWslTarget('C:\\Users\\dev\\Hello'), {
    distribution: null,
    directory: 'C:\\Users\\dev\\Hello',
  });
  assert.deepEqual(parseWslTarget('\\\\?\\D:\\Projects\\MyApp'), {
    distribution: null,
    directory: 'D:\\Projects\\MyApp',
  });
  assert.deepEqual(parseWslTarget('\\\\wsl.localhost\\Ubuntu\\home\\dev\\Hello'), {
    distribution: 'Ubuntu',
    directory: '/home/dev/Hello',
  });
  assert.deepEqual(parseWslTarget('\\\\wsl$\\Debian\\src\\App'), {
    distribution: 'Debian',
    directory: '/src/App',
  });
  assert.throws(() => parseWslTarget('\\\\wsl.localhost\\-bad\\home'));
  assert.throws(() => parseWslTarget('relative/path'));
});

test('sanitizeLogLine redacts emails, long hex IDs, hyphenated UDIDs, and credential pairs', () => {
  const line = 'User dev@example.com udid 00008110-000C70A62281401E device 00008120001A2B3C4D5E6F78 token=abc12345';
  const clean = sanitizeLogLine(line);
  assert.ok(!clean.includes('dev@example.com'));
  assert.ok(!clean.includes('00008110-000C70A62281401E'));
  assert.ok(!clean.includes('00008120001A2B3C4D5E6F78'));
  assert.ok(!clean.includes('abc12345'));
  assert.ok(clean.includes('[redacted-email]'));
  assert.ok(clean.includes('[redacted-udid]'));
  assert.ok(clean.includes('[redacted-id]'));
  assert.ok(clean.includes('token=[redacted]'));
});

test('parseUsbipdList extracts BUSID, VID:PID, state, and Apple flag', () => {
  const sample = [
    'Connected:',
    'BUSID  VID:PID    DEVICE                                                        STATE',
    '1-7    05ac:12a8  iPhone (Composite Parent)                                     Attached',
    '1-9    0a12:0001  Generic Bluetooth Radio                                       Not shared',
  ].join('\n');
  const devices = parseUsbipdList(sample);
  assert.equal(devices.length, 2);
  assert.deepEqual(devices[0], {
    busId: '1-7',
    vidPid: '05ac:12a8',
    name: 'iPhone (Composite Parent)',
    state: 'Attached',
    isApple: true,
  });
  assert.equal(devices[1]?.isApple, false);
});

test('provisioning progress is not a signing failure; mux errors are actionable', () => {
  assert.deepEqual(parseBuildDiagnostics(['[Provisioning] 0%', '[Provisioning] 100%']), []);
  assert.equal(parseBuildDiagnostics(['Error: muxError'])[0].severity, 'error');
  assert.match(parseBuildDiagnostics(['opTimeout'])[0].hint, /USB ownership/);
});
