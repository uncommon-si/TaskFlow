# Contributing to TaskFlow

Thanks for taking a look. This is a small project with a small surface area, so
contributions of every size are welcome — a bug report, a typo, a new test, a
feature.

## Ground rules

- **No runtime dependencies.** The app must keep working by opening
  `index.html` from the file system. No frameworks, no bundler, no build step.
- **No build tooling in the app path.** Dev tooling (tests, lint, format) lives
  in `devDependencies` and must never be required to run the site.
- **Progressive.** Stay inside the existing state → render architecture rather
  than adding an abstraction layer.

## Setup

```bash
git clone https://github.com/uncommon-si/TaskFlow.git
cd TaskFlow
npm install          # dev tooling only
npm test             # 57 tests, ~4 s
```

Node 22.22+ is required for the tooling (jsdom 31 needs it). The app itself needs nothing.

## Before you write code

- For anything larger than a typo, open an issue first so we can agree on the
  approach before you spend time on it.
- Small, focused pull requests get reviewed fastest. One concern per PR.

## Code map

| File         | Responsibility                                                    |
| ------------ | ----------------------------------------------------------------- |
| `index.html` | Markup, the pre-paint theme script, and the task-row `<template>` |
| `style.css`  | All styling. Themes switch by re-pointing CSS custom properties   |
| `script.js`  | All behaviour, organised in numbered sections                     |
| `tests/`     | jsdom tests that drive the real page                              |

Three things to know before editing `script.js`:

1. `render()` rebuilds the list from state — never mutate row DOM and expect it
   to survive a render.
2. Actions mutate state, then call `render()`. Never the other way round.
3. Task text is always inserted with `textContent`. **Never** use `innerHTML`
   with task data.

## Tests

```bash
npm test               # run everything
npm run test:watch     # re-run on change
node --test tests/storage.test.js   # one file
```

Tests do not mock the app — `tests/helpers.js` boots the real `index.html` in
jsdom, evaluates the real `script.js`, and exposes helpers (`addTask`, `toggle`,
`startEdit`, `filter`, …). Only `matchMedia` and, on request, `localStorage` are
stubbed.

When you add behaviour, add a test that fails without your change. If you fix a
bug, the test should reproduce it first.

## Linting and formatting

```bash
npm run lint         # ESLint (flat config)
npm run format       # Prettier — writes
npm run format:check # Prettier — reports only
```

Both run in CI alongside the tests. Please run `npm run format` before
committing, or your PR will fail the format check.

## Commit messages

Short imperative subject line, then a body explaining _why_ if it isn't obvious:

```
Add keyboard shortcut to clear completed tasks

The button was mouse-only on desktop. Enter/Space on the focused
button now clears them, matching the rest of the board.
```

No co-author trailers from automation, please.

## Pull request checklist

- [ ] `npm test` passes
- [ ] `npm run lint` and `npm run format:check` pass
- [ ] New behaviour is covered by a test
- [ ] Keyboard-only walkthrough still works (`Tab`, `Enter`, `Esc`)
- [ ] Checked in both light and dark themes
- [ ] Checked at ~320 px width and on a wide desktop
- [ ] `README.md` updated if behaviour, scripts or structure changed

## Accessibility expectations

The project holds itself to WCAG AA:

- Every control reachable and operable by keyboard
- Visible focus states, 44 px minimum touch targets
- Task text contrast ≥ 4.5:1 in both themes
- State changes announced through the polite live region
- `prefers-reduced-motion` respected

If a change affects interaction, mention in the PR how you verified these.

## Reporting a bug

Include: what you did, what you expected, what happened, and your browser and
OS. If it involves stored data, the value of `localStorage.getItem("taskflow.tasks.v2")`
(redacted) is very helpful.

## License

By contributing you agree that your work is released under the [MIT license](LICENSE).
