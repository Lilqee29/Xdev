#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { requireApproval, type SensitiveAction } from './permissions.js';
import { querySourceKitLsp } from './sourcekit.js';
import {
  ApprovedProjectRegistry,
  canonicalRoot,
  confineScreenshotPath,
  createProjectFile,
  createStarterProject,
  listProjectFiles,
  readProjectFile,
  writeProjectFile,
} from './workspace.js';
import {
  attachUsbDevice,
  captureDeviceScreenshot,
  checkDeviceTool,
  checkSetup,
  checkSwiftSyntax,
  detachUsbDevice,
  formatSwiftSource,
  listUsbDevices,
  XtoolJobManager,
} from './xtool.js';

const registry = new ApprovedProjectRegistry();
const jobs = new XtoolJobManager();

function structuredResult(payload: Record<string, unknown>, isError = false) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError,
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Unexpected error.';
}

async function verifyXtoolProject(root: string): Promise<void> {
  await readProjectFile(root, 'Package.swift');
  await readProjectFile(root, 'xtool.yml');
}

function getApprovedScreenshotBaseDir(): string {
  const configured = process.env.XDEV_MCP_SCREENSHOT_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  const active = registry.getActive();
  if (active) {
    return path.join(active, '.xdev-screenshots');
  }
  return path.join(os.tmpdir(), 'xdev-mcp-screenshots');
}

const server = new McpServer({
  name: 'xdev-mcp',
  version: '0.2.1',
});

async function checkSensitivePermission(
  action: SensitiveAction,
  summary: string,
  approved?: boolean,
): Promise<{ allowed: boolean; reason?: string }> {
  return requireApproval({
    action,
    summary,
    approved,
    elicit: async (message) => {
      const res = await server.server.elicitInput({
        message,
        requestedSchema: {
          type: 'object',
          properties: {
            confirm: {
              type: 'boolean',
              title: 'Approve operation',
              description: message,
              default: false,
            },
          },
          required: ['confirm'],
        },
      });
      return res.action === 'accept' && res.content?.confirm === true;
    },
  });
}

