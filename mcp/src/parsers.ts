export interface SwiftDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface WslTarget {
  distribution: string | null;
  directory: string;
}

const FIXED_DIAGNOSTIC_PREFIXES = [
  'expected expression',
  'expected declaration',
  'expected identifier',
  'expected type',
  'expected pattern',
  'unterminated string literal',
  'consecutive statements on a line must be separated by',
  "extraneous '}' at top level",
  "expected '}'",
  "expected ')'",
  "expected ']'",
  "expected '{'",
] as const;

/**
 * Parse `swiftc -frontend -parse -` stderr into categorized diagnostics without echoing source literals.
 */
export function parseSwiftDiagnostics(text: string): SwiftDiagnostic[] {
  const results: SwiftDiagnostic[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (results.length >= 100) break;
    let rest: string | null = null;
    if (line.startsWith('<stdin>:')) {
      rest = line.slice('<stdin>:'.length);
    } else if (line.startsWith('-:')) {
      rest = line.slice('-:'.length);
    }
    if (rest === null) continue;

    const firstColon = rest.indexOf(':');
    if (firstColon === -1) continue;
    const secondColon = rest.indexOf(':', firstColon + 1);
    if (secondColon === -1) continue;
    const thirdColon = rest.indexOf(':', secondColon + 1);
    if (thirdColon === -1) continue;

    const lineNum = Number.parseInt(rest.slice(0, firstColon), 10);
    const colNum = Number.parseInt(rest.slice(firstColon + 1, secondColon), 10);
    if (!Number.isFinite(lineNum) || !Number.isFinite(colNum)) continue;

    const severity = rest.slice(secondColon + 1, thirdColon).trim();
    if (severity !== 'error' && severity !== 'warning') continue;

    const detail = rest.slice(thirdColon + 1).trim();
    const matched = FIXED_DIAGNOSTIC_PREFIXES.find((prefix) => detail.startsWith(prefix));
    const message =
      matched ??
      (severity === 'error'
        ? 'Swift parser reported a syntax error here.'
        : 'Swift parser reported a warning here.');

    results.push({
      line: Math.max(1, lineNum),
      column: Math.max(1, colNum),
      severity,
      message,
    });
  }
  return results;
}

/**
 * Return true only if `swift sdk list` output contains the documented `darwin` SDK identifier.
 */
export function containsDarwinSdk(text: string): boolean {
  if (Buffer.byteLength(text, 'utf8') > 4096) return false;
  return text.split(/\r?\n/).some((line) => line.trim() === 'darwin');
}

/**
 * Translate a Windows drive path or WSL UNC share path into a WSL target.
 */
export function parseWslTarget(projectPath: string): WslTarget {
  if (/[\x00-\x1f\x7f]/.test(projectPath)) {
    throw new Error('Unsupported project path.');
  }

  let repaired = projectPath;
  if (repaired.startsWith('\\\\?\\UNC\\')) {
    repaired = `\\\\${repaired.slice('\\\\?\\UNC\\'.length)}`;
  } else if (repaired.startsWith('\\\\?\\')) {
    repaired = repaired.slice('\\\\?\\'.length);
  }

  const lower = repaired.toLowerCase();
  for (const prefix of ['\\\\wsl.localhost\\', '\\\\wsl$\\']) {
    if (lower.startsWith(prefix)) {
      const rest = repaired.slice(prefix.length);
      const sepIndex = rest.indexOf('\\');
      const distro = sepIndex === -1 ? rest : rest.slice(0, sepIndex);
      const subPath = sepIndex === -1 ? '' : rest.slice(sepIndex + 1);
      if (!distro || distro.startsWith('-') || distro.includes('/') || distro.includes(':')) {
        throw new Error('Unsupported WSL distribution name.');
      }
      const directory = `/${subPath.replace(/\\/g, '/')}`;
      return { distribution: distro, directory };
    }
  }

  if (/^[a-zA-Z]:[\\/]/.test(repaired)) {
    return { distribution: null, directory: repaired };
  }

  throw new Error('Choose a Windows drive folder or a WSL project folder.');
}

/**
 * Redact potential emails, tokens, or long hex identifiers from tool log output.
 */
export function sanitizeLogLine(line: string): string {
  return line
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/\b[0-9a-fA-F]{24,}\b/g, '[redacted-id]')
    .replace(/(token|password|secret|appleid|2fa)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    .slice(0, 500);
}
