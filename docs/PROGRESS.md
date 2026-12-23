# Development log
Author: ChatGPT (lead agent) — 2026-12-22

## Starting point
Owner reported successful USB Hello World, iOS 27.2.1 and Xcode archive 27.1. Hardware is not accessible to the agents. Owner requested a standalone Windows EXE as an early prototype plus the original extension, with documentation and an autonomous work log.

## Plan
Research agent: official resource links, distinct wireless and USB workflows, test checklist. Desktop UI agent: original renderer. Backend agent: constrained Rust/Tauri bridge. Extension agent: VS Code foundation. Lead: project packaging, verification, commits and release pipeline.

## Problems/decisions
- GitHub connector can write to the owner-created repository but cannot create repositories or releases directly. A Windows CI job is intended to build and publish a prerelease, if permissions allow.
- No Windows hardware or iPhone is attached to the execution environment. Actual deployment and installer smoke tests remain manual.
- Initial plan (superseded): use Electron for the first standalone prototype, rather than a full Code-OSS fork. This is intentionally a small independent editor, not full VS Code functionality.
- AirPlay only provides viewing; wireless development requires a separately paired and tested transport.

## Architecture correction
Owner explicitly asked to avoid Electron and reuse open-source projects. The desktop target is now Tauri 2 + Rust with React, TypeScript and Monaco Editor. Work resumed after an interrupted turn; Electron scaffolding was superseded and excluded from the repository. Windows NSIS packaging will be built on a Windows runner, as the cloud Linux workspace lacks Rust and WebView2. SourceKit-LSP, full Expo support and wireless deployment are later milestones.

## Implementation results
- Research and VS Code scaffold committed to main (`923c74d`). Extension strict TypeScript compile and all three activity/privacy tests passed.
- Desktop interface implemented with local bundled Monaco, a source explorer, save/Run/Stop, status panel, setup/release/progress screens and explicit browser demo. TypeScript compile passed and Vite production build completed. Built assets total ~13 MB uncompressed; Monaco is the large dependency. Actual startup/RAM has not been measured. No Electron runtime is included.
- Native Tauri backend implements a folder picker, confined existing-file read/write, trusted-project xtool invocation, cancellation, timeout-limited environment checks, and fixed status logs. Rust source tests added; Tauri config validated against CLI schema, icons validated. Rust and WebView2 absent locally so native build and tests are pending Windows CI.
- Two root JavaScript config tests passed. License notice generation passed; the package includes original dependency notices and Monaco third-party notices. No external device utility, SDK, or GPL code was bundled.
- Browser smoke test attempted with the local Chromium wrapper; actual Chromium binary absent, so no UI screenshot/interactive runtime validation was possible here. Frontend compile/build is not a GUI runtime test.
- Windows workflow will build and publish an unsigned NSIS prerelease only after successful TypeScript, extension, Rust and packaging steps. The owner's hardware test is required even if CI creates the installer.

## Release permission boundary
The complete desktop source was committed to main (`083c7d9`). The initial workflow proposal with automatic release publication and persistent `contents: write` was rejected by the safety reviewer. The replacement workflow has only `contents: read`, builds on its own workflow-file changes or manual dispatch, and uploads an Actions artifact. Publishing to GitHub Releases is a separate owner-approved step.

Build-only CI accepted and run started: https://github.com/Lilqee29/Xdev/actions/runs/50936947356 (workflow commit `a1614ca`). At this log entry the job is in progress, not successful yet. Download the installer from its Artifacts section if all steps pass.

## Browser smoke test recovery
The original system Chromium wrapper lacked its actual binary. I installed test-only headless Chromium and Playwright Core inside ignored `.tmp/smoke/`, rebuilt the final frontend, and tested its production preview. PASS: landing screen, local Monaco syntax editor demo, disabled native actions in browser demo, setup/release/progress navigation, no page exceptions, no external browser requests. Reviewed editor and setup screenshots at 1440×900. [Reproduction and screenshots](BROWSER-SMOKE.md). Native Windows WebView and actual IPC remain unverified.

