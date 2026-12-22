import { defaultExtensionIds, sanitizeExtensionIds } from './extensions.mjs';

/** Local editor preferences only. Never put signing identities or credentials here. */
export type EditorTheme = 'xdev' | 'vs' | 'hc-black';
export type Preferences = {
  nickname: string;
  fontSize: number;
  wordWrap: boolean;
  minimap: boolean;
  theme: EditorTheme;
  enabledExtensions: string[];
};

export const PREFERENCES_KEY = 'xdev.preferences.v1';
export const defaultPreferences = (): Preferences => ({
  nickname: '', fontSize: 14, wordWrap: false, minimap: false, theme: 'xdev', enabledExtensions: [...defaultExtensionIds],
});

/** An optional, short display alias, not an account identifier or email address. */
export function validNickname(value: string): boolean {
  return value.length <= 32 && /^[\p{L}\p{M}\p{N} _.\-]*$/u.test(value);
}

const validExtensionIds = (ids: unknown): ids is string[] => Array.isArray(ids) &&
  sanitizeExtensionIds(ids).length === ids.length;

function parsePreferences(value: unknown): Preferences | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const p = value as Record<string, unknown>;
  // Use a strict shape and explicitly return only permitted keys. A caller cannot
  // accidentally add a credential, device identity or path to this storage schema.
  const keys = Object.keys(defaultPreferences());
  if (Object.keys(p).length !== keys.length || !keys.every(key => Object.hasOwn(p, key))) return null;
  if (typeof p.nickname !== 'string' || !validNickname(p.nickname.trim()) ||
      typeof p.fontSize !== 'number' || !Number.isInteger(p.fontSize) || p.fontSize < 10 || p.fontSize > 24 ||
      typeof p.wordWrap !== 'boolean' || typeof p.minimap !== 'boolean' ||
      (p.theme !== 'xdev' && p.theme !== 'vs' && p.theme !== 'hc-black') || !validExtensionIds(p.enabledExtensions)) return null;
  return { nickname: p.nickname.trim(), fontSize: p.fontSize, wordWrap: p.wordWrap,
    minimap: p.minimap, theme: p.theme, enabledExtensions: [...p.enabledExtensions] };
}

export type PreferenceLoadResult = { preferences: Preferences; error: string | null };

export function loadPreferences(storage?: Pick<Storage, 'getItem'>): PreferenceLoadResult {
  let raw: string | null;
  try { raw = (storage ?? window.localStorage).getItem(PREFERENCES_KEY); }
  catch { return { preferences: defaultPreferences(), error: 'Local preferences are unavailable. Changes may not survive a restart.' }; }
  if (raw === null) return { preferences: defaultPreferences(), error: null };
  try {
    // Avoid parsing unbounded or unrelated data if another process touched this file.
    if (raw.length <= 4096) {
      const preferences = parsePreferences(JSON.parse(raw));
      if (preferences) return { preferences, error: null };
    }
  } catch { /* Corrupt storage falls back to safe defaults without inspecting/logging content. */ }
  return { preferences: defaultPreferences(), error: 'Saved preferences are invalid. Defaults are loaded; save a setting to replace them.' };
}

/** Returns a safe, displayable failure message or null on success. */
export function savePreferences(preferences: Preferences, storage?: Pick<Storage, 'setItem'>): string | null {
  const clean = parsePreferences(preferences);
  if (!clean) return 'This preference could not be saved because a setting is invalid.';
  try { (storage ?? window.localStorage).setItem(PREFERENCES_KEY, JSON.stringify(clean)); }
  catch { return 'Could not save preferences on this device. Changes apply for this session only.'; }
  return null;
}
