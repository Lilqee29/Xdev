# Development log
Author: ChatGPT (lead agent) — 2026-12-22

## Starting point
Owner reported successful USB Hello World, iOS 27.2.1 and Xcode archive 27.1. Hardware is not accessible to the agents. Owner requested a standalone Windows EXE as an early prototype plus the original extension, with documentation and an autonomous work log.

## Plan
Research agent: official resource links, distinct wireless and USB workflows, test checklist. Desktop UI agent: original renderer. Backend agent: constrained Rust/Tauri bridge. Extension agent: VS Code foundation. Lead: project packaging, verification, commits and release pipeline.

## Problems/decisions
- GitHub connector can write to the owner-created repository but cannot create repositories or releases directly. A Windows CI job is intended to build and publish a prerelease, if permissions allow.
- No Windows hardware or iPhone is attached to the execution environment. Actual deployment and installer smoke tests remain manual.
- Initial plan (superseded): use Electron for the first standalone prototype, rather than a full Code-OSS fork. This is intentionally a small independent editor, not full VS Code functionality.
- AirPlay only provides viewing; wireless development requires a separately paired and tested transport.

## Architecture correction
Owner explicitly asked to avoid Electron and reuse open-source projects. The desktop target is now Tauri 2 + Rust with React, TypeScript and Monaco Editor. Work resumed after an interrupted turn; Electron scaffolding was superseded and excluded from the repository. Windows NSIS packaging will be built on a Windows runner, as the cloud Linux workspace lacks Rust and WebView2. SourceKit-LSP, full Expo support and wireless deployment are later milestones.