## Windows CI attempt 1 — failure diagnosed and fixed
Run 50936947356 passed the Windows frontend compile/build and all five JavaScript tests. Rust compilation failed with E0308 in `workspace.rs` `save_text`: the final `sync_all().map_err(...)` expression returned `Result<(), &str>` instead of `Result<(), String>`. Changed the fixed error message to `.to_owned()`; this preserves the operation, error handling, and all tests. Retrying Windows build with the same read-only artifact permissions. No installer was produced by the failed run.

Retry run: https://github.com/Lilqee29/Xdev/actions/runs/50937743740 (commit a083c4d). The second build has passed the frontend and extension checks and is testing the corrected Rust source. The Actions artifact is the installer delivery path if the job succeeds. No automatic release publishing permission was granted.

Native milestone: the corrected Windows runner completed `cargo test --manifest-path src-tauri/Cargo.toml` successfully. Windows NSIS packaging then began. At this log entry no setup artifact has been confirmed yet. The CI job can complete independently; use the retry run link to check its outcome.

## Final milestone — Windows installer produced
**SUCCESS** — Windows run 50937743740 completed with all 17 steps successful, including three Rust unit tests, five JavaScript tests, and optimized NSIS packaging. Logs confirm `XDev_0.1.0_x64-setup.exe` (4.51 MiB). GitHub artifact metadata independently confirms `xdev-windows-x64-installer`, ID 17496761804, 4,714,351 bytes, not expired (expires 2027-03-22). Artifact archive SHA-256: `b3d8cd70c84e36efa0bbe39567611aeda1c0de5ed510245b2ef91b4b144ccfe8`.

Download: https://github.com/Lilqee29/Xdev/actions/runs/50937743740/artifacts/17496761804

The artifact corresponds to source commit `a083c4dd888fa4b24ee60a75f84d7039c075a0fc` and is a ZIP containing the Windows x64 setup executable. This does not constitute a native GUI smoke test or an iPhone deployment test. Unsigned developer preview only. No publish-to-release write permissions have been granted. Automatic tasks finished here; see `TEST.md` for owner checks.

## 0.1.1 — personal workspace expansion
Author: ChatGPT (lead agent), with dedicated extension and profile agents — 2026-12-22.

Owner requested extensions, account saving and more. We chose local profile persistence rather than authentication because the repository rules explicitly prohibit collecting Apple IDs, codes and tokens. Six bundled extensions implement actual Monaco behaviors and Swift snippets; no external extension runtime or marketplace was added. Profile preferences control editor theme, font size, minimap and word wrap. Added explicitly requested file switching conveniences: Ctrl+P Quick Open and refresh of the current native workspace. No additional dependencies. The release page now describes 0.1.1.

Problems and fixes: an early production build preceded the profile agent's final default-extension change, so the final build is rerun from the coordinated source. Browser smoke test initially failed due to a stopped preview process; starting preview and test in one command recovered. First smoke test confirmed reload persistence, actual Monaco light theme/minimap, Swift completion, quick open, refresh, reset, no runtime exceptions and no external network requests. Reviewed the extension and profile screens and reset scroll position when entering a different page. Tests: 14 root JS tests and 3 VS Code extension tests passed. Windows compilation and installer remain pending CI for this version; physical device and native preferences restart still need owner verification. See PROFILE-UPDATE.md, PROFILE-AGENT.md and EXTENSIONS.md.

Final synchronized frontend production build passed. Extended Chromium smoke test passed again, including default SwiftUI snippet pack, controls and saved preferences, actual Swift suggestion widget, reset, no page errors or external requests. Native 0.1.1 remains a separate Windows build/install check.

