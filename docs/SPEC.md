# XDev — working specification
Author: ChatGPT (lead agent)

The owner has explicitly requested simultaneous standalone prototype and extension development, ahead of the original sequential phase plan. Preserve the unreached gates rather than claiming completion.

## Phase 0 — hardware proof
- [x] USB Hello World launches (owner-reported; not independently reproduced here).
- [ ] Validate screen viewing/touch on iOS 27.2.1 using existing pairing.
- [ ] Validate wireless reconnection and deployment; keep USB fallback.

## Preview scope
- [x] Organize verified resources and test checklist.
- [x] Build original Tauri/Rust desktop shell with project explorer, text editor, setup, release notes, and development log.
- [x] Implement native Tauri commands and documented xtool Run, local cancel, setup probes, safe file access.
- [x] Scaffold VS Code extension for WSL with Run, cancel, logs.
- [x] Compile TypeScript, build Vite frontend, and run JavaScript tests.
- [x] Compile/test Rust on Windows, package NSIS and confirm an actual installer artifact.
- [ ] Publish a public GitHub Release only after approval.
- [ ] Install the unsigned preview on the owner’s PC and test native IPC and physical iPhone deployment.

## Future scope — NOT delivered by this preview
Full Swift LSP, diagnostics and navigation, app process termination on iPhone, network deployment transport, in-editor live preview, guided dependency installation, automated AI repair; Code-OSS fork and Expo support remain later decisions.

## 0.1.1 — owner-requested extension and local profile update
- [x] Local preferences and optional display alias (no external account auth or secrets).
- [x] Bundled editor feature catalog and Swift snippet providers; enable/disable, search and filter.
- [x] Quick file open and project refresh.
- [ ] Verify native installer and persisted preferences on the owner's Windows PC; run physical deployment test.
- [ ] Design external extension sandbox and account synchronization separately before implementation.

## 0.1.2 — Midnight workspace and upstream updates (owner requested)
- [x] Original dark navy/ice-blue visual direction and more spacious design; preserve workspace functionality.
- [ ] Verify native xtool release checker (fixed official GitHub API, offline failure, local version and release comparison) on the installed Windows app.
- [ ] Real iPhone test, wireless deployment and screen control remain separate gates.
- [x] First-run setup wizard and safe detection of existing prerequisites; native folder selection and checksum-verified xtool staging.
- [ ] Native Windows first-run onboarding/download/skip flow verified with a clean and already configured WSL environment; explicit user activation of downloaded CLI and signing setup remain manual.

## 0.2.0 compatibility expansion
Editor document formatting and explicit user-file imports of supported VS Code settings and static snippets are implemented. The native runtime is not a VS Code extension host. See [EDITOR-INTEROP.md](EDITOR-INTEROP.md) for precise support and trust boundaries.

## 0.3.0 — Ink workspace and diagnostics
- [x] Near-black original editor theme, simplified welcome and optional panels.
- [x] Project, confined new file, and scratch workspace creation.
- [x] Problems panel with live Monaco diagnostics, explicit JSON/TS/JS and Swift syntax checks, build-only action.
- [ ] Native Windows creation, Swift parser and build-only real toolchain verification. Full Swift LSP and runtime scratch execution remain separate.

## 0.4.0 — Swift development engine
- [x] Opt-in scoped native SourceKit-LSP bridge, completion, hover, diagnostics, project-local definition/references.
- [x] Multi-file in-memory tabs, read-only reference split, project search, trusted standalone Swift scratch execution.
- [x] Protocol/unit and mocked-native renderer tests.
- [ ] Native Windows compilation and WSL SourceKit/BSP and scratch execution validation; actual device tests, writable split, full terminal and crash recovery remain separate.

## 0.5.0 — Agent-ready workspace synchronization
- [x] Active-file external change checks; manual all-open-tab review and file tree refresh.
- [x] Monaco disk/editor diff, preserve unsaved buffer, explicit version selection.
- [x] Expected-version guarded native saves and save-all; add native regression test.
- [x] TypeScript, unit tests and mocked-native browser smoke.
- [ ] Native Windows CI, actual external filesystem edits and installer verification. No atomic cross-process lock or automatic merge yet.

## 0.6.0 (Proposed) — Simplified UX, Zero-CLI USB Setup & Wireless Lab
Based on live Windows/WSL/iPhone QA (`docs/TEST.md`):
- [ ] **Zero-CLI Swift & `swiftly` detection**: Probe `/opt/swiftly/toolchains/*/usr/bin` automatically in WSL when `wsl.exe --exec swift` is not in `/usr/local/bin`, eliminating manual symlink steps.
- [ ] **Scratch-mode Swift formatting**: Allow `format_swift` to run in Scratch mode without requiring an opened project `launch_path`.
- [ ] **One-click USB Connect, Revert & Drop-Watchdog**: Integrate `usbipd list`, click-to-attach (`usbipd attach --wsl --busid`), one-click **Revert** (`detach`), live `lsusb`/`usbmuxd` logs with **Copy**, and a drop-detection timer into `SetupWizard.tsx` Step 3 (`Connect`).
- [ ] **Actionable USB/xtool recovery**: Detect `LockdownClient.Error.muxError` and `opTimeout` with a single-click **Refresh USB & Retry** action; filter `[Provisioning] ...%` progress lines out of `parseBuildDiagnostics` in `mcp/src/parsers.ts`.
- [ ] **Simplified workspace & MCP polish**: Exclude `xtool/` build artifacts from `list_files`, clarify **Run Script** (terminal `print()`) vs **Run on iPhone** (SwiftUI app) in the toolbar, and warm up `sourcekit-lsp` for `xdev_lsp_hover` / `xdev_lsp_definition`.
- [ ] **Experimental Wireless Lab (building on `V07` pass)**: Test `pymobiledevice3` wireless developer tunnel + `serve-web` (`V04`, `V05`, `V09`), wireless `xdev_screenshot` (`V02`, `V03`), and wireless deployment feasibility (`V08`), keeping USB as the reliable baseline.

