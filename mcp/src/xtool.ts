import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  containsDarwinSdk,
  parseBuildDiagnostics,
  parseConnectedDevices,
  parseSwiftDiagnostics,
  parseUsbipdList,
  parseWslTarget,
  sanitizeLogLine,
  type BuildDiagnostic,
  type ConnectedDeviceSummary,
  type SwiftDiagnostic,
  type UsbipdDevice,
} from './parsers.js';
import { MAX_FILE_BYTES } from './workspace.js';

export interface SetupCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export type JobMode = 'build' | 'run';
export type JobState = 'idle' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface JobSnapshot {
  mode: JobMode | null;
  state: JobState;
  exitCode: number | null;
  projectRoot: string | null;
  startedAt: string | null;
  endedAt: string | null;
  timedOut: boolean;
  logs: string[];
  diagnostics: BuildDiagnostic[];
}

export interface CommandSpec {
  command: string;
  args: string[];
  cwd?: string;
}

export interface DeviceStatusResult {
  available: boolean;
  host: 'host' | 'wsl' | 'none';
  connectedCount: number;
  devices: ConnectedDeviceSummary[];
  detail: string;
}

const MAX_LOG_LINES = 500;
const MAX_LOG_BYTES = 256 * 1024;
const DEFAULT_JOB_TIMEOUT_MS = 10 * 60 * 1000;
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;

/**
 * Build a safe argument array for invoking a tool inside WSL on Windows or directly on Linux.
 */
export function buildWslCommand(
  program: string,
  programArgs: string[],
  projectPath?: string,
  inDirectory = false,
  platform: NodeJS.Platform = process.platform,
): CommandSpec {
  if (platform === 'win32') {
    const args: string[] = [];
    if (projectPath) {
      const target = parseWslTarget(projectPath);
      if (target.distribution) {
        args.push('--distribution', target.distribution);
      }
      if (inDirectory) {
        args.push('--cd', target.directory);
      }
    }
    args.push('--exec', program, ...programArgs);
    return { command: 'wsl.exe', args };
  }
  if (platform === 'linux') {
    return {
      command: program,
      args: programArgs,
      cwd: inDirectory ? projectPath : undefined,
    };
  }
  throw new Error('XDev supports Windows with WSL and Linux.');
}

export function buildXtoolCommand(
  mode: JobMode,
  projectPath: string,
  platform: NodeJS.Platform = process.platform,
): CommandSpec {
  const subArgs = mode === 'build' ? ['dev', 'build'] : ['dev'];
  return buildWslCommand('xtool', subArgs, projectPath, true, platform);
}

interface ExecResult {
  ok: boolean;
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export function runProcess(
  spec: CommandSpec,
  options: { stdinText?: string; timeoutMs?: number; maxOutputBytes?: number } = {},
): Promise<ExecResult> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxOutputBytes = options.maxOutputBytes ?? MAX_FILE_BYTES;

  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawn(spec.command, spec.args, {
        cwd: spec.cwd,
        shell: false,
        windowsHide: true,
        stdio: [options.stdinText !== undefined ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      });
    } catch {
      resolve({ ok: false, code: null, stdout: '', stderr: 'Failed to start process.', timedOut: false });
      return;
    }

    let stdoutBytes = 0;
    let stderrBytes = 0;
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;
    let timedOut = false;

    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ok: !timedOut && code === 0,
        code,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        timedOut,
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdoutBytes < maxOutputBytes) {
        const slice = chunk.subarray(0, maxOutputBytes - stdoutBytes);
        stdoutChunks.push(slice);
        stdoutBytes += slice.length;
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderrBytes < maxOutputBytes) {
        const slice = chunk.subarray(0, maxOutputBytes - stderrBytes);
        stderrChunks.push(slice);
        stderrBytes += slice.length;
      }
    });

    child.on('error', () => finish(null));
    child.on('close', (code) => finish(code));

    if (options.stdinText !== undefined && child.stdin) {
      child.stdin.on('error', () => {});
      child.stdin.end(options.stdinText, 'utf8');
    }
  });
}

