# Road to XDev 1.0

**Maintainer:** Qoyum · **ChatGPT contributed** · Updated 23 December 2026

The public release remains v0.8.5. The 0.9.0 candidate Windows CI passed on commit `74961d2b3cdad890253998b35a2dacd745079ac2`. Do not publish a stable v1.0 tag until a version-matched build and the acceptance gate below pass. Keep the existing public preview as a fallback.

## Final candidate QA update

The owner reports their tests were good. The 0.9.0 candidate at `9402affa7b560f97cb6cd17435f6fe7cb4e38be6` passed 117 automated tests (69 local, 48 native Windows), all 19 browser smoke suites, TypeScript/Vite, Windows installer packaging and PR policy. [QA report](RC1-QA.md) · [latest installer](https://github.com/Lilqee29/Xdev/actions/runs/51400146841/artifacts/17691962736). Exact physical case coverage remains unreported. This is not a version-matched RC1 or 1.0 installer.

## RC1 gate

RC1 Windows CI passed on 9fd32392a1c82e9d2e326aba0901e2304df78c4d. The owner confirmed real wireless Stillfresh installation, launch and screenshot; missing widget and compiler error locations remain open. See [hardware report](RC1-HARDWARE.md). The maintainer approved public early access under MIT. An exact-source rebuild including licensing must pass before publishing the version-matched RC1 prerelease. Stable remains gated.

## Manual acceptance

Record Pass, Fail or Blocked with the exact installed version; never deliberately remove a working signing registration.

| ID | Test | Expected | Current evidence |
| --- | --- | --- | --- |
| R01 | Install candidate EXE on Windows | Opens, correct version, no missing WebView2 error | RC1 hardware pass |
| R02 | Setup on already-configured and clean Windows/WSL | Detects existing tools; only missing tool guidance | Pending |
| R03 | Create starter, nested file, save, reopen recent | Correct tree, tabs, no data loss | Mock / earlier tests |
| R04 | Swift build and signed IPA | Successful compilation and new package | RC1 corrected project passed |
| R05 | Wi-Fi Run with USB unplugged | App installs and opens | RC1 real-device pass |
| R06 | Hotspot and network switch/reconnect | Reconnect without repeat pairing | Hotspot pass earlier; switch pending |
| R07 | USB ownership, pairing, Run, return | Honest layer statuses; installs or actionable error | Pairing/registration pass; install pending |
| R08 | Registration check in Settings | Explicit consent, counts only, correct result | Mock and CI pass; hardware pending |
| R09 | Cancel build or deployment | No next-stage install after cancellation | Mock / CI; hardware pending |
| R10 | Single-frame wireless screenshot | Captures only on request, clear works | RC1 real-device pass |
| R11 | Import reviewed snippets and settings | Static contributions only, persistent | Mock / automated; manual pending |
| R12 | MCP approved workspace operations | Trust gate, safe sync, no arbitrary secrets | Protocol tests pass; live regression pending |
| R13 | Local Git and test repository | Stage, commit, explicit publish only | Mock, local CLI; remote pending |
| R14 | Help & FAQ | Search 409, registration, USB and hotspot | Browser mock pass; native retest |

## Publication checklist
- [x] Existing preview published and checksum supplied.
- [x] 0.9 candidate Windows CI succeeded, artifact present.
- [x] README, architecture diagram, release copy, docs index and credits prepared.
- [x] Owner reports their test results were good.
- [x] Full automated candidate QA: 117 tests and 19 browser suites passed.
- [ ] Confirm precise physical hardware coverage and documented limitations before stable release.
- [x] Maintainer selected MIT for original XDev code and documentation.
- [ ] Set final version across desktop and installer manifests; rebuild and test exact commit.
- [ ] Approve and merge the candidate PR after required checks and conversation resolution.
- [ ] Create version tag pointing at the exact successful installer source, not a random branch head. Never move a published tag.
- [ ] Publish verified EXE and EXE SHA256SUMS.txt with known limits and install guide.
- [ ] Download published files and compare checksum, confirm release and links.
- [ ] Validate an actual WidgetKit extension separately before advertising it.

## Repository organization
One active 1.0 RC1 PR (#7) and a 1.0 tracking issue (#5). Older merged PRs and existing version history are retained for auditability. The skipped 0.7 plan is superseded by later implementation, not evidence that every proposed task was completed.

Suggested repository topics: `ios-development`, `swift`, `swiftui`, `windows`, `wsl`, `tauri`, `rust`, `developer-tools`, `xtool`, `mcp`, `monaco-editor`, `ide`.

Version tags use `vMAJOR.MINOR.PATCH`, with pre-release labels on testing builds. Do not fabricate historical tags or move the existing `v0.8.5`.

## 0.9 release draft workflow

After the candidate PR is accepted and merged, run **Actions → Prepare 0.9.0 release draft → Run workflow (main)**. This manual workflow verifies the exact successful CI run, downloads its installer, computes the EXE checksum, and creates a draft pre-release. It never publishes automatically or replaces an existing version. Review the draft, assets and target commit before publication. If the time-limited artifact has expired or the source differs, rebuild and review a new exact candidate rather than substitute an arbitrary binary.
