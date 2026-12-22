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
    .replace(/\b[0-9a-fA-F]{8}-[0-9a-fA-F]{16}\b/g, '[redacted-udid]')
    .replace(/\b[0-9a-fA-F]{24,}\b/g, '[redacted-id]')
    .replace(/(token|password|secret|appleid|2fa)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    .slice(0, 500);
}

export interface UsbipdDevice {
  busId: string;
  vidPid: string;
  name: string;
  state: 'Not shared' | 'Shared' | 'Attached';
  isApple: boolean;
}

/**
 * Parse `usbipd list` output into structured device entries.
 */
export function parseUsbipdList(output: string): UsbipdDevice[] {
  const devices: UsbipdDevice[] = [];
  for (const line of output.split(/\r?\n/)) {
    if (line.trim().startsWith("Persisted:")) break;
    const match = line.match(
      /^\s*(\d+-\d+)\s+([0-9a-fA-F]{4}:[0-9a-fA-F]{4})\s+(.+?)\s+(Not shared|Shared(?: \(forced\))?|Attached)\s*$/,
    );
    if (!match) continue;
    const busId = match[1]!;
    const vidPid = match[2]!.toLowerCase();
    const name = match[3]!.trim();
    const state = (match[4] === 'Shared (forced)' ? 'Shared' : match[4]) as UsbipdDevice['state'];
    const isApple = vidPid.startsWith('05ac:') || /iphone|ipad|apple/i.test(name);
    devices.push({ busId, vidPid, name, state, isApple });
  }
  return devices;
}

export interface BuildDiagnostic {
  file?: string;
  line?: number;
  column?: number;
  severity: 'error' | 'warning';
  message: string;
  hint?: string;
}

/**
 * Extract actionable Swift / xtool build diagnostics from sanitized build log lines.
 */
export function parseBuildDiagnostics(lines: string[]): BuildDiagnostic[] {
  const diagnostics: BuildDiagnostic[] = [];
  for (const raw of lines) {
    if (diagnostics.length >= 50) break;
    const line = sanitizeLogLine(raw);

    const swiftMatch = line.match(/^(.+?):(\d+):(\d+):\s*(error|warning):\s*(.+)$/);
    if (swiftMatch) {
      const [, file, l, c, sev, msg] = swiftMatch;
      diagnostics.push({
        file: file?.trim(),
        line: Number.parseInt(l ?? '1', 10),
        column: Number.parseInt(c ?? '1', 10),
        severity: sev === 'warning' ? 'warning' : 'error',
        message: msg?.trim() ?? 'Build error.',
        hint: sev === 'error' ? 'Run xdev_check_swift or inspect the referenced file and line.' : undefined,
      });
      continue;
    }

    const lower = line.toLowerCase();
    if (/^\s*\[provisioning\]\s*\d+(?:\.\d+)?%\s*$/i.test(line)) continue;
    if (lower.includes('muxerror') || lower.includes('optimeout')) {
      diagnostics.push({ severity: 'error', message: line, hint: 'Check USB ownership, device listing and mux health. A driver or service being present is not proof of device access.' });
    } else if (lower.includes('no device') || lower.includes('unable to find a destination') || lower.includes('trust')) {
      diagnostics.push({
        severity: 'error',
        message: line,
        hint: 'No iPhone ready. Plug it in via USB, unlock it, enable Developer Mode, and tap Trust.',
      });
    } else if (lower.includes('code signing') || lower.includes('provisioning') || lower.includes('certificate')) {
      diagnostics.push({
        severity: 'error',
        message: line,
        hint: 'Signing failed. Verify your xtool signing configuration outside XDev.',
      });
    } else if (lower.startsWith('error:')) {
      diagnostics.push({
        severity: 'error',
        message: line.slice('error:'.length).trim(),
      });
    }
  }
  return diagnostics;
}

export interface ConnectedDeviceSummary {
  connectionType: string;
  productType?: string;
  productVersion?: string;
}

/**
 * Parse `pymobiledevice3 usbmux list --no-color` JSON output into redacted device summaries.
 * Never retains UDIDs, serial numbers, or device names.
 */
export function parseConnectedDevices(output: string): ConnectedDeviceSummary[] {
  const trimmed = output.trim();
  if (!trimmed) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return [];
    const devices: ConnectedDeviceSummary[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const connectionType =
        typeof rec.ConnectionType === 'string'
          ? rec.ConnectionType
          : typeof rec.connection_type === 'string'
            ? rec.connection_type
            : 'Unknown';
      const productType =
        typeof rec.ProductType === 'string' ? rec.ProductType : undefined;
      const productVersion =
        typeof rec.ProductVersion === 'string' ? rec.ProductVersion : undefined;
      devices.push({ connectionType, productType, productVersion });
    }
    return devices;
  } catch {
    return [];
  }
}
