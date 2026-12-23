<div align="center">
  <img src="public/xdev-mark.png" width="88" alt="XDev logo">

  # XDev

  **Build native iPhone apps from Windows.**

  A lightweight, Tauri-based development workspace powered by Swift, WSL and xtool.

  [Download preview](https://github.com/Lilqee29/Xdev/releases) · [Windows build](https://github.com/Lilqee29/Xdev/actions/runs/51282761410) · [Setup guide](resources/windows-setup.md) · [Roadmap](docs/SPEC.md) · [Report an issue](https://github.com/Lilqee29/Xdev/issues/new)

  **0.8.5 · Developer preview · Windows x64**
</div>

![XDev 0.8.5 editor with sample SwiftUI code and device panel](docs/screenshots/085-editor.jpg)

> XDev is an early development preview, not Apple Xcode or a production-ready IDE. You need a real iPhone for device deployment. The owner has successfully built and deployed native apps on Windows using the wireless pipeline, including over an iPhone hotspot. Some integrated features still require hardware testing.

## What you can do

| Workspace | Device development |
| --- | --- |
| Monaco code editor, Swift intelligence, formatting and diagnostics | USB device checks and ownership management |
| Create projects, nested files, scratch scripts and recent workspaces | Pair and reconnect to an iPhone over Wi-Fi |
| Search files and review external changes before saving | Build, sign, package IPA and install with xtool |
| PowerShell / WSL terminal sessions and resizable panels | On-demand screenshot capture (hardware validation pending) |
| Import supported VS Code settings and reviewed snippet packages | Protected build progress, elapsed-stage timers and cancellation |

**AI integration:** A separate MCP server lets compatible clients work with approved project files and development tools. See [MCP setup](mcp/README.md).

## Screenshots

Actual captures of the 0.8.5 production frontend in browser-demo mode. No phone was connected for these captures, and native commands were disabled.

| | |
| --- | --- |
| ![Welcome and recent workspace entry](docs/screenshots/085-welcome.jpg) **Workspace** | ![Settings and deployment options](docs/screenshots/085-settings.jpg) **Settings** |
| ![Environment detection onboarding](docs/screenshots/085-setup.jpg) **Setup** | ![Extension marketplace and snippet manager](docs/screenshots/085-extensions.jpg) **Extensions** |
| ![MCP configuration screen](docs/screenshots/085-mcp.jpg) **MCP** | [View the full screenshot gallery](docs/SCREENSHOTS.md) |

## Install

1. Download the Windows x64 preview from [GitHub Releases](https://github.com/Lilqee29/Xdev/releases), or use the verified [0.8.5 Actions artifact](https://github.com/Lilqee29/Xdev/actions/runs/51282761410/artifacts/17642530595) while it remains available.
2. Run the setup EXE after verifying its origin. Preview installers are unsigned; Windows may display a publisher warning. Never bypass security checks for an unknown download.
3. Open XDev and use **Setup** to detect existing tools. Keep working installations; follow the missing-tool guidance.
4. Open an existing xtool project or create a SwiftUI starter, connect your iPhone in **Settings → Devices & deployment**, then select **Run**, **Build** or **IPA**.

Requirements: Windows 10/11 x64, WebView2, WSL Linux distribution, Swift and compatible iOS SDK configured with xtool, valid Apple developer signing configuration and a real iPhone. The native Windows pymobiledevice3 CLI is required for wireless operations. XDev does not bundle these large development tools or collect Apple credentials. See [Windows setup](resources/windows-setup.md) and [wireless workflow](docs/WIRELESS-BASELINE.md).

## Build from source

Install Node.js 24, Rust stable and the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) (including Visual Studio C++ Build Tools).

```powershell
git clone https://github.com/Lilqee29/Xdev.git
cd Xdev
npm ci
npm run compile
npm test
npm run start
```

For the browser demo, use `npm run dev`. To package a Windows NSIS installer, run `npm run dist:win`; output is under `src-tauri/target/release/bundle/nsis/`.

## Roadmap and validation

| Milestone | Status |
| --- | --- |
| Windows desktop build and editor | Windows CI passed |
| USB and wireless signed app workflows | Owner-confirmed baseline; broader hardware regression pending |
| Setup and prerequisite discovery | Implemented; clean Windows account validation pending |
| Single-frame iPhone screenshot | Implemented; real-device validation pending |
| Live streaming and touch control | Planned |
| Full executable VS Code extension compatibility | Not supported |
| 0.9 | UI and UX redesign |
| 1.0 | Stable public release after acceptance testing |

## Repository guide

| Path | Purpose |
| --- | --- |
| `src/` | React, TypeScript, Monaco, xterm |
| `src-tauri/` | Rust desktop commands and packaging |
| `extension/` | Separate VS Code integration |
| `mcp/` | Standalone MCP server |
| `docs/` | Product scope, hardware checks, design and development notes |
| `resources/` | Upstream references, third-party notices and setup guidance |

[Release history](RELEASES.md) · [Development journal](docs/PROGRESS.md) · [0.8.5 notes](docs/XDEV-085.md) · [Hardware checklist](docs/TEST.md) · [0.9 design handoff](docs/UI-UX-HANDOFF.md)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md), [pull request rules](docs/PULL-REQUEST-RULES.md) and [security guidance](SECURITY.md). Do not publish device identifiers, screenshots containing private information, credentials, signing files or pairing records. Use a focused branch, tests and a clear PR.

Created by **Qoyum** with development assistance from ChatGPT and collaborators. XDev depends on separate upstream tools; third-party licenses and notices are documented in [resources/third-party.md](resources/third-party.md). This project is independent of Apple and Microsoft.
