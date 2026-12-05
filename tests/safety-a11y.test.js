/**
 * Safety (no HTML injection, hostile ids) and accessibility contracts
 * (labels, live region, progressbar semantics).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createApp, payload, STORAGE_KEY } from "./helpers.js";

test("renders task text as text, never as markup", async () => {
  const app = await createApp();
  app.addTask('<img src=x onerror="alert(1)">');

  const text = app.texts()[0];
  assert.equal(text, '<img src=x onerror="alert(1)">');
  assert.equal(app.document.querySelector(".task img"), null);
  assert.equal(app.rows()[0].querySelectorAll("*").length > 0, true);
});

test("keeps stored markup inert too", async () => {
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([
        { id: "a", text: "<script>window.pwned = true</script>" },
      ]),
    },
  });

  assert.match(app.texts()[0], /<script>/);
  assert.equal(app.window.pwned, undefined);
});

test("hostile ids from storage cannot break row lookup", async () => {
  const id = 'x"] , li[data-id="y';
  const app = await createApp({
    storage: { [STORAGE_KEY]: payload([{ id, text: "Tricky id" }]) },
  });

  assert.equal(app.rows()[0].dataset.id, id);

  app.toggle(0);
  assert.equal(app.stats().completed, 1, "toggle still works");

  app.startEdit(0);
  const field = app.$(".task__edit-input");
  assert.ok(field, "editor opens for a hostile id");
  field.value = "Edited";
  app.pressKey(field, "Enter");
  assert.deepEqual(app.texts(), ["Edited"]);
  assert.equal(app.errors.length, 0);
});

test("rows expose task-specific labels and a pressed state", async () => {
  const app = await createApp();
  app.addTask("Write the report");

  const check = app.rows()[0].querySelector('[data-action="toggle"]');
  const edit = app.rows()[0].querySelector('[data-action="edit"]');
  const del = app.rows()[0].querySelector('[data-action="delete"]');

  assert.equal(check.getAttribute("aria-pressed"), "false");
  assert.match(check.getAttribute("aria-label"), /Write the report/);
  assert.match(edit.getAttribute("aria-label"), /Edit .*Write the report/);
  assert.match(del.getAttribute("aria-label"), /Delete .*Write the report/);
});

test("announces changes in the live region", async () => {
  const app = await createApp();

  app.addTask("Something");
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.match(app.$("#announcer").textContent, /Task added: Something/);

  app.toggle(0);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.match(app.$("#announcer").textContent, /Task completed/);

  app.remove(0);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.match(app.$("#announcer").textContent, /Task deleted/);
});

test("exposes a progressbar with a text alternative", async () => {
  const app = await createApp();
  const track = app.$("#progress-track");

  assert.equal(track.getAttribute("role"), "progressbar");
  assert.equal(track.getAttribute("aria-valuemin"), "0");
  assert.equal(track.getAttribute("aria-valuemax"), "100");
  assert.equal(track.getAttribute("aria-valuenow"), "0");
  assert.equal(track.getAttribute("aria-valuetext"), "0 of 0 tasks completed");
});

test("hides the empty state as soon as a task exists", async () => {
  const app = await createApp();
  assert.equal(app.emptyState().visible, true);

  app.addTask("Now non-empty");
  assert.equal(app.emptyState().visible, false);
});

test("the list is a labelled list with an accessible name", async () => {
  const app = await createApp();

  assert.equal(app.$("#task-list").tagName, "UL");
  assert.equal(app.$("#task-list").getAttribute("aria-label"), "Task list");
  assert.equal(app.$("#input-error").getAttribute("role"), "alert");
  assert.equal(app.$("#announcer").getAttribute("aria-live"), "polite");
});
