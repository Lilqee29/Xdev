# Xdev-mcp Design & Safety Boundaries (v0.2.0)

## Architecture

`Xdev-mcp` is a standalone TypeScript MCP stdio server inside `mcp/` that mirrors and extends the XDev desktop backend's security contracts:

- [src/index.ts](../src/index.ts): Registers 18 MCP tools with Zod schemas, MCP tool annotations, structured outputs (`structuredContent`), and native image responses for screenshots.
- [src/permissions.ts](../src/permissions.ts): Approval gate for sensitive operations (`write`, `build`, `deploy`, `capture`) supporting MCP `elicitation` and explicit `approved: true` confirmation.
- [src/workspace.ts](../src/workspace.ts): `ApprovedProjectRegistry` (explicitly approved project roots only), confined file operations, starter project scaffolding, and `confineScreenshotPath` (restricts `.png` captures to an approved directory).
- [src/parsers.ts](../src/parsers.ts): Pure parsers for Swift syntax diagnostics, `darwin` SDK checks, WSL path translation, log redaction, actionable build diagnostics, and redacted `pymobiledevice3 usbmux list` device summaries.
- [src/xtool.ts](../src/xtool.ts): The single process-spawning module (`wsl.exe`, `swift`, `swiftc`, `xtool`, `pymobiledevice3`) with process-tree cleanup (`taskkill /T /F` + WSL `pkill` on Windows; process-group `SIGTERM`/`SIGKILL` on Linux), 256 KiB / 500-line log bounds, and job timeouts.
- [src/sourcekit.ts](../src/sourcekit.ts): Project-scoped SourceKit-LSP JSON-RPC client for definition, hover, and completion.

## Safety & Privacy Rules

1. **Explicit workspace approval**: File, build, run, and LSP tools reject any `projectRoot` not approved via `xdev_open_project`, `xdev_create_project`, or `XDEV_MCP_APPROVED_ROOTS`.
2. **No shell concatenation**: All processes are started via `child_process.spawn` with explicit argument arrays (`shell: false`, `windowsHide: true`).
3. **No credential access**: Never runs `xtool auth`, never reads or stores Apple IDs, passwords, 2FA codes, tokens, or UDIDs/serials.
4. **Confined screenshots**: `xdev_screenshot` only writes `.png` files inside the approved screenshot directory and rejects symlinks or `..` escapes.
5. **No bundled GPL tools**: `pymobiledevice3` is only invoked if already installed by the user.
