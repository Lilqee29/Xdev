# Troubleshooting XDev 1.0 RC1
**Maintainer: Qoyum · ChatGPT contributed · December 23, 2026**

Public early access for Windows x64 and a real iPhone. Start in Settings → Help & FAQ or Devices & deployment. Follow the layer that failed rather than reinstalling everything. Keep your existing working setup.

## First identify the stage

| Stage | What it proves | Next if it fails |
| --- | --- | --- |
| Setup | Required host tools present | Detect, install only missing tools |
| Build | Swift source compiles | Inspect compiler diagnostics, not pairing |
| Provisioning | App ID, team/device eligibility | Check developer registration/account |
| Signing / IPA | Package produced with signing | Inspect the signing error; do not revoke certificates automatically |
| Connection | Tunnel / device discovered | Verify trusted network, Developer Mode, USB ownership |
| Installation | IPA accepted by iPhone | Check install stage, device storage/eligibility |
| Launch | Launch command succeeded | Confirm app opens on the actual iPhone |

## Frequently encountered issues

### XDev is only around 6 MB. Is something missing?

The small Tauri installer uses the native WebView2 runtime and invokes separately installed tooling. It does not contain Apple's SDK, WSL, Swift or Python. Start with [Windows setup](../resources/windows-setup.md), then use Setup's detection. The download size of prerequisites can be substantially larger.

### Windows installer shows a warning

The current preview installer is unsigned. Check that the download is from this repository and compare the EXE SHA-256 against the release checksum. Do not ignore unexpected warnings or install a file from an unknown source. If WebView2 is missing, use Microsoft's official installer.

### Build fails with “incompatible types” or “private raw output withheld”

**Known RC1 limitation:** the protected output classifies some compiler errors but does not preserve precise source locations in the Problems panel. This does not mean the phone lost its pairing.

Open a user terminal in XDev, choose WSL, navigate to your project root and run:

```bash
xtool dev build
```

Look for the first source-level error (relative Swift path, line number and message). Correct the source and build again. Avoid sharing complete compiler output because it can contain private paths, source text or credentials.

Confirmed Stillfresh failure: an incorrect SwiftUI `Section("Connect to your PC")` initializer was used together with a footer. The solution was the explicit content/header/footer initializer:

```swift
Section {
    Text("Connection settings")
} header: {
    Text("Connect to your PC")
} footer: {
    Text("Use your trusted local network.")
}
```

After the fix, XDev RC1 installed and launched the app over Wi-Fi. Readable compiler diagnostics with clickable locations are the highest priority for the next update.

### Pipeline stops at HTTP 409 during provisioning

The earlier owner incident returned “There are no current IOS devices on this team matching the provided device IDs.” Wireless discovery and pairing were valid, but the Apple developer device list was empty.

Use Settings → Help & FAQ → registration check. Confirm the selected team and device eligibility. The maintainer's earlier recovery was registering the trusted device through device-targeted USB Run, then returning to wireless deployment. Do not remove existing profiles, reset pairing, revoke certificates or change teams blindly. See [the full incident](DEPLOYMENT-FAQ.md).

### iPhone visible in Windows but usbmux shows no devices

Windows can show a USB device without exposing the developer transport. If attached to WSL, Windows usually cannot access the same USB device simultaneously. Use the USB connection lab to verify ownership, raw USB visibility, usbmuxd and device list independently. Check the phone is unlocked and trusted.

The earlier owner's third-party libusb driver interfered with Apple USB enumeration; driver removal briefly restored detection but the connection later regressed. Do not copy their machine-specific driver IDs or remove random drivers. [USB troubleshooting](DEVICE-LAB.md).

### Wireless pairing is visible on the phone, but the pairing code never appears

Pair on a trusted private network with Developer Mode enabled. Open Settings → Developer → Paired Macs on the iPhone. Use the Windows pairing flow. If the phone discovers XDev but no device-initiated handshake reaches it, check firewall restrictions; the owner previously needed a temporary Private-profile local-subnet TCP rule on port 49160.

Use XDev's scoped pairing firewall option only if required. Remove temporary rules after pairing. Do not disable your firewall or open the port to public networks.

### Two wireless devices with the same identifier appear

The same phone may advertise IPv4 and IPv6 endpoints. Choose a verified reachable endpoint in XDev; avoid existing duplicate tunnels. Reconnect rather than repeat pairing unless necessary. Hotspot worked in the owner's earlier test, but hotspot/network transitions are not guaranteed.

### Screen capture works but I cannot control the phone

The preview is an explicit single-frame screenshot, not interactive mirroring or a live video stream. Touch control and live streaming are not current features.

### Widget missing from iOS widget gallery

Stillfresh includes a separate WidgetKit target, but the owner confirmed its widget did not appear after installing the app via RC1. The root cause is not yet established. Main application installation is not proof of extension installation.

Future investigation: inspect IPA for the embedded `.appex`, its Info.plist, extension bundle ID, signing/provisioning and system registration. Do not promise that re-pairing, reinstalling or buying an Apple membership fixes it. Widget support is experimental and unverified.

### Can I use third-party Swift libraries, Node projects or the full VS Code marketplace?

External Swift package integration, native Node/full-stack workflows and third-party executable VS Code extensions are not yet comprehensively validated. XDev has a general editor, user terminals and static supported extension contributions. Do not assume complete VS Code compatibility. Backend sync on the real device is also unverified, although the Stillfresh Node HTTP integration tests passed separately.

### App Store and TestFlight

Not currently supported end to end. Apple's paid Developer Program, matching distribution signing, App Store Connect and review remain necessary for App Store publication. See [Apple's distribution documentation](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds). This is planned investigation, not a feature claim.

## Report an issue

Use [GitHub Issues](https://github.com/Lilqee29/Xdev/issues/new/choose). Include XDev version, Windows/WSL and tool versions, stage, expected vs actual, sanitized error, reproducible steps and whether USB/Wi-Fi/hotspot was used. Never include Apple login, tokens, certificates, pairing records, IPs, device identifiers or private source. Report vulnerabilities via [security guidance](../SECURITY.md).

[Public roadmap](ROADMAP.md) · [Hardware test evidence](RC1-HARDWARE.md) · [Deployment FAQ](DEPLOYMENT-FAQ.md)
