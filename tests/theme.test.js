/**
 * Theme bootstrapping and the toggle.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createApp, THEME_KEY } from "./helpers.js";

test("defaults to light mode with an accurate label", async () => {
  const app = await createApp();

  assert.equal(app.isDark(), false);
  assert.equal(app.$("#theme-toggle-text").textContent, "Dark mode");
  assert.equal(app.$("#theme-toggle").getAttribute("aria-pressed"), "false");
  assert.equal(
    app.$("#theme-toggle").getAttribute("aria-label"),
    "Switch to dark mode"
  );
});

test("toggles to dark and remembers it", async () => {
  const app = await createApp();
  app.toggleTheme();

  assert.equal(app.isDark(), true);
  assert.equal(app.window.localStorage.getItem(THEME_KEY), "dark");
  assert.equal(app.$("#theme-toggle-text").textContent, "Light mode");
  assert.equal(app.$("#theme-toggle").getAttribute("aria-pressed"), "true");
  assert.equal(
    app.$("#theme-toggle").getAttribute("aria-label"),
    "Switch to light mode"
  );
});

test("toggles back to light and remembers that too", async () => {
  const app = await createApp();
  app.toggleTheme();
  app.toggleTheme();

  assert.equal(app.isDark(), false);
  assert.equal(app.window.localStorage.getItem(THEME_KEY), "light");
  assert.equal(app.$("#theme-toggle-text").textContent, "Dark mode");
});

test("restores a saved dark theme on boot", async () => {
  const app = await createApp({ storage: { [THEME_KEY]: "dark" } });

  assert.equal(app.isDark(), true);
  assert.equal(app.$("#theme-toggle-text").textContent, "Light mode");
});

test("a saved light theme beats the OS preference", async () => {
  const app = await createApp({
    storage: { [THEME_KEY]: "light" },
    prefersDark: true,
  });

  assert.equal(app.isDark(), false);
});

test("follows the OS when nothing is saved", async () => {
  const app = await createApp({ prefersDark: true });

  assert.equal(app.isDark(), true);
  assert.equal(app.$("#theme-toggle-text").textContent, "Light mode");
});

test("follows OS changes only while the user has no saved choice", async () => {
  const app = await createApp({ prefersDark: false });
  const [listener] = app.mediaListeners;

  assert.equal(typeof listener, "function", "the app subscribes to OS changes");

  listener({ matches: true });
  assert.equal(app.isDark(), true);

  app.toggleTheme(); // now the user has chosen: light
  listener({ matches: true });
  assert.equal(app.isDark(), false, "saved choice wins over the OS");
  assert.equal(app.window.localStorage.getItem(THEME_KEY), "light");
});

test("works when storage is unavailable", async () => {
  const app = await createApp({ breakStorage: true });
  app.toggleTheme();

  assert.equal(app.isDark(), true);
  assert.equal(app.errors.length, 0);
});
