# TaskFlow

**Plan less. Do more.**

[![Live site](https://img.shields.io/badge/live-uncommon--si.github.io%2FTaskFlow-5b5ce6)](https://uncommon-si.github.io/TaskFlow/)
[![Tests](https://github.com/uncommon-si/TaskFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/uncommon-si/TaskFlow/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/uncommon-si/TaskFlow/actions/workflows/pages.yml/badge.svg)](https://github.com/uncommon-si/TaskFlow/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5b5ce6)](LICENSE)

A clean, fast task manager built with **vanilla HTML, CSS and JavaScript**. No frameworks, no build step, no backend, no accounts — just open it and go. Your tasks live in your browser's `localStorage`.

![TaskFlow in light mode](screenshots/desktop-light.png)

## Screenshots

| Light                                                  | Dark                                                 |
| ------------------------------------------------------ | ---------------------------------------------------- |
| ![Desktop, light theme](screenshots/desktop-light.png) | ![Desktop, dark theme](screenshots/desktop-dark.png) |
| ![Mobile, light theme](screenshots/mobile-light.png)   | ![Mobile, dark theme](screenshots/mobile-dark.png)   |

| Empty state                                  | Row hover                                           |
| -------------------------------------------- | --------------------------------------------------- |
| ![No tasks yet](screenshots/empty-state.png) | ![Hovering a task row](screenshots/hover-state.png) |

## Features

- **Add, complete, edit and delete tasks** — double-click (or the pencil icon) to edit; `Enter` saves, `Esc` cancels
- **Filters** — All / Pending / Completed, with live counts
- **Progress at a glance** — total & completed stats plus a progress bar
- **Automatic saving** to `localStorage` — survives refreshes, and gracefully degrades to in-memory if storage is blocked
- **Dark mode** — one-click toggle, remembered across visits, respects your OS preference by default, no flash on reload
- **Responsive** — comfortable from 320 px phones up to wide desktops
- **Accessible** — keyboard operable, screen-reader announcements, WCAG AA contrast in both themes, 44 px touch targets, `prefers-reduced-motion` support
- **Safe** — task text is rendered with `textContent`, never `innerHTML`, so it can't inject HTML
- **Tested** — 57 automated tests drive the real UI in a headless DOM (see [Testing](#testing))

## Installation / Getting started

### Requirements

None to use the app. To run the tests or linters you need **Node.js 22.22 or newer** (the test tooling uses jsdom 31, which requires it).

### 1. Get the code

```bash
git clone https://github.com/uncommon-si/TaskFlow.git
cd TaskFlow
```

No clone? Download the ZIP from the green **Code** button and unzip it.

### 2. Open the app

Double-click **`index.html`** — that's it. Everything works straight from the
file system, with no server and no install step.

Prefer a local server (closer to how it behaves when hosted):

```bash
# Python 3
python3 -m http.server 8000

# or Node.js
npx serve .
```

Then open <http://localhost:8000>.

### 3. Optional: dev tooling

Only needed for tests and linting — the app itself has **zero dependencies**.

```bash
npm install
```

## Usage

**Add a task** — type in the field and press `Enter` or click **Add task**.
Text is trimmed, inner whitespace collapsed, and capped at 120 characters.

**Complete a task** — click the circle on the left. It fills in, the row
strikes through, and the stats and progress bar update.

**Edit a task** — double-click its text, or click the pencil that appears on
hover. `Enter` saves, `Esc` cancels, and clicking anywhere else saves too.

**Delete a task** — click the bin icon on the row, or use **Clear completed**
to remove every finished task at once.

**Filter** — switch between **All**, **Pending** and **Completed**. Each button
carries a live count in its accessible label, and the list explains itself when
a filter is empty.

**Switch themes** — the moon/sun button in the top-right corner. Your choice is
remembered; until you make one, the app follows your operating system.

**Keyboard** — `Tab` reaches every control, `Enter`/`Space` activates them,
`Esc` leaves edit mode. Screen readers hear each change through a polite live
region ("Task added: …", "Task completed", "Task deleted").

> Your tasks are stored only in this browser, under the key
> `taskflow.tasks.v2`. There is no account and no sync. Clearing site data
> clears your tasks.

## Testing

```bash
npm test           # run the whole suite (57 tests)
npm run test:watch # re-run on change
```

The tests boot the real `index.html` in [jsdom](https://github.com/jsdom/jsdom),
evaluate the real `script.js` in that window, and drive it like a user: typing,
clicking, pressing keys, blurring fields. Nothing is mocked except `matchMedia`
and — where a test asks for it — `localStorage`.

Coverage is organised by risk:

| File                        | What it protects                                                            |
| --------------------------- | --------------------------------------------------------------------------- |
| `tests/storage.test.js`     | Corrupt JSON, wrong types, duplicate ids, blocked storage, old save formats |
| `tests/tasks.test.js`       | Add / toggle / delete / clear, validation, stats, progress, filters         |
| `tests/editing.test.js`     | Open, save, cancel, blur, one-editor-at-a-time, filter changes mid-edit     |
| `tests/theme.test.js`       | Bootstrapping, persistence, OS preference vs saved choice                   |
| `tests/safety-a11y.test.js` | No HTML injection, hostile ids, labels, live region, progressbar semantics  |

CI (`.github/workflows/ci.yml`) runs the tests, ESLint and Prettier on every
push and pull request.

## Code quality

```bash
npm run lint         # ESLint
npm run format       # Prettier, writes changes
npm run format:check # Prettier, reports only
```

Config lives in `eslint.config.js`, `.prettierrc.json` and `.prettierignore`.

## Project structure

```
taskflow/
├── index.html            # structure and content
├── style.css             # all styling, themes via CSS custom properties
├── script.js             # all behaviour (state → render architecture)
├── favicon.svg           # app icon
├── tests/                # jsdom-driven tests for the real UI
├── .github/workflows/    # CI + GitHub Pages deployment
├── LICENSE               # MIT
└── screenshots/          # reference captures used in this README
```

Three files run the app — one job each. Everything else is tooling: no build
step, no bundler, and no runtime dependencies.

## How it works

The JavaScript follows a deliberately simple pattern: **state is the single source of truth**.

```js
let tasks = []; // loaded from localStorage on start
let filter = "all"; // "all" | "pending" | "completed"
let editingId = null; // id of the task open in edit mode
```

Every action (add / toggle / delete / edit / filter) mutates that state, saves it, and calls a single `render()` that rebuilds the list from scratch. At this scale that's instant, and it rules out an entire class of "UI out of sync with data" bugs. Buttons are wired with **event delegation** — one click listener on the list serves every row, forever.

`script.js` is organised into numbered sections (DOM references → storage → state → rendering → actions → validation → editing → events → theme), so it's easy to navigate.

## Data & storage

Tasks are stored under the key `taskflow.tasks.v2` as:

```json
{
  "version": 2,
  "tasks": [
    {
      "id": "…",
      "text": "Buy milk",
      "completed": false,
      "createdAt": 1764970000000
    }
  ]
}
```

Every read and write is wrapped in guards: corrupted or hand-edited data is validated and dropped rather than crashing the app, duplicate ids are re-keyed, and if `localStorage` itself is unavailable (private mode, blocked storage) the app keeps working in memory and says so in the footer.

To reset your data, clear the site's storage in your browser or run `localStorage.clear()` in the console.

## Deployment

This app is a static site, so GitHub Pages hosts it for free — the deploy pipeline is already in the repo:

1. Open **Settings → Pages**
2. Under **Build and deployment → Source**, choose **GitHub Actions**

After that, every push to `main` publishes the site through [`.github/workflows/pages.yml`](.github/workflows/pages.yml), and you can re-run it by hand from the **Actions** tab.

Live URL: **<https://uncommon-si.github.io/TaskFlow/>**

Deploying anywhere else (Netlify, Vercel, Cloudflare Pages, any static host) needs no configuration — point it at the repository root.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the
test/lint workflow and what a good pull request looks like.

## License

[MIT](LICENSE) © 2026 TaskFlow contributors
