<div align="center">
  <img src="public/xdev-mark.png" width="82" alt="XDev mark">
  <h1>XDev</h1>
  <p><strong>Build native iPhone apps from Windows.</strong></p>
  <p>A lightweight developer workspace for Swift, powered by Tauri, WSL and xtool.</p>
  <p>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2f855a?style=flat-square"></a>
    <a href="https://github.com/Lilqee29/Xdev/releases"><img alt="1.0 RC1 early access" src="https://img.shields.io/badge/1.0-RC1-24292f?style=flat-square"></a>
    <a href="https://github.com/Lilqee29/Xdev/actions/runs/51418944370"><img alt="1.0 RC1 hardware-tested Windows build passed" src="https://img.shields.io/badge/RC1%20Windows-CI%20passed-2f855a?style=flat-square"></a>
    <img alt="Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-3570bb?style=flat-square">
    <img alt="Tauri and Rust" src="https://img.shields.io/badge/desktop-Tauri%20%2B%20Rust-24292f?style=flat-square">
  </p>
  <p><a href="https://github.com/Lilqee29/Xdev/releases">Download</a> · <a href="#quickstart">Quickstart</a> · <a href="docs/README.md">Documentation</a> · <a href="docs/RELEASE-READINESS.md">Road to 1.0</a></p>
</div>

![XDev 1.0 RC1 on Windows with a real iPhone displaying Stillfresh after successful wireless installation](docs/screenshots/rc1-stillfresh-today.webp)

*Real maintainer test, December 23, 2026: native SwiftUI app installed and launched wirelessly; on-demand iPhone screenshot shown in XDev (not a simulator or live stream).*

> **Developer preview.** Version 1.0 RC1 is our open-source early-access milestone. The exact RC1 build passed Windows CI and the maintainer installed and launched Stillfresh over Wi-Fi. This is not a stable-release guarantee; widgets and complete compiler diagnostics are known gaps. XDev is independent of Apple and Microsoft, requires a real iPhone for deployment, and is not a replacement for every Xcode feature.

## Download

