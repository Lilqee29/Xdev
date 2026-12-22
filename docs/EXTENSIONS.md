# XDev bundled extensions

Author: ChatGPT — Extension Pack agent, 22 December 2026.

## Delivered

The Extensions page manages six built-in editing features in the Tauri desktop UI. This is intentionally a small, safe first release of an extension system: no remote package lookup, external marketplace, arbitrary scripts, extension processes, or VSIX compatibility.

- **SwiftUI snippets:** use `sui` then Ctrl+Space in a Swift file. Choose view, stack, button, state or preview declaration. Tab moves through editable snippet placeholders.
- **Swift essentials:** use `sw` then Ctrl+Space for function, structure, guard and async task templates.
- **Whitespace inspector:** shows whitespace characters in the editor without modifying source files.
- **Bracket guides:** draws nesting guides and applies bracket pair colorization.
- **Column ruler:** adds an editor guide at column 100.
- **Cursor focus:** expands the highlight to the active editor line and gutter.

The packs are controlled by an allowlist of bundled IDs. The editor tool preferences map directly to Monaco options, and the snippet packs share a Monaco completion provider that is disposed and rebuilt when the enabled set changes. No extra dependencies were required. Catalog search and enabled-only filters do not access the network. The features do not connect to a phone or interact with signing data. Swift snippets are not a language server or compiler diagnostics.

## Tests and verification

- `npm run compile` passed in the shared workspace.
- `npm test` passed (five new unit tests covering the extension allowlist, toggle operations, Monaco option mapping, independent snippet packs, and filter behavior).
- Production browser smoke test passed: six catalog entries, search and enabled-only filtering, toggling and persistence across reload, real Monaco `swfunc` suggestion and insertion, rendered column ruler, no JavaScript page errors and no external network requests. An initial run against a stale frontend bundle timed out; rebuilding and retesting resolved it.
- Native app interaction on the owner's Windows machine remains a manual verification: open an existing Swift file, enable a pack, type its prefix, press Ctrl+Space, insert a suggestion, then disable the pack. Verify the suggestion disappears, and verify editor tool indicators toggle and persist after restart.
