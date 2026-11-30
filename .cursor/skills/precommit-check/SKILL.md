---
name: precommit-check
description: >-
  Checks Pedalboard for missing node:test coverage and for JavaScript files
  over 250 lines that should be split. Use before committing, when the user
  asks for a precommit or coverage check, and when a .js file grows past
  250 lines.
---

# Precommit check

Run this from the repo root before creating a commit, and again after fixing a failure:

```bash
node scripts/precommit-check.js
```

`npm run precommit` is the same command. Do not commit while it fails. Do not pass `--no-verify`. The limits live at the top of `scripts/precommit-check.js` (`MAX_LINES`, `MIN_LINE_COVERAGE`, `MIN_FUNCTION_COVERAGE`). Change them only when the user asks.

The git hook is `scripts/git-hooks/pre-commit`. In a git checkout, install it once:

```bash
git config core.hooksPath scripts/git-hooks
```

That is local repository config. `core.hooksPath` replaces Git's default hooks directory, so any other hooks belong in `scripts/git-hooks/` too.

## Limits

- A source `.js` file may be at most 250 lines. Over that, split it into smaller modules along a real seam.
- Each source module needs a colocated `*.test.js`. `controls.js` needs `controls.test.js` beside it.
- Those tests must cover at least 80% of the executable lines and 80% of the functions in each source file.
- `scripts/` is this check and is exempt. Test files are exempt.

## How to fix a long file

Split by responsibility. In `views.js`, the stylesheet, the browser script, and the page functions are separate modules. Keep the HTML escape helper with the templates.

Do not clear the failure by deleting comments, blank lines, or the guitar emoji, or by putting several statements on one line.

## How to add tests

Use `node:test` and `node:assert/strict`. Do not add Mocha, Jest, Chai, c8, nyc, or any other package. This project has no npm dependencies.

- `db.js` opens SQLite while it loads. Set `process.env.DB_FILE` to a fresh temp file before `require('./db')`. Do not point tests at `pedals.db`.
- `server.js` calls `listen` only when it is the main module. Require it and listen on port `0`.
- `controls.js` is pure functions. Assert the clock-face boundaries: `7:00` is `0`, `12:00` is `300`, `5:00` is `600`, and rejected strings return `null`.
- Calling each function exported from `views.js` is what covers that file. The browser script is a string inside a template, so assert on the HTML it returns, including escaped text.
