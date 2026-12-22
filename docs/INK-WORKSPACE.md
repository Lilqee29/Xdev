# XDev 0.3.0 — Ink workspace and quick code checks

Author: ChatGPT — 2026-12-22.

## What changed
- Original charcoal/near-black editor with soft blue controls, muted borders, syntax colors and more whitespace. XDev retains its own branding and editor-oriented layout. Device preview and output begin collapsed, can be opened on demand.
- Create Project: choose a name and a local/WSL parent directory. XDev creates a new dependency-free SwiftUI starter with Package.swift, xtool.yml, app entry point and ContentView. No existing project is overwritten. The package uses the documented xtool SwiftPM library structure; actual iOS build must be verified by the owner.
- New File: relative, supported text source path inside an existing directory of the selected project. New file creation rejects forbidden paths, reserved Windows names and existing files.
- Scratch File (Ctrl+N): temporary workspace for a single source file, with option to create more files. Changes saved only in memory and discarded on closing/replacing workspace. Ctrl+Shift+N opens new project dialog. Scratch mode disables deployment/build.
- Problems panel: Monaco's live diagnostics for supported languages; click an entry to navigate. Check code runs explicit JSON parser or TypeScript/JavaScript language worker; Swift runs native WSL Swift parser, with error/warning locations and safe categorized messages. Swift parser is syntax only, not type checking or LSP. Other languages show current available Monaco diagnostics, not a runtime test.
- Build Only calls documented `xtool dev build` with confirmation, no deployment requested. Run still calls `xtool dev`. Raw external process output remains withheld to protect credentials; detailed project build logs must be inspected privately in the terminal.
- Original formatting, extensions, preferences, onboarding and xtool monitor retained.

## Trust boundaries
Project selection explicitly chooses location; native creation uses exclusive file opens, rejects traversal and linked parent components for new files, no shell execution. Swift syntax parser uses fixed argument array, stdin, 2 MiB input, bounded diagnostic output and timeout. Only fixed diagnostic labels, line and column are returned from Swift, not raw compiler messages or source echoes. Browser demo never writes native files or deploys.

## How to use
1. Click Create project, name it, select a parent location. Or open your working existing folder.
2. Click the new-file icon in Explorer to create a Swift or other text file.
3. Click Check code to see diagnostics; select an error to jump to the line.
4. Click Build to build without deploying; Run to deploy to your trusted iPhone.
5. For an experiment, use Scratch file, e.g. Scratch.swift or QuickTest.ts. Swift check needs native WSL; JS/TS and JSON checks work in the browser demo.

## Remaining
Native project creation, Swift parser and build-only need actual Windows + WSL verification. Full SourceKit-LSP, cross-file Swift type checking, runtime scratch execution, lint extension host, real iPhone preview, Wi-Fi and device control are not included. No extra dependencies. The release page and progress journal report source and CI status separately.

Reference: [xtool starter tutorial](https://xtool.sh/tutorials/xtool/first-app/), [xtool structure/build](https://xtool.sh/documentation/xtool/control/), [Swift compilation pipeline](https://download.swift.org/docs/assets/generics.pdf).

## Actual browser screenshots and verification
[Welcome screen](screenshots/ink-home.jpg) · [Editor with real type error](screenshots/ink-editor.jpg).
The 20 root JS unit tests, production build and five local Chromium workflow tests passed. A sixth mocked-native browser smoke confirmed project/file command arguments, Swift error navigation and build-only IPC distinct from deployment. Native commands themselves need Windows CI and owner WSL verification.