Source commit: `66ce203e1f655dddad0628724a4ea3bf36a53de8`. Focused extension browser test commit: `17645c41efeeec9d19d0e15b3ba5ce7141bf8405`. Build-only Windows workflow triggered on `d923f69f42362f8c5836e2e2a3e03fde3d9fa6ce`: https://github.com/Lilqee29/Xdev/actions/runs/50942565908. Windows runner already passed TypeScript and all 17 JS tests; packaging is still pending. No new installer has been confirmed at this point.

Windows CI attempt 50942565908 failed during Vite build after all 17 JS tests passed. On Windows the extensionless import `./Extensions` incorrectly resolved to lowercase `extensions.mjs`, rather than the React component `Extensions.tsx` (case-insensitive lookup). Renamed the component to `ExtensionManager.tsx`, updated its import, and added a module basename uniqueness regression test. Linux production/browser verification is rerun for the renamed source; the Windows workflow must be retried before claiming an installer.

Correction commit `2a0f0712e6d42a6a6dc0cd54823f116c0b0d8c5d`: now 15 root JS tests, 3 VS Code tests, corrected local production bundle and extended browser smoke pass. Retry commit `93e134d2261d4e6b077743aef12ec7eb6112ea37` triggered Windows run https://github.com/Lilqee29/Xdev/actions/runs/50942906134. At this entry CI is running, no installer confirmed. The previous working 0.1.0 artifact is unchanged.

0.1.1 corrected Windows run 50942906134 completed successfully with all steps passing. Artifact 17498689974 (4,721,678-byte ZIP), SHA-256 `55d8f9d03a07081b8af22893fcdbacfab335f34840bfc69686984742cd947f72`, expires 2027-03-22. Download: https://github.com/Lilqee29/Xdev/actions/runs/50942906134/artifacts/17498689974. This is the previous visual design.

## 0.1.2 — Midnight design, release monitor, setup wizard
Author: ChatGPT (lead agent), with UI, upstream and onboarding agents — 2026-12-22.
The owner requested a more polished AI-editor-like interface with deep navy/black, ice-blue accents and generous spacing, plus live xtool GitHub release checks and guided setup that detects and skips installed tools. XDev now uses an original midnight visual system, not a copied proprietary interface. The setup page becomes a three-step wizard (Detect, Tools & location, Connect), auto-starts on first native launch, checks existing tools and preserves them. Native download staging uses the user's selected folder; only the official xtool stable Linux AppImage is downloaded and checksum-verified, without executing it or modifying PATH. WSL/Swift/system packages and Apple SDK/login remain guided manual steps. The GitHub monitor polls only when opted in and visible. No arbitrary network URLs, no Apple sign-in access, no silent installs. See MIDNIGHT-UPDATE.md and component-specific notes. Native device tests are still pending.

Final 0.1.2 frontend: TypeScript compile, 15 root JS and three extension JS tests, production build and all three Chromium browser scripts passed. Browser UI tests include mocked first-run native detection/skip/fetch, completion persistence, mock upstream version comparison, Swift snippet insertion, and no external network requests or page errors. Reviewed midnight screenshots; fixed retained scroll position when switching onboarding steps. Native tests are written but not run locally (Rust toolchain unavailable). The real WSL download and Apple/device setup remain owner tests. Official xtool release API inspected separately confirms the current stable endpoint exposes a SHA-256 digest for its x86_64 AppImage; actual download not attempted in this development environment.

0.1.2 source and actual rendered screenshots committed to GitHub (`48d1058dc44aa37546fda72e0caf6d12fc65c428`). Build-only workflow commit `306904fb7db30775027c402a75f9af3f447b51ff` triggered Windows run https://github.com/Lilqee29/Xdev/actions/runs/51030760123. Native compile, Rust unit tests, NSIS artifact and actual hardware remain pending at this entry.

0.1.2 Windows build run 51030760123 succeeded; artifact 17536611318 is a 5,702,927-byte installer ZIP, SHA-256 `a76677750ec31df298acfcdea62911ffcf48c376e557d180aed7a85263987e18`. Physical-device validation is still pending.

