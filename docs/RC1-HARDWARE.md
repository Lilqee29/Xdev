# 1.0 RC1 real-device acceptance — Stillfresh
**December 23, 2026 · Qoyum (hardware testing) · ChatGPT contributed (documentation)**

Installed version visible in both screenshots: 1.0.0-rc.1. Windows CI [run 51418944370](https://github.com/Lilqee29/Xdev/actions/runs/51418944370) passed for commit `9fd32392a1c82e9d2e326aba0901e2304df78c4d` and produced [artifact 17698593428](https://github.com/Lilqee29/Xdev/actions/runs/51418944370/artifacts/17698593428). The maintainer reported testing RC1 on their Windows PC with a physical iPhone 13. No private device identifiers are reproduced.

| Case | Result |
| --- | --- |
| RC1 installer and GUI opened | Pass, owner report and screenshot |
| Multi-file SwiftUI workspace opened, editor saved correction | Pass, owner report and screenshot |
| Initial build failed on SwiftUI Section initializer | Reproduced; source error fixed |
| Exact source diagnostic in managed Problems tab | Fail: initially only generic/private-error classification; direct WSL build exposed file/line |
| Corrected build, provisioning, signing, IPA and wireless installation | Pass, owner report and output showing successful installation |
| Launch command and app opens | Pass, owner report and screenshot |
| Single-frame screen capture | Pass, two owner-provided captures of different app screens |
| Widget gallery | Fail, owner reported no widget |
| Node REST API | Separate backend HTTP integration tests passed; end-to-end phone sync not tested |
| External Swift libraries, Node project workflows, live MCP regression | Not tested |
| Clean setup, USB installation reliability, live mirroring | Not tested in this session |

![Stillfresh dashboard and successful wireless installation output on RC1](screenshots/rc1-stillfresh-today.webp)

![Stillfresh settings captured on demand](screenshots/rc1-stillfresh-settings.webp)

Screenshots show actual installed app through single-frame device capture, not live mirroring. App source required a correction unrelated to xtool networking. The finding drove the next priority: safe compiler error capture and clickable locations. Do not claim WidgetKit or backend integration on the phone passed.

## Next
[Public troubleshooting](TROUBLESHOOTING.md) · [Roadmap](ROADMAP.md) · [Release readiness](RELEASE-READINESS.md)
