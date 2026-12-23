<div align="center">
  <img src="public/xdev-mark.png" width="82" alt="XDev mark">
  <h1>XDev</h1>
  <p><strong>Build native iPhone apps from Windows.</strong></p>
  <p>A lightweight developer workspace for Swift, powered by Tauri, WSL and xtool.</p>
  <p>
    <a href="https://github.com/Lilqee29/Xdev/releases"><img alt="Public preview v0.8.5" src="https://img.shields.io/badge/public%20preview-v0.8.5-24292f?style=flat-square"></a>
    <a href="https://github.com/Lilqee29/Xdev/actions/runs/51400146841"><img alt="0.9.0 candidate Windows build passed" src="https://img.shields.io/badge/0.9.0%20candidate-CI%20passed-2f855a?style=flat-square"></a>
    <img alt="Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-3570bb?style=flat-square">
    <img alt="Tauri and Rust" src="https://img.shields.io/badge/desktop-Tauri%20%2B%20Rust-24292f?style=flat-square">
  </p>
  <p><a href="https://github.com/Lilqee29/Xdev/releases">Download</a> · <a href="#quickstart">Quickstart</a> · <a href="docs/README.md">Documentation</a> · <a href="docs/RELEASE-READINESS.md">Road to 1.0</a></p>
</div>

![XDev 0.9.0 graphite editor, SwiftUI sample and optional device panel](docs/screenshots/090-quiet-editor.jpg)

> **Developer preview.** The public release is v0.8.5; 1.0.0-rc.1 is in preparation and requires its own Windows CI run; the earlier 0.9.0 candidate has passed automated QA. XDev is independent of Apple and Microsoft, requires a real iPhone for deployment, and is not a replacement for every Xcode feature.

## Download

| Channel | Version | Get it |
| --- | --- | --- |
| Public preview | 0.8.5 | [GitHub release and checksum](https://github.com/Lilqee29/Xdev/releases/tag/v0.8.5) |
| Release candidate | 1.0.0-rc.1 | [RC1 notes](docs/RELEASE-1.0.0-rc.1.md) · [Windows CI](https://github.com/Lilqee29/Xdev/actions/workflows/windows-preview.yml) (await successful matching build) |
| Previous testing candidate | 0.9.0 | [Verified Windows installer artifact](https://github.com/Lilqee29/Xdev/actions/runs/51400146841/artifacts/17691962736) (GitHub sign-in may be required; time-limited artifact) |
| Source | Development | [Open pull request #7](https://github.com/Lilqee29/Xdev/pull/7) |

Preview installers are unsigned; verify their source. The 0.9.0 candidate bundle is approximately 6.3 MB as an Actions ZIP, excluding your existing WSL, Swift and SDK toolchains.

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

Screenshots are real browser-rendered UI captures with sample projects or mocked native responses. They are not evidence of physical device operation.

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
| Windows installer | 0.9.0 candidate CI passed, artifact verified present |
| Wi-Fi, hotspot, app installation | Owner-confirmed on physical iPhone; latest candidate regression pending |
| Wireless screenshot | Owner-confirmed on earlier preview |
| USB | WSL pairing and registration recovery verified; USB install reliability remains open |
| Clean setup, SourceKit and Git publish | Implemented; additional real-machine acceptance pending |
| WidgetKit, live stream, touch control | Future validation / development |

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

Use `npm run dev` for the browser demo or `npm run dist:win` for an NSIS installer. The packaged installer is output under `src-tauri/target/release/bundle/nsis/`. The default branch may lag the testing candidate; see the download table.

## Contribute

Read [contribution guidelines](CONTRIBUTING.md), [PR policy](docs/PULL-REQUEST-RULES.md) and [security guidance](SECURITY.md). Report bugs with safe diagnostics, never credentials, device IDs or pairing records.

**Created and maintained by Qoyum. ChatGPT contributed to development, research, tests and documentation.** See [contributor credits](docs/CREDITS.md) and [third-party notices](resources/third-party.md).

XDev's repository does not yet have an explicit project-wide license; upstream components retain their own licenses. Do not infer a reuse license from repository visibility.
