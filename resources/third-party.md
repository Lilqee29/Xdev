# Third-party distribution review
**Author: ChatGPT (Research agent) — 2026-12-22**

Preliminary engineering inventory, not a legal opinion. Verify the exact selected versions, bundled dependencies and notices before distributing a release. This folder contains links and original documentation only, not copied upstream code.

| Project | License listed upstream | Distribution approach |
| --- | --- | --- |
| [Tauri](https://github.com/tauri-apps/tauri/blob/dev/LICENSE.spdx) | MIT / Apache-2.0 | App framework; preserve required notices |
| [Monaco Editor](https://github.com/microsoft/monaco-editor/blob/main/LICENSE.txt) | MIT | Editor dependency; preserve its copyright and license notices |
| [React](https://github.com/facebook/react) | MIT | UI dependency; preserve notices |
| [xtool](https://github.com/xtool-org) | MIT (main project) | External WSL CLI; verify transitive licenses before any potential bundle |
| [pymobiledevice3](https://github.com/doronz88/pymobiledevice3/blob/master/pyproject.toml) | GPL-3.0-or-later | Separately installed external tool; no code or binary bundled |
| [UxPlay](https://github.com/FDH2/UxPlay) | GPL-3.0-or-later overall, LGPL for some code | Optional external receiver; no redistribution |
| [netmuxd](https://github.com/jkcoxson/netmuxd) | LGPL-2.1 | Research candidate only; no binary distribution |
| [usbipd-win](https://github.com/dorssel/usbipd-win) | GPL-3.0 | separately installed host service; no redistribution |

Review generated dependency reports and third-party notices before a production release. The Xcode archive and Apple SDK are not XDev-owned assets; do not embed or redistribute them. Code-OSS, if later pursued, is a separate project decision, not a declaration that all proprietary VS Code assets or marketplace components can be reproduced.

The supplied project rules forbid copying GPL code and require asking the owner before bundling any GPL tool. Calling a user-installed external executable is the current design direction, not a conclusive legal ruling about every distribution model. On December 23, the maintainer selected [MIT](../LICENSE) for original XDev code and documentation. This does not change upstream licensing obligations.