## 0.2.0 — Editor interoperability
Author: ChatGPT — 2026-12-22.
Owner requested a substantial editor update, code beautification and VS Code compatibility/import. Retained Monaco and Tauri, implemented real document formatting with Swift toolchain integration, supported settings migration, safe static VSIX/JSON snippets, local pack management and additional file types. Added MIT jsonc-parser and fflate with notices. Deliberately did not implement arbitrary extension activation, marketplace, cloud settings sync or credential import. Local TypeScript, 20 JS tests and production build pass; Rust compiler and Swift unavailable locally. Native Windows installer build and physical device validation are separate. See EDITOR-INTEROP.md and TEST.md.

Editor migration Chromium smoke passed: import JSONC settings, bounded static VSIX with ignored executable entry, toggle pack, reload persistence, insert actual Monaco Swift suggestion and format JSON in the editor; no page errors or external requests. Initial smoke was blocked by the expected unsaved-change confirmation when switching files; accepting that explicit dialog fixed the test. The browser test proves the editor features, not the native Swift process.

All three prior Chromium regression smoke tests and all three existing VS Code extension unit tests also passed. Source commit `c3056eafb8ea14614ecbae30b3ca07821cc0f1f2`; Windows build triggered on `aeb7a8fa1c9978832d7a56ecbf1cce5592b8362f` at https://github.com/Lilqee29/Xdev/actions/runs/51034248833. CI pending at this entry.

0.2.0 Windows CI produced verified artifact 17536378828, 5,744,697 bytes, SHA-256 `328676dad74d1e6641e01a54b905103f7104c94208d6c0ae29de0bebee61ce26`; https://github.com/Lilqee29/Xdev/actions/runs/51034248833/artifacts/17536378828.

## 0.3.0 — Ink workspace and diagnostics
Author: ChatGPT — 2026-12-22.
Owner requested a cleaner charcoal UI and practical project/file creation, code lint/errors and fast testing. Original editor design, new project starter and no-overwrite confined file creation, memory-only scratch, real Monaco Problems panel, JSON and TS/JS checks, native Swift syntax parsing, fixed build-only xtool action. No new dependencies, no arbitrary scratch execution, no full Swift LSP. See INK-WORKSPACE.md and TEST.md. Problems and fixes: JSON correction browser test initially left trailing characters because Ctrl+A didn't select every character in Monaco; explicit control-home/select-to-end/delete fixed it. Per-file Monaco path changes led to canceled worker promises during migration regression; retained the previous single editor model and reran all tests. Twenty root JS tests, 3 extension tests, production build, five Chromium browser suites and a sixth mocked IPC suite passed. Screenshots are actual browser renders. Native Rust, WSL Swift parser, starter build and physical phone tests pending at this entry.

0.3.0 source commit `95f11cda73810949b408f1c4b9553015658d8719`, CI-only trigger `864e70991eecdaad6a7b73a39506e1bdf43332ea`, Windows run https://github.com/Lilqee29/Xdev/actions/runs/51036897248. Installer pending. Previous 0.2.0 installer remains verified.

0.3.0 Windows run 51036897248 failed during Rust compilation: E0283 ambiguous `.into()` in syntax_check.rs. No artifact was uploaded. 0.4.0 explicitly changes it to `.to_owned()`; new native compilation pending. 0.2.0 remains the latest verified installer.

## 0.4.0 — Swift development engine
Author: ChatGPT — 2026-12-22.
Implemented opt-in scoped SourceKit-LSP stdio bridge, native WSL cwd/URI resolution, full/incremental document synchronization, bounded protocol messages and request queue, Monaco completion/hover/diagnostics and project-local definition/references. Added retained dirty tabs, save all prior to build, read-only reference split, bounded literal project search and user-confirmed standalone Swift scratch execution (fixed timeout argument array, temporary filtered stdout, not a sandbox). No additional dependencies. General-purpose terminal, editable split, actual real SourceKit/BSP and hardware validation remain open. SwiftUI cannot run as Linux scratch. Fixed initial local editing script error (a Python variable shadowed the file path), then compile and tests passed. 24 root JS tests, 3 extension tests, production compile/bundle and all seven Chromium browser integration suites passed twice, including mock native SourceKit completion, diagnostics, navigation, retained edit tabs, reference split, search, scratch output and disconnect. Rust/Swift unavailable locally; Windows CI required; screenshot is mock-server renderer, not real native proof. Details in SWIFT-ENGINE.md and TEST.md.

