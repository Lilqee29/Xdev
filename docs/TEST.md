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