/**
 * Probe WSL, Swift, darwin SDK, and xtool without running `xtool auth` or printing secrets.
 */
export async function checkSetup(projectRoot?: string): Promise<SetupCheck[]> {
  const checks: SetupCheck[] = [];

  if (process.platform === 'win32') {
    const wslRes = await runProcess({ command: 'wsl.exe', args: ['--status'] }, { timeoutMs: 8000 });
    checks.push({
      name: 'WSL',
      ok: wslRes.ok,
      detail: wslRes.ok ? 'WSL is available.' : 'WSL is not ready. Install or start WSL before building.',
    });
  } else {
    checks.push({
      name: 'Host OS',
      ok: process.platform === 'linux',
      detail: process.platform === 'linux' ? 'Running on Linux.' : 'Unsupported host OS.',
    });
  }

  const swiftSpec = buildWslCommand('swift', ['--version'], projectRoot, false);
  const swiftRes = await runProcess(swiftSpec, { timeoutMs: 8000 });
  checks.push({
    name: 'Swift',
    ok: swiftRes.ok,
    detail: swiftRes.ok ? 'Swift toolchain responded.' : 'Swift not found in WSL/host.',
  });

  const sdkSpec = buildWslCommand('swift', ['sdk', 'list'], projectRoot, false);
  const sdkRes = await runProcess(sdkSpec, { timeoutMs: 8000, maxOutputBytes: 4096 });
  const darwinOk = sdkRes.ok && containsDarwinSdk(sdkRes.stdout);
  checks.push({
    name: 'iOS SDK (darwin)',
    ok: darwinOk,
    detail: darwinOk
      ? 'Documented darwin Swift SDK is installed.'
      : 'darwin Swift SDK not detected via `swift sdk list`.',
  });

  const xtoolSpec = buildWslCommand('xtool', ['--version'], projectRoot, false);
  const xtoolRes = await runProcess(xtoolSpec, { timeoutMs: 8000 });
  checks.push({
    name: 'xtool',
    ok: xtoolRes.ok,
    detail: xtoolRes.ok ? 'xtool CLI responded.' : 'xtool not found in WSL/host.',
  });

  return checks;
}

/**
 * Run `swiftc -frontend -parse -` for syntax-only diagnostics.
 */
export async function checkSwiftSyntax(
  content: string,
  projectRoot?: string,
): Promise<{ ok: boolean; diagnostics: SwiftDiagnostic[] }> {
  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
    throw new Error('Source exceeds 2 MiB.');
  }
  const spec = buildWslCommand('swiftc', ['-frontend', '-parse', '-'], projectRoot, false);
  const res = await runProcess(spec, {
    stdinText: content,
    timeoutMs: 15_000,
    maxOutputBytes: 262_144,
  });
  if (res.timedOut) {
    throw new Error('Swift syntax check timed out.');
  }
  const diagnostics = parseSwiftDiagnostics(res.stderr);
  if (!res.ok && diagnostics.length === 0) {
    throw new Error('Swift parse failed without a recognized diagnostic. Check your WSL Swift installation.');
  }
  return { ok: res.ok, diagnostics };
}

/**
 * Format Swift source via `swift format` over stdin/stdout pipes.
 */
export async function formatSwiftSource(content: string, projectRoot?: string): Promise<string> {
  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
    throw new Error('Swift source exceeds 2 MiB.');
  }
  const spec = buildWslCommand('swift', ['format'], projectRoot, false);
  const res = await runProcess(spec, {
    stdinText: content,
    timeoutMs: 15_000,
    maxOutputBytes: MAX_FILE_BYTES,
  });
  if (res.timedOut || !res.ok) {
    throw new Error('Swift formatting failed. Ensure Swift 6+ is installed and syntax is valid.');
  }
  return res.stdout;
}

