# Xdev-mcp Progress Log

## 2026-12-22 — v0.2.0 security, process, LSP, and QA upgrade

### Implemented
- **P0 Workspace security**: Added `ApprovedProjectRegistry` so every file, Swift, build, run, and LSP tool rejects unapproved project roots.
- **P0 Screenshot security**: Added `confineScreenshotPath` restricting `.png` destinations to the approved screenshot directory.
- **P0 Agent permissions**: Added `src/permissions.ts` (`requireApproval`) with MCP elicitation support, `approved: true` confirmation, and MCP tool annotations for sensitive writes, builds, deployments, and device capture.
- **P1 Visual feedback**: `xdev_screenshot` returns native MCP `image` (`image/png`) content alongside `structuredContent`.
- **P1 Device discovery**: `xdev_device_status` runs `pymobiledevice3 usbmux list --no-color` and returns redacted device summaries (`connectionType`, `productType`, `productVersion`) without UDIDs/serials.
- **P1 Process management**: Added Windows `taskkill /T /F` + targeted WSL `pkill`, Linux process-group `SIGTERM`/`SIGKILL`, 10-minute job timeout, 256 KiB / 500-line log caps, and server exit cleanup.
- **P1 Error handling**: Added `parseBuildDiagnostics` for actionable Swift/xtool hints and consistent `isError: true` reporting.
- **P2 SourceKit-LSP & structured outputs**: Added `src/sourcekit.ts` and `xdev_lsp_definition`, `xdev_lsp_hover`, `xdev_lsp_completion`, plus `structuredContent` across tools.
- **P2 Distribution & QA**: Added `scripts/configure-client.mjs`, updated `README.md`, added `tests/security.test.mjs` and `tests/protocol.test.mjs`, and added `mcp` CI steps to `.github/workflows/windows-preview.yml`.

### Verified locally
- `npm --prefix mcp run compile` (`tsc --noEmit`): **passed**.
- `npm --prefix mcp test` (`tsc` + `node --test tests/*.test.mjs`): **15/15 passed** (unit, security, and stdio MCP protocol tests).

### Not yet tested
- Physical iPhone hardware deployment (`xdev_run`), live `pymobiledevice3` device discovery/screenshot capture, and live WSL `sourcekit-lsp` / `xtool` execution against a real device remain untested here.
