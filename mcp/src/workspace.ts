import fs from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import path from 'node:path';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ENTRIES = 10_000;

/**
 * Tracks explicitly approved project root directories for this MCP session.
 */
export class ApprovedProjectRegistry {
  private readonly roots = new Set<string>();
  private activeRoot: string | null = null;

  async loadFromEnv(): Promise<void> {
    const raw = process.env.XDEV_MCP_APPROVED_ROOTS;
    if (!raw) return;
    for (const entry of raw.split(path.delimiter).map((s) => s.trim()).filter(Boolean)) {
      try {
        const resolved = await canonicalRoot(entry);
        this.roots.add(resolved);
      } catch {
        // Ignore invalid env entries rather than crashing startup.
      }
    }
  }

  approve(canonicalProjectRoot: string): void {
    this.roots.add(canonicalProjectRoot);
    this.activeRoot = canonicalProjectRoot;
  }

  isApproved(canonicalProjectRoot: string): boolean {
    return this.roots.has(canonicalProjectRoot);
  }

  getActive(): string | null {
    return this.activeRoot;
  }

  listApproved(): string[] {
    return [...this.roots];
  }

  async resolveApproved(explicitRoot?: string): Promise<string> {
    const target = explicitRoot ?? this.activeRoot;
    if (!target) {
      throw new Error('No active XDev project. Call xdev_open_project or xdev_create_project first.');
    }
    const resolved = await canonicalRoot(target);
    if (!this.roots.has(resolved)) {
      throw new Error(
        'Project folder is not approved. Call xdev_open_project or xdev_create_project on it first.',
      );
    }
    return resolved;
  }
}

/**
 * Confine a screenshot destination path to an approved directory and require `.png`.
 */
