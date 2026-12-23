# XDev 1.0 RC1

**Version:** 1.0.0-rc.1 · **Maintainer:** Qoyum · **ChatGPT contributed**

A lightweight Windows workspace for editing, building and deploying Swift applications to a real iPhone through WSL, xtool and pymobiledevice3.

## Candidate highlights

- Original graphite workspace with customizable panels, searchable settings and recent projects.
- Swift editor, SourceKit integration, formatting, files, search and problems.
- Managed Wi-Fi pairing and tunnel, signed IPA packaging and installation, USB diagnostics and single-frame device capture.
- Separate project terminal sessions and protected managed output.
- Reviewed static extension/snippet imports, local Git workflow, MCP setup and deployment FAQ.

## Evidence and limits

Windows CI passed for RC1 (68 desktop/extension/MCP tests and 48 native Rust tests; build and installer packaging succeeded). On December 23 the maintainer compiled a corrected multi-file SwiftUI test app, Stillfresh, signed/installed and launched it wirelessly on a physical iPhone, and captured its screen in XDev. [Hardware test report](RC1-HARDWARE.md). Earlier 0.9.0 passed 19 browser smoke suites.

Known limitations: initial compiler error location was hidden by managed output; the Problems panel needs direct, safe build diagnostics. Stillfresh's widget did not appear. Real-device backend integration and third-party Swift packages remain unverified. Full VS Code extension execution, live mirroring/touch control, Simulator, and App Store submission are not supported or validated.

The unsigned desktop installer does not bundle WSL, Swift or Apple's SDK. Compatible tools, Apple developer signing configuration and a real iPhone are required. Follow [Windows setup](../resources/windows-setup.md), [troubleshooting](TROUBLESHOOTING.md) and [roadmap](ROADMAP.md).

## Distribution

1.0 RC1 is public early access, not stable 1.0. Original XDev code and docs are licensed under [MIT](../LICENSE); upstream projects keep their own licenses. The public fallback remains v0.8.5. Download the matching Windows installer and verify its checksum from GitHub Releases when available.

Report reproducible issues without secrets at [GitHub Issues](https://github.com/Lilqee29/Xdev/issues/new/choose).
