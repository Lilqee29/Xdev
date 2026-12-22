import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildWslCommand } from './xtool.js';
import { parseWslTarget } from './parsers.js';

export type LspAction = 'definition' | 'hover' | 'completion';

export interface LspPosition {
  line: number;
  character: number;
}

export interface LspResult {
  ok: boolean;
  action: LspAction;
  result?: unknown;
  error?: string;
}

/**
 * Convert a local or WSL project path into a file:// URI suitable for SourceKit-LSP inside WSL/Linux.
 */
export function toLspUri(projectPath: string, platform: NodeJS.Platform = process.platform): string {
  if (platform === 'win32') {
    const target = parseWslTarget(projectPath);
    if (target.distribution) {
      return `file://${encodeURI(target.directory)}`;
    }
    const normalized = target.directory.replace(/\\/g, '/');
    const drive = normalized[0]?.toLowerCase();
    const rest = normalized.slice(2);
    return `file:///mnt/${drive}${encodeURI(rest)}`;
  }
  return pathToFileURL(path.resolve(projectPath)).href;
}

function encodeLspMessage(payload: Record<string, unknown>): Buffer {
  const json = JSON.stringify(payload);
  const body = Buffer.from(json, 'utf8');
  const header = Buffer.from(`Content-Length: ${body.byteLength}\r\n\r\n`, 'ascii');
  return Buffer.concat([header, body]);
}

/**
 * Run a single project-scoped SourceKit-LSP request (`definition`, `hover`, or `completion`).
 */
export async function querySourceKitLsp(params: {
  projectRoot: string;
  relativePath: string;
  content: string;
  action: LspAction;
  position: LspPosition;
  timeoutMs?: number;
}): Promise<LspResult> {
  const timeoutMs = params.timeoutMs ?? 12_000;
  const spec = buildWslCommand('sourcekit-lsp', [], params.projectRoot, true);
  const rootUri = toLspUri(params.projectRoot);
  const fileUri = toLspUri(path.join(params.projectRoot, params.relativePath));

  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: LspResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        child?.kill();
      } catch {
        // Ignore cleanup errors.
      }
      resolve(res);
    };

    let child: ChildProcess | undefined;
    try {
      child = spawn(spec.command, spec.args, {
        cwd: spec.cwd,
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
      });
    } catch {
      resolve({
        ok: false,
        action: params.action,
        error: 'Could not start sourcekit-lsp. Ensure Swift / sourcekit-lsp is installed in WSL.',
      });
      return;
    }

    const timer = setTimeout(() => {
      finish({
        ok: false,
        action: params.action,
        error: 'sourcekit-lsp timed out.',
      });
    }, timeoutMs);

    let buffer = Buffer.alloc(0);
    const pending = new Map<number, (msg: { result?: unknown; error?: { message?: string } }) => void>();

    const sendRequest = (id: number, method: string, reqParams: unknown): Promise<{ result?: unknown; error?: { message?: string } }> => {
      return new Promise((res) => {
        pending.set(id, res);
        child.stdin?.write(encodeLspMessage({ jsonrpc: '2.0', id, method, params: reqParams }));
      });
    };

    const sendNotification = (method: string, notifParams: unknown) => {
      child.stdin?.write(encodeLspMessage({ jsonrpc: '2.0', method, params: notifParams }));
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (true) {
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) break;
        const headerText = buffer.subarray(0, headerEnd).toString('ascii');
        const match = headerText.match(/Content-Length:\s*(\d+)/i);
        if (!match) {
          buffer = buffer.subarray(headerEnd + 4);
          continue;
        }
        const length = Number.parseInt(match[1] ?? '0', 10);
        const totalEnd = headerEnd + 4 + length;
        if (buffer.byteLength < totalEnd) break;

        const bodyText = buffer.subarray(headerEnd + 4, totalEnd).toString('utf8');
        buffer = buffer.subarray(totalEnd);

        try {
          const msg = JSON.parse(bodyText) as {
            id?: number;
            result?: unknown;
            error?: { message?: string };
          };
          if (typeof msg.id === 'number' && pending.has(msg.id)) {
            const cb = pending.get(msg.id)!;
            pending.delete(msg.id);
            cb(msg);
          }
        } catch {
          // Ignore malformed JSON frames.
        }
      }
    });

    child.on('error', () => {
      finish({
        ok: false,
        action: params.action,
        error: 'sourcekit-lsp process failed. Ensure Swift toolchain is installed in WSL.',
      });
    });

    child.on('close', () => {
      if (!settled) {
        finish({
          ok: false,
          action: params.action,
          error: 'sourcekit-lsp exited before completing the request.',
        });
      }
    });

    void (async () => {
      try {
        const initRes = await sendRequest(1, 'initialize', {
          processId: null,
          rootUri,
          capabilities: {},
        });
        if (initRes.error) {
          finish({ ok: false, action: params.action, error: initRes.error.message ?? 'LSP initialize failed.' });
          return;
        }
        sendNotification('initialized', {});
        sendNotification('textDocument/didOpen', {
          textDocument: {
            uri: fileUri,
            languageId: 'swift',
            version: 1,
            text: params.content,
          },
        });

        const method =
          params.action === 'definition'
            ? 'textDocument/definition'
            : params.action === 'hover'
              ? 'textDocument/hover'
              : 'textDocument/completion';

        const queryRes = await sendRequest(2, method, {
          textDocument: { uri: fileUri },
          position: params.position,
        });

        sendNotification('textDocument/didClose', { textDocument: { uri: fileUri } });
        await sendRequest(3, 'shutdown', null).catch(() => {});
        sendNotification('exit', null);

        if (queryRes.error) {
          finish({ ok: false, action: params.action, error: queryRes.error.message ?? 'LSP query failed.' });
          return;
        }
        finish({ ok: true, action: params.action, result: queryRes.result ?? null });
      } catch {
        finish({ ok: false, action: params.action, error: 'sourcekit-lsp request failed.' });
      }
    })();
  });
}
