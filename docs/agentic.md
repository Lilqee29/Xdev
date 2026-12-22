# How the agent works

## Loop
1. Read `goal.md`, `rules.md`, `guidelines.md` once, then `SPEC.md`.
2. Take the first unticked task.
3. State the plan and the files you will change.
4. Make the smallest change that completes it.
5. Run `npm run compile` and `npm test`.
6. Review your own diff against `rules.md`.
7. Tick the task, commit, add one line to `docs/PROGRESS.md`.
8. Take the next task, up to the limit the human gave.

## Stop when
- The same error survives 3 attempts: write `docs/BLOCKED.md`.
- A step needs the iPhone, a password, a click or a purchase: write `docs/TEST.md`.
- The task is unclear or contradicts `goal.md`: ask.

## Phases
Only work on the current phase. When it is finished, propose the next phase's tasks
in `SPEC.md` and wait for approval.

## Screenshots (phase 2 onwards)
Capture, compare with the task's description, list problems, fix, capture again.
Stop after 3 rounds.
