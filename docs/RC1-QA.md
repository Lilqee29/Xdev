# XDev 1.0 RC1 preparation — candidate QA

**23 December 2026 · Qoyum (maintainer) · ChatGPT contributed**

**Result: automated regression green on the 0.9.0 candidate.** This is a gate for preparing RC1, not a released 1.0 executable.

The maintainer reported their own tests were good. The latest tested artifact ID and case-by-case physical results were not specified, so no additional specific hardware cases are inferred. Earlier documented iPhone, hotspot, signing recovery and screenshot results remain valid for the builds actually tested.

## Exact source and installer

- Candidate commit: `9402affa7b560f97cb6cd17435f6fe7cb4e38be6`
- [Windows CI run 51400146841](https://github.com/Lilqee29/Xdev/actions/runs/51400146841): success. Verified all job steps, including clean npm installs, Rust tests, NSIS packaging and artifact upload.
- [Windows installer artifact 17691962736](https://github.com/Lilqee29/Xdev/actions/runs/51400146841/artifacts/17691962736): 6,291,306 bytes, not expired at review. GitHub ZIP digest: `sha256:54cd216a9d73536c2165e03cf3828ac7dcadadc4a73192d17c93bf44d535985d`. Not an extracted EXE checksum; contents were not independently downloaded in this session.
- [PR policy run 51400146940](https://github.com/Lilqee29/Xdev/actions/runs/51400146940): success.
- Local SHA-1 Git blob comparison: all 162 tracked implementation and test files checked match this remote candidate exactly.

## Automated tests

| Suite | Passed | Failed | Environment |
| --- | ---: | ---: | --- |
| Desktop JS | 47 | 0 | Local Node 24 |
| VS Code extension | 3 | 0 | Local Node 24 |
| MCP (including stdio protocol) | 17 | 0 | Local Node 24 |
| xtool activation safety | 2 | 0 | Local Python |
| Native Rust | 48 | 0 | Windows CI job log |
| **Total** | **117** | **0** | Local and CI, not duplicated |

TypeScript, extension and MCP compilation, production Vite build, native Windows compilation and NSIS packaging passed. Vite still reports the existing large editor bundle warning; it is not a build failure.

## Browser interaction regressions

All 19 repository browser smoke scripts ran against the locally built production frontend. These tests use browser demo and mocked native IPC. They do not operate physical hardware.

| Suite | Result |
| --- | --- |
| `browser-smoke.mjs` | PASS |
| `collaboration-browser-smoke.mjs` | PASS |
| `deployment-help-browser-smoke.mjs` | PASS |
| `deployment-recovery-browser-smoke.mjs` | PASS |
| `device-preview-browser-smoke.mjs` | PASS |
| `editor-migration-browser-smoke.mjs` | PASS |
| `extensions-browser-smoke.mjs` | PASS |
| `hierarchy-browser-smoke.mjs` | PASS |
| `marketplace-browser-smoke.mjs` | PASS |
| `native-workspace-browser-smoke.mjs` | PASS |
| `onboarding-browser-smoke.mjs` | PASS |
| `quiet-workspace-browser-smoke.mjs` | PASS |
| `recent-projects-browser-smoke.mjs` | PASS |
| `refined-workspace-browser-smoke.mjs` | PASS |
| `settings-browser-smoke.mjs` | PASS |
| `swift-engine-browser-smoke.mjs` | PASS |
| `terminal-browser-smoke.mjs` | PASS |
| `workspace-browser-smoke.mjs` | PASS |
| `workspace-sync-browser-smoke.mjs` | PASS |

No tests were disabled, skipped or weakened. No source changes were needed.

## Release gate

- [x] Owner reports their testing was good.
- [x] Automated regression and candidate Windows CI pass.
- [x] All browser smoke suites pass.
- [ ] Confirm precise owner hardware coverage and any residual limits, especially clean-machine setup and USB installation.
- [ ] Confirm project licensing decision.
- [ ] Version manifests for RC1, rebuild and verify the exact version-matched Windows artifact.
- [ ] Review/merge and prepare release draft. Do not tag stable v1.0 until the version-matched acceptance gate is met.

WidgetKit validation, full extension execution and live phone control remain outside the current tested scope.
