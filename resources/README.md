# XDev resources
**Author: ChatGPT (Research agent) — 2026-12-22**

This is a research index, not a collection of vendored software. Documentation was checked against official project sources on the date above. Hardware-only results must be recorded in [the manual test plan](../docs/TEST.md).

- [Windows and WSL setup](windows-setup.md)
- [USB, wireless, AirPlay and device transports](device-transports.md)
- [Third-party tools and distribution constraints](third-party.md)

## Architecture and official documentation

| Component | Purpose | Primary reference |
| --- | --- | --- |
| Tauri 2 | Native desktop shell and installers | [Tauri guides](https://v2.tauri.app/) |
| Monaco | Code editor widget | [Microsoft Monaco Editor](https://github.com/microsoft/monaco-editor) |
| React | Application UI | [React](https://react.dev/) |
| Swift | Compilation | [Swift for Linux](https://swift.org/install/linux/) |
| xtool | Build, sign and deploy iOS projects in WSL | [xtool installation](https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/Installation-Linux.md) |
| usbipd-win | Pass the physical USB device to WSL | [Microsoft USB guide](https://learn.microsoft.com/en-us/windows/wsl/connect-usb) |
| pymobiledevice3 | Optional device connectivity, mirror, HID, logs | [Project docs](https://doronz88.github.io/pymobiledevice3/latest/installation/) |
| netmuxd | Candidate alternative mux daemon with network support | [Repository](https://github.com/jkcoxson/netmuxd) |
| UxPlay | Optional AirPlay receiver, view-only for this use | [Repository](https://github.com/FDH2/UxPlay) |

Monaco is an editor component, not a full implementation of VS Code. Language servers, extension APIs, debugger integrations and Swift tooling are separate work. The original XDev plan began as a VS Code extension; the standalone prototype can deliver a desktop shell without assuming extension compatibility.

## Findings and unresolved work

- **User-reported baseline:** a Swift Hello World built and opened on a real iPhone through xtool/USB. No independent hardware test occurred here.
- **Research result:** normal iPhone wireless pairing needs previously established trust; discoverability, app deployment and screen streaming are distinct capabilities.
- **Research result:** the documented browser viewer supports iOS 27+, with Developer Mode and the developer disk image ready. The user reports iOS 27.2.1, but viewer compatibility is still a manual gate.
- **Risk resolved in planning, not implementation:** do not promise cable-free deployment using AirPlay. Do not copy GPL code into XDev or ship that code/binaries without owner's approval and license review.
- **Not tested:** Windows build/installer launch, device selection, network discovery, mirror, HID, wireless install or network reconnection. See the parent progress report for separately completed software tests.
