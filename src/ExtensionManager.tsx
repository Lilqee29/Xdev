import { useEffect, useState } from 'react';
import * as monaco from 'monaco-editor';
import { Brackets, Check, Code2, Crosshair, LayoutTemplate, Puzzle, Ruler, Search, Space } from 'lucide-react';
import { extensionCatalog, filterExtensions, sanitizeExtensionIds, setExtensionEnabled, swiftSnippets } from './extensions.mjs';
import './Extensions.css';

const iconMap = { layout: LayoutTemplate, code: Code2, space: Space, brackets: Brackets, ruler: Ruler, crosshair: Crosshair };

// Register exactly one provider, update its enabled packs when preferences change,
// and dispose it on changes/unmount. Monaco suggestions do not execute code.
export function useSwiftSnippetProvider(enabled: string[]) {
  const selected = sanitizeExtensionIds(enabled).sort().join(',');
  useEffect(() => {
    const snippets = swiftSnippets(selected.split(','));
    if (!snippets.length) return;
    const provider = monaco.languages.registerCompletionItemProvider('swift', {
      provideCompletionItems(model, position) {
        const word = model.getWordUntilPosition(position);
        const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
        return {
          suggestions: snippets.map(item => ({
            label: item.label,
            kind: monaco.languages.CompletionItemKind.Snippet,
            detail: item.description,
            documentation: { value: 'XDev bundled Swift snippet.' },
            insertText: item.body,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range,
          })),
        };
      },
    });
    return () => provider.dispose();
  }, [selected]);
}

export function Extensions({ enabled, onChange }: { enabled: string[]; onChange: (ids: string[]) => void }) {
  const [query, setQuery] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const active = sanitizeExtensionIds(enabled);
  const items = filterExtensions(query, active, activeOnly);
  return <>
    <div className="page-kicker"><Puzzle size={16}/> EXTENSIONS</div>
    <h1>Make XDev yours</h1>
    <p className="page-intro">Add lightweight editing tools and Swift snippets from XDev's bundled extensions.</p>
    <div className="extension-toolbar">
      <label className="searchbox extension-search"><Search size={16}/><input aria-label="Search extensions" placeholder="Search extensions" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <div className="extension-filters" aria-label="Filter extensions">
        <button className={'button '+(!activeOnly ? 'primary':'ghost')} aria-pressed={!activeOnly} onClick={() => setActiveOnly(false)}>All ({extensionCatalog.length})</button>
        <button className={'button '+(activeOnly ? 'primary':'ghost')} aria-pressed={activeOnly} onClick={() => setActiveOnly(true)}>Enabled ({active.length})</button>
      </div>
    </div>
    <div className="extension-list" aria-label="Bundled extensions">
      {items.map(item => {
        const Icon = iconMap[item.icon];
        const isEnabled = active.includes(item.id);
        return <section className="info-card extension-card" key={item.id}>
          <div className="extension-icon"><Icon size={22} strokeWidth={1.7}/></div>
          <div className="extension-body"><div className="extension-title"><h2>{item.name}</h2><span className="small muted">{item.category}</span></div><p>{item.description}</p><small className="extension-detail">{item.detail}</small></div>
          <div className="extension-action">
            {isEnabled && <span className="badge green"><Check size={12}/> Enabled</span>}
            <button type="button" className={'button '+(isEnabled?'':'primary')} aria-label={(isEnabled?'Disable ':'Enable ')+item.name} onClick={() => onChange(setExtensionEnabled(active, item.id, !isEnabled))}>{isEnabled?'Disable':'Enable'}</button>
          </div>
        </section>;
      })}
      {items.length === 0 && <div className="info-card extension-empty"><Search size={23}/><h2>No matching extensions</h2><p>{activeOnly?'Switch to All to explore available extensions.':'Try searching for snippets or editor tools.'}</p><button className="button" onClick={() => {setQuery(''); setActiveOnly(false);}}>Show all extensions</button></div>}
    </div>
    <p className="page-note">These extensions run only as editor features. Imported VSIX snippet contributions are available below; executable scripts and marketplaces are not supported.</p>
  </>;
}
