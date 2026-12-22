# XDev
Native iOS development on Windows, powered by your existing Swift + xtool environment in WSL.

**Early developer preview — not a finished replacement for an IDE.**

## Start here
- [Download XDev 0.5.0 Windows x64 installer ZIP (developer preview)](https://github.com/Lilqee29/Xdev/actions/runs/51047829101/artifacts/17542609120)
- [Preview the new Midnight workspace and onboarding](docs/MIDNIGHT-UPDATE.md)
- [0.8.0 settings, wireless development & acceptance checklist](docs/XDEV-080.md)
- [0.8.0 hardware baseline and wireless workflow](docs/WIRELESS-BASELINE.md)
- [0.6.1 Workspace, Marketplace & MCP guide](docs/WORKSPACE-061.md)
- [0.6.0 Device Lab and retest checklist](docs/DEVICE-LAB.md)
- [Release notes and download status](RELEASES.md)
- [Development log](docs/PROGRESS.md)
- [Technical specification](docs/SPEC.md)
- [Verified resources](resources/README.md)
- [Manual hardware tests](docs/TEST.md)
- [Browser demo verification and screenshots](docs/BROWSER-SMOKE.md)

The original goal is to create an editor that can build and install iOS apps on real devices without a Mac. XDev starts with an original Tauri + Rust desktop shell and a separate VS Code extension scaffold. The owner has reported that their USB-connected Hello World already builds and launches using xtool. The owner also completed the wireless pairing, signed IPA build and wireless installation workflow on real hardware via the command line. The integrated desktop workflow, launch, reconnection and touch control must be validated separately.

## Run the desktop preview
Requirements: Windows 10/11, WebView2, Node.js 24, Rust stable and Visual Studio C++ Build Tools (for compiling from source). Follow the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). An existing WSL environment with xtool and Swift is required for hardware Run. In a terminal at the repo root:

```powershell
npm ci
npm run compile
npm test
npm run start
```

Open your existing xtool project directory, select a Swift file, edit/save, then Run. Only run code you trust. Setup checks do not install dependencies or read credentials. Cancel stops the local build operation; it does not guarantee stopping the app on the phone.

To package a Windows NSIS installer:

```powershell
npm run dist:win
```

The target is `src-tauri/target/release/bundle/nsis/`. GitHub Actions is configured to build the Windows installer and upload an Actions artifact if successful; publishing a GitHub Release is a separate approval step. Artifacts are unsigned; check [Releases](https://github.com/Lilqee29/Xdev/releases) and [Actions](https://github.com/Lilqee29/Xdev/actions) for verified availability.

## Structure
- `src/`: React, TypeScript, Monaco Editor (no CDN).
- `src-tauri/`: Rust commands, process management, Tauri security and bundling.
- `extension/`: separate VS Code integration.
- `resources/`: upstream project references and research; no bundled GPL tools.
- `docs/`: requirements, logs and manual testing.

Built by Qoyum and ChatGPT collaborators. No Apple, VS Code or other product branding is used in the desktop UI.

### Personal workspace (0.1.1)
Open **Profile** to customize your local display alias and editor, **Extensions** to toggle bundled snippets and editor tools, and Ctrl+P to quickly switch files. See [the update notes](docs/PROFILE-UPDATE.md). Signing accounts are managed outside XDev; local preferences are not a cloud account or secure credential store.

### Midnight workspace (0.1.2)
A redesigned navy-and-ice-blue interface with a dedicated xtool **Updates** page. Upstream monitoring is read-only: it does not install release binaries, modify your WSL environment, or access authentication. See [the design and updater notes](docs/MIDNIGHT-UPDATE.md).

### Editor interoperability (0.2.0 source)
Format Swift via Swift 6+ in WSL, or JSON, JS, TS, HTML and CSS via Monaco. Import supported VS Code settings and snippet packs from the Extensions page; arbitrary extension execution is not supported. [Editor guide](docs/EDITOR-INTEROP.md).

### Ink workspace (0.3.0 source)
Create a SwiftUI starter or new source file, open an in-memory scratch workspace, use the Problems panel and Check Code, or build without deploying to a phone. [Workspace guide](docs/INK-WORKSPACE.md).

### Swift intelligence (0.4.0 source)
Connect SourceKit-LSP for a trusted SwiftPM project in WSL, with completion, hover, semantic diagnostics and local navigation. Multiple tabs, reference split, bounded project search, and explicit trusted scratch script execution. [Swift engine guide](docs/SWIFT-ENGINE.md). Real WSL/iOS compatibility and installer require native verification.

### Agent-ready workspace synchronization (0.5.0 source)
Review external file changes from MCP agents or other editors with a side-by-side diff. Exact-version guarded saves reject outdated file writes. See [workspace synchronization](docs/WORKSPACE-SYNC.md).
