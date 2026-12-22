# XDev — working specification
Author: ChatGPT (lead agent)

The owner has explicitly requested simultaneous standalone prototype and extension development, ahead of the original sequential phase plan. Preserve the unreached gates rather than claiming completion.

## Phase 0 — hardware proof
- [x] USB Hello World launches (owner-reported; not independently reproduced here).
- [ ] Validate screen viewing/touch on iOS 27.2.1 using existing pairing.
- [ ] Validate wireless reconnection and deployment; keep USB fallback.

## Preview scope
- [x] Organize verified resources and test checklist.
- [x] Build original Tauri/Rust desktop shell with project explorer, text editor, setup, release notes, and development log.
- [x] Implement native Tauri commands and documented xtool Run, local cancel, setup probes, safe file access.
- [x] Scaffold VS Code extension for WSL with Run, cancel, logs.
- [x] Compile TypeScript, build Vite frontend, and run JavaScript tests.
- [x] Compile/test Rust on Windows, package NSIS and confirm an actual installer artifact.
- [ ] Publish a public GitHub Release only after approval.
- [ ] Install the unsigned preview on the owner’s PC and test native IPC and physical iPhone deployment.

## Future scope — NOT delivered by this preview
Full Swift LSP, diagnostics and navigation, app process termination on iPhone, network deployment transport, in-editor live preview, guided dependency installation, automated AI repair; Code-OSS fork and Expo support remain later decisions.

## 0.1.1 — owner-requested extension and local profile update
- [x] Local preferences and optional display alias (no external account auth or secrets).
- [x] Bundled editor feature catalog and Swift snippet providers; enable/disable, search and filter.
- [x] Quick file open and project refresh.
- [ ] Verify native installer and persisted preferences on the owner's Windows PC; run physical deployment test.
- [ ] Design external extension sandbox and account synchronization separately before implementation.

## 0.1.2 — Midnight workspace and upstream updates (owner requested)
- [x] Original dark navy/ice-blue visual direction and more spacious design; preserve workspace functionality.
- [ ] Verify native xtool release checker (fixed official GitHub API, offline failure, local version and release comparison) on the installed Windows app.
- [ ] Real iPhone test, wireless deployment and screen control remain separate gates.
- [x] First-run setup wizard and safe detection of existing prerequisites; native folder selection and checksum-verified xtool staging.
- [ ] Native Windows first-run onboarding/download/skip flow verified with a clean and already configured WSL environment; explicit user activation of downloaded CLI and signing setup remain manual.

## 0.2.0 compatibility expansion
Editor document formatting and explicit user-file imports of supported VS Code settings and static snippets are implemented. The native runtime is not a VS Code extension host. See [EDITOR-INTEROP.md](EDITOR-INTEROP.md) for precise support and trust boundaries.

## 0.3.0 — Ink workspace and diagnostics
- [x] Near-black original editor theme, simplified welcome and optional panels.
- [x] Project, confined new file, and scratch workspace creation.
- [x] Problems panel with live Monaco diagnostics, explicit JSON/TS/JS and Swift syntax checks, build-only action.
- [ ] Native Windows creation, Swift parser and build-only real toolchain verification. Full Swift LSP and runtime scratch execution remain separate.

## 0.4.0 — Swift development engine
- [x] Opt-in scoped native SourceKit-LSP bridge, completion, hover, diagnostics, project-local definition/references.
- [x] Multi-file in-memory tabs, read-only reference split, project search, trusted standalone Swift scratch execution.
- [x] Protocol/unit and mocked-native renderer tests.
- [ ] Native Windows compilation and WSL SourceKit/BSP and scratch execution validation; actual device tests, writable split, full terminal and crash recovery remain separate.

## 0.5.0 — Agent-ready workspace synchronization
- [x] Active-file external change checks; manual all-open-tab review and file tree refresh.
- [x] Monaco disk/editor diff, preserve unsaved buffer, explicit version selection.
- [x] Expected-version guarded native saves and save-all; add native regression test.
- [x] TypeScript, unit tests and mocked-native browser smoke.
- [ ] Native Windows CI, actual external filesystem edits and installer verification. No atomic cross-process lock or automatic merge yet.
