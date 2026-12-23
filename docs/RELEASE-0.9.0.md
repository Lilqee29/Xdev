# XDev 0.9.0 — Refined workspace & deployment reliability

**Pre-release candidate · Windows x64 · unsigned installer**

Build native iPhone apps on Windows with a quieter workspace, easier setup, clearer diagnostics and the wireless path already proven on the owner's phone.

## Highlights
- Refined graphite workspace, recent projects, command center, adjustable panels, shortcuts and searchable settings.
- Local teams, Git status/diff/stage/commit and explicit current-branch publishing.
- SourceKit-LSP integration, formatting, static extension snippets, interactive terminals and MCP compatibility.
- Device registration check, actionable provisioning errors and searchable FAQ.
- USB and Wi-Fi device setup, signed IPA packaging, reconnect and on-demand wireless screenshots.

## Download and verify
The candidate installer was built at exact source commit `74961d2b3cdad890253998b35a2dacd745079ac2`. [Windows CI run](https://github.com/Lilqee29/Xdev/actions/runs/51372717730) passed; [installer ZIP](https://github.com/Lilqee29/Xdev/actions/runs/51372717730/artifacts/17679662439) exists and is time-limited. Its archive SHA-256 from GitHub Actions is `607f6386e1c6023fa6d736fd885952e2b6d20f61aa52d03a1bb85f04b38da29e`, not the extracted EXE checksum.

A future GitHub Release will attach the exact successful installer with an EXE SHA-256 file. This document is release-page copy, not a claim that the v0.9.0 tag or release has been published.

Open XDev → Setup, detect your existing WSL/Swift/xtool/SDK, then open a trusted project, connect a real iPhone and use Build or Run. See [setup](../resources/windows-setup.md) and [FAQ](DEPLOYMENT-FAQ.md).

## Verification and known limits
- 47 desktop JS, 3 extension, 17 MCP tests passed locally; production frontend and mocked registration/FAQ browser tests passed.
- Native Windows CI, including Rust tests and NSIS packaging, succeeded for the candidate commit.
- Owner confirmed previous wireless install, hotspot, screenshot capture, provisioning recovery and Wayfarer app launch. Latest candidate hardware regression, clean setup and real Git authentication tests remain pending.
- No full executable VS Code extension host, actual remote team membership, iOS simulator, WidgetKit validation or live screen control.
- The initial cause of the empty developer registration list is unknown. The FAQ records the verified recovery without exposing device IDs.

![XDev workspace](screenshots/090-quiet-editor.jpg)

[More screenshots](SCREENSHOTS.md) · [Release readiness](RELEASE-READINESS.md) · [Public preview releases](https://github.com/Lilqee29/Xdev/releases)

Created by Qoyum. ChatGPT contributed to implementation, testing and documentation.