| Channel | Version | Get it |
| --- | --- | --- |
| 1.0 early access | 1.0.0-rc.1 | [GitHub releases](https://github.com/Lilqee29/Xdev/releases) · [Tested RC1 CI artifact](https://github.com/Lilqee29/Xdev/actions/runs/51418944370/artifacts/17698593428) (sign-in may be necessary) |
| Previous preview | 0.8.5 | [GitHub release and checksum](https://github.com/Lilqee29/Xdev/releases/tag/v0.8.5) |

The Windows installer is unsigned and about 6.3 MB compressed, excluding WSL, Swift and Apple's SDK. Download only from this repository and verify the checksum on the release page when available. The tested CI artifact is time-limited.

[What's new in 1.0 RC1](docs/RELEASE-1.0.0-rc.1.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Roadmap](docs/ROADMAP.md)

## A complete edit–build–deploy workflow

| Write | Build & deploy |
| --- | --- |
| Monaco editor, Swift syntax checks and opt-in SourceKit-LSP | Build only, sign/package IPA, or deploy to a real iPhone |
| SwiftUI starter, project trees, scratch scripts and recent projects | Managed USB and Wi-Fi setup, verified tunnel and reconnect |
| Search, format, multi-file tabs, diff and external-change review | Separate registration, signing and installation diagnostics |
| Resizable panels, interactive terminals, shortcuts and themes | On-demand single-frame device screenshots |

Also included: local team organization and scoped Git actions, compatible static snippet imports, selected VS Code settings, and a separate [MCP server](mcp/README.md) for approved agent operations. Full executable VS Code extension compatibility, shared team accounts and live iPhone control are not included.

## Inside XDev

| | |
| --- | --- |
| ![Home and recent projects](docs/screenshots/090-quiet-home.jpg) **Home** | ![Settings and keyboard shortcuts](docs/screenshots/090-quiet-settings.jpg) **Settings** |
| ![Developer-team registration check](docs/screenshots/090-reliability-registration.jpg) **Device diagnostics** | ![Searchable support FAQ](docs/screenshots/090-reliability-faq.jpg) **Help & FAQ** |
| ![Local teams](docs/screenshots/090-teams.jpg) **Teams** | ![Source control](docs/screenshots/090-git.jpg) **Git** |

[Explore the screenshot gallery →](docs/SCREENSHOTS.md)

Gallery images above are browser-rendered UI captures with sample projects or mocked responses; the lead RC1 screenshot is a separate physical-device capture.

## Quickstart

**Required:** Windows 10/11 x64, WebView2, WSL Linux distribution, compatible Swift/iOS SDK and xtool, Apple developer signing configuration, and a real iPhone. Wireless operations additionally use native Windows pymobiledevice3. These tools are not bundled in the small installer.

1. Download the installer from a verified XDev release or CI artifact above.
2. Open XDev → **Setup**. Detect existing tools and follow the guidance for missing prerequisites. Keep working installations.
3. Create a SwiftUI starter or open a trusted xtool project.
4. Open **Settings → Devices & deployment**. Select USB or Wi-Fi and verify the connection. For Wi-Fi, pair once and reconnect on a trusted network.
5. Press **Build** to compile, **IPA** to package, or **Run** to deploy. Confirm the application opens on the actual device.

[Windows setup](resources/windows-setup.md) · [Wireless workflow](docs/WIRELESS-BASELINE.md) · [Troubleshooting](docs/DEPLOYMENT-FAQ.md)

## Architecture

```mermaid
flowchart LR
    UI["React + Monaco + xterm"] --> IPC["Tauri / Rust"]
    IPC --> WSL["WSL: Swift + xtool"]
    WSL --> IPA["Signed IPA"]
    IPC --> PMD["Windows: pymobiledevice3"]
    IPA --> PMD
    PMD -->|Wi-Fi tunnel| PHONE["Real iPhone"]
    WSL -->|USB passthrough| PHONE
    IPC --> FS["Local workspace + Git"]
    MCP["Separate MCP server"] -->|Approved workspace access| FS
```

[Architecture and trust boundaries](docs/ARCHITECTURE.md)

## Verification and roadmap

| Area | Evidence |
| --- | --- |
| Windows installer | 1.0 RC1 Windows CI passed; installer present and installed by maintainer |
| Wi-Fi, hotspot, app installation | RC1 installed and launched Stillfresh wirelessly; earlier hotspot pass |
| Wireless screenshot | RC1 real-device screenshot confirmed |
| USB | WSL pairing and registration recovery verified; USB install reliability remains open |
| Clean setup, SourceKit and Git publish | Implemented; additional real-machine acceptance pending |
| WidgetKit | Stillfresh extension did not appear in gallery; investigation open |
| Detailed compiler errors | Known gap: managed output hides exact file/line; next priority |
| Live stream, touch control, App Store publishing | Not implemented or verified | |

[Release history](RELEASES.md) · [1.0 acceptance checklist](docs/RELEASE-READINESS.md) · [Technical test log](docs/TEST.md)

## Build from source

Install Node.js 24, Rust stable and the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/). To run the development workspace:

```powershell
git clone https://github.com/Lilqee29/Xdev.git
cd Xdev
npm ci
npm run compile
npm test
npm run start
```

Use `npm run dev` for the browser demo or `npm run dist:win` for an NSIS installer. The packaged installer is output under `src-tauri/target/release/bundle/nsis/`. Use the version-matched release or CI artifact above for testing.

## Contribute

Read [contribution guidelines](CONTRIBUTING.md), [PR policy](docs/PULL-REQUEST-RULES.md) and [security guidance](SECURITY.md). Report bugs with safe diagnostics, never credentials, device IDs or pairing records.

**Created and maintained by Qoyum. ChatGPT contributed to development, research, tests and documentation.** See [contributor credits](docs/CREDITS.md) and [third-party notices](resources/third-party.md).

Original XDev code and documentation are available under the [MIT License](LICENSE), as approved by the maintainer. Upstream components retain their own licenses; Apple SDKs, certificates and external tools are not relicensed or bundled by XDev.
