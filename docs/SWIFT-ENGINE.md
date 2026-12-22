# XDev 0.4.0 — Swift development engine

Author: ChatGPT — 2026-12-22.

## What changed
- Opt-in native SourceKit-LSP stdio bridge using the existing Swift toolchain in the selected WSL distribution. Native root URI resolved using the actual WSL working directory, not assumed drive mount names.
- JSON-RPC requests are limited to initialization, document synchronization, completion, hover, definition and references. No arbitrary command execution, automatic workspace edits, network listener or externally fetched extension script. Unsupported server requests are rejected. The language server is not started automatically; trust confirmation is required because package manifests and build-server configurations may launch tools.
- Monaco completion, hover, in-file diagnostic markers and clickable local definition/reference navigation. File URIs are checked against the selected project file list; cross-project and SDK files are not opened. Snippet-format completion insertion is supported; completion items requiring external commands or additional edits are skipped.
- Thirty open file tabs, retained unsaved buffers, close/discard confirmation and all-tab save before a project build. Read-only side-by-side reference split (not a second editable editor).
- Ctrl+Shift+F literal, case-sensitive project search. Native search is capped at 300 files, 8 MiB of text and 200 hits, with no source excerpts returned. Open unsaved buffers replace disk matches for those files. Search results navigate to UTF-16 line/column positions.
- Run Script executes a user-confirmed standalone Swift scratch script using the default WSL environment, fixed `timeout --kill-after=2s 15s swift -` argument array, no shell and bounded temporary stdout. No persistent script output, raw stderr, or credential-related output lines. This is not a security sandbox: a trusted script runs with WSL user permissions; output filtering is best effort, and subprocess termination is not guaranteed. SwiftUI cannot run as a standalone Linux script.
- Existing build/output panel remains task-oriented; a general-purpose PTY terminal and editable split are deferred.

## How to verify on Windows
1. Open a known working xtool project containing Package.swift. Use its upstream-provided build-server configuration if available. The custom XDev starter does not automatically create or change the xtool BSP configuration. SourceKit accuracy for iOS types depends on the Swift/SDK version, BSP and recent project builds.
2. Select Connect SourceKit in Explorer and confirm that you trust the project. Verify that real completions appear (Ctrl+Space), hover documentation, diagnostics and local Definition/References.
3. Edit a Swift file without saving, switch tabs, then return. Confirm edits remain. Open another tab in the Reference split. Search project and navigate.
4. Create Scratch.swift, use `print("Hello, XDev!")`, click Run script and confirm only trusted source. Check console stdout. Try a deliberate syntax error and then a corrected script. Verify no file is created by the editor itself.
5. Check project build and device workflow separately. Native execution and actual iPhone compatibility cannot be guaranteed from renderer tests.

## Trust boundaries and limits
Native bridge has capped messages (4 MiB), header length, queue and pending requests, timeouts, URI scope checks and no raw protocol logs. Disconnect/close requests kill the local launcher; WSL child processes are not guaranteed stopped. Only the active editor receives visible semantic markers, rather than a full-project diagnostics index. Unsaved tab buffers are memory-only; no crash recovery. Script runner uses GNU timeout and Swift installed by the user; no shell terminal, no sandbox, no deployment via script. The real SourceKit-LSP behavior and iOS BSP compatibility must be validated on the owner's WSL machine.

## References
- [SourceKit-LSP](https://github.com/swiftlang/sourcekit-lsp)
- [Language Server Protocol](https://microsoft.github.io/language-server-protocol/)
- [xtool first app and build-server context](https://xtool.sh/tutorials/xtool/first-app/)
- [xtool current build-server command source](https://github.com/xtool-org/xtool/blob/main/Sources/XToolSupport/DevBSPCommand.swift) — version-specific; the current main branch indicates Swift 6.4+ for that command.
- [GNU timeout](https://www.gnu.org/software/coreutils/manual/html_node/timeout-invocation.html)

## Tests and previous native compilation repair
The 0.3.0 CI run failed due to ambiguous Rust `map_err(... .into())` type inference in syntax_check.rs. Changed the conversion to explicit `.to_owned()` in 0.4.0; Windows CI must validate the fix. 24 root JS tests and 3 extension tests, production compile/bundle, and seven Chromium workflow suites passed (including mocked SourceKit and scratch IPC). Mocked tests prove the renderer/protocol flow only, not the real WSL server. Rust compiler and Swift unavailable in this development environment, so native Rust unit tests and packaging are delegated to GitHub Actions.

[Actual renderer screenshot with mock SourceKit connection and read-only split](screenshots/swift-engine.jpg). This is a mock-server UI test, not proof of an active real WSL language server.
