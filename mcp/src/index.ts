#!/usr/bin/env node
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  canonicalRoot,
  createProjectFile,
  createStarterProject,
  listProjectFiles,
  readProjectFile,
  writeProjectFile,
} from './workspace.js';
import {
  captureDeviceScreenshot,
  checkDeviceTool,
  checkSetup,
  checkSwiftSyntax,
  formatSwiftSource,
  XtoolJobManager,
} from './xtool.js';

let activeProjectRoot: string | null = null;
const jobs = new XtoolJobManager();

function textResult(payload: unknown, isError = false) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
    isError,
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Unexpected error.';
}

async function resolveProjectRoot(explicitRoot?: string): Promise<string> {
  const target = explicitRoot ?? activeProjectRoot;
  if (!target) {
    throw new Error('No active XDev project. Call xdev_open_project or xdev_create_project first.');
  }
  return canonicalRoot(target);
}

async function verifyXtoolProject(root: string): Promise<void> {
  await readProjectFile(root, 'Package.swift');
  await readProjectFile(root, 'xtool.yml');
}

const server = new McpServer({
  name: 'xdev-mcp',
  version: '0.1.0',
});

server.tool(
  'xdev_open_project',
  'Open and validate an existing XDev/xtool project folder (must contain Package.swift and xtool.yml).',
  {
    path: z.string().min(1).describe('Path to the XDev project folder.'),
  },
  async ({ path: projectPath }) => {
    try {
      const root = await canonicalRoot(projectPath);
      await verifyXtoolProject(root);
      activeProjectRoot = root;
      const files = await listProjectFiles(root);
      return textResult({ ok: true, root, files });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_create_project',
  'Create a new dependency-free SwiftUI + xtool starter project in a parent directory without overwriting existing files.',
  {
    parentDir: z.string().min(1).describe('Existing parent directory where the project folder will be created.'),
    name: z.string().min(1).max(48).describe('Project name (starts with a letter, letters/numbers/underscores only).'),
  },
  async ({ parentDir, name }) => {
    try {
      const created = await createStarterProject(parentDir, name);
      activeProjectRoot = created.root;
      return textResult({ ok: true, ...created });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_list_files',
  'List safe, editable source files in the active XDev project.',
  {
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ projectRoot }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      const files = await listProjectFiles(root);
      return textResult({ ok: true, root, files });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_read_file',
  'Read a UTF-8 file inside the XDev project (confined to project root, max 2 MiB).',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path inside the project.'),
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ relativePath, projectRoot }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      const content = await readProjectFile(root, relativePath);
      return textResult({ ok: true, relativePath, content });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_create_file',
  'Create a new text file in an existing directory of the XDev project. Never overwrites existing files.',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path for the new file.'),
    content: z.string().optional().describe('Optional initial UTF-8 file content.'),
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ relativePath, content, projectRoot }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      await createProjectFile(root, relativePath, content ?? '');
      return textResult({ ok: true, relativePath });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_write_file',
  'Save updated UTF-8 content to an existing file in the XDev project.',
  {
    relativePath: z.string().min(1).describe('Slash-separated relative path of an existing file.'),
    content: z.string().describe('Full updated UTF-8 file content.'),
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ relativePath, content, projectRoot }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      await writeProjectFile(root, relativePath, content);
      return textResult({ ok: true, relativePath });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_check_setup',
  'Check WSL, Swift, darwin Swift SDK, and xtool availability without accessing credentials.',
  {
    projectRoot: z.string().optional().describe('Optional project root to target a specific WSL distribution.'),
  },
  async ({ projectRoot }) => {
    try {
      const checks = await checkSetup(projectRoot ?? activeProjectRoot ?? undefined);
      return textResult({ ok: checks.every((c) => c.ok), checks });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_check_swift',
  'Run Swift syntax-only parser (`swiftc -frontend -parse -`) on provided Swift code or a project file.',
  {
    content: z.string().optional().describe('Swift source text to check. If omitted, relativePath must be provided.'),
    relativePath: z.string().optional().describe('Project file path to read and syntax-check.'),
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ content, relativePath, projectRoot }) => {
    try {
      let source = content;
      const root = projectRoot ?? activeProjectRoot ?? undefined;
      if (source === undefined) {
        if (!relativePath) {
          throw new Error('Provide either content or relativePath.');
        }
        const resolvedRoot = await resolveProjectRoot(projectRoot);
        source = await readProjectFile(resolvedRoot, relativePath);
      }
      const result = await checkSwiftSyntax(source, root);
      return textResult(result);
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_format_swift',
  'Format Swift source code using `swift format` in WSL/Linux. Optionally writes formatted output back to relativePath.',
  {
    content: z.string().optional().describe('Swift source text to format. If omitted, relativePath must be provided.'),
    relativePath: z.string().optional().describe('Project file path to format.'),
    apply: z.boolean().optional().describe('If true and relativePath is provided, save the formatted result back to the file.'),
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
  },
  async ({ content, relativePath, apply, projectRoot }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      const source =
        content ??
        (relativePath ? await readProjectFile(root, relativePath) : undefined);
      if (source === undefined) {
        throw new Error('Provide either content or relativePath.');
      }
      const formatted = await formatSwiftSource(source, root);
      if (apply && relativePath) {
        await writeProjectFile(root, relativePath, formatted);
      }
      return textResult({ ok: true, applied: Boolean(apply && relativePath), formatted });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_build',
  'Run `xtool dev build` (build-only, no device deploy) in the active XDev project.',
  {
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
    waitMs: z.number().int().min(0).max(120_000).optional().describe('Milliseconds to wait for completion before returning status (default 15000).'),
  },
  async ({ projectRoot, waitMs }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      await verifyXtoolProject(root);
      jobs.start('build', root);
      const status = await jobs.wait(waitMs ?? 15_000);
      return textResult({ ok: status.state !== 'failed', ...status });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_run',
  'Run `xtool dev` (build, sign, install, and launch on a connected iPhone) in the active XDev project.',
  {
    projectRoot: z.string().optional().describe('Optional project root; defaults to the currently opened project.'),
    waitMs: z.number().int().min(0).max(120_000).optional().describe('Milliseconds to wait before returning current job status (default 5000).'),
  },
  async ({ projectRoot, waitMs }) => {
    try {
      const root = await resolveProjectRoot(projectRoot);
      await verifyXtoolProject(root);
      jobs.start('run', root);
      const status = await jobs.wait(waitMs ?? 5000);
      return textResult({ ok: status.state !== 'failed', ...status });
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

server.tool(
  'xdev_job_status',
  'Get the status and sanitized log tail of the active or most recent xtool build/run job.',
  {
    waitMs: z.number().int().min(0).max(60_000).optional().describe('Optional milliseconds to wait if a job is currently running.'),
  },
  async ({ waitMs }) => {
    const status = waitMs ? await jobs.wait(waitMs) : jobs.getStatus();
    return textResult({ ok: status.state !== 'failed', ...status });
  },
);

server.tool(
  'xdev_cancel_job',
  'Cancel the currently running xtool build/run job.',
  {},
  async () => {
    const status = await jobs.cancel();
    return textResult({ ok: true, ...status });
  },
);

server.tool(
  'xdev_device_status',
  'Check whether external `pymobiledevice3` is available for device inspection and screenshots.',
  {},
  async () => {
    const result = await checkDeviceTool();
    return textResult(result);
  },
);

server.tool(
  'xdev_screenshot',
  'Capture a PNG screenshot from a USB-connected iPhone using an existing `pymobiledevice3` installation.',
  {
    outputPath: z.string().min(1).describe('Destination PNG file path on the local filesystem.'),
  },
  async ({ outputPath }) => {
    try {
      const resolved = path.resolve(outputPath);
      const result = await captureDeviceScreenshot(resolved);
      return textResult(result, !result.ok);
    } catch (err) {
      return textResult({ ok: false, error: errorMessage(err) }, true);
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`xdev-mcp fatal error: ${errorMessage(err)}\n`);
  process.exit(1);
});
