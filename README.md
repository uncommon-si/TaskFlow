# TaskFlow

**Plan less. Do more.**

[![Live site](https://img.shields.io/badge/live-uncommon--si.github.io%2FTaskFlow-5b5ce6)](https://uncommon-si.github.io/TaskFlow/)
[![Deploy to GitHub Pages](https://github.com/uncommon-si/TaskFlow/actions/workflows/pages.yml/badge.svg)](https://github.com/uncommon-si/TaskFlow/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5b5ce6)](LICENSE)

A clean, fast task manager built with **vanilla HTML, CSS and JavaScript**. No frameworks, no build step, no backend, no accounts — just open it and go. Your tasks live in your browser's `localStorage`.

![TaskFlow in light mode](screenshots/desktop-light.png)

## Screenshots

| Light | Dark |
| --- | --- |
| ![Desktop, light theme](screenshots/desktop-light.png) | ![Desktop, dark theme](screenshots/desktop-dark.png) |
| ![Mobile, light theme](screenshots/mobile-light.png) | ![Mobile, dark theme](screenshots/mobile-dark.png) |

| Empty state | Row hover |
| --- | --- |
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

## Run it locally

The fastest way — no tools required:

1. Download or clone this repository
2. Double-click **`index.html`**

That's it. Everything works straight from the file system.

Prefer a local server (closer to how it behaves when hosted)?

```bash
# Python 3
python3 -m http.server 8000

# or Node.js
npx serve .
```

Then open <http://localhost:8000>.

## Project structure

```
taskflow/
├── index.html        # structure and content
├── style.css         # all styling, themes via CSS custom properties
├── script.js         # all behaviour (state → render architecture)
├── favicon.svg       # app icon
├── LICENSE           # MIT
└── screenshots/      # reference captures used in this README
```

Three files, one job each — that's the whole app. There is no build step, no dependencies and no `node_modules`.

## How it works

The JavaScript follows a deliberately simple pattern: **state is the single source of truth**.

```js
let tasks = [];        // loaded from localStorage on start
let filter = "all";    // "all" | "pending" | "completed"
let editingId = null;  // id of the task open in edit mode
```

Every action (add / toggle / delete / edit / filter) mutates that state, saves it, and calls a single `render()` that rebuilds the list from scratch. At this scale that's instant, and it rules out an entire class of "UI out of sync with data" bugs. Buttons are wired with **event delegation** — one click listener on the list serves every row, forever.

`script.js` is organised into numbered sections (DOM references → storage → state → rendering → actions → validation → editing → events → theme), so it's easy to navigate.

## Data & storage

Tasks are stored under the key `taskflow.tasks.v2` as:

```json
{
  "version": 2,
  "tasks": [
    { "id": "…", "text": "Buy milk", "completed": false, "createdAt": 1764970000000 }
  ]
}
```

Every read and write is wrapped in guards: corrupted or hand-edited data is validated and dropped rather than crashing the app, duplicate ids are re-keyed, and if `localStorage` itself is unavailable (private mode, blocked storage) the app keeps working in memory and says so in the footer.

To reset your data, clear the site's storage in your browser or run `localStorage.clear()` in the console.

## Deployment

This app is a static site, so GitHub Pages hosts it for free — the deploy pipeline is already in the repo:

1. Open **Settings → Pages**
2. Under **Build and deployment → Source**, choose **GitHub Actions**

That's the only switch left to flip. After that, every push to `main` publishes the site through [`.github/workflows/pages.yml`](.github/workflows/pages.yml), and you can re-run it by hand from the **Actions** tab (**Deploy to GitHub Pages → Run workflow**).

Live URL once enabled: **<https://uncommon-si.github.io/TaskFlow/>**

Deploying anywhere else (Netlify, Vercel, Cloudflare Pages, any static host) needs no configuration — point it at the repository root.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile.

## License

[MIT](LICENSE) © 2026 TaskFlow contributors
