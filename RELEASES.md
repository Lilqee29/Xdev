# XDev — 0.1.0-alpha.1

Developer preview, not production-ready or a finished IDE.

- Tauri 2 and Rust desktop shell with React and Monaco Editor; no Electron runtime.
- Local project exploration and text editing, setup checks, and integration with existing xtool installations.
- Separate VS Code extension foundation.
- Resources and manual hardware test checklist.

The owner has previously verified USB Hello World using xtool directly. This desktop shell has not been tested with the owner's phone. Wireless deployment and live preview are research/test milestones; the app does not claim that they work.

[Releases](https://github.com/Lilqee29/Xdev/releases) · [Build runs](https://github.com/Lilqee29/Xdev/actions)

The build-only workflow uploads an installer artifact on success. A public GitHub Release requires a separate publishing step. Windows installers are unsigned developer previews. Verify origin before installation. If no installer is available, check the build status or build from source according to README. Actual installer installation and device operations still require manual testing.

## Build tracking
- Attempt 1: native compilation type error; fixed in the next source commit.
- [Attempt 2: Windows installer pipeline](https://github.com/Lilqee29/Xdev/actions/runs/50937743740) — check the live result and download its `xdev-windows-x64-installer` artifact if successful.

Update: corrected Windows Rust compilation and unit tests passed. NSIS packaging is in progress on attempt 2. This does not yet verify installer creation or physical iPhone operation.
