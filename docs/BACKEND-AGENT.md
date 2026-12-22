# Backend implementation — ChatGPT (Rust/Tauri backend agent)

**Date:** 2026-12-22 · **Status:** source implemented; Windows/Rust compilation and hardware validation pending.

## What I did

- Implemented native Tauri 2 Rust commands for selecting a project, listing supported source files, reading and saving existing text files, starting and cancelling a deployment command, and running setup checks.
- Added `src-tauri/src/workspace.rs` for path-constrained access: slash-separated relative paths, no traversal, no alternate NTFS data streams, no symlinks or Windows reparse points, UTF-8 only, 2 MiB limit, scan cap, secret-like filenames omitted. Existing files only. Unix writes reject hardlinks and identity mismatches. This is defensive app-level confinement, not an OS sandbox; concurrent file renames, NTFS hardlinks and a malicious workspace require additional hardening before general use.
- Added `src-tauri/src/xtool.rs`. Windows uses `wsl.exe --cd <absolute directory> --exec xtool dev` and optionally `--distribution <name>` for WSL UNC shares. It passes an argument array, never a shell string. Linux uses native `xtool dev` in the project directory. Only use trusted Swift packages: native build tools can execute package scripts and plugins.
- Created `xdev-log` and `xdev-status` events. Raw CLI stdout/stderr and stdin are disabled; the app logs fixed messages, exit status, and a private-terminal troubleshooting recommendation. This ensures signing credentials are never collected by XDev's logs or prompts. No auth, sudo, installer automation or device process killing.
- Configured a Windows x64 NSIS/current-user bundle, local native window, restrictive CSP, local-only navigation, popup denial, and narrowly scoped event listening permission. Added an original X-shaped program icon (PNG/ICO), generated as procedural geometric artwork; no third-party branding/assets.
- Added Rust unit tests for Windows path mapping, safe argument arrays, file round trips, traversal denial, and Unix symlink/hardlink protections.

## Problems encountered — and what I changed

1. **A desktop implementation was initially planned in Electron.** The owner requested Rust/Tauri. I pivoted before creating the Electron backend, and used a native Rust process runner.
2. **Windows and WSL paths differ.** WSL documents `--cd` for absolute Windows paths as well as native Linux paths. Using it avoids assuming a drive mount path or invoking `wslpath` via a shell. WSL UNC shares are parsed into a distribution name and native absolute directory.
3. **Credential exposure risk in CLI output.** A generic output stream can contain signing prompts, account data, or sensitive tool output. This preview intentionally emits safe milestone and exit messages instead; richer build diagnostics need a reviewed allowlist/redactor and explicit testing.
4. **Tauri packaging cannot be tested locally.** This environment does not contain `rustc`, `cargo`, or Windows/WebView2. I validated JSON configuration against the installed Tauri CLI schema and verified all four icon binaries through Pillow; I did not compile Rust, run the Rust tests, or install the Windows `.exe`. CI must do these steps.
5. **Cancellation is not a remote app stop.** A child kill cancels the local host process; WSL grandchildren may survive and the iPhone app may remain open. The UI explicitly reports this limitation.

## Handoff / follow-up

- Build on Windows with the Rust toolchain + MSVC build tools, run `cargo test --manifest-path src-tauri/Cargo.toml` and the repository packaging script. Verify an actual installer is produced and opens; test the IPC from the installed app.
- Test real file access for both normal Windows drives and `\\wsl.localhost\Ubuntu\...` paths (UNC mapping is unit-tested but not run here).
- Test setup with the owner's chosen WSL distro: an `xtool --help` result only verifies the command works, not signing, and `swift sdk list` exit status does not establish an iOS SDK is installed. Manual setup remains necessary.
- Test `Run` using the existing working Hello app on USB. A successful process exit does not prove installation/launch; verify the physical phone. Test cancellation and confirm no orphaned Swift processes before retrying.
- Wi-Fi, device enumeration, actual build phase logs, on-device stop, live mirroring/touch and automatic dependency installation remain unimplemented/unverified.
- Full security review must include malicious concurrent workspace mutations, Windows file identities, package execution risk, and release signing.

## References consulted (official docs)

- https://v2.tauri.app/plugin/dialog/ — native folder selection, asynchronous blocking dialog usage.
- https://docs.rs/tauri-plugin-dialog/latest/tauri_plugin_dialog/enum.FilePath.html — converting a dialog selection to a filesystem path.
- https://v2.tauri.app/develop/calling-frontend/ — event delivery.
- https://v2.tauri.app/security/capabilities/ and https://v2.tauri.app/security/csp/ — capability and webview restrictions.
- https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html — navigation and popup policies.
- https://learn.microsoft.com/en-us/windows/wsl/basic-commands — WSL invocation/status/distribution options; `--cd` documented by WSL command help at https://github.com/MicrosoftDocs/WSL/issues/1408.
- https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/First-app.tutorial — `xtool dev`.