0.4.0 source commit `a7b4ffb6095fe7ce1be6aaeaeda5cc711a051d26`, build-only trigger commit `8d446964a597880c645c67960537b9d32d74091e` and Windows run https://github.com/Lilqee29/Xdev/actions/runs/51040003627. Native build pending; verified fallback 0.2.0.

## 0.5.0 — Agent-ready workspace synchronization
Author: ChatGPT (lead agent) · 2026-12-22.
MCP work left untouched for parallel agents. Added active-file polling and focus/manual refresh, external change flags, Monaco side-by-side review, exact-version guarded Rust saves and save-all. 28 JavaScript tests passed; mocked native Chromium smoke verified external edit, diff, keep editor, stale save refusal and disk reload. First browser attempt could not connect to separately launched server; running server and test in the same shell fixed it. Rust compiler unavailable locally; native CI and physical device gates remain. No automatic merge or cross-process locking. See WORKSPACE-SYNC.md.

## 0.6.0 reliability update — ChatGPT, 2026-12-22
Source changes based on the owner’s USB troubleshooting and session log. See [Device Lab](DEVICE-LAB.md) for fixes, limits, and retest order. The existing 0.5.0 main branch remains the known baseline until the candidate is verified.

## 0.6.1 — ChatGPT, 2026-12-22
Owner requested nested folders, deletion, icons, marketplace and MCP guide. See [workspace update](WORKSPACE-061.md) for implemented scope, local verification and retest checklist. The 0.6.0 Windows run initially failed on the MCP version assertion and was restarted after correcting the version comparison.

- 0.8.0 settings UI (ChatGPT UI agent): central Settings shell, connection mode selection, managed wireless pairing/discovery/connect controls, protected output label, draggable and keyboard-adjustable explorer/device/output panels, strict local geometry persistence, setup and device-tools integration. Physical-device testing of these new UI flows remains pending; mocked native tests verify rendering and command routing only.

## 0.8.0 — Wireless-first integration
Author: ChatGPT (lead), wireless/backend, workspace UI and marketplace collaborators — 2026-12-22.
Owner proved the Windows classic wireless pairing/tunnel/installation after a narrow temporary firewall rule and a signed WSL IPA build, with USB disconnected. See WIRELESS-BASELINE.md. Source implementation integrates that route, optional userspace mode, device settings, persistent panel sizing, protected progress, explicit USB sharing and pairing checks, opt-in isolated missing Windows device package installation and reviewed static Open VSX downloads. Existing MCP and editor workflows retained. See XDEV-080.md for problem/fix log and acceptance tests. Native Windows compilation and physical GUI hardware tests are separate gates.

- 0.8.1 (ChatGPT): live Wi-Fi status and Run wait, interactive PTY terminal, clearer reviewed snippet installation; see docs/XDEV-081.md.

- 0.8.2 (ChatGPT): clean setup activation and prompts, wireless transition check, general workspaces, monochrome icon; see docs/XDEV-082.md.
- 0.8.3 (ChatGPT): native local recent project history, restore editor tabs/cursor, optional reopen, safer workspace read/close and terminal origin; owner confirmed hotspot. See docs/XDEV-083.md.
- 0.8.4 (ChatGPT): standalone signed IPA, last verified connection reconnect, native preflight reservation/cancellation, stage progress and timeout recovery. UI/UX handoff prepared; see docs/XDEV-084.md and docs/UI-UX-HANDOFF.md.
- 0.8.5 (ChatGPT): bounded, approved wireless DVT screenshot in device panel; memory-only terminal continuity across application pages. 0.8.4 Windows CI passed. See docs/XDEV-085.md.
- GitHub organization (ChatGPT): current README, six browser-demo screenshots, contribution/security guidelines, PR template and policy check, first preview release notes and guarded publication workflow.

