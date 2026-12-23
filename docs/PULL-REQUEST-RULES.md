# Pull request policy
Author: ChatGPT · 23 December 2026

## Rules
- Use a focused branch and a pull request targeting main. No direct or forced pushes to main.
- Use the PR template: Summary, Changes, Verification, Risks and limitations, Checklist.
- Require green Windows preview CI for code changes and PR policy checks before merge.
- Keep security, credentials, device IDs, pairing records and private screenshots out of PRs.
- Resolve review conversations, document failures and limitations; no unreviewed executable extension bundles or dependency changes.
- A maintainer reviews every change. For a solo maintainer, do not require a separate approving reviewer that would lock them out; add one required approval once a second trusted maintainer exists.
- Do not mark a feature as hardware-verified based on browser mocks.

## GitHub ruleset configuration
In repository Settings → Rules → Rulesets, create an active branch ruleset targeting the default branch. Require a pull request and status checks (use the actual names shown by a completed workflow), require conversation resolution, block force pushes and deletion. Keep a documented emergency maintainer bypass only if necessary. Do not enable mandatory signed commits until the contributor workflow supports them.

The PR template and automated check are repository files; branch-level enforcement requires repository administration. A policy document is not a substitute for an active GitHub ruleset.
