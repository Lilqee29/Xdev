# XDev — working specification
Author: ChatGPT (lead agent)

The owner has explicitly requested simultaneous standalone prototype and extension development, ahead of the original sequential phase plan. Preserve the unreached gates rather than claiming completion.

## Phase 0 — hardware proof
- [x] USB Hello World launches (owner-reported; not independently reproduced here).
- [ ] Validate screen viewing/touch on iOS 27.2.1 using existing pairing.
- [ ] Validate wireless reconnection and deployment; keep USB fallback.

## Preview scope
- [ ] Organize verified resources and test checklist.
- [ ] Build original Tauri/Rust desktop shell with project explorer, text editor, setup, release notes, and development log.
- [ ] Implement native Tauri commands and documented xtool Run, local cancel, setup probes, safe file access.
- [ ] Scaffold VS Code extension for WSL with Run, cancel, logs.
- [ ] Compile/test and configure Windows NSIS package build; publish only a prerelease after successful CI.

## Future scope — NOT delivered by this preview
Full Swift LSP, diagnostics and navigation, app process termination on iPhone, network deployment transport, in-editor live preview, guided dependency installation, automated AI repair; Code-OSS fork and Expo support remain later decisions.