## 23 December 2026 — 0.9.0 interface redesign
Author: ChatGPT. Owner verified 0.8.5 wireless screenshot capture. Applied the supplied PDF's general desktop split-view navigation and review principles; kept XDev's own visual identity and native backend. Added Home, command center, searchable settings, appearance options, local diff and improved snapshot controls. See [0.9.0 notes](XDEV-090.md). Windows/hardware regression remains a separate release gate.

- 0.9.0 Studio refinement (ChatGPT): second design review, inset workspace, simplified editor chrome, redesigned home and searchable settings styling, optional navigation labels; see docs/XDEV-090.md.

- 0.9.0 Quiet Settings Studio (ChatGPT): neutral-first palette, configurable chrome, editor controls and remappable command shortcuts. See docs/XDEV-090.md.

- 0.9.0 collaboration foundation (ChatGPT): local Teams & GitHub settings and root-scoped source control; 44 unit tests, browser mock and local CLI passed. Native Windows acceptance pending. See docs/XDEV-090.md.

- 0.9.0 diagnostic patch (ChatGPT): owner-confirmed post-compilation Run failure even with verified Wi-Fi connection. Compared 0.8.5 and 0.9.0 signing/monitor code; identical before this patch. Added stage tracking, fixed uppercase `Error:` handling and classified known upstream errors without forwarding sensitive strings. Root cause and hardware recovery remain unverified; see TEST.md.
- 0.9.0 follow-up (ChatGPT): owner reproduced Apple profile creation HTTP 409 at provisioning 66% directly through xtool. Added specific no-eligible-devices diagnostic and documented distinct developer-team registration vs wireless pairing; no signing recovery has been verified yet.
- 0.9.0 hardware milestone (ChatGPT): owner confirmed device list initially empty, successful registration via device-targeted USB Run (USB install then stalled), ENABLED developer device, and successful Wi-Fi installation/launch afterward. Owner also confirmed Wayfarer was installed and worked on the phone. No Home Screen widget was shipped. Documented confirmed cause, recovery, unknown trigger and planned searchable Settings FAQ/preflight/WidgetKit validation in DEPLOYMENT-FAQ.md. Owner requested documentation only; no further implementation, tests, builds, merge or release.

- 0.9.0 reliability implementation (ChatGPT): owner approved continuation. Added explicit read-only developer-team check using the existing project-selected xtool launcher, bounded output and counts-only IPC; searchable FAQ, context-specific Troubleshoot action and mock screenshots. Initial Windows basename test caught case collision, fixed through module rename. TypeScript, all 47 JS tests, production build and mocked browser test passed. Native Windows and real-device regression pending; no automatic registration, credential or pairing changes, and no WidgetKit claim.

- 0.9.0 release organization (ChatGPT): Windows run 51372717730 finished successfully; installer artifact 17679662439 exists. Rebuilt README, updated screenshot gallery, created architecture diagrams, documentation index, credits, release draft, acceptance matrix and GitHub issue forms. Stable 1.0 remains gated on owner acceptance and a version-matched installer.

- 0.9.0 candidate release QA (ChatGPT): owner reported tests good. Verified all 162 tracked code/test files against commit 9402affa; local 69 tests, Windows 48 Rust tests, 19 browser smoke suites, compilation and packaging passed. No source or test changes. See RC1-QA.md for exact installer and limitations.

- 1.0 RC1 public early access (ChatGPT): owner confirmed Stillfresh build, signing, install, launch and screenshot on a real iPhone following a SwiftUI Section fix. Widget gallery failed; backend sync and third-party libraries are not validated. MIT selected by maintainer. Added real-device screenshots, public troubleshooting, release notes and roadmap; no feature changes.
