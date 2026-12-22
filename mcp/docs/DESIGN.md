# Xdev-mcp Design & Safety Boundaries

## Architecture

`Xdev-mcp` mirrors the safety and process contracts of the XDev desktop backend (`Xdev/src-tauri/src/`), exposed over MCP stdio (`@modelcontextprotocol/sdk`):

- [src/index.ts](../src/index.ts): Registers the 15 MCP tools with Zod schemas and manages the active project root.
- [src/workspace.ts](../src/workspace.ts): Confined filesystem operations (`canonicalRoot`, `listProjectFiles`, `readProjectFile`, `createProjectFile`, `writeProjectFile`, `createStarterProject`).
- [src/parsers.ts](../src/parsers.ts): Pure functions for Swift diagnostic parsing, `darwin` SDK detection, WSL UNC/drive path translation, and log redaction.
- [src/xtool.ts](../src/xtool.ts): The single module allowed to spawn external processes (`wsl.exe`, `swift`, `swiftc`, `xtool`, and optional `pymobiledevice3`), plus `XtoolJobManager` for background `build` and `run` jobs.

## Safety & Privacy Rules

1. **No shell concatenation**: All processes are started via `child_process.spawn(command, args, { shell: false, windowsHide: true })` with explicit argument arrays.
2. **No credential access**: Never runs `xtool auth`, never reads or stores Apple IDs, passwords, 2FA codes, or tokens, and redacts emails, long hex IDs, and `token=`/`password=`/`secret=`/`2fa=` patterns from job logs.
3. **Path confinement**: File operations reject `..`, symlinks, Windows reserved device names (`CON`, `NUL`, `COM1`, etc.), secret/credential filenames, and files larger than 2 MiB.
4. **No overwrite on creation**: `xdev_create_project` and `xdev_create_file` use exclusive creation (`O_EXCL`) and fail if the target already exists.
5. **No bundled GPL tools**: `xdev_device_status` and `xdev_screenshot` only invoke `pymobiledevice3` if the user has installed it separately on the host or WSL.