/**
 * Check if external `pymobiledevice3` is installed and list connected iOS devices (redacted).
 */
export async function checkDeviceTool(): Promise<DeviceStatusResult> {
  const modes: ('host' | 'wsl')[] = process.platform === 'win32' ? ['host', 'wsl'] : ['host'];
  const results: DeviceStatusResult[] = [];
  for (const host of modes) {
    const spec = (args: string[]): CommandSpec => host === 'wsl'
      ? buildWslCommand('pymobiledevice3', args)
      : { command: 'pymobiledevice3', args };
    const installed = await runProcess(spec(['--help']), { timeoutMs: 5000 });
    if (!installed.ok) continue;
    const listed = await runProcess(spec(['usbmux', 'list']), { timeoutMs: 8000, maxOutputBytes: 131_072 });
    let valid = false;
    try { valid = listed.ok && Array.isArray(JSON.parse(listed.stdout)); } catch {}
    const devices = valid ? parseConnectedDevices(listed.stdout) : [];
    results.push({ available: true, host, devices, connectedCount: devices.length,
      detail: !valid ? `${host}: mux probe failed or returned invalid data.` : `${host}: ${devices.length} device(s) listed.` });
  }
  const selected = results.find(r => r.connectedCount > 0) ?? results[0];
  return selected ? { ...selected, detail: results.map(r => r.detail).join(' ') + ' Windows and WSL USB ownership are separate; device listing does not prove deployment.' }
    : { available: false, host: 'none', connectedCount: 0, devices: [], detail: 'pymobiledevice3 was not detected on either available host.' };
}

/**
 * Capture a device screenshot using an existing `pymobiledevice3` installation and return base64 PNG.
 */
export async function captureDeviceScreenshot(
  confinedPngPath: string,
): Promise<{ ok: boolean; path?: string; base64Png?: string; message: string }> {
  const res = await runProcess(
    { command: 'pymobiledevice3', args: ['developer', 'dvt', 'screenshot', confinedPngPath] },
    { timeoutMs: 15_000 },
  );
  if (!res.ok) {
    return {
      ok: false,
      message:
        'Could not capture screenshot via pymobiledevice3. Ensure the iPhone is unlocked, in Developer Mode, connected via USB, and pymobiledevice3 is installed on the host.',
    };
  }
  const stat = await fs.stat(confinedPngPath).catch(() => null);
  if (!stat || !stat.isFile() || stat.size === 0 || stat.size > MAX_SCREENSHOT_BYTES) {
    return {
      ok: false,
      message: 'Screenshot file was missing, empty, or exceeded 10 MiB.',
    };
  }
  const buf = await fs.readFile(confinedPngPath);
  return {
    ok: true,
    path: confinedPngPath,
    base64Png: buf.toString('base64'),
    message: 'Screenshot captured.',
  };
}

/**
 * List Windows USBIPD devices and highlight Apple/iPhone devices.
 */
export async function listUsbDevices(): Promise<{
  ok: boolean;
  devices: UsbipdDevice[];
  appleDevices: UsbipdDevice[];
  detail: string;
}> {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      devices: [],
      appleDevices: [],
      detail: 'USBIPD passthrough is only used on Windows hosts.',
    };
  }
  const res = await runProcess({ command: 'usbipd', args: ['list'] }, { timeoutMs: 8000 });
  if (!res.ok) {
    return {
      ok: false,
      devices: [],
      appleDevices: [],
      detail: 'usbipd is not installed or failed to list USB devices.',
    };
  }
  const devices = parseUsbipdList(res.stdout);
  const appleDevices = devices.filter((d) => d.isApple);
  return {
    ok: true,
    devices,
    appleDevices,
    detail:
      appleDevices.length > 0
        ? `Found ${appleDevices.length} Apple USB device(s).`
        : 'No Apple USB device detected. Plug in your iPhone, unlock it, and tap Trust.',
  };
}

