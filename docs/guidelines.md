# Guidelines

## Code
- TypeScript strict, no `any`. Small files with one job.
- Only `src/xtool.ts` starts xtool. Parsers are pure functions with tests.
- Ask whether VS Code or the Swift extension already does it before writing it.
- Add a dependency only with a one-line reason.

## Design
- Use VS Code theme variables; works in light and dark.
- One clear main action: Run.
- Always show what is happening: building, installing, running, failed.
- Keyboard accessible, with labels on icon buttons.

## Words
- Error messages say what happened and what to do next.
  Good: "No iPhone found. Plug it in, unlock it and tap Trust."

## Git
- One task per commit: `task N: short description`.
