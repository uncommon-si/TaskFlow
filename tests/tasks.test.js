/**
 * Task actions, validation and filtering — the behaviour a user touches.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createApp, payload, STORAGE_KEY } from "./helpers.js";

test("adds tasks in the order they were entered", async () => {
  const app = await createApp();
  app.addTask("First");
  app.addTask("Second");
  app.addTask("Third");

  assert.deepEqual(app.texts(), ["First", "Second", "Third"]);
  assert.equal(app.$("#task-input").value, "");
  assert.equal(app.stats().total, 3);
});

test("normalises whitespace in new tasks", async () => {
  const app = await createApp();
  app.addTask("   book   the   dentist   ");

  assert.deepEqual(app.texts(), ["book the dentist"]);
});

test("rejects an empty task and explains why", async () => {
  const app = await createApp();
  app.addTask("    ");

  assert.deepEqual(app.rows(), []);
  assert.equal(app.$("#input-error").hidden, false);
  assert.equal(app.$("#input-error").textContent, "Please enter a task first.");
  assert.equal(app.$("#task-input").classList.contains("is-invalid"), true);
  assert.equal(app.$("#task-input").getAttribute("aria-invalid"), "true");
});

test("clears the validation error as soon as the user types", async () => {
  const app = await createApp();
  app.addTask("");
  app.type("a");

  assert.equal(app.$("#input-error").hidden, true);
  assert.equal(app.$("#task-input").classList.contains("is-invalid"), false);
  assert.equal(app.$("#task-input").hasAttribute("aria-invalid"), false);
});

test("caps a very long task at 120 characters", async () => {
  const app = await createApp();
  app.addTask("y".repeat(300));

  assert.equal(app.texts()[0].length, 120);
});

test("toggles completion both ways and updates counts", async () => {
  const app = await createApp();
  app.addTask("Task");
  app.toggle(0);

  assert.equal(app.rows()[0].classList.contains("is-completed"), true);
  assert.equal(app.stats().completed, 1);
  assert.equal(app.stats().pending, "0 pending tasks");
  assert.equal(
    app
      .rows()[0]
      .querySelector('[data-action="toggle"]')
      .getAttribute("aria-pressed"),
    "true"
  );

  app.toggle(0);
  assert.equal(app.rows()[0].classList.contains("is-completed"), false);
  assert.equal(app.stats().completed, 0);
});

test("deletes a single task", async () => {
  const app = await createApp();
  app.addTask("One");
  app.addTask("Two");
  app.remove(0);

  assert.deepEqual(app.texts(), ["Two"]);
  assert.equal(app.stored().tasks.length, 1);
});

test("clears completed tasks only, and only when there are some", async () => {
  const app = await createApp();
  app.addTask("Done one");
  app.addTask("Pending");
  app.addTask("Done two");

  assert.equal(
    app.$("#clear-completed").disabled,
    true,
    "disabled with nothing completed"
  );

  app.toggle(0);
  app.toggle(2);
  assert.equal(app.$("#clear-completed").disabled, false);

  app.clearCompleted();
  assert.deepEqual(app.texts(), ["Pending"]);
  assert.equal(app.$("#clear-completed").disabled, true);
});

test("computes stats and progress", async () => {
  const app = await createApp();
  for (const text of ["a", "b", "c", "d"]) app.addTask(text);
  app.toggle(0);

  assert.deepEqual(app.stats(), {
    total: 4,
    completed: 1,
    pending: "3 pending tasks",
    percent: "25%",
    label: "25% done",
  });

  const track = app.$("#progress-track");
  assert.equal(track.getAttribute("aria-valuenow"), "25");
  assert.equal(track.getAttribute("aria-valuetext"), "1 of 4 tasks completed");
});

test("rounds progress to whole percent and handles zero tasks", async () => {
  const app = await createApp();
  assert.equal(app.stats().percent, "0%");

  app.addTask("a");
  app.addTask("b");
  app.addTask("c");
  app.toggle(0);
  assert.equal(app.stats().percent, "33%");

  // re-read the rows each time: render() replaces them on every toggle
  for (let i = 0; i < 3; i++) {
    if (!app.rows()[i].classList.contains("is-completed")) app.toggle(i);
  }
  assert.equal(app.stats().percent, "100%");
});

test("uses singular wording for one pending task", async () => {
  const app = await createApp();
  app.addTask("Only one");
  assert.equal(app.stats().pending, "1 pending task");
});

test("filters the list to pending and completed", async () => {
  const app = await createApp();
  app.addTask("Keep");
  app.addTask("Finish");
  app.toggle(1);

  app.filter("pending");
  assert.deepEqual(app.texts(), ["Keep"]);

  app.filter("completed");
  assert.deepEqual(app.texts(), ["Finish"]);

  app.filter("all");
  assert.deepEqual(app.texts(), ["Keep", "Finish"]);
});

test("keeps exactly one filter active and exposes counts", async () => {
  const app = await createApp();
  app.addTask("a");
  app.toggle(0);

  app.filter("completed");
  const pressed = app
    .$$(".segmented__btn")
    .filter((button) => button.getAttribute("aria-pressed") === "true");

  assert.equal(pressed.length, 1);
  assert.equal(pressed[0].dataset.filter, "completed");
  assert.equal(pressed[0].getAttribute("aria-current"), "true");
  assert.match(pressed[0].getAttribute("aria-label"), /1 completed/);
});

test("explains an empty filter instead of showing nothing", async () => {
  const app = await createApp();
  app.addTask("Only task");

  app.filter("completed");
  assert.equal(app.emptyState().visible, true);
  assert.equal(app.emptyState().title, "No completed tasks yet");

  app.filter("pending");
  assert.equal(app.emptyState().visible, false);

  app.toggle(0);
  app.filter("pending");
  assert.equal(app.emptyState().title, "Nothing pending");
});

test("jumps back to All when a task is added during the Completed filter", async () => {
  const app = await createApp();
  app.filter("completed");
  app.addTask("New task");

  assert.deepEqual(app.texts(), ["New task"]);
  assert.equal(
    app.$('.segmented__btn[data-filter="all"]').getAttribute("aria-pressed"),
    "true"
  );
});

test("saves after every mutation", async () => {
  const app = await createApp({ storage: { [STORAGE_KEY]: payload([]) } });

  app.addTask("Persisted");
  assert.equal(app.stored().tasks.length, 1);

  app.toggle(0);
  assert.equal(app.stored().tasks[0].completed, true);

  app.remove(0);
  assert.deepEqual(app.stored().tasks, []);
});