/**
 * Attach a shared USB device to WSL via USBIPD and verify lsusb + usbmuxd inside WSL.
 */
export async function attachUsbDevice(
  busId: string,
  distribution?: string,
): Promise<{ ok: boolean; busId: string; logs: string[]; message: string }> {
  if (!/^\d+-\d+$/.test(busId)) {
    throw new Error('Invalid USB BUSID format (expected e.g. 1-7).');
  }
  if (process.platform !== 'win32') {
    return {
      ok: false,
      busId,
      logs: [],
      message: 'USBIPD attach is only supported on Windows.',
    };
  }

  const logs: string[] = [];
  const listed = await listUsbDevices();
  if (!listed.ok) {
    return { ok: false, busId, logs: [listed.detail], message: listed.detail };
  }
  const target = listed.devices.find((d) => d.busId === busId);
  if (!target) {
    const msg = `BUSID ${busId} was not found in usbipd list.`;
    return { ok: false, busId, logs: [msg], message: msg };
  }
  if (!target.vidPid.startsWith('05ac:') || !/iphone|apple mobile device/i.test(target.name)) {
    return { ok: false, busId, logs, message: 'Select a recognized Apple iPhone USB device.' };
  }
  logs.push(`Found iPhone USB device (${target.vidPid}) in state "${target.state}".`);
  if (target.state === 'Not shared') {
    return { ok: false, busId, logs, message: 'Manual one-time sharing required. Review this iPhone in usbipd list, then run in Administrator PowerShell: usbipd bind --busid ' + busId };
  }

  if (target.state !== 'Attached') {
    const attachArgs = ['attach', '--wsl'];
    if (distribution) attachArgs.push(distribution);
    attachArgs.push('--busid', busId);
    const attachRes = await runProcess({ command: 'usbipd', args: attachArgs }, { timeoutMs: 12_000 });
    for (const line of `${attachRes.stdout}\n${attachRes.stderr}`.split(/\r?\n/)) {
      if (line.trim()) logs.push(sanitizeLogLine(line.trim()));
    }
    if (!attachRes.ok) {
      const msg = `Failed to attach BUSID ${busId} to WSL.`;
      return { ok: false, busId, logs, message: msg };
    }
  } else {
    logs.push(`BUSID ${busId} is already Attached.`);
  }

  const lsusbSpec = distribution
    ? { command: 'wsl.exe', args: ['--distribution', distribution, '--exec', 'lsusb'] }
    : { command: 'wsl.exe', args: ['--exec', 'lsusb'] };
  const lsusbRes = await runProcess(lsusbSpec, { timeoutMs: 8000 });
  const usbSeen = lsusbRes.ok && lsusbRes.stdout.split(/\s+/).some(word => word.toLowerCase() === target.vidPid);
  logs.push(usbSeen ? 'WSL USB device detected.' : 'The selected USB vendor/product was not detected in WSL.');
  const muxSpec = distribution
    ? { command: 'wsl.exe', args: ['--distribution', distribution, '--exec', 'pgrep', '-x', 'usbmuxd'] }
    : { command: 'wsl.exe', args: ['--exec', 'pgrep', '-x', 'usbmuxd'] };
  const muxRes = await runProcess(muxSpec, { timeoutMs: 5000 });
  logs.push(muxRes.ok ? 'WSL usbmuxd is running.' : 'WSL usbmuxd was not detected.');
  const after = await listUsbDevices();
  const attached = after.ok && after.devices.some(d => d.busId === busId && d.vidPid === target.vidPid && d.state === 'Attached');
  const ok = usbSeen && muxRes.ok && attached;
  return { ok, busId, logs, message: ok
    ? 'USB attachment and WSL mux process verified. Pairing and deployment still need testing.'
    : 'USB attachment health could not be verified. Refresh ownership and WSL checks.' };
}

/**
 * Revert/detach a USB device from WSL back to Windows via USBIPD.
 */
