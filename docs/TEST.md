# Manual verification: physical iPhone and Windows
**Author: ChatGPT (Research agent) — 2026-12-22**

A Linux development container cannot reproduce a paired Windows/iPhone environment. All unchecked items below are pending owner testing; automated unit/build status is recorded separately. Do not share device name, serial number, UDID, LAN address, pairing records, Apple ID, account tokens, screenshots with notifications or signing secrets in public logs.

## Baseline (owner's report)

- [x] A native Swift Hello World built and opened on the physical phone using USB in the existing xtool environment (owner-reported, not independently rerun).
- [x] Owner reports iOS 27.2.1 and Xcode archive 27.1 (recorded, not independently inspected).

## Windows app and USB

- [ ] Obtain the actual built Windows installer from the release/artifact location reported by the project.
- [ ] Confirm installer is the expected XDev build; install and open it. Record version and whether installation succeeds. If signing or reputation prompts appear, investigate them; do not bypass by default.
- [ ] Verify first-run checks match existing WSL distro, Swift SDK, xtool and optional tools.
- [ ] With existing Hello project opened, attach/unlock the iPhone using the previously working USB configuration. Verify device availability, without retaining its identifiers in shared logs.
- [ ] Edit the sample's visible text and save. Run via XDev and verify that the changed native app launches on the real device.
- [ ] Introduce a harmless Swift syntax error and confirm failed build state and actionable error; restore correct source.
- [ ] Try canceling a running build and verify it is not shown as success; restart if needed.
- [ ] Unplug device, retry Run and verify the UI explains USB/trust recovery.
- [ ] Confirm changing local project folder or closing the app does not expose credentials or spawn stranded child jobs.
- [ ] Uninstall XDev on a test environment without losing the source project or existing WSL toolchain.

## USB mirror and input (independent proof)

