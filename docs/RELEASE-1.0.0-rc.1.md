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

Earlier 0.9.0 source passed 117 automated tests and 19 browser smoke suites, including Windows installer packaging. The owner reported successful testing; earlier real-phone tests included wireless pairing, IPA installation, hotspot and screen capture. These results do not prove this exact candidate or a clean machine works.

RC1 requires a fresh successful Windows build, followed by installation and device regression tests. See [QA report](RC1-QA.md), [acceptance checklist](RELEASE-READINESS.md), [setup](../resources/windows-setup.md) and [deployment FAQ](DEPLOYMENT-FAQ.md).

The unsigned desktop installer does not bundle WSL, Swift or Apple's SDK. Full VS Code extension execution, iPhone touch control, live streaming, Simulator and WidgetKit deployment are not validated features. An Apple developer signing setup and compatible device are required for deployment.

## Distribution

The public fallback is v0.8.5. RC1 is not stable 1.0. A maintainer can prepare a draft prerelease with the exact successful installer and SHA-256 checksum after review. Do not publish a stable release until the acceptance gate passes.