server.tool(
  'xdev_open_project',
  'Open, validate, and approve an existing XDev/xtool project folder (must contain Package.swift and xtool.yml).',
  {
    path: z.string().min(1).describe('Path to the XDev project folder.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ path: projectPath }) => {
    try {
      const root = await canonicalRoot(projectPath);
      await verifyXtoolProject(root);
      registry.approve(root);
      const files = await listProjectFiles(root);
      return structuredResult({ ok: true, root, approved: true, files });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_create_project',
  'Create and approve a new dependency-free SwiftUI + xtool starter project in a parent directory without overwriting existing files.',
  {
    parentDir: z.string().min(1).describe('Existing parent directory where the project folder will be created.'),
    name: z.string().min(1).max(48).describe('Project name (starts with a letter, letters/numbers/underscores only).'),
  },
  { destructiveHint: false, idempotentHint: false },
  async ({ parentDir, name }) => {
    try {
      const created = await createStarterProject(parentDir, name);
      registry.approve(created.root);
      return structuredResult({ ok: true, approved: true, ...created });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_list_files',
  'List safe, editable source files in an approved XDev project.',
  {
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ projectRoot }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const files = await listProjectFiles(root);
      return structuredResult({ ok: true, root, files });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_read_file',
  'Read a UTF-8 file inside an approved XDev project (confined to project root, max 2 MiB).',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path inside the project.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ relativePath, projectRoot }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const content = await readProjectFile(root, relativePath);
      return structuredResult({ ok: true, relativePath, content });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_create_file',
  'Create a new text file in an existing directory of an approved XDev project. Requires approval and never overwrites.',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path for the new file.'),
    content: z.string().optional().describe('Optional initial UTF-8 file content.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
    approved: z.boolean().optional().describe('Explicit user approval flag for creating this file.'),
  },
  { destructiveHint: false, idempotentHint: false },
  async ({ relativePath, content, projectRoot, approved }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const gate = await checkSensitivePermission('write', `create ${relativePath}`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      await createProjectFile(root, relativePath, content ?? '');
      return structuredResult({ ok: true, relativePath });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_write_file',
  'Save updated UTF-8 content to an existing file in an approved XDev project. Requires approval.',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path of an existing file.'),
    content: z.string().describe('Full updated UTF-8 file content.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
    approved: z.boolean().optional().describe('Explicit user approval flag for overwriting this file.'),
  },
  { destructiveHint: true, idempotentHint: true },
  async ({ relativePath, content, projectRoot, approved }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const gate = await checkSensitivePermission('write', `write ${relativePath}`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      await writeProjectFile(root, relativePath, content);
      return structuredResult({ ok: true, relativePath });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_check_setup',
  'Check WSL, Swift, darwin Swift SDK, and xtool availability without accessing credentials.',
  {
    projectRoot: z.string().optional().describe('Optional approved project root to target a specific WSL distribution.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ projectRoot }) => {
    try {
      const root = projectRoot ? await registry.resolveApproved(projectRoot) : (registry.getActive() ?? undefined);
      const checks = await checkSetup(root);
      const allOk = checks.every((c) => c.ok);
      return structuredResult({ ok: allOk, checks }, !allOk);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_check_swift',
  'Run Swift syntax-only parser (`swiftc -frontend -parse -`) on provided Swift code or an approved project file.',
  {
    content: z.string().optional().describe('Swift source text to check. If omitted, relativePath must be provided.'),
    relativePath: z.string().optional().describe('Project file path to read and syntax-check.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ content, relativePath, projectRoot }) => {
    try {
      let source = content;
      const root =
        projectRoot !== undefined || relativePath !== undefined
          ? await registry.resolveApproved(projectRoot)
          : (registry.getActive() ?? undefined);

      if (source === undefined) {
        if (!relativePath) {
          throw new Error('Provide either content or relativePath.');
        }
        source = await readProjectFile(root!, relativePath);
      }
      const result = await checkSwiftSyntax(source, root);
      return structuredResult({ ...result }, !result.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_format_swift',
  'Format Swift source code using `swift format` in WSL/Linux. Setting apply: true requires approval.',
  {
    content: z.string().optional().describe('Swift source text to format. If omitted, relativePath must be provided.'),
    relativePath: z.string().optional().describe('Project file path to format.'),
    apply: z.boolean().optional().describe('If true and relativePath is provided, save the formatted result back to the file.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
    approved: z.boolean().optional().describe('Explicit user approval flag when apply is true.'),
  },
  { destructiveHint: false, idempotentHint: true },
  async ({ content, relativePath, apply, projectRoot, approved }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const source =
        content ??
        (relativePath ? await readProjectFile(root, relativePath) : undefined);
      if (source === undefined) {
        throw new Error('Provide either content or relativePath.');
      }
      if (apply && relativePath) {
        const gate = await checkSensitivePermission('write', `format and save ${relativePath}`, approved);
        if (!gate.allowed) {
          return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
        }
      }
      const formatted = await formatSwiftSource(source, root);
      if (apply && relativePath) {
        await writeProjectFile(root, relativePath, formatted);
      }
      return structuredResult({ ok: true, applied: Boolean(apply && relativePath), formatted });
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_build',
  'Run `xtool dev build` (build-only, no device deploy) in an approved XDev project. Requires approval.',
  {
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
    waitMs: z.number().int().min(0).max(120_000).optional().describe('Milliseconds to wait for completion before returning status (default 15000).'),
    approved: z.boolean().optional().describe('Explicit user approval flag for running `xtool dev build`.'),
  },
  { destructiveHint: false, idempotentHint: true },
  async ({ projectRoot, waitMs, approved }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      await verifyXtoolProject(root);
      const gate = await checkSensitivePermission('build', `xtool dev build in ${root}`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      jobs.start('build', root);
      const status = await jobs.wait(waitMs ?? 15_000);
      const isFailure = status.state === 'failed' || status.state === 'cancelled';
      return structuredResult({ ok: !isFailure, ...status }, isFailure);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_run',
  'Run `xtool dev` (build, sign, install, and launch on a connected iPhone) in an approved XDev project. Requires approval.',
  {
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
    waitMs: z.number().int().min(0).max(120_000).optional().describe('Milliseconds to wait before returning current job status (default 5000).'),
    approved: z.boolean().optional().describe('Explicit user approval flag for deploying to a physical iPhone.'),
  },
  { destructiveHint: false, openWorldHint: true },
  async ({ projectRoot, waitMs, approved }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      await verifyXtoolProject(root);
      const gate = await checkSensitivePermission('deploy', `xtool dev deploy in ${root}`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      jobs.start('run', root);
      const status = await jobs.wait(waitMs ?? 5000);
      const isFailure = status.state === 'failed' || status.state === 'cancelled';
      return structuredResult({ ok: !isFailure, ...status }, isFailure);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_job_status',
  'Get the status, actionable diagnostics, and sanitized log tail of the active or most recent xtool job.',
  {
    waitMs: z.number().int().min(0).max(60_000).optional().describe('Optional milliseconds to wait if a job is currently running.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ waitMs }) => {
    const status = waitMs ? await jobs.wait(waitMs) : jobs.getStatus();
    const isFailure = status.state === 'failed';
    return structuredResult({ ok: !isFailure, ...status }, isFailure);
  },
);

server.tool(
  'xdev_cancel_job',
  'Cancel the currently running xtool build/run job and clean up its process tree.',
  {},
  { destructiveHint: true, idempotentHint: true },
  async () => {
    const status = await jobs.cancel();
    return structuredResult({ ok: true, ...status });
  },
);

server.tool(
  'xdev_device_status',
  'Check whether external `pymobiledevice3` is installed and detect connected iPhones (redacted, no UDIDs).',
  {},
  { readOnlyHint: true, idempotentHint: true },
  async () => {
    const result = await checkDeviceTool();
    return structuredResult({ ...result });
  },
);

server.tool(
  'xdev_usb_list',
  'List Windows USBIPD devices and highlight connected Apple/iPhone devices (BUSID, VID:PID, State).',
  {},
  { readOnlyHint: true, idempotentHint: true },
  async () => {
    const result = await listUsbDevices();
    return structuredResult({ ...result }, !result.ok);
  },
);

server.tool(
  'xdev_usb_attach',
  'Attach an already-shared iPhone (by BUSID) to WSL and verify USB ownership, lsusb and usbmuxd. Requires approval; never binds drivers.',
  {
    busId: z.string().regex(/^\d+-\d+$/).describe('USBIPD BUSID (e.g. 1-7) from xdev_usb_list.'),
    distribution: z.string().optional().describe('Optional WSL distribution name.'),
    approved: z.boolean().optional().describe('Explicit user approval flag for attaching USB device to WSL.'),
  },
  { destructiveHint: false, idempotentHint: true },
  async ({ busId, distribution, approved }) => {
    try {
      const gate = await checkSensitivePermission('usb', `attach USB BUSID ${busId} to WSL`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      if (jobs.getStatus().state === "running") return structuredResult({ ok: false, error: "Stop the active MCP build or run before switching USB ownership." }, true);
      const result = await attachUsbDevice(busId, distribution);
      return structuredResult({ ...result }, !result.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_usb_detach',
  'Revert/detach a USBIPD device (by BUSID) from WSL back to Windows. Requires approval.',
  {
    busId: z.string().regex(/^\d+-\d+$/).describe('USBIPD BUSID (e.g. 1-7) to detach.'),
    approved: z.boolean().optional().describe('Explicit user approval flag for detaching USB device from WSL.'),
  },
  { destructiveHint: true, idempotentHint: true },
  async ({ busId, approved }) => {
    try {
      const gate = await checkSensitivePermission('usb', `detach USB BUSID ${busId} from WSL`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      if (jobs.getStatus().state === "running") return structuredResult({ ok: false, error: "Stop the active MCP build or run before switching USB ownership." }, true);
      const result = await detachUsbDevice(busId);
      return structuredResult({ ...result }, !result.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_screenshot',
  'Capture a PNG screenshot from a USB-connected iPhone into the approved screenshot directory and return native MCP image content. Requires approval.',
  {
    outputPath: z.string().min(1).describe('Filename or relative/confined .png path inside the approved screenshot directory.'),
    approved: z.boolean().optional().describe('Explicit user approval flag for capturing a device screenshot.'),
  },
  { destructiveHint: false, readOnlyHint: false },
  async ({ outputPath, approved }) => {
    try {
      const gate = await checkSensitivePermission('capture', `device screenshot to ${outputPath}`, approved);
      if (!gate.allowed) {
        return structuredResult({ ok: false, approvalRequired: true, error: gate.reason }, true);
      }
      const confined = await confineScreenshotPath(outputPath, getApprovedScreenshotBaseDir());
      const result = await captureDeviceScreenshot(confined);
      if (!result.ok || !result.base64Png) {
        return structuredResult({ ok: false, message: result.message }, true);
      }
      const summary = { ok: true, path: result.path, message: result.message };
      return {
        content: [
          { type: 'text' as const, text: JSON.stringify(summary, null, 2) },
          { type: 'image' as const, data: result.base64Png, mimeType: 'image/png' },
        ],
        structuredContent: summary,
        isError: false,
      };
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_lsp_definition',
  'Query project-scoped SourceKit-LSP for symbol definition location at a 0-based line and character.',
  {
    relativePath: z.string().min(1).describe('Relative Swift file path inside the approved project.'),
    line: z.number().int().min(0).describe('0-based line number.'),
    character: z.number().int().min(0).describe('0-based character offset.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ relativePath, line, character, projectRoot }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const content = await readProjectFile(root, relativePath);
      const res = await querySourceKitLsp({
        projectRoot: root,
        relativePath,
        content,
        action: 'definition',
        position: { line, character },
      });
      return structuredResult({ ...res }, !res.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_lsp_hover',
  'Query project-scoped SourceKit-LSP for type/documentation hover info at a 0-based line and character.',
  {
    relativePath: z.string().min(1).describe('Relative Swift file path inside the approved project.'),
    line: z.number().int().min(0).describe('0-based line number.'),
    character: z.number().int().min(0).describe('0-based character offset.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ relativePath, line, character, projectRoot }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const content = await readProjectFile(root, relativePath);
      const res = await querySourceKitLsp({
        projectRoot: root,
        relativePath,
        content,
        action: 'hover',
        position: { line, character },
      });
      return structuredResult({ ...res }, !res.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_lsp_completion',
  'Query project-scoped SourceKit-LSP for Swift code completions at a 0-based line and character.',
  {
    relativePath: z.string().min(1).describe('Relative Swift file path inside the approved project.'),
    line: z.number().int().min(0).describe('0-based line number.'),
    character: z.number().int().min(0).describe('0-based character offset.'),
    projectRoot: z.string().optional().describe('Optional approved project root; defaults to the active project.'),
  },
  { readOnlyHint: true, idempotentHint: true },
  async ({ relativePath, line, character, projectRoot }) => {
    try {
      const root = await registry.resolveApproved(projectRoot);
      const content = await readProjectFile(root, relativePath);
      const res = await querySourceKitLsp({
        projectRoot: root,
        relativePath,
        content,
        action: 'completion',
        position: { line, character },
      });
      return structuredResult({ ...res }, !res.ok);
    } catch (err) {
      return structuredResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

const cleanup = () => {
  jobs.disposeSync();
};
process.on('exit', cleanup);
process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});

async function main() {
  await registry.loadFromEnv();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`xdev-mcp fatal error: ${errorMessage(err)}\n`);
  process.exit(1);
});
