import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  containsDarwinSdk,
  parseSwiftDiagnostics,
  parseWslTarget,
  sanitizeLogLine,
  type SwiftDiagnostic,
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
  logs: string[];
}

export interface CommandSpec {
  command: string;
  args: string[];
  cwd?: string;
}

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

export function buildXtoolCommand(mode: JobMode, projectPath: string, platform: NodeJS.Platform = process.platform): CommandSpec {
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

function runProcess(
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
 * Check if external `pymobiledevice3` is installed (never bundled).
 */
export async function checkDeviceTool(): Promise<{ available: boolean; detail: string }> {
  const direct = await runProcess({ command: 'pymobiledevice3', args: ['--version'] }, { timeoutMs: 5000 });
  if (direct.ok) {
    return { available: true, detail: 'pymobiledevice3 is available on host PATH.' };
  }
  if (process.platform === 'win32') {
    const wsl = await runProcess(
      buildWslCommand('pymobiledevice3', ['--version']),
      { timeoutMs: 5000 },
    );
    if (wsl.ok) {
      return { available: true, detail: 'pymobiledevice3 is available inside WSL.' };
    }
  }
  return {
    available: false,
    detail: 'pymobiledevice3 is not installed. Install it separately on the USB host to capture device screenshots.',
  };
}

/**
 * Capture a device screenshot using an existing `pymobiledevice3` installation.
 */
export async function captureDeviceScreenshot(
  outputPath: string,
): Promise<{ ok: boolean; path?: string; message: string }> {
  const resolved = path.resolve(outputPath);
  await fs.mkdir(path.dirname(resolved), { recursive: true });
  const res = await runProcess(
    { command: 'pymobiledevice3', args: ['developer', 'dvt', 'screenshot', resolved] },
    { timeoutMs: 15_000 },
  );
  if (!res.ok) {
    return {
      ok: false,
      message:
        'Could not capture screenshot via pymobiledevice3. Ensure the iPhone is unlocked, in Developer Mode, connected via USB, and pymobiledevice3 is installed on the host.',
    };
  }
  return { ok: true, path: resolved, message: 'Screenshot captured.' };
}

/**
 * Manages a single active `xtool dev build` or `xtool dev` background job.
 */
export class XtoolJobManager {
  private child: ChildProcess | null = null;
  private cancelled = false;
  private snapshot: JobSnapshot = {
    mode: null,
    state: 'idle',
    exitCode: null,
    projectRoot: null,
    startedAt: null,
    endedAt: null,
    logs: [],
  };
  private waiters: Array<() => void> = [];

  private appendLog(chunk: string): void {
    for (const rawLine of chunk.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      this.snapshot.logs.push(sanitizeLogLine(trimmed));
      if (this.snapshot.logs.length > 500) {
        this.snapshot.logs.shift();
      }
    }
  }

  private notifyWaiters(): void {
    const list = this.waiters;
    this.waiters = [];
    for (const resolve of list) resolve();
  }

  getStatus(): JobSnapshot {
    return {
      ...this.snapshot,
      logs: [...this.snapshot.logs],
    };
  }

  start(mode: JobMode, projectRoot: string): JobSnapshot {
    if (this.child) {
      throw new Error('An xtool job is already running. Check status or cancel it first.');
    }
    const spec = buildXtoolCommand(mode, projectRoot);
    this.cancelled = false;
    this.snapshot = {
      mode,
      state: 'running',
      exitCode: null,
      projectRoot,
      startedAt: new Date().toISOString(),
      endedAt: null,
      logs: [`Started xtool ${mode === 'build' ? 'dev build' : 'dev'}.`],
    };

    const child = spawn(spec.command, spec.args, {
      cwd: spec.cwd,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.child = child;

    child.stdout?.on('data', (d: Buffer) => this.appendLog(d.toString('utf8')));
    child.stderr?.on('data', (d: Buffer) => this.appendLog(d.toString('utf8')));

    child.on('error', () => {
      this.child = null;
      this.snapshot.state = 'failed';
      this.snapshot.endedAt = new Date().toISOString();
      this.appendLog('Failed to spawn xtool process. Check WSL and xtool installation.');
      this.notifyWaiters();
    });

    child.on('close', (code) => {
      this.child = null;
      this.snapshot.exitCode = code;
      this.snapshot.endedAt = new Date().toISOString();
      if (this.cancelled) {
        this.snapshot.state = 'cancelled';
        this.appendLog('Job cancelled.');
      } else if (code === 0) {
        this.snapshot.state = 'completed';
        this.appendLog(`xtool ${mode === 'build' ? 'dev build' : 'dev'} completed successfully.`);
      } else {
        this.snapshot.state = 'failed';
        this.appendLog(`xtool exited with code ${code ?? 'unknown'}.`);
      }
      this.notifyWaiters();
    });

    return this.getStatus();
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
    if (!this.child) {
      return this.getStatus();
    }
    this.cancelled = true;
    this.child.kill();
    await this.wait(3000);
    return this.getStatus();
  }
}
