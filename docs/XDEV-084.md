# XDev 0.8.4 — Deployment recovery and standalone packaging
Author: ChatGPT · December 23, 2026

## Why
The owner has already demonstrated wireless deployment on a home network and an iPhone hotspot. The remaining gap is not another pairing method: a stale connection, hidden build phase or cancelled operation should not force repeated manual terminal troubleshooting.

## Changes
- Standalone **IPA** action invokes the owner-proven xtool signed packaging command. It does not install or launch an app or require an iPhone connection. The artifact reported by the successful build must resolve to a nonempty file under the selected project's xtool directory.
- **Reconnect last device** uses the last successfully verified device and transport in native memory only. Explicit Run may initiate one reconnect when the previous connection is inactive. No background reconnect, pairing prompt, automatic install retry, new firewall rule or silent switch to a different phone. Restarting XDev requires discovery again.
- Before a wireless build the native backend checks developer services again, rather than relying solely on a stale connected status. Failure stops before building and invalidates the failed target; the user can reconnect and retry.
- A preflight reservation blocks project changes and competing commands while the bounded native probe runs. Stop marks the reservation cancelled; even a successful probe cannot subsequently start a build after cancellation.
- Read-only deployment stage and elapsed-time display: build, signed packaging, USB run, wireless installation, launch and preflight. Stage-specific timeout messages explain what may have succeeded. The probe's displayed budget is approximate (interpreter discovery plus service probe).
- Stop records cancellation before attempting to interrupt the child, preventing a successful just-exited build from automatically starting installation.
- No new third-party dependencies and no change to the application's visual design system.

## Verification
- PASS: TypeScript compile, production Vite build, all 39 frontend unit tests, and three mocked IPC browser smoke tests (deployment recovery, settings and native workspace). The new test verifies IPA routing without a phone, stage display, cancelling a pending reconnect without deployment, then explicit wireless Run.
- Native Rust coverage for reconnect eligibility, preflight reservation and artifact confinement. Windows CI and owner hardware testing remain separate.
- Hardware acceptance: disconnect USB, connect via home Wi-Fi or hotspot; stop tunnel and reconnect via settings; then use Run. Test cancellation during connection verification. Use IPA action without phone attached and verify artifact without installation. Check timeout messages and manually launch the app where required.

## Limits
- An IPA path check does not cryptographically verify Apple's signature; xtool performs signing. It is not a guarantee of installation.
- Existing Apple signing configuration must be valid; no credential collection.
- Wireless verification can take up to approximately 35 seconds. Stop prevents later deployment; it cannot instantly interrupt the bounded read-only probe.
- If installation was interrupted, actual phone state is unknown; inspect before retry. WSL descendant process cleanup remains unverified.
- No unattended restart/reconnect, no automatic re-pairing, no arbitrary device selection. No screen streaming or touch control yet.
- Full IDE extension runtime and clean-machine setup validation are still missing.
