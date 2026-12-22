import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, loadPreferences, savePreferences, validNickname, PREFERENCES_KEY } from '../src/preferences.ts';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('missing preferences return defaults without a storage error', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadPreferences(storage), {preferences: defaultPreferences(), error: null});
});

test('local profile and editor/extension preferences survive reload', () => {
  const storage = memoryStorage();
  const prefs = { nickname: 'Local Dev', fontSize: 20, wordWrap: true, minimap: true, theme: 'vs', enabledExtensions: ['column-ruler', 'swift-language-snippets'] };
  assert.equal(savePreferences(prefs, storage), null);
  assert.deepEqual(loadPreferences(storage), {preferences: prefs, error: null});
  assert.equal(savePreferences(defaultPreferences(), storage), null);
  assert.deepEqual(loadPreferences(storage).preferences, defaultPreferences());
});

test('invalid storage content falls back safely, without exposing its contents', () => {
  const storage = memoryStorage();
  for (const raw of ['<malformed>', '{}', JSON.stringify({...defaultPreferences(), fontSize: 99}), JSON.stringify({...defaultPreferences(), enabledExtensions: ['unknown-extension']}), JSON.stringify({...defaultPreferences(), nickname: 'user@example.test'})]) {
    storage.setItem(PREFERENCES_KEY, raw);
    const result = loadPreferences(storage);
    assert.deepEqual(result.preferences, defaultPreferences());
    assert.equal(result.error, 'Saved preferences are invalid. Defaults are loaded; save a setting to replace them.');
  }
});

test('preferences reject extra keys, unknown/duplicate extensions and invalid fields', () => {
  const storage = memoryStorage();
  for (const prefs of [ {...defaultPreferences(), unrelated: 'extra'}, {...defaultPreferences(), enabledExtensions: ['other']}, {...defaultPreferences(), enabledExtensions: ['column-ruler', 'column-ruler']}, {...defaultPreferences(), theme: 'unknown'}, {...defaultPreferences(), fontSize: 14.5} ]) {
    assert.ok(savePreferences(prefs, storage));
    assert.equal(storage.getItem(PREFERENCES_KEY), null);
  }
});

test('local storage denials are recoverable', () => {
  const storage = { getItem() { throw new Error('test denied'); }, setItem() { throw new Error('test denied'); } };
  assert.deepEqual(loadPreferences(storage).preferences, defaultPreferences());
  assert.match(loadPreferences(storage).error, /unavailable/);
  assert.match(savePreferences(defaultPreferences(), storage), /session only/);
});

test('display nickname accepts Unicode, not emails or control characters', () => {
  for (const alias of ['', 'Dev 123', 'Équipe_7', 'Local-dev']) assert.ok(validNickname(alias));
  for (const alias of ['name@example.test', 'line\nbreak', 'a'.repeat(33)]) assert.equal(validNickname(alias), false);
});
