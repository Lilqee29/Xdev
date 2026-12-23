# XDev release history

## Release channels

| Version | Status | Notes |
| --- | --- | --- |
| 1.0.0-rc.1 | Release candidate — Windows CI and physical wireless launch verified | [RC1 notes](docs/RELEASE-1.0.0-rc.1.md) |
| 0.9.0 | CI-verified testing candidate | [Candidate release notes](docs/RELEASE-0.9.0.md) · [Installer build](https://github.com/Lilqee29/Xdev/actions/runs/51400146841) |
| 0.8.5 | Published pre-release | [Release](https://github.com/Lilqee29/Xdev/releases/tag/v0.8.5) |
| 1.0 | Preparation | [Acceptance and publication checklist](docs/RELEASE-READINESS.md) |

## Published preview: 0.8.5

[GitHub Releases](https://github.com/Lilqee29/Xdev/releases) · [Release notes](docs/RELEASE-0.8.5.md) · [Verified installer build](https://github.com/Lilqee29/Xdev/actions/runs/51282761410) · [Screenshots](docs/SCREENSHOTS.md). Windows CI succeeded; physical-device regression is pending. The entries below are historical development notes, not current installer status.

## 0.1.0-alpha.1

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

## Installer available — verified CI success

**[Download the Windows x64 installer ZIP](https://github.com/Lilqee29/Xdev/actions/runs/50937743740/artifacts/17496761804)** (4.51 MiB setup EXE; 4,714,351-byte ZIP).

1. Sign in to GitHub if required and download the Actions artifact.
2. Extract the ZIP to obtain `XDev_0.1.0_x64-setup.exe`.
3. Verify its origin; this is an unsigned development preview and has not been installed on the owner's PC.
4. Open XDev and run the setup check, choose the known Hello project, attach the trusted iPhone and test a change using the checklist.

CI: success, 3 Rust tests, 5 JavaScript tests, browser demo smoke-tested separately. The artifact expires 2027-03-22. SHA-256 for the ZIP: `b3d8cd70c84e36efa0bbe39567611aeda1c0de5ed510245b2ef91b4b144ccfe8`.

## 0.1.1 — Personal workspace (source update)

- Six bundled editor extensions, including SwiftUI and Swift language snippets.
- Local display profile and persistent editor preferences, including theme, font size, word wrap and minimap.
- Quick Open (Ctrl+P) and explorer refresh.
- No account login, cloud synchronization or arbitrary VSIX loading. Existing installer above remains 0.1.0 until the new CI build succeeds.

[Changes and test instructions](docs/PROFILE-UPDATE.md) · [Windows build runs](https://github.com/Lilqee29/Xdev/actions)

Windows build for v0.1.1: [run 50942565908](https://github.com/Lilqee29/Xdev/actions/runs/50942565908). At the time this note was written, CI was in progress; the artifact will appear in the run only if Windows tests and NSIS packaging succeed.

First 0.1.1 Windows attempt failed during frontend bundling because of a case-insensitive module resolution collision. Component renamed and regression coverage added; build retry required. The 0.1.0 installer remains available.

[0.1.1 corrected Windows retry — run 50942906134](https://github.com/Lilqee29/Xdev/actions/runs/50942906134). The corrected Linux production build and browser smoke passed. Check this run for the new installer artifact after Windows CI succeeds.

## 0.1.2 — Midnight workspace (source update)

- Original deep navy and light-blue visual redesign with more spacious layouts.
- Dedicated read-only xtool GitHub release monitor, local version comparison when available, optional periodic checks while the page is open.
- Keeps existing profile, editor preferences, built-in extensions and Quick Open.

No background installations or cloud account sign-in. [Design and updater notes](docs/MIDNIGHT-UPDATE.md). Windows build status will be tracked below; no installer is claimed until CI confirms success.

0.1.1 corrected build **succeeded**, including Rust tests and NSIS packaging. [Download the verified 0.1.1 Windows installer ZIP](https://github.com/Lilqee29/Xdev/actions/runs/50942906134/artifacts/17498689974) (4,721,678 bytes, unsigned preview). This is the older design. 0.1.2 adds first-run onboarding, detects existing tools, skips working xtool, and stages a checksum-verified stable AppImage into your selected folder with live progress. The user still activates it in WSL and handles signing/SDK prerequisites manually.

**0.1.2 Windows installer build:** [run 51030760123](https://github.com/Lilqee29/Xdev/actions/runs/51030760123). The frontend unit and browser tests passed locally. The Windows build has started; download the artifact from that run only after successful native tests and NSIS packaging. 0.1.1 remains the most recent verified installer until this succeeds.

0.1.2 Windows build completed successfully: [verified installer ZIP](https://github.com/Lilqee29/Xdev/actions/runs/51030760123/artifacts/17536611318) (5,702,927 bytes, unsigned preview). SHA-256: `a76677750ec31df298acfcdea62911ffcf48c376e557d180aed7a85263987e18`.

## 0.2.0 — Editor interoperability
- Format Document, Shift+Alt+F and optional format on save; native Swift formatter uses existing WSL Swift 6+.
- Import compatible VS Code JSONC settings, snippet JSON and static VSIX snippet contributions; manage imported packs without executing external extension code.
- More supported source file types, persistent editor settings, no Electron.
- [Documentation](docs/EDITOR-INTEROP.md) · [Windows build status](https://github.com/Lilqee29/Xdev/actions). The previous verified installer remains 0.1.2 until 0.2.0 CI succeeds.

0.2.0 Windows artifact verified: [installer ZIP](https://github.com/Lilqee29/Xdev/actions/runs/51034248833/artifacts/17536378828), 5,744,697 bytes, SHA-256 `328676dad74d1e6641e01a54b905103f7104c94208d6c0ae29de0bebee61ce26`.

## 0.3.0 — Ink workspace and diagnostics
Original near-black interface, native project and file creation, temporary scratch files, Problems panel, Monaco/JSON checks, native Swift syntax parsing, and build-only action. [Workspace guide](docs/INK-WORKSPACE.md). Native Swift and physical-device tests remain outstanding; installer status is tracked in Actions.

0.3.0 Windows run 51036897248 failed during Rust compilation due to ambiguous error conversion; no 0.3.0 artifact was produced. Fixed the reported expression in 0.4.0. Latest verified installer remains 0.2.0.

## 0.4.0 — Swift development engine
Opt-in WSL SourceKit-LSP, completion, hover, semantic markers, project-local navigation, retained tabs, read-only reference split, bounded project search, and trusted local Swift scratch execution. [Engine guide](docs/SWIFT-ENGINE.md). Windows build status is separately tracked in Actions.

## 0.5.0 — Agent-ready workspace synchronization (source preview)

Author: ChatGPT · 22 December 2026. Active-file polling, focus/manual refresh, external change review with Monaco diff, and native expected-version save guards. 28 JavaScript tests and mocked native browser smoke passed. Rust/Windows build and installer availability pending; no public release published. [Technical notes](docs/WORKSPACE-SYNC.md).

## 0.6.0 — Device Connection & Reliability (candidate)
- Device Lab in Setup → Connect: USB ownership, Windows USB mux, WSL USB/mux/device count, user-confirmed attach/detach and opt-in polling.
- Swiftly fallback in WSL and native Swift scratch formatting.
- MCP 0.2.1 corrects false USB attach success and provisioning progress errors.
- [Retest plan](docs/DEVICE-LAB.md). Windows build and real-device validation are separate gates; no release or installer success is assumed.

## 0.6.1 — Workspace, Marketplace & MCP Guide (candidate)
Nested folders, confirmed file deletion, language icons, Open VSX read-only search with manual static snippet import, and an in-app MCP setup and tool reference. See [verification and test plan](docs/WORKSPACE-061.md). No new installer is claimed until Windows CI succeeds.

## 0.8.0 — Wireless-first workspace (development candidate)
Author: ChatGPT · 22 December 2026. Skips 0.7.0 by owner request. Includes the existing 0.6.1 work, central settings, persistent resizable panels, protected live progress, managed pairing/tunnel and signed wireless Run pipeline, USB share controls and pairing checks, optional isolated missing device CLI installation, and reviewed static Open VSX snippet installation. The owner had already completed the CLI wireless signed IPA installation on real hardware. New integrated GUI verification and installer availability are separate gates.

[Technical notes and acceptance checklist](docs/XDEV-080.md) · [Real hardware baseline](docs/WIRELESS-BASELINE.md). No public release yet.

## 0.8.1 development preview

See [0.8.1 patch notes and Windows retest](docs/XDEV-081.md). No public release yet.

## 0.8.2 development preview

See [0.8.2 notes and reliability checklist](docs/XDEV-082.md).

## 0.8.3 development preview
Recent projects, workspace/tab restoration, local-only history controls, native close warning, safer file reads and terminal workspace context. Owner-confirmed hotspot success. See [0.8.3 notes](docs/XDEV-083.md).

## 0.8.4 development preview
Standalone signed IPA packaging, reconnect last verified iPhone, native service preflight, stage timers and cancellation guard. [Candidate notes](docs/XDEV-084.md) · [0.9 UI/UX handoff](docs/UI-UX-HANDOFF.md).

## 0.8.5 development preview
On-demand wireless device screenshot and memory-only terminal continuity across workspace navigation. [Candidate notes](docs/XDEV-085.md).

## 0.9.0 — Interface redesign candidate
Original graphite desktop workspace, Home, command center, Files/Changes review, searchable settings and configurable appearance. See [0.9.0 notes](docs/XDEV-090.md). This is separate from the published 0.8.5 developer preview; no stable 1.0 claim.
