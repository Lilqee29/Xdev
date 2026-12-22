# XDev 0.8.0 — Static Marketplace installation

Author: ChatGPT (marketplace agent) — 22 December 2026.

## Problem and fix

The previous Marketplace only searched Open VSX, copied listing URLs and required the developer to manually download packages. This version adds a complete review → download → inspect → install flow for **compatible static snippets** (not a VS Code extension runtime).

- Search uses the existing Open VSX registry. The result is a listing, not a compatibility guarantee.
- **Review package** queries the exact publisher, extension and version, shows the declared license and platform, and checks for a usable registry-provided package hash.
- **Download & inspect** is a user-initiated package download. The native backend checks that the reviewed version, checksum and license have not changed, limits downloads to 16 MiB and verifies SHA-256. It does not expose a URL-fetch API. Requests use only HTTPS on the fixed Open VSX registry or its documented Azure package-storage host, with a bounded redirect policy.
- **Install snippet pack** is a separate action. The renderer reads bounded manifest-declared static JSON entries, confirms manifest publisher/name/version/license match the registry review, and displays supported language/prefix/body information before activation. It never writes the archive, extracts archive files to disk, evaluates JavaScript or starts an extension process. Monaco suggestions do not execute code.
- Pack provenance (Open VSX version, declared license and checksum), enabled state and snippet content persist locally in the existing editor-import state. Users can replace, disable, re-enable or remove a pack.
- Existing explicit local VSIX and settings.json import remain supported.

## Compatibility and security decisions

Supported automatic-download licenses are MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, CC0-1.0, Unlicense and 0BSD. Unknown, unsupported and ambiguous licenses, reported namespace ownership conflicts, disabled downloads, missing hashes or untrusted hosts force a fail-closed review. Review package content and upstream licensing before reuse in a published project. The allowlist is not a comprehensive legal judgment or package endorsement.

Only existing supported static snippet languages and numeric snippet placeholders are imported. Packages with no compatible snippets are rejected. No themes, runtime code, extension APIs, commands, language servers, debug adapters or dependencies are installed. VS Code marketplace compatibility is not claimed. Source or snippet text may still contain unsafe code; inspect before inserting and running it. No signature/author identity verification is claimed beyond registry-delivered metadata and SHA-256 integrity.

No additional dependencies. Open VSX API and storage references were checked against [the registry implementation](https://github.com/eclipse-openvsx/openvsx/blob/main/server/src/main/java/org/eclipse/openvsx/RegistryAPI.java), [checksum generation](https://github.com/eclipse-openvsx/openvsx/blob/main/server/src/main/java/org/eclipse/openvsx/ExtensionProcessor.java) and [registry storage networking](https://docs.posit.co/getting-started/networking.html). Existing MIT-licensed fflate and jsonc-parser parse static content, and Tauri raw IPC returns buffers without expanding them into huge JSON integer arrays. See [Tauri's raw response documentation](https://v2.tauri.app/develop/calling-rust/#returning-array-buffers).

## Verify on Windows

1. Open Extensions. Search for a permissively licensed snippet extension, e.g. a Swift snippet pack.
2. Select Review package. Confirm that the correct version and explicit license are displayed. If unsupported, verify the import is blocked.
3. Download & inspect. Confirm snippets appear but are not yet in Imported snippet packs. Review preview content.
4. Install snippet pack. Confirm it appears under Imported snippet packs, and test a matching snippet prefix with Ctrl+Space in a supported source file.
5. Disable, enable, restart XDev, and remove the pack. Confirm the editor suggestions reflect the pack state.
6. Review a code-only extension. Verify it errors without installing or running code.
7. Test a disconnected network. Verify existing packs still work, and search/download fails visibly.

Seven focused JS importer tests passed (including manifest identity, version, license and provenance mismatch rejection); root TypeScript compilation, 35/35 root JS tests and a production Vite build passed. Mocked-native Chromium renderer smoke passed: unsupported-license rejection, checksum-bound download request, visible snippet inspection before consent, persistence, enable/disable and removal, no page errors or outside network requests. Native Rust and actual Open VSX requests from an installed Windows build require CI and owner validation; no real network download has been claimed. No public release was published.
