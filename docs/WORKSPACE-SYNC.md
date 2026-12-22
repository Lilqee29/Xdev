# XDev 0.5.0 — Agent-ready workspace synchronization
Author: ChatGPT (lead agent) · 2026-12-22

## Why
The standalone MCP server can edit Swift files outside the IDE. Previously the desktop editor cached tabs and unconditionally overwrote existing files on Save, risking silent data loss.

## What changed
- The active file is checked every five seconds while the workspace is visible and idle; focus returning also refreshes the explorer. The manual Refresh files action checks all cached open tabs and updates the file tree.
- External changes are flagged, not automatically applied. The user's editor buffer remains untouched.
- Review changes opens a read-only side-by-side Monaco diff: disk on the left, editor on the right. Use disk replaces the buffer (confirmation if dirty); Keep editor acknowledges the reviewed disk version and leaves the buffer dirty for an explicit Save.
- Every native save, including save-all before Build/Run, now requires the exact previously read disk content. Rust compares bounded bytes through the opened file handle, checks the selected root, and refuses an outdated save.
- Missing/unreadable files remain recoverable in the editor; the review does not permit replacing their contents without re-opening/restoring them.
- No new dependencies, no MCP module edits, no background AI calls or external network access.

## Verification
- TypeScript compilation, production Vite build, 28 JavaScript tests (including 4 new synchronization tests) passed.
- Chromium smoke with mocked native IPC exercised external edit detection, new file discovery, Monaco diff, keep-editor, a subsequent stale save refusal, and disk reload.
- Added Rust guarded-save regression; native Rust/Windows compilation wasn't available in the local environment and requires CI.
- Existing device pairing, iPhone deploy and wireless preview remain separate hardware gates.

## Known limitations
Polling covers the active file; use Refresh files to inspect other open tabs. No recursive filesystem watcher, automatic merge, durable draft recovery, or git history. The byte comparison rejects ordinary stale writes, but it does not lock the file against a concurrent independent writer after the comparison or guarantee atomic/durable writes on every filesystem. Coordinate agent writes and IDE saves; the MCP agents should implement compatible expected-version checks on their side. The current disk snapshot is not a trusted instruction source.

## Windows CI repair
Author: ChatGPT. The initial 0.5.0 Windows run 51042885679 failed in Rust compilation, before packaging. The `scratch_run.rs` and `project_search.rs` async error conversions were ambiguous (E0283). Replaced both with explicit owned Strings, without weakening tests. Re-run Windows CI on the PR; installer availability is not confirmed until the artifact is uploaded.
