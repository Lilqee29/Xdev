# XDev 0.8.1 — ChatGPT (GPT-6.2) · 22 December 2026

## Owner-reported problems and changes

- Wi-Fi Run sent the owner back into Settings after Connect. Renderer status now polls regardless of page and Run queries the native connection again. It waits up to 85 seconds for an in-progress connection instead of redirecting. Explicit errors are visible in workspace output and the status bar; pairing is never repeated automatically. The live tunnel remains in the native process. The transport preference is saved; restarting the app still requires a new tunnel, not new pairing.
- Terminal was read-only. Added a distinct interactive Terminal panel using MIT-licensed xterm.js and portable-pty, a session sidebar, PowerShell and WSL, resize, basic input/output, and close. Project directory is selected when a terminal is created. Existing managed output and MCP are separate, and the shell inherits current user privileges. No app transcript is persisted; the underlying shell may have its own history. Up to six sessions; history in the renderer is lost when navigating away, but native sessions remain open until closed or the app exits.
- Marketplace installation was difficult to discover. Results now offer Install, fetching metadata, checking the precise package/hash, inspecting snippets, then presenting confirmation. Unsupported packages show the reason. Supported language-scoped .code-snippets paths are accepted. This is not a VS Code extension host: executable extensions, dependencies, themes and language servers are still unsupported. Pack state is local and can be enabled/disabled/removed.
- Libraries: https://xtermjs.org/ and https://docs.rs/portable-pty/0.9.0/portable_pty/.

## Test on Windows
1. Keep the existing paired phone on private Wi-Fi. Stop previous manually opened tunnels, open XDev (classic tunnel may require Administrator), discover, Connect & verify, immediately return to workspace and Run. Confirm no Settings loop. Require Wi-Fi ready, signed IPA, install success and verify the phone.
2. Repeat with phone disconnected; expect a visible error instead of a redirect or false success.
3. Terminal: open PowerShell, enter `Get-Location` and `Write-Output "XDev terminal OK"`; open a second WSL terminal and enter `pwd`, then `printf 'XDev WSL OK\n'`. Switch between sessions, resize and close one. Verify managed output is still read-only.
4. Marketplace: search Swift snippets, choose Install, inspect and confirm a compatible pack. Verify completion in Swift and persisted pack after restart. Try an unsupported extension; expect a clear reason and no installation.

## Local verification
- TypeScript compilation, production frontend build, 36 unit tests, and three browser smoke tests (delayed wireless state, marketplace reviewed installation, terminal controls with mocked IPC).

## Validation boundary
The 0.8.0 owner established actual Wi-Fi pairing/tunnel and IPA installation from CLIs. That is not proof of this GUI fix. Windows pseudoterminal and phone deployment require native testing. The preview remains on the existing development PR; no public 1.0 release.
