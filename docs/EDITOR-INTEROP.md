# XDev 0.2.0 — Editor interoperability

Author: ChatGPT — 2026-12-22.

## What changed
- Existing local Monaco (VS Code's editor component) now supports Format Document (Shift+Alt+F) for JSON, JavaScript, TypeScript, HTML, and CSS. Swift uses the existing WSL Swift 6+ toolchain's fixed `swift format` stdin/stdout command. Formatting is undoable, and does not write the file until Save.
- Extensions > Import from VS Code accepts a selected settings.json (including comments and trailing commas), snippets JSON for a selected language, and VSIX files containing supported static language snippets.
- Eight mapped settings: font size (10–24), word wrap, minimap, indentation size (1–8), spaces, line numbers, format on save, and automatic bracket closing. Unsupported values and keys are ignored.
- Imported packs are persisted locally, can be enabled/disabled, replaced by importing the same identity, or removed. They register Monaco completions. No extension scripts are executed; no marketplace, extension runtime or cloud sync.
- Native project explorer supports additional common text formats. Existing workspace confinement remains in place.

## Usage
1. Open a project (or browser demo). Select a source file. Click Format; inspect the result, then Save.
2. Open Extensions. Import your VS Code settings.json (normally %APPDATA%/Code/User/settings.json on Windows) or a snippet-only VSIX you already possess.
3. Review the import result and editor behavior controls. Test completions with Ctrl+Space.
4. For Swift, install/verify Swift 6+ in your existing WSL environment manually. If formatting fails, inspect the source and verify the formatter. Turn off format-on-save if you need to save unformatted source.

## Architecture and decisions
Retained original Tauri/Rust shell and bundled Monaco; no Electron. Microsoft MIT jsonc-parser parses VS Code-style JSON; MIT fflate reads only selected bounded archive entries, never extracts paths to disk. VSIX imports accept only manifest-declared supported JSON snippets; archive size, entry counts, paths, output and storage are limited. Dynamic variables and transforms are excluded. This is deliberately not a VS Code extension host, and cannot use executable extensions such as Copilot or Prettier VSIX. Native Swift formatting uses a fixed command with bounded input/output and timeout; no shell, project configuration or source execution. Swift formatting is not a syntax highlighter or compilation check.

## Verification and limitations
20 root JS tests and a production frontend build pass. Browser smoke and Windows CI are recorded in the progress journal. Native Swift formatter and actual phone deployment require owner hardware/toolchain checks; Rust is unavailable locally. No credentials were collected. No new release published.

Open source references: [Monaco](https://github.com/microsoft/monaco-editor), [JSONC parser](https://github.com/microsoft/node-jsonc-parser), [fflate](https://github.com/101arrowz/fflate), [VS Code snippet contribution](https://code.visualstudio.com/api/references/contribution-points#contributes.snippets), [Swift formatter](https://github.com/swiftlang/swift-format).

Focused Chromium smoke test passed (`tests/editor-migration-browser-smoke.mjs`): settings and VSIX import, persistence, real Monaco completion and JSON formatting. No page errors or external requests.
