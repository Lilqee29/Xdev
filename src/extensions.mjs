// The catalog is shipped with XDev, not downloaded or evaluated at runtime.
export const extensionCatalog = Object.freeze([
  { id: 'swiftui-snippets', name: 'SwiftUI snippets', category: 'Code snippets', description: 'Insert reusable views, stacks, buttons, state and text into Swift files.', detail: 'Type sui in a Swift file and open suggestions (Ctrl+Space).', icon: 'layout' },
  { id: 'swift-language-snippets', name: 'Swift essentials', category: 'Code snippets', description: 'Kick-start functions, structures, guard statements and async tasks.', detail: 'Type sw in a Swift file and open suggestions (Ctrl+Space).', icon: 'code' },
  { id: 'whitespace', name: 'Whitespace inspector', category: 'Editor tools', description: 'Show spaces and tabs as visible markers throughout the editor.', detail: 'Helps inspect indentation and unexpected spaces without modifying files.', icon: 'space' },
  { id: 'bracket-guides', name: 'Bracket guides', category: 'Editor tools', description: 'Highlight paired brackets and draw matching nesting guides.', detail: 'Follow a nested expression, function body or SwiftUI layout.', icon: 'brackets' },
  { id: 'column-ruler', name: 'Column ruler', category: 'Editor tools', description: 'Show a vertical guide at column 100 to keep lines a readable length.', detail: 'Visual guide only; does not format or rewrite code.', icon: 'ruler' },
  { id: 'cursor-focus', name: 'Cursor focus', category: 'Editor tools', description: 'Highlight the entire line under your cursor, including its gutter.', detail: 'Makes the current editing position easier to spot.', icon: 'crosshair' },
].map(item => Object.freeze(item)));

export const defaultExtensionIds = Object.freeze(['swiftui-snippets']);
const known = new Set(extensionCatalog.map(item => item.id));

// Unknown IDs (including old, imported, or malformed settings) are ignored.
export function sanitizeExtensionIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === 'string' && known.has(id)))];
}

export function setExtensionEnabled(value, id, enabled) {
  const ids = sanitizeExtensionIds(value);
  if (!known.has(id)) return ids;
  return enabled ? [...new Set([...ids, id])] : ids.filter(existing => existing !== id);
}

export function extensionEditorOptions(value) {
  const ids = new Set(sanitizeExtensionIds(value));
  return {
    renderWhitespace: ids.has('whitespace') ? 'all' : 'selection',
    guides: { bracketPairs: ids.has('bracket-guides'), indentation: true },
    bracketPairColorization: { enabled: ids.has('bracket-guides') },
    rulers: ids.has('column-ruler') ? [100] : [],
    renderLineHighlight: ids.has('cursor-focus') ? 'all' : 'gutter',
  };
}

const snippets = Object.freeze([
  { pack: 'swiftui-snippets', label: 'suiview', description: 'SwiftUI view', body: 'struct ${1:ContentView}: View {\n\tvar body: some View {\n\t\t${0:Text("Hello")}\n\t}\n}' },
  { pack: 'swiftui-snippets', label: 'suivstack', description: 'Vertical stack', body: 'VStack(spacing: ${1:16}) {\n\t${0:Text("Hello")}\n}' },
  { pack: 'swiftui-snippets', label: 'suihstack', description: 'Horizontal stack', body: 'HStack(spacing: ${1:12}) {\n\t${0:Text("Hello")}\n}' },
  { pack: 'swiftui-snippets', label: 'suibutton', description: 'Button with action', body: 'Button("${1:Tap me}") {\n\t$0\n}' },
  { pack: 'swiftui-snippets', label: 'suistate', description: 'Local state property', body: '@State private var ${1:isPresented} = ${0:false}' },
  { pack: 'swiftui-snippets', label: 'suitext', description: 'Styled text', body: 'Text("${1:Hello}")\n\t.font(.${0:headline})' },
  { pack: 'swift-language-snippets', label: 'swfunc', description: 'Swift function', body: 'func ${1:name}(${2}) {\n\t$0\n}' },
  { pack: 'swift-language-snippets', label: 'swstruct', description: 'Swift structure', body: 'struct ${1:Name} {\n\t$0\n}' },
  { pack: 'swift-language-snippets', label: 'swguard', description: 'Guard with early return', body: 'guard ${1:condition} else {\n\treturn\n}\n$0' },
  { pack: 'swift-language-snippets', label: 'swtask', description: 'Async task', body: 'Task {\n\t$0\n}' },
].map(item => Object.freeze(item)));

export function swiftSnippets(value) {
  const ids = new Set(sanitizeExtensionIds(value));
  return snippets.filter(snippet => ids.has(snippet.pack));
}

export function filterExtensions(query, enabled, activeOnly = false) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const active = new Set(sanitizeExtensionIds(enabled));
  return extensionCatalog.filter(item => (!activeOnly || active.has(item.id)) &&
    [item.name, item.id, item.category, item.description].some(text => text.toLowerCase().includes(needle)));
}
