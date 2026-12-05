/**
 * Storage layer: loading, validating and saving.
 *
 * These are the branches that protect the app from hand-edited data, blocked
 * storage and old save formats — the highest-risk code in the project.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createApp, payload, STORAGE_KEY } from "./helpers.js";

test("starts empty and shows the empty state", async () => {
  const app = await createApp();

  assert.deepEqual(app.rows(), []);
  assert.deepEqual(app.stats(), {
    total: 0,
    completed: 0,
    pending: "0 pending tasks",
    percent: "0%",
    label: "0% done",
  });
  assert.equal(app.emptyState().visible, true);
  assert.equal(app.emptyState().title, "No tasks yet");
  assert.equal(app.errors.length, 0);
});

test("saves a versioned envelope", async () => {
  const app = await createApp();
  app.addTask("Buy milk");

  const saved = app.stored();
  assert.equal(saved.version, 2);
  assert.equal(saved.tasks.length, 1);
  assert.equal(saved.tasks[0].text, "Buy milk");
  assert.equal(saved.tasks[0].completed, false);
  assert.equal(typeof saved.tasks[0].id, "string");
  assert.equal(typeof saved.tasks[0].createdAt, "number");
});

test("round-trips tasks across a reload", async () => {
  const first = await createApp();
  first.addTask("One");
  first.addTask("Two");
  first.toggle(1);

  const second = await createApp({
    storage: { [STORAGE_KEY]: first.window.localStorage.getItem(STORAGE_KEY) },
  });

  assert.deepEqual(second.texts(), ["One", "Two"]);
  assert.equal(second.stats().completed, 1);
  assert.equal(second.rows()[1].classList.contains("is-completed"), true);
});

test("ignores unparsable JSON instead of crashing", async () => {
  const app = await createApp({
    storage: { [STORAGE_KEY]: "{ this is not json" },
  });

  assert.deepEqual(app.rows(), []);
  assert.equal(app.errors.length, 0);
});

test("ignores a tasks field that is not an array", async () => {
  const app = await createApp({
    storage: { [STORAGE_KEY]: JSON.stringify({ version: 2, tasks: "nope" }) },
  });

  assert.deepEqual(app.rows(), []);
});

test("drops entries with no usable text", async () => {
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([
        null,
        42,
        {},
        { text: "   " },
        { text: 99 },
        { text: "Keep me" },
      ]),
    },
  });

  assert.deepEqual(app.texts(), ["Keep me"]);
});

test("treats completed as strictly boolean", async () => {
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([
        { text: "truthy string", completed: "yes" },
        { text: "number", completed: 1 },
        { text: "real", completed: true },
      ]),
    },
  });

  assert.deepEqual(
    app.rows().map((row) => row.classList.contains("is-completed")),
    [false, false, true]
  );
});

test("gives missing ids a fresh one", async () => {
  const app = await createApp({
    storage: { [STORAGE_KEY]: payload([{ text: "No id here" }]) },
  });

  const id = app.rows()[0].dataset.id;
  assert.ok(id && id.length > 0);
});

test("re-keys duplicate ids so both rows stay addressable", async () => {
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([
        { id: "same", text: "First" },
        { id: "same", text: "Second" },
      ]),
    },
  });

  const [first, second] = app.rows().map((row) => row.dataset.id);
  assert.equal(first, "same");
  assert.notEqual(second, first);

  // the second row is still toggleable, i.e. its id is unique in the DOM
  app.toggle(1);
  assert.equal(app.stats().completed, 1);
});

test("trims, collapses and caps text on load", async () => {
  const long = "x".repeat(200);
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([{ text: "  spaced   out  " }, { text: long }]),
    },
  });

  assert.equal(app.texts()[0], "spaced out");
  assert.equal(app.texts()[1].length, 120);
});

test("backfills createdAt when it is missing or invalid", async () => {
  const app = await createApp({
    storage: {
      [STORAGE_KEY]: payload([
        { text: "No date" },
        { text: "Bad date", createdAt: "yesterday" },
      ]),
    },
  });

  const tasks = app.stored().tasks;
  assert.equal(tasks.length, 2);
  assert.equal(typeof tasks[0].createdAt, "number");
  assert.equal(typeof tasks[1].createdAt, "number");
});

test("accepts a bare array from an older save", async () => {
  const app = await createApp({
    storage: { [STORAGE_KEY]: JSON.stringify([{ text: "Legacy task" }]) },
  });

  assert.deepEqual(app.texts(), ["Legacy task"]);
});

test("keeps working in memory when storage writes fail", async () => {
  const app = await createApp({
    breakStorage: true,
    storage: { [STORAGE_KEY]: payload([{ id: "a", text: "Loaded anyway" }]) },
  });

  assert.deepEqual(app.texts(), ["Loaded anyway"]);
  assert.equal(
    app.$("#save-status").textContent,
    "Storage blocked — this session only"
  );

  app.addTask("Works in memory");
  assert.deepEqual(app.texts(), ["Loaded anyway", "Works in memory"]);

  // reads still hit the seeded value, so an unchanged payload proves the write
  // was swallowed rather than throwing out of the action
  assert.deepEqual(
    app.stored().tasks.map((task) => task.text),
    ["Loaded anyway"]
  );
  assert.equal(app.errors.length, 0);
});
