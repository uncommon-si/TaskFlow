/**
 * Inline editing: opening, saving, cancelling, blur handling and the rule that
 * only one row is editable at a time.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./helpers.js";

test("double-clicking a task opens a prefilled input", async () => {
  const app = await createApp();
  app.addTask("Original text");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  assert.ok(field, "edit input exists");
  assert.equal(field.value, "Original text");
  assert.equal(app.rows()[0].classList.contains("is-editing"), true);
  assert.equal(app.document.activeElement, field);
});

test("the pencil button opens the same editor", async () => {
  const app = await createApp();
  app.addTask("Via button");
  app.editWithButton(0);

  assert.equal(app.$(".task__edit-input").value, "Via button");
});

test("Enter saves the new text, persists it and returns focus", async () => {
  const app = await createApp();
  app.addTask("Before");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "After";
  app.pressKey(field, "Enter");

  assert.deepEqual(app.texts(), ["After"]);
  assert.equal(app.$(".task__edit-input"), null);
  assert.equal(app.stored().tasks[0].text, "After");
  assert.equal(
    app.document.activeElement.dataset.action,
    "edit",
    "focus lands back on the row"
  );
});

test("Enter does not also submit the composer", async () => {
  const app = await createApp();
  app.addTask("One");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "One edited";
  app.pressKey(field, "Enter");

  assert.deepEqual(app.texts(), ["One edited"], "no extra task was added");
});

test("Escape discards the change", async () => {
  const app = await createApp();
  app.addTask("Keep this");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "Throw away";
  app.pressKey(field, "Escape");

  assert.deepEqual(app.texts(), ["Keep this"]);
  assert.equal(app.$(".task__edit-input"), null);
  assert.equal(app.stored().tasks[0].text, "Keep this");
});

test("an empty edit keeps the original text", async () => {
  const app = await createApp();
  app.addTask("Untouched");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "   ";
  app.pressKey(field, "Enter");

  assert.deepEqual(app.texts(), ["Untouched"]);
});

test("blur commits the edit", async () => {
  const app = await createApp();
  app.addTask("Blur me");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "Blurred";
  app.blur(field);

  assert.deepEqual(app.texts(), ["Blurred"]);
  assert.equal(app.stored().tasks[0].text, "Blurred");
});

test("opens only one editor at a time, committing the first", async () => {
  const app = await createApp();
  app.addTask("One");
  app.addTask("Two");

  app.startEdit(0);
  const first = app.$(".task__edit-input");
  first.value = "One edited";

  app.startEdit(1);

  assert.equal(app.$$(".task__edit-input").length, 1);
  assert.deepEqual(app.texts(), ["One edited", "Two"]);
  assert.equal(app.$(".task__edit-input").value, "Two");
});

test("editing preserves id, completion state and ordering", async () => {
  const app = await createApp();
  app.addTask("Done task");
  app.addTask("Other");
  app.toggle(0);

  const id = app.rows()[0].dataset.id;
  app.startEdit(0);
  const field = app.$(".task__edit-input");
  field.value = "Done task renamed";
  app.pressKey(field, "Enter");

  assert.equal(app.rows()[0].dataset.id, id);
  assert.equal(app.rows()[0].classList.contains("is-completed"), true);
  assert.deepEqual(app.texts(), ["Done task renamed", "Other"]);
});

test("edits are normalised and capped like new tasks", async () => {
  const app = await createApp();
  app.addTask("Short");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "  lots    of   spaces  ";
  app.pressKey(field, "Enter");
  assert.deepEqual(app.texts(), ["lots of spaces"]);

  app.startEdit(0);
  const second = app.$(".task__edit-input");
  second.value = "z".repeat(300);
  app.pressKey(second, "Enter");
  assert.equal(app.texts()[0].length, 120);
});

test("switching filters commits an open edit first", async () => {
  const app = await createApp();
  app.addTask("Pending task");
  app.startEdit(0);

  const field = app.$(".task__edit-input");
  field.value = "Saved on filter change";
  app.filter("pending");

  assert.deepEqual(app.texts(), ["Saved on filter change"]);
  assert.equal(app.$(".task__edit-input"), null);
});

test("deleting a row while editing it does not throw", async () => {
  const app = await createApp();
  app.addTask("Doomed");
  app.startEdit(0);

  app.remove(0);

  assert.deepEqual(app.rows(), []);
  assert.equal(app.errors.length, 0);
});