### 0.6.0 candidate implementation status
See [Device Lab](DEVICE-LAB.md) for implemented scope and verification. USB ownership controls and redacted layer-by-layer checks are implemented in source; automatic retry, driver remediation, wireless transport, screen capture, and full hardware validation remain open.

## 0.6.1 — Owner feedback
Source implementation of hierarchical file explorer, confined folder creation and guarded file deletion, language icons, Open VSX metadata search, and copyable MCP setup guide. [Retest plan](WORKSPACE-061.md). Full VS Code extension execution, automated install, recursive deletion and native hardware validation remain open.

## 0.8.0 — Wireless-first integration (owner approved)
Skip 0.7.0. Preserve 0.6.1's project/editor/MCP functionality. See [owner-confirmed baseline](WIRELESS-BASELINE.md). The user explicitly approved implementation after the manual wireless installation succeeded.
- [x] Record real hardware CLI pairing, developer tunnel, signed IPA and installation evidence with no private identifiers.
- [x] Implement managed wireless pairing, discovery, connection, signed build and install. Native and real-device GUI verification separate.
- [x] Central Settings / connection modes, resizable and collapsible workspace, protected operation progress.
- [x] USB sharing controls with explicit consent and independent pairing/readiness checks.
- [x] Compatible static snippet marketplace installation without external runtime code execution.
- [ ] Full regression suite and native Windows CI installer (unsigned preview).
- [ ] Physical GUI device test, sleep/reconnect test, clean setup and manual app launch.
- [ ] 1.0: public release and professional README/screenshots after owner approval and successful acceptance tests.

## 0.8.3 — Reliability continuation
- [x] Local project recents, optional reopen and editor metadata restore.
- [x] Record owner-confirmed hotspot and home-network success separately.
- [x] Add source-level close and workspace path checks; native confirmation remains a test item.
- [ ] Verify Windows installer, native restore, close protection, terminal origin and hot-switch network behavior on real hardware.

## 0.8.4 — Deployment reliability
- [x] Standalone signed IPA command with artifact confinement.
- [x] Reconnect last verified device in the same process, no automatic pairing.
- [x] Native preflight guard and stage/elapsed progress, cancellation prevents next stage.
- [ ] Native Windows CI and real hotspot/USB/failure/reconnect/IPA test.
- [x] Prepare UI/UX page inventory and acceptance gates for owner-supplied references (no 0.9 redesign yet).

## 0.8.5 — Device snapshot and terminal continuity
- [x] On-demand wireless screenshot with explicit consent and bounded binary IPC.
- [x] Keep terminal views and scrollback across page navigation, memory only.
- [ ] Windows CI and owner hardware validation of screenshot and terminal continuity.

## 0.9.0 — Original refined workspace (owner approved)
- [x] Record owner-confirmed 0.8.5 wireless screenshot pass.
- [x] Home, command center, Files/Changes local diff, searchable settings, appearance settings and explicit panel controls.
- [x] Refine snapshot inspector while preserving consent, local clearing and managed deployment.
- [ ] Windows installer and real-device regression; live screen streaming/control remain future work.

## 0.9.0 — Collaboration foundation (owner requested)
- [x] Local team records, member role labels and GitHub repository associations.
- [x] Root-scoped Git status, diff, per-file staging, commit, origin and explicit non-force branch publish in source; mocked renderer workflow.
- [ ] Windows native compilation, Git credential helper and disposable GitHub repository acceptance (no actual remote publish in this development environment).
- [ ] Real shared teams, invitations/permissions, branch/PR workflow and sync.

## 0.9.0 reliability milestone — owner approved
- [x] Record owner-confirmed HTTP 409 registration recovery and successful wireless installation/launch after USB registration; original reason the list became empty remains unknown.
- [x] Record owner-confirmed Wayfarer multi-screen SwiftUI app deployment and launch; individual QA cases still pending.
- [x] Settings → Help & FAQ, searchable symptom/recovery guidance and links to documentation.
- [x] Implement privacy-preserving, user-triggered developer-team registration check; no automatic registration, pairing reset, certificate/profile deletion, or unapproved account changes.
- [ ] Validate an actual WidgetKit extension and Home Screen gallery visibility on hardware (Wayfarer has in-app cards only).
- [x] Owner approved continuation.
- [ ] Windows native compilation and owner acceptance of the in-app check and wireless regression. See [deployment FAQ and incident](DEPLOYMENT-FAQ.md).
