/**
 * Test harness for TaskFlow.
 *
 * The app has no module exports on purpose (it runs straight from `file://`),
 * so tests boot the real `index.html` in jsdom, evaluate the real `script.js`
 * in that window, and drive it the way a user would: typing, clicking,
 * pressing keys. Nothing is mocked except `matchMedia` and, where a test asks
 * for it, `localStorage`.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STORAGE_KEY = "taskflow.tasks.v2";
const THEME_KEY = "taskflow.theme";

let source = null;

async function loadSource() {
  if (!source) {
    const [html, script] = await Promise.all([
      readFile(path.join(ROOT, "index.html"), "utf8"),
      readFile(path.join(ROOT, "script.js"), "utf8"),
    ]);
    source = { html, script };
  }
  return source;
}

/** A localStorage stand-in that throws, like private mode or blocked storage. */
function brokenStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem() {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    },
    removeItem() {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    },
    clear() {
      data.clear();
    },
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

/**
 * Boot the app.
 *
 * @param {object}  [options]
 * @param {object}  [options.storage]            raw localStorage entries to seed
 * @param {boolean} [options.breakStorage]       make every write throw
 * @param {boolean} [options.prefersDark]        what the OS reports
 * @returns {Promise<object>} window, document and interaction helpers
 */
export async function createApp(options = {}) {
  const { storage = {}, breakStorage = false, prefersDark = false } = options;
  const { html, script } = await loadSource();

  const dom = new JSDOM(html, {
    url: "https://taskflow.test/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });

  const { window } = dom;
  const { document } = window;

  const mediaListeners = [];
  window.matchMedia = (query) => ({
    matches: prefersDark && query.includes("prefers-color-scheme: dark"),
    media: query,
    onchange: null,
    addEventListener: (_type, listener) => mediaListeners.push(listener),
    removeEventListener: () => {},
    addListener: (listener) => mediaListeners.push(listener),
    removeListener: () => {},
    dispatchEvent: () => false,
  });

  if (breakStorage) {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: brokenStorage(storage),
    });
  } else {
    for (const [key, value] of Object.entries(storage)) {
      window.localStorage.setItem(key, value);
    }
  }

  const errors = [];
  window.addEventListener("error", (event) => errors.push(event.message));

  window.eval(script);

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const rows = () => $$(".task");
  const texts = () => $$(".task__text").map((node) => node.textContent);

  const fire = (element, type) =>
    element.dispatchEvent(
      new window.MouseEvent(type, { bubbles: true, cancelable: true })
    );

  const app = {
    dom,
    window,
    document,
    errors,
    mediaListeners,

    $,
    $$,
    rows,
    texts,

    // ---- user actions -----------------------------------------------------
    addTask(text) {
      const input = $("#task-input");
      input.value = text;
      $("#task-form").dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true })
      );
    },
    submit() {
      $("#task-form").dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true })
      );
    },
    toggle(index) {
      fire(rows()[index].querySelector('[data-action="toggle"]'), "click");
    },
    remove(index) {
      fire(rows()[index].querySelector('[data-action="delete"]'), "click");
    },
    startEdit(index) {
      fire(rows()[index].querySelector(".task__text"), "dblclick");
    },
    editWithButton(index) {
      fire(rows()[index].querySelector('[data-action="edit"]'), "click");
    },
    filter(name) {
      fire($(`.segmented__btn[data-filter="${name}"]`), "click");
    },
    clearCompleted() {
      fire($("#clear-completed"), "click");
    },
    toggleTheme() {
      fire($("#theme-toggle"), "click");
    },
    pressKey(element, key) {
      element.dispatchEvent(
        new window.KeyboardEvent("keydown", { key, bubbles: true })
      );
    },
    blur(element) {
      element.dispatchEvent(new window.FocusEvent("blur"));
    },
    type(text) {
      const input = $("#task-input");
      input.value = text;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    },

    // ---- readings ---------------------------------------------------------
    stats() {
      return {
        total: Number($("#stat-total").textContent),
        completed: Number($("#stat-completed").textContent),
        pending: $("#items-left").textContent,
        percent: $("#progress-fill").style.width,
        label: $("#progress-label").textContent,
      };
    },
    stored() {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw === null ? null : JSON.parse(raw);
    },
    isDark() {
      return document.documentElement.dataset.theme === "dark";
    },
    emptyState() {
      return {
        visible: $("#empty-state").hidden === false,
        title: $("#empty-title").textContent,
        hint: $("#empty-hint").textContent,
      };
    },
  };

  return app;
}

/** Build a version-2 storage payload from plain task objects. */
export function payload(tasks) {
  return JSON.stringify({ version: 2, tasks });
}

export { STORAGE_KEY, THEME_KEY };
