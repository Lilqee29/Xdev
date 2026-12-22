import type { Buffer } from './workspaceTools';

export type DiskChange = { path: string; disk: string | null };
export function compareDisk(path: string, buffer: Buffer, disk: string | null): DiskChange | null {
  return disk === buffer.saved ? null : { path, disk };
}
// Acknowledge the reviewed disk version; never silently discard the local buffer.
export function resolveDisk(buffer: Buffer, change: DiskChange, choice: 'disk' | 'editor'): Buffer | null {
  if (change.disk === null) return null;
  return { source: choice === 'disk' ? change.disk : buffer.source, saved: change.disk };
}