export async function detachUsbDevice(
  busId: string,
): Promise<{ ok: boolean; busId: string; logs: string[]; message: string }> {
  if (!/^\d+-\d+$/.test(busId)) {
    throw new Error('Invalid USB BUSID format (expected e.g. 1-7).');
  }
  if (process.platform !== 'win32') {
    return {
      ok: false,
      busId,
      logs: [],
      message: 'USBIPD detach is only supported on Windows.',
    };
  }
  const listed = await listUsbDevices();
  const target = listed.devices.find(d => d.busId === busId && d.vidPid.startsWith('05ac:') && /iphone|apple mobile device/i.test(d.name));
  if (!listed.ok || !target) return { ok: false, busId, logs: [], message: 'Select a recognized iPhone from a fresh USBIPD list.' };
  if (target.state !== 'Attached') return { ok: true, busId, logs: [], message: 'The iPhone is already not attached to WSL.' };
  const res = await runProcess(
    { command: 'usbipd', args: ['detach', '--busid', busId] },
    { timeoutMs: 10_000 },
  );
  const logs = `${res.stdout}\n${res.stderr}`
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map(sanitizeLogLine);
  const after = await listUsbDevices();
  const ok = res.ok && after.ok && after.devices.some(d => d.busId === busId && d.vidPid === target.vidPid && d.state !== 'Attached');
  return { ok, busId, logs, message: ok ? 'USB ownership returned to Windows; mux health still needs checking.' : 'USB detach could not be verified.' };
}

/**
 * Manages a single active `xtool dev build` or `xtool dev` background job with process-tree cleanup,
 * bounded log memory, and timeout enforcement.
 */
export class XtoolJobManager {
  private child: ChildProcess | null = null;
  private cancelled = false;
  private timedOut = false;
  private jobTimer: NodeJS.Timeout | null = null;
  private logBytes = 0;
  private activeDistro: string | null = null;
  private snapshot: JobSnapshot = {
    mode: null,
    state: 'idle',
    exitCode: null,
    projectRoot: null,
    startedAt: null,
    endedAt: null,
    timedOut: false,
    logs: [],
    diagnostics: [],
  };
  private waiters: Array<() => void> = [];

  private appendLog(chunk: string): void {
    for (const rawLine of chunk.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const sanitized = sanitizeLogLine(trimmed);
      const lineSize = Buffer.byteLength(sanitized, 'utf8');
      this.snapshot.logs.push(sanitized);
      this.logBytes += lineSize;

      while (
        this.snapshot.logs.length > MAX_LOG_LINES ||
        (this.logBytes > MAX_LOG_BYTES && this.snapshot.logs.length > 1)
      ) {
        const removed = this.snapshot.logs.shift();
        if (removed) {
          this.logBytes -= Buffer.byteLength(removed, 'utf8');
        }
      }
    }
  }

  private clearTimer(): void {
    if (this.jobTimer) {
      clearTimeout(this.jobTimer);
      this.jobTimer = null;
    }
  }

  private notifyWaiters(): void {
    const list = this.waiters;
    this.waiters = [];
    for (const resolve of list) resolve();
  }

  getStatus(): JobSnapshot {
    const logs = [...this.snapshot.logs];
    return {
      ...this.snapshot,
      logs,
      diagnostics:
        this.snapshot.state === 'failed'
          ? parseBuildDiagnostics(logs)
          : [...this.snapshot.diagnostics],
    };
  }