- [ ] Install the external viewer CLI from its [official installation guide](https://doronz88.github.io/pymobiledevice3/latest/installation/) on the host that owns the USB connection.
- [ ] Confirm the phone is unlocked, in Developer Mode and no foreground camera/microphone app is active (per [mirroring requirements](https://doronz88.github.io/pymobiledevice3/latest/guides/screen-mirroring/)).
- [ ] Run `pymobiledevice3 mounter auto-mount` and then `pymobiledevice3 developer core-device display serve-web`.
- [ ] Open `http://127.0.0.1:8080/` in a browser on the same PC. Confirm live motion, orientation and visible app text.
- [ ] Tap a button and swipe in the preview; observe real device interaction.
- [ ] Take a local screenshot of a non-private test app, and verify that the frame captures the changed Hello text.
- [ ] Verify the integrated preview or provided external viewer action if available in this release; distinguish external viewer from embedded preview.
- [ ] Disconnect and reconnect; verify error/recovery. Stop the viewer; confirm phone control is no longer available.

## Optional Wi-Fi acceptance

This is not yet a substitute for USB. Test only after the wired baseline is healthy and Wi-Fi enabling is accepted by the phone owner.

- [ ] Follow [device transports](../resources/device-transports.md) to enable Wi-Fi lockdown during a trusted USB connection.
- [ ] Place both PC and phone on the same trusted private network; unplug the cable, then confirm Bonjour discovery.
- [ ] Validate a trusted read-only network device query; annotate connection only as "discovery/read proven."
- [ ] Test standalone signed Hello deployment without USB; annotate "wireless deploy proven" only if the changed build launches on the physical phone.
- [ ] Test wireless screen streaming and touch in a separately proven tunnel or mux path; do not append unsupported CLI flags.
- [ ] Confirm stable operation after one minute and recovery after Wi-Fi loss, paying attention to iOS 27.2 heartbeat limitations.
- [ ] Return to USB mode successfully; disable the experimental Wi-Fi setting if no longer desired using the upstream guide.

## Result template (safe for repository)

| Item | Result (pass/fail/blocked) | Observed behavior (redacted) | Next step |
| --- | --- | --- | --- |
| Installer / app launch | Pending | — | Owner |
| USB deployment through XDev | Pending | — | Owner |
| USB viewer/input | Pending | — | Owner |
| Wireless discovery / trusted read | Pending | — | Owner |
| Wireless deploy | Pending | — | Owner |
| Wireless viewer/input | Pending | — | Owner |

Stop after three attempts at the same failure and add the redacted problem to `docs/BLOCKED.md` before proceeding. No authentication prompts or high-risk device/system changes should be automated.

## 0.1.2 native onboarding and release monitor
- [ ] Launch fresh XDev: Setup opens and scans. Confirm no download prompt when a working xtool command is detected. Confirm the documented darwin SDK check is accurate for your toolchain.
- [ ] In a separate WSL environment without xtool, test download into a user-owned folder; verify the AppImage checksum, progress, cancel-folder behavior, repeat-stage skip, and refusal to overwrite a conflicting file. This is staging, not installation.
- [ ] Follow the official manual activation instructions if required; rescan the relevant WSL distribution. Do not send Apple credentials, signing data or SDK archive to XDev.
- [ ] Test Updates online/offline and check version against official release notes. Toggle monitoring; close the page to stop it. No software update should be installed by monitoring.
- [ ] Finish setup and restart the app. Verify onboarding completion, profile and extension preferences persist.

## 0.2.0 editor interoperability (native owner checks)
- [ ] Import a JSONC settings file and snippet-only VSIX; verify settings and packs after restart. Confirm unsupported executable extensions are not installed.
- [ ] Open a valid Swift file in the existing project using Swift 6+ in WSL. Format, undo and redo. Save, reopen and confirm exact formatted content.
- [ ] Try an invalid Swift file or unavailable formatter. Ensure source is not overwritten; disable format-on-save to save unformatted code.
- [ ] Format JSON/JS/TS/HTML/CSS, test custom tab size and format-on-save, then test on real hardware as described above.

## 0.3.0 native owner check
- [ ] Create a new named SwiftUI project in a chosen Windows or WSL folder. Verify the four generated files. Attempt same name again; confirm refusal and original files unchanged.
- [ ] Create Sources/<name>/NewFile.swift, edit/save, reopen. Confirm duplicate and traversal paths fail; no external file modified.
- [ ] Create a scratch Swift file. Check a valid expression and an invalid one, then fix and recheck. Confirm line/column navigation, no file writes, default WSL target. Close scratch; memory-only content is lost.
- [ ] Build only the starter using the owner's working WSL environment (confirm no device deployment). Then test regular Run on a trusted device.
- [ ] Verify TypeScript type errors and JSON syntax errors live in Problems. Confirm native 0.2.0 formatting, settings migration, onboarding and extension behavior still work.

## 0.4.0 hardware/toolchain checks
- [ ] Open a trusted xtool project (existing BSP config if applicable); Connect SourceKit. Test real Swift completion, hover, type errors, definitions and references, including after unsaved text changes. Disconnect and switch projects; confirm no old results leak.
- [ ] Try a known working project with iOS imports, verify actual SDK/build flags, index and version; do not assume SwiftUI availability on Linux.
- [ ] Test dirty tabs and read-only split; project build saves active and other dirty tabs before execution. Search and navigate to match.
- [ ] Run a trusted standalone Swift scratch print script in default WSL. Check stdout, failure, timeout and output limits; verify no secrets or untrusted code are entered. The script runs with user permissions, not sandboxed.
- [ ] Confirm native previous 0.3.0 project creation and syntax check compile, installation and iPhone Run.

## 0.5.0 Windows + WSL + MCP QA observations (2026-12-22)

### Installer & baseline
- [x] Obtained `XDev_0.5.0_x64-setup.exe` from GitHub Actions run `51047829101` (5,837,771 bytes, SHA-256 `B7BEEF77BAE9135F5BDA9D1F3BF7C7586DEA10F3BA7E5B39E25DFAB169087208`), installed per-user (`AppData\Local\XDev\xdev.exe`), and launched cleanly.
- [x] Live `xdev-mcp 0.2.0` stdio QA (`M01`–`M13`) passed all 13 checks after resolving the WSL `swift` path issue below, including `xtool dev build` (`Build complete! (24.61 secs)`).

### Challenges encountered & fixes
1. **`wsl.exe --exec swift` failed with `swiftly` shim**:
   - *Symptom*: Interactive WSL showed Swift 6.4.3 (`darwin` SDK) and `xtool 1.26.0`, but XDev Setup flagged **Swift CLI**, **Swift SDK command**, and **iOS SDK** as missing (`execvpe(swift) failed`, then `Could not load swiftly's configuration file at ~/.local/share/swiftly/config.json`).
   - *Cause*: `wsl.exe --exec` skips interactive shell startup (`~/.bashrc` / `/opt/swiftly/env.sh`), so `PATH` and `SWIFTLY_HOME_DIR=/opt/swiftly` were unset.
   - *Fix*: Symlinked the toolchain binaries directly into `/usr/local/bin`:
     `sudo ln -sf /opt/swiftly/toolchains/6.4.3/usr/bin/swift /usr/local/bin/swift` (and `swiftc`, `sourcekit-lsp`).
   - *Open follow-up*: Consider documenting `swiftly` direct-toolchain symlinking in XDev's Setup guidance.
2. **Plain folder vs. xtool project (`Choose an xtool project containing Package.swift and xtool.yml at its root`)**:
   - *Symptom*: Opening a plain folder containing only `NewFile.swift` allows syntax checks/scratch runs, but **Run project** / **Build** rejects it.
   - *Fix*: Use **New project** (or add `Package.swift`, `xtool.yml`, and `Sources/<Name>/...`). After scaffolding `XDevQATest`, `xtool dev build` compiled `XDevQATest.app` in 23.71s.
3. **Optional tools (`usbmuxd` / `pymobiledevice3`)**:
   - *Observed*: `USB passthrough` (USBIPD) and `xtool` detected; `USB mux` (`usbmuxd`) and `Device tools` (`pymobiledevice3`, `V01`: `available: false`) were not detected.
4. **Desktop UI bug observed — `Format` in Scratch workspace (`E06` / `0.5.0`)**:
   - *Symptom*: Clicking **Format** on `Scratch.swift` inside **Scratch workspace** shows `Formatting unavailable: Error: Swift formatting requires the native Windows app with Swift 6+ in WSL. Try example.json in the browser demo.` even when Swift 6.4.3 is working in WSL.
   - *Cause*: `formatter.rs` `format_swift` requires `launch_path` (`Open a project first.`), which is `None` in Scratch mode.
5. **Live `XDevQATest` MCP tool sweep (`xdev-mcp 0.2.0`)**:
   - *Passed*: `xdev_open_project`, `xdev_check_setup`, `xdev_check_swift`, `xdev_format_swift` (`apply: false`), `xdev_lsp_completion` (`hasItems: true`), `xdev_build` (`Build complete! (1.81 secs)` incremental).
   - *Observed limitation — `xdev_lsp_hover` & `xdev_lsp_definition` returned `result: null`*: Because `querySourceKitLsp` spawns a fresh one-shot `sourcekit-lsp` process per call and queries immediately after `didOpen`, background indexing / BSP warm-up has not completed yet.
   - *Observed limitation — `xdev_list_files` includes `xtool/*.app/Info.plist`*: After `xtool dev build` writes `xtool/XDevQATest.app/`, `xtool` is not in `SKIPPED_DIRS`, so `xtool/XDevQATest.app/Info.plist` appears in project file listings.
   - *Observed — `xdev_screenshot` (`V02`)*: Returned `isError: true` with actionable guidance because `pymobiledevice3` is not installed (`available: false`, `host: "none"`).
5. **USBIPD + iOS 27.2.1 physical device deployment findings (`D03` / `D08`)**:
   - *USB drops (`Disconnected` after ~10s)*: `scripts/usb-setup.ps1` detected `BUSID 1-7` (`05ac:12a8`) dropping from `Attached` back to `Shared`/`Disconnected` between runs.
   - *Stale `usbmuxd` socket (`LockdownClient.Error.muxError`)*: Running `xtool dev` in WSL after USB re-attachment failed with `Error: LockdownClient.Error.muxError` until `usbipd detach` + `usbipd attach` refreshed `usbmuxd`.
   - *Post-connect `opTimeout` on unplug (`D07`)*: After cycling `usbipd` (`usbmuxd` PID `7423`), `xtool dev` built (`1.67 secs`), unpacked, prepared, provisioned, signed, packaged, and reached `[Connecting] 100%`; when the phone was physically unplugged, `xtool dev` exited `1` with `Error: opTimeout`.
   - *False-positive diagnostic on `[Provisioning]` progress*: `parseBuildDiagnostics` in `mcp/src/parsers.ts` matched `[Provisioning] 0%..100%` progress lines as signing errors.
   - *Simplified solutions needed for next release*:
     1. **One-click USB Connect / Reset / Watchdog inside XDev Setup**: Integrate `usbipd list` → `attach` → `detach` (revert) + drop-timer and `LockdownClient.Error.muxError` auto-refresh directly into the XDev UI instead of manual PowerShell/WSL steps.
     2. **Clearer `opTimeout` & `muxError` guidance**: Detect `opTimeout` / `muxError` in both XDev and `xdev-mcp` and show a single-click "Refresh USB & Retry" action; ignore `[Provisioning] ...%` progress lines in `parseBuildDiagnostics`.
     3. **Document `swiftly` direct-toolchain symlinks** in XDev Setup so `wsl.exe --exec swift` works out of the box.
6. **Wireless experimental verification (`V07` + capability probe — 2026-12-22)**:
   - [x] Installed `pymobiledevice3 11.82.0` on Windows host and fixed `xdev_device_status` (`--help` probe instead of `--version`; verified `available: true`, `host: "host"`).
   - [x] **`V07` Wireless discovery & trusted read (USB unplugged)**: `pymobiledevice3 bonjour mobdev2` discovered `iPhone14,5` on local Wi-Fi, and `pymobiledevice3 lockdown info --mobdev2` returned `ProductVersion: 27.2.1` (discovery/read proven; no private identifiers logged).
   - *Wireless tunnel & CoreDevice findings (`V08` / `V09`)*:
     - `pymobiledevice3 remote browse` returned `{"usb": [], "wifi": []}` (no RemotePairing record on Windows host yet; existing pairing record lives inside WSL).
     - `pymobiledevice3 apps list --mobdev2` failed with `Device is not paired.` on Windows host.
     - `pymobiledevice3 developer core-device screen-capture screenshot` and `display serve-web` support `--remotepairing` (userspace Wi-Fi tunnel, no root/admin) and `remote pair-host` (iOS 27+) once paired on the host.
7. **Still pending physical iPhone verification**:
   - [ ] Desktop **Run project** (`D03`), tap interaction (`D04`), MCP `xdev_run` (`D08`), wireless deploy (`V08`), and screenshot/mirroring (`V02`–`V05`, `V09`).

## 0.6.0 focused retest
Follow [Device Lab checklist](DEVICE-LAB.md) before repeating installation, signing, or screenshot tests.

## 0.6.1 workspace retest
See [Workspace, Marketplace & MCP checklist](WORKSPACE-061.md).

## 0.8.5 signed-off hardware checklist (pending)
- [ ] Wireless single-frame screenshot on home network and hotspot, compare with counter app.
- [ ] Clear / disconnect discards screenshot; no automatic capture.
- [ ] Terminal output survives navigation to Settings and back.
- [ ] Windows native screenshot errors and binary IPC; live preview/touch remain separate.

## 0.9.0 post-compilation failure — owner report (2026-12-23)

- Owner reported twice that the existing counter project completes Swift compilation, then wireless Run exits before provisioning/signing progress or IPA installation. Settings shows a verified classic wireless developer service. The actual command error was hidden by the previous lowercase-only diagnostic filter.
- Compared v0.8.5 and 0.9.0: the signed IPA command (`xtool dev build --sign --ipa`), output monitor and deployment sequencing are unchanged. The cause of the nonzero exit is not yet proven. Upstream issue https://github.com/xtool-org/xtool/issues/525 reports intermittent provisioning service failures and is a possible explanation, not a diagnosis of this machine.
- Retest the existing project using Build-only, then command center → Package signed IPA, then Wi-Fi Run only if IPA succeeds. Build-only does not sign; IPA packaging does not use the phone. Keep existing pairing, signing configuration and installed tools intact. If necessary, inspect the terminal locally and report only a safe error category or documented error code, not raw credentials or identifiers.
- Diagnostic patch: recognize uppercase xtool errors and selected error categories, report last observed compile/sign/package phase and numeric exit code; no raw output forwarded, no automatic retry or re-pairing. Native Windows tests and owner retest pending.
- Owner then reproduced directly in WSL: Swift compile succeeds, provisioning reaches 66%, and the developer API profile-create call returns HTTP 409 ENTITY_ERROR (no current eligible iOS devices matching the signing team). Thus the failure is reproduced outside the GUI and upstream HTTP 502 is not the observed error. Added exact allowlisted category. Next: owner runs `xtool ds devices` privately to check registration and status. xtool's device-targeted install/run can register a connected device; its standalone sign-in-place path has no target device. No account data, certificates, profiles or pairing records were changed by the agent. Physical retest pending.
- Recovery confirmed by owner: initial `xtool ds devices` returned no entries; device-targeted USB `xtool dev` reached provisioning/signing/packaging 100% but stalled at Connecting. A subsequent developer-device list contained an ENABLED iPhone. After returning to Wi-Fi, the owner confirmed successful installation and app launch. Immediate blocker resolved; reason the registration disappeared remains unknown. See [deployment incident and FAQ draft](DEPLOYMENT-FAQ.md).
- Wayfarer real-world SwiftUI app: owner confirmed installation/launch and that the application works well on the phone. This is an owner-reported acceptance milestone, not completion of every individual QA case. No Home Screen widget found, as expected: only in-app dashboard cards were implemented. Actual WidgetKit extension support remains future work.

### 0.9.0 deployment reliability update — ChatGPT, 23 December 2026
- PASS: TypeScript compile, 47 JavaScript tests, production Vite build. Initial Windows case-insensitive module-name test caught DeploymentHelp.tsx / deploymentHelp.ts; renamed the pure data module to deploymentSupport.ts and reran all checks.
- PASS: mocked Chromium browser test for no automatic check, disabled until project opened, cancelled consent sends no IPC, empty/eligible/unavailable/invalid result, registration FAQ focus, search and return navigation. Screenshots are from that mock.
- PENDING: Rust parser tests and native Windows installer CI; no Rust compiler in this workspace.
- PENDING: owner on the installed candidate: open XdevCounter, check registration while paired, confirm eligible count without exposing IDs, cancel a check prompt, verify Wi-Fi Run and standalone signed IPA, inspect FAQ. Do not remove a working device from the team to simulate empty registration. Real WidgetKit extension remains a separate milestone.
