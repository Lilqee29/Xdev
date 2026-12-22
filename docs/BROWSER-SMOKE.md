# Browser demo smoke test
Author: ChatGPT (lead agent)

## Result
PASS on the final production frontend in local headless Chromium: welcome page, opening sample files and rendering Monaco (Swift syntax), disabled native actions in demo mode, navigation to Setup / Releases / Progress, zero browser page errors and zero external requests. This is a browser demo test, not a Windows Tauri runtime test. Screenshots are actual browser captures using the included sample Swift, not a real iPhone session.

![Editor demo](screenshots/editor.jpg)

![Setup demo](screenshots/setup.jpg)

## How this was verified (Linux development workspace)
The preinstalled Chromium wrapper was missing its actual binary. To avoid changing the app's dependency tree, temporary test-only packages were installed in an ignored project directory from npm. The original workspace does not distribute these packages or the browser executable.

```bash
mkdir -p .tmp/smoke/tmp
npm --prefix .tmp/smoke install --no-audit --no-fund @sparticuz/chromium playwright-core
cp tests/browser-smoke.mjs .tmp/smoke/test.mjs
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Run the test from the root in another terminal once the local preview is listening. Ensure the server and test share the same network namespace (in an isolated executor they may need to run in the same shell):

```bash
TMPDIR="$PWD/.tmp/smoke/tmp" node .tmp/smoke/test.mjs
```

The script saves local screenshots under `.tmp/` and fails if any expected interaction or console check fails. The temporary packages are not runtime dependencies of XDev. Native IPC and hardware tests are still required.