  start(mode: JobMode, projectRoot: string, timeoutMs = DEFAULT_JOB_TIMEOUT_MS): JobSnapshot {
    if (this.child) {
      throw new Error('An xtool job is already running. Check status or cancel it first.');
    }

    const spec = buildXtoolCommand(mode, projectRoot);
    this.activeDistro =
      process.platform === 'win32' ? parseWslTarget(projectRoot).distribution : null;
    this.cancelled = false;
    this.timedOut = false;
    this.logBytes = 0;
    this.snapshot = {
      mode,
      state: 'running',
      exitCode: null,
      projectRoot,
      startedAt: new Date().toISOString(),
      endedAt: null,
      timedOut: false,
      logs: [],
      diagnostics: [],
    };
    this.appendLog(`Started xtool ${mode === 'build' ? 'dev build' : 'dev'}.`);

    const child = spawn(spec.command, spec.args, {
      cwd: spec.cwd,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.child = child;

    this.jobTimer = setTimeout(() => {
      if (this.child === child) {
        this.timedOut = true;
        this.appendLog(`Job exceeded ${Math.round(timeoutMs / 1000)}s timeout; terminating.`);
        void this.terminateProcessTree(child);
      }
    }, timeoutMs);

    child.stdout?.on('data', (d: Buffer) => this.appendLog(d.toString('utf8')));
    child.stderr?.on('data', (d: Buffer) => this.appendLog(d.toString('utf8')));

    child.on('error', () => {
      this.clearTimer();
      this.child = null;
      this.snapshot.state = 'failed';
      this.snapshot.endedAt = new Date().toISOString();
      this.appendLog('Failed to spawn xtool process. Check WSL and xtool installation.');
      this.snapshot.diagnostics = parseBuildDiagnostics(this.snapshot.logs);
      this.notifyWaiters();
    });

    child.on('close', (code) => {
      this.clearTimer();
      this.child = null;
      this.snapshot.exitCode = code;
      this.snapshot.endedAt = new Date().toISOString();
      this.snapshot.timedOut = this.timedOut;

      if (this.cancelled) {
        this.snapshot.state = 'cancelled';
        this.appendLog('Job cancelled.');
      } else if (this.timedOut) {
        this.snapshot.state = 'failed';
        this.appendLog('xtool job timed out.');
      } else if (code === 0) {
        this.snapshot.state = 'completed';
        this.appendLog(`xtool ${mode === 'build' ? 'dev build' : 'dev'} completed successfully.`);
      } else {
        this.snapshot.state = 'failed';
        this.appendLog(`xtool exited with code ${code ?? 'unknown'}.`);
      }

      this.snapshot.diagnostics =
        this.snapshot.state === 'failed' ? parseBuildDiagnostics(this.snapshot.logs) : [];
      this.notifyWaiters();
    });

    return this.getStatus();
  }

  private async terminateProcessTree(child: ChildProcess): Promise<void> {
    const pid = child.pid;
    if (!pid) {
      child.kill();
      return;
    }

    if (process.platform === 'win32') {
      await runProcess(
        { command: 'taskkill', args: ['/PID', String(pid), '/T', '/F'] },
        { timeoutMs: 4000 },
      );
      const pkillArgs = this.activeDistro
        ? ['--distribution', this.activeDistro, '--exec', 'pkill', '-TERM', '-f', 'xtool dev']
        : ['--exec', 'pkill', '-TERM', '-f', 'xtool dev'];
      await runProcess({ command: 'wsl.exe', args: pkillArgs }, { timeoutMs: 4000 });
      return;
    }

    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
    setTimeout(() => {
      if (this.child === child) {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          child.kill('SIGKILL');
        }
      }
    }, 1500);
  }

  async wait(timeoutMs: number): Promise<JobSnapshot> {
    if (!this.child || timeoutMs <= 0) {
      return this.getStatus();
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      this.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
    return this.getStatus();
  }

  async cancel(): Promise<JobSnapshot> {
    const child = this.child;
    if (!child) {
      return this.getStatus();
    }
    this.cancelled = true;
    await this.terminateProcessTree(child);
    await this.wait(3000);
    return this.getStatus();
  }

  disposeSync(): void {
    const child = this.child;
    this.clearTimer();
    if (!child) return;
    const pid = child.pid;
    if (process.platform !== 'win32' && pid) {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        child.kill();
      }
    } else {
      child.kill();
    }
  }
}
