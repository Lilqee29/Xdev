import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extensionCatalog, defaultExtensionIds, sanitizeExtensionIds, setExtensionEnabled, extensionEditorOptions, swiftSnippets, filterExtensions } from '../src/extensions.mjs';

test('extensions are bundled and unique; unknown and duplicate selections are removed', () => {
  assert.equal(new Set(extensionCatalog.map(item => item.id)).size, extensionCatalog.length);
  assert.deepEqual(sanitizeExtensionIds([...defaultExtensionIds, ...defaultExtensionIds, 'unknown', 123]), [...defaultExtensionIds]);
  assert.deepEqual(sanitizeExtensionIds(null), []);
  assert.deepEqual(setExtensionEnabled([], 'unknown', true), []);
});
test('enabling and disabling each extension preserves all other choices', () => {
  let enabled = [];
  for (const item of extensionCatalog) enabled = setExtensionEnabled(enabled, item.id, true);
  assert.equal(enabled.length, extensionCatalog.length);
  for (const item of extensionCatalog) {
    assert.deepEqual(setExtensionEnabled(enabled, item.id, true), enabled);
    assert.deepEqual(setExtensionEnabled(enabled, item.id, false), enabled.filter(id => id !== item.id));
  }
});
test('editor tools change real Monaco options and revert when disabled', () => {
  const baseline = extensionEditorOptions([]);
  const active = extensionEditorOptions(extensionCatalog.map(item => item.id));
  assert.equal(baseline.renderWhitespace, 'selection');
  assert.equal(active.renderWhitespace, 'all');
  assert.equal(baseline.guides.bracketPairs, false);
  assert.equal(active.guides.bracketPairs, true);
  assert.deepEqual(baseline.rulers, []);
  assert.deepEqual(active.rulers, [100]);
  assert.equal(baseline.renderLineHighlight, 'gutter');
  assert.equal(active.renderLineHighlight, 'all');
  assert.ok(!('minimap' in active));
  assert.ok(!('wordWrap' in active));
});
test('snippet packs are independent and include real Swift snippet placeholders', () => {
  assert.deepEqual(swiftSnippets([]), []);
  const ui = swiftSnippets(['swiftui-snippets']);
  const language = swiftSnippets(['swift-language-snippets']);
  assert.ok(ui.length >= 5 && language.length >= 4);
  assert.ok(ui.every(item => item.label.startsWith('sui') && item.body.includes('$')));
  assert.ok(language.every(item => item.label.startsWith('sw') && item.body.includes('$')));
  const all = swiftSnippets(['swiftui-snippets', 'swift-language-snippets']);
  assert.equal(new Set(all.map(item => item.label)).size, ui.length + language.length);
});
test('catalog search and enabled-only filters match user selections', () => {
  assert.equal(filterExtensions('  SWIFTUI ', [], false)[0]?.id, 'swiftui-snippets');
  assert.deepEqual(filterExtensions('', ['cursor-focus'], true).map(item => item.id), ['cursor-focus']);
  assert.deepEqual(filterExtensions('ruler', ['cursor-focus'], true), []);
  assert.deepEqual(filterExtensions('unavailable-extension', []), []);
});