export async function confineScreenshotPath(
  requestedPath: string,
  approvedBaseDir: string,
): Promise<string> {
  if (!requestedPath || /[\x00-\x1f\x7f]/.test(requestedPath)) {
    throw new Error('Invalid screenshot path.');
  }
  await fs.mkdir(approvedBaseDir, { recursive: true });
  const baseReal = await fs.realpath(approvedBaseDir);

  const candidate = path.isAbsolute(requestedPath)
    ? path.resolve(requestedPath)
    : path.resolve(baseReal, requestedPath);

  if (path.extname(candidate).toLowerCase() !== '.png') {
    throw new Error('Screenshot destination must end with .png.');
  }

  const rel = path.relative(baseReal, candidate);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Screenshot destination must be inside the approved directory: ${baseReal}`);
  }

  const parentDir = path.dirname(candidate);
  await fs.mkdir(parentDir, { recursive: true });
  const parentReal = await fs.realpath(parentDir);
  const parentRel = path.relative(baseReal, parentReal);
  if (parentRel.startsWith('..') || path.isAbsolute(parentRel)) {
    throw new Error('Screenshot parent directory escapes the approved directory.');
  }

  try {
    const stat = await fs.lstat(candidate);
    if (stat.isSymbolicLink()) {
      throw new Error('Screenshot destination cannot be a symlink.');
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }

  return path.join(parentReal, path.basename(candidate));
}

const RESERVED_WINDOWS_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

const SKIPPED_DIRS = new Set([
  'xtool', 'node_modules', 'build', 'dist', 'target', 'credentials', 'secrets',
]);

const ALLOWED_EXTENSIONS = new Set([
  'swift', 'md', 'txt', 'yml', 'yaml', 'plist', 'strings', 'entitlements',
  'storyboard', 'xib', 'json', 'js', 'jsx', 'ts', 'tsx', 'html', 'css',
  'rs', 'toml', 'py', 'sh', 'ps1', 'c', 'h', 'cpp', 'hpp', 'cs', 'java', 'go', 'sql', 'xml', 'kt', 'vue', 'scss', 'bat', 'rb', 'php',
]);

/**
 * Validate a single path segment against traversal, reserved names, and secret patterns.
 */
export function isSafeComponent(name: string): boolean {
  if (!name || name.startsWith('.') || name.includes('\\') || name.includes(':')) {
    return false;
  }
  if (/[\x00-\x1f\x7f]/.test(name) || name.endsWith('.') || name.endsWith(' ')) {
    return false;
  }
  const lower = name.toLowerCase();
  const device = lower.split('.')[0] ?? '';
  if (RESERVED_WINDOWS_NAMES.has(device) || SKIPPED_DIRS.has(lower)) {
    return false;
  }
  if (
    lower.includes('password') ||
    lower.includes('credential') ||
    lower.includes('secret') ||
    lower.includes('token') ||
    lower.includes('keychain')
  ) {
    return false;
  }
  return true;
}

/**
 * Return true if the filename is an allowed text/source file in an XDev project.
 */
export function isEditableFile(name: string): boolean {
  if (!isSafeComponent(name)) return false;
  if (['Package.resolved','Dockerfile','Makefile','CMakeLists.txt'].includes(name)) return true;
  const ext = path.extname(name).slice(1).toLowerCase();
  return ext.length > 0 && ALLOWED_EXTENSIONS.has(ext);
}

/**
 * Validate a new XDev SwiftPM project name (matches XDev `project_create.rs`).
 */
export function isValidProjectName(name: string): boolean {
  if (!name || name.length > 48) return false;
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return false;
  return !RESERVED_WINDOWS_NAMES.has(name.toLowerCase());
}

/**
 * Resolve and verify an existing directory path.
 */
export async function canonicalRoot(dirPath: string): Promise<string> {
  let resolved: string;
  try {
    resolved = await fs.realpath(dirPath);
  } catch {
    throw new Error('Cannot open the selected folder.');
  }
  const stat = await fs.stat(resolved);
  if (!stat.isDirectory()) {
    throw new Error('Select a project folder.');
  }
  return resolved;
}

function isInsideRoot(root: string, candidate: string): boolean {
  const rel = path.relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

async function resolveConfinedExistingFile(root: string, relative: string): Promise<string> {
  const parts = relative.split('/');
  if (parts.length > 25 || !parts.every(isSafeComponent) || !isEditableFile(parts[parts.length - 1] ?? '')) {
    throw new Error('This path is not a supported project file.');
  }

  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]!);
    let meta;
    try {
      meta = await fs.lstat(current);
    } catch {
      throw new Error('Project file is missing or inaccessible.');
    }
    if (meta.isSymbolicLink()) {
      throw new Error('Linked paths cannot be opened in XDev.');
    }
    if (i + 1 < parts.length && !meta.isDirectory()) {
      throw new Error('Linked paths cannot be opened in XDev.');
    }
    if (i + 1 === parts.length) {
      if (!meta.isFile() || meta.size > MAX_FILE_BYTES) {
        throw new Error('Only regular text files up to 2 MiB are supported.');
      }
    }
  }

  const resolved = await fs.realpath(current);
  if (!isInsideRoot(root, resolved)) {
    throw new Error('File is outside the project.');
  }
  return resolved;
}

/**
 * List all safe, editable files under a project root (relative slash-separated paths).
 */
export async function listProjectFiles(root: string): Promise<string[]> {
  const results: string[] = [];
  let visited = 0;
  const stack: Array<{ dir: string; prefix: string; depth: number }> = [
    { dir: root, prefix: '', depth: 0 },
  ];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current.depth >= 20 || visited >= MAX_ENTRIES) continue;

    let entries;
    try {
      entries = await fs.readdir(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      visited += 1;
      if (visited > MAX_ENTRIES) break;
      if (!isSafeComponent(entry.name)) continue;

      const full = path.join(current.dir, entry.name);
      const relative = current.prefix ? `${current.prefix}/${entry.name}` : entry.name;
      let meta;
      try {
        meta = await fs.lstat(full);
      } catch {
        continue;
      }
      if (meta.isSymbolicLink()) continue;

      if (meta.isDirectory()) {
        stack.push({ dir: full, prefix: relative, depth: current.depth + 1 });
      } else if (meta.isFile() && meta.size <= MAX_FILE_BYTES && isEditableFile(entry.name)) {
        results.push(relative);
      }
    }
  }

  results.sort();
  return results;
}

/**
 * Read a UTF-8 project file confined to `root`.
 */
export async function readProjectFile(root: string, relative: string): Promise<string> {
  const resolved = await resolveConfinedExistingFile(root, relative);
  const buffer = await fs.readFile(resolved);
  if (buffer.byteLength > MAX_FILE_BYTES) {
    throw new Error('File exceeds 2 MiB.');
  }
  return buffer.toString('utf8');
}

/**
 * Save updated UTF-8 content to an existing project file confined to `root`.
 */
export async function writeProjectFile(root: string, relative: string, content: string): Promise<void> {
  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
    throw new Error('File exceeds 2 MiB.');
  }
  const resolved = await resolveConfinedExistingFile(root, relative);
  const handle = await fs.open(resolved, 'r+');
  try {
    const rechecked = await resolveConfinedExistingFile(root, relative);
    if (rechecked !== resolved) {
      throw new Error('Project file changed while opening it.');
    }
    const bytes = Buffer.from(content, 'utf8');
    await handle.truncate(0);
    await handle.write(bytes, 0, bytes.byteLength, 0);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * Create a new text file in an existing non-linked directory of `root`. Never overwrites.
 */
export async function createProjectFile(root: string, relative: string, content = ''): Promise<void> {
  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
    throw new Error('File exceeds 2 MiB.');
  }
  const parts = relative.split('/');
  if (parts.length > 25 || !parts.every(isSafeComponent) || !isEditableFile(parts[parts.length - 1] ?? '')) {
    throw new Error('Choose a supported relative source filename.');
  }

  let parent = root;
  for (let i = 0; i < parts.length - 1; i++) {
    parent = path.join(parent, parts[i]!);
    let meta;
    try {
      meta = await fs.lstat(parent);
    } catch {
      throw new Error('Parent folder does not exist.');
    }
    if (meta.isSymbolicLink() || !meta.isDirectory()) {
      throw new Error('Parent folder is invalid or linked.');
    }
  }

  const resolvedParent = await fs.realpath(parent);
  if (!isInsideRoot(root, resolvedParent)) {
    throw new Error('Target folder is outside the project.');
  }

  const target = path.join(resolvedParent, parts[parts.length - 1]!);
  const handle = await fs.open(
    target,
    fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL,
    0o644,
  );
  try {
    if (content.length > 0) {
      await handle.writeFile(content, 'utf8');
    }
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * Scaffold a new dependency-free SwiftUI + xtool starter project without overwriting existing directories.
 */
export async function createStarterProject(
  parentDir: string,
  name: string,
): Promise<{ root: string; files: string[] }> {
  if (!isValidProjectName(name)) {
    throw new Error(
      'Use a project name beginning with a letter, followed by letters, numbers or underscores (max 48).',
    );
  }
  const parent = await canonicalRoot(parentDir);
  const projectRoot = path.join(parent, name);

  try {
    await fs.mkdir(projectRoot, { recursive: false });
  } catch {
    throw new Error('Cannot create project folder. Choose a new name and writable location.');
  }

  const sourcesDir = path.join(projectRoot, 'Sources', name);
  await fs.mkdir(path.join(projectRoot, 'Sources'), { recursive: false });
  await fs.mkdir(sourcesDir, { recursive: false });

  const packageSwift = [
    '// swift-tools-version: 6.0',
    'import PackageDescription',
    '',
    'let package = Package(',
    `    name: "${name}",`,
    '    platforms: [.iOS(.v17)],',
    `    products: [.library(name: "${name}", targets: ["${name}"])],`,
    `    targets: [.target(name: "${name}")]`,
    ')',
    '',
  ].join('\n');

  const xtoolYml = `version: 1\nbundleID: com.example.${name}\n`;

  const appSwift = [
    'import SwiftUI',
    '',
    '@main',
    `struct ${name}App: App {`,
    '    var body: some Scene {',
    '        WindowGroup {',
    '            ContentView()',
    '        }',
    '    }',
    '}',
    '',
  ].join('\n');

  const contentViewSwift = [
    'import SwiftUI',
    '',
    'struct ContentView: View {',
    '    var body: some View {',
    '        VStack(spacing: 16) {',
    '            Image(systemName: "sparkles")',
    '                .font(.largeTitle)',
    '            Text("Hello from XDev")',
    '                .font(.title2)',
    '        }',
    '        .padding()',
    '    }',
    '}',
    '',
  ].join('\n');

  const starterFiles: Array<[string, string]> = [
    ['Package.swift', packageSwift],
    ['xtool.yml', xtoolYml],
    [`Sources/${name}/${name}App.swift`, appSwift],
    [`Sources/${name}/ContentView.swift`, contentViewSwift],
  ];

  for (const [rel, body] of starterFiles) {
    await createProjectFile(projectRoot, rel, body);
  }

  return {
    root: projectRoot,
    files: await listProjectFiles(projectRoot),
  };
}
