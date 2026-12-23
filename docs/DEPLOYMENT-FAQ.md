# XDev — deployment troubleshooting and Settings FAQ

**Author:** ChatGPT (lead agent) · 23 December 2026

The owner subsequently approved 0.9 reliability implementation. The searchable Settings FAQ and manual, read-only registration check are implemented in source; native Windows and new hardware validation are pending.

## Confirmed incident: 0.9.0 provisioning failure on a previously working iPhone

| Observation | Result |
| --- | --- |
| Windows wireless developer tunnel and service verification | Connected |
| Swift compilation | Completed |
| Signed IPA, both GUI and standalone WSL command | Failed at provisioning 66% |
| Apple developer profile creation | HTTP 409, `ENTITY_ERROR`: no current eligible iOS devices matching the provided IDs |
| `xtool ds devices` before recovery | Empty list |
| Device-targeted `xtool dev` after USB attachment to WSL | Provisioning, signing, packaging completed; USB installation stalled at Connecting |
| `xtool ds devices` after recovery | iPhone listed, status ENABLED |
| Subsequent XDev Wi-Fi Run | Owner confirmed app installed and opened on real iPhone |
| Wayfarer (multi-screen SwiftUI travel planner) | Owner confirmed installed app opens and works; full 25-case QA not independently completed |

### Why this happened

The immediate signing blocker was missing eligible device registration in the Apple developer team selected by xtool. A valid wireless tunnel and pairing record provide transport but do not register the phone for development provisioning. The 0.8.5 and 0.9.0 signed IPA command and deployment monitor were identical before the diagnostic patches. Standalone `xtool dev build --sign --ipa` reproduced the error outside XDev. This was not a demonstrated Wi-Fi regression, a Swift compile failure, or the previously suspected HTTP 502 service outage.

The upstream xtool device-targeted install/run flow supplies a target device and attempts developer-service registration. Standalone sign-in-place does not supply a target; provisioning obtains eligible devices from the developer team. The owner recovered registration using device-targeted Run and subsequently deployed via the existing wireless path. Why the developer-team device list became empty in the first place remains unknown. Do not claim that profile expiry, team changes, an Apple outage, or XDev deleted the registration; none has been confirmed.

## Frequently asked questions (future in-app content)

### Why is my iPhone connected but Run fails after compiling?

Connection, developer-team registration, signing and installation are different checks. In the command center, run **Build** without installation, then **Package signed IPA**. If the second fails with HTTP 409 / no eligible iOS devices, use the registration recovery below. A successful build alone does not establish a signed or installed app.

### How do I check and restore developer-team registration?

1. In the integrated WSL terminal in the trusted project, run `xtool ds devices`. Inspect the result locally; do not share team IDs, device IDs or raw output. Empty means no devices were returned for the current signing team; if a device appears as DISABLED, verify that team and device status before proceeding.
2. If the list is empty, temporarily connect the unlocked phone via USB and use Settings → USB connection to share/attach it to WSL. Verify it is listed with `idevice_id -l`. The phone must be trusted and Developer Mode enabled. Do not delete existing pairing records.
3. Run `xtool dev` from the existing trusted project, or use the USB Run action. This operation attempts registration and installation. Stop if unexpected certificate revocation or credential entry is requested. Never share credentials or identifiers.
4. Check `xtool ds devices` again after provisioning. If the device is now ENABLED, registration has recovered, even if USB installation did not complete.
5. If USB Run stalls at Connecting, cancel the local operation, return USB ownership to Windows, unplug the cable, reconnect the existing Wi-Fi tunnel via Settings, and retry Wi-Fi Run. Confirm the application is installed and actually opens.
6. If the registration is still missing or the API continues returning 409, stop repeated attempts, inspect the correct team locally and seek support. An authorized developer-account administrator can also register eligible devices through Apple's account portal when that account has access. No automatic certificate/profile deletion or credential reset.

### Does this mean Wi-Fi deployment stopped working?

No. In this incident the existing wireless method succeeded after registration recovery. The initial repair used USB to let xtool register the device; it is not evidence that every wireless deployment requires USB. Other network failures are possible and should be diagnosed separately.

