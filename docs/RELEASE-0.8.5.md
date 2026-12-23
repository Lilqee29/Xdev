# XDev 0.8.5 — First developer preview

Build native iPhone apps from Windows using XDev, Swift, WSL and xtool.

**This is a pre-release, not v1.0.** The Windows installer is unsigned. Real-device regression and clean-machine setup are still pending.

## Download and install

Download the Windows x64 setup EXE from Assets. Verify its SHA-256 using the accompanying checksum file. Existing Swift/xtool/SDK and Apple developer signing setup are separate prerequisites; use XDev's Setup screen to find missing tools. Wireless operations use native Windows pymobiledevice3. A real iPhone is required.

## Highlights
- Lightweight Tauri + Rust workspace, Monaco editor, formatting, Swift intelligence and diagnostics.
- Create projects and files, quick search, recent projects, restore tabs and terminal panel continuity.
- USB device lab, wireless pairing, verified tunnel, reconnect, signed IPA packaging and wireless deployment.
- Managed build progress and cancellation, separate interactive PowerShell/WSL terminals.
- On-demand single-frame wireless screenshot (hardware verification pending).
- Reviewed extension snippets and selected VS Code settings import, MCP client setup.

## Verification
Windows CI succeeded for the installer source at commit `94dc1f59efab171a0be4b4c88390c55ec0079c00` ([build run](https://github.com/Lilqee29/Xdev/actions/runs/51282761410)). The owner previously verified wireless installation on an iPhone using both home Wi-Fi and hotspot. Tests do not establish that all hardware features work: live streaming, touch control, full extension runtime and clean-machine setup are still open.

## Screenshots
![XDev workspace](https://raw.githubusercontent.com/Lilqee29/Xdev/main/docs/screenshots/085-editor.jpg)

[More screenshots](https://github.com/Lilqee29/Xdev/blob/main/docs/SCREENSHOTS.md) · [Setup guide](https://github.com/Lilqee29/Xdev/blob/main/resources/windows-setup.md) · [Known limitations](https://github.com/Lilqee29/Xdev/blob/main/docs/XDEV-085.md) · [Report an issue](https://github.com/Lilqee29/Xdev/issues/new)

Thanks for trying XDev. Please keep bug reports redacted.
