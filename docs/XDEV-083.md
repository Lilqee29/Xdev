# XDev 0.8.3 — Recent workspaces and reliability
Author: ChatGPT · 23 December 2026

This remains an internal 0.8 development candidate. The owner reserved 0.9 for visual/UI/UX work and 1.0 for public release.

## Changes
- File menu: Open folder, New iOS project, Close workspace, up to 12 recent folders, forget one, clear all, optional startup restore, Ctrl+O.
- Welcome page shows recents; Quick Open prioritizes recently accessed existing files.
- Native history stores user-selected local paths/IDs in the app-local data directory. Reopen uses IDs from that history, canonicalizes the path and rejects a different resolved target. No arbitrary renderer path for reopening.
- Store only tab names, active tab, cursor location and recent-file names locally; omit source buffers, terminal transcripts, pairing credentials and tokens. Missing files are skipped. Opening a generic folder uses the same restoration path.
- Warn before closing the window with unsaved edits or active managed work. This is not crash recovery; save before exiting. Native read and terminal creation revalidate the workspace path.
- Each terminal shows its original workspace; switching projects never silently changes existing shell working directories. A new PowerShell without a workspace starts in the user home when available.
- Owner confirmed hotspot operation; see [hardware baseline](WIRELESS-BASELINE.md).

## Verification
- PASS: 39/39 frontend unit tests, including metadata filtering, storage failure, privacy and limits; TypeScript compile and production Vite build passed.
- PASS: mocked-IPC browser smoke for automatic reopening, restored tabs, active file, missing files and disabling startup reopen; terminal, settings and native-workspace smoke tests also passed.
- Native Rust history tests (pending Windows CI) cover deduplication, capped history, atomic roundtrip and corrupt history.
- Native Windows compilation and physical-device validation are separate from frontend checks. Check preview CI for installer status.

## Remaining reliability work
- Clean Windows account/install test (including missing WSL/Python/xtool/SDK, sign-in prompts and reboot).
- Multi-device/hotspot reconnect, sleep/resume, Wi-Fi to hotspot switching, USB mux failure recovery and unplug mid-build. No automatic re-pairing.
- Validate native close protection under rapid edits and active processes, and process-tree cleanup under WSL. Unsaved source is not persisted.
- Terminal scrollback is memory only; switching application pages may discard already rendered scrollback. No background terminal persistence across restarts.
- Full VS Code extension runtime is not installed; only supported static snippet packages are imported.
- A canonical path check detects a different resolved location, not replacement of a directory at exactly the same path.
- Continue regression tests before 0.9 design changes and the 1.0 release.
