/**
 * Convert ephemeral xtool output into a finite list of fixed messages.
 * Raw process output is never forwarded to an output channel, storage or UI.
 * These are activity hints, not proof of device state.
 */
export const activityMessages = {
  build: "xtool mentioned a build operation.",
  signing: "xtool mentioned a signing operation.",
  installing: "xtool mentioned an installation operation.",
  device: "xtool mentioned device connectivity.",
  error: "xtool reported an error. For detailed diagnostics, inspect your private terminal.",
} as const;

export type Activity = keyof typeof activityMessages;

export function classifyOutput(chunk: string): Activity[] {
  const result = new Set<Activity>();
  for (const line of chunk.split(/\r?\n/)) {
    // Never preserve content, even after matching. Skip credential-related lines entirely.
    if (/\b(?:apple\s*id|password|passphrase|token|secret|credential|2fa|one.time|verification\s+code|authorization)\b/i.test(line)) continue;
    if (/\b(?:build(?:ing)?|compil(?:e|ing|ation))\b/i.test(line)) result.add("build");
    if (/\b(?:sign(?:ing)?|provisioning)\b/i.test(line)) result.add("signing");
    if (/\b(?:install(?:ing|ation)?)\b/i.test(line)) result.add("installing");
    if (/\b(?:device|iphone|usb)\b/i.test(line)) result.add("device");
    if (/\b(?:error|failed|failure)\b/i.test(line)) result.add("error");
  }
  return [...result];
}