### Why does USB say Connecting 100% but my app isn't installed?

Connecting progress is not proof of installation. In this incident USB stalled after signing, but registration had already succeeded. Verify the developer device list, cancel the stuck command when appropriate and use the working wireless path. Do not automatically retry install or assume that a completed progress bar proves installation.

### Do Wi-Fi hotspots work?

The owner previously confirmed successful hotspot deployment. Network changes, sleep, VPNs and firewall settings can interrupt tunnels; reconnect through Settings without re-pairing when possible. Hotspot reliability across network switches is still a separate test.

### Why is my app missing from the iPhone's Home Screen widget gallery?

Wayfarer contains in-app dashboard cards (countdown, spending and packing), but it does not contain a packaged WidgetKit extension. The owner verified that no Home Screen widget was available. This is a known scope limitation, not evidence that iOS app installation failed. A genuine WidgetKit extension and its packaging/signing/deployment require a separate validation project and explicit approval.

## 0.9 reliability implementation and remaining validation

- Settings → Help & FAQ: searchable categories, symptom-based questions, expandable answers, safe copyable commands and links to the relevant Settings page and documentation. No credentials in support reports.
- Deployment diagnostics: distinguish connection verified, developer registration unavailable/empty/disabled, provisioning, signing, packaging, installation and launch. The earlier diagnostic commits already classify the observed 409; this does not repair registration itself.
- Implemented a user-triggered, bounded developer-team registration check using the documented list command. Return only eligibility counts/status and any safe error category, not raw device IDs, team metadata or credential material. An unavailable list must never be treated as an empty list. No automatic registration, account changes, re-pairing or certificate revocation. Any recovery action requires user consent; validate xtool version and upstream command support.
- Implemented a Troubleshoot action linking the current run’s safe error category to a matching FAQ entry. Preserve existing Wi-Fi and USB behavior, including separate build-only and IPA actions.
- Added JavaScript tests and mock renderer coverage for empty/enabled/unavailable/invalid results and consent, plus Rust parser tests (Windows CI pending). Remaining hardware cases for successful wireless recovery, missing registration, USB stall, and reconnect. Keep user-owned working setup intact. Do not deliberately remove a registered device from the owner's team to simulate failure.
- WidgetKit/Home Screen widget support: verify xtool extension support in the installed version, package and sign an original test extension, install to a real iPhone and confirm widget gallery visibility. No partial app build should claim real Home Screen widget support.

## References used for the diagnosis

- https://developer.apple.com/help/account/devices/register-a-single-device/
- https://github.com/xtool-org/xtool/blob/main/Sources/XToolSupport/DSCommands/DSDevicesCommand.swift
- https://github.com/xtool-org/xtool/blob/main/Sources/XToolSupport/DevCommand.swift
- https://github.com/xtool-org/xtool/blob/main/Sources/XKit/Integration/IntegratedInstaller.swift
- https://github.com/xtool-org/xtool/blob/main/Sources/XKit/DeveloperServices/Devices/DeveloperServicesAddDeviceOperation.swift
- https://github.com/xtool-org/xtool/blob/main/Sources/XKit/DeveloperServices/Profiles/DeveloperServicesFetchProfileOperation.swift

These upstream source references were inspected during the incident; the exact installed xtool version remains unrecorded. Owner-reported hardware verification is distinguished from automated test results.

## UI screenshots (mocked renderer, not hardware evidence)

![Developer-team registration check](screenshots/090-reliability-registration.jpg)

![Searchable FAQ](screenshots/090-reliability-faq.jpg)

## RC1 follow-up: Stillfresh

Unlike Wayfarer, Stillfresh has a real WidgetKit target. The owner confirmed the main app installed and launched over Wi-Fi, but the widget did not appear. Root cause is not known. See [hardware evidence](RC1-HARDWARE.md) and [public troubleshooting](TROUBLESHOOTING.md). The compiler failure was an incorrect SwiftUI Section initializer; protected output hid source locations. Both remain documented priorities, not resolved XDev features.
