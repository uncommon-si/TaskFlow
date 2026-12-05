/* ==========================================================================
   TaskFlow — script.js
   ---------------------------------------------------------------------------
   Contents
   01. DOM references
   02. Configuration
   03. Storage
   04. State
   05. Utilities
   06. Rendering
   07. Task actions
   08. Validation
   09. Inline editing
   10. Events
   11. Theme
   12. Init
   ========================================================================== */

(function () {
  "use strict";

  /* -------------------------------------------------------------------------
     01. DOM references
     ---------------------------------------------------------------------- */
  const $ = (id) => document.getElementById(id);

  const form = $("task-form");
  const input = $("task-input");
  const inputError = $("input-error");

  const list = $("task-list");
  const rowTemplate = $("task-template");

  const emptyState = $("empty-state");
  const emptyTitle = $("empty-title");
  const emptyHint = $("empty-hint");

  const statTotal = $("stat-total");
  const statCompleted = $("stat-completed");
  const progressTrack = $("progress-track");
  const progressFill = $("progress-fill");
  const progressLabel = $("progress-label");

  const filterButtons = Array.from(
    document.querySelectorAll(".segmented__btn")
  );
  const clearButton = $("clear-completed");
  const itemsLeft = $("items-left");
  const saveStatus = $("save-status");

  const themeToggle = $("theme-toggle");
  const themeText = $("theme-toggle-text");
  const announcer = $("announcer");

  /* -------------------------------------------------------------------------
     02. Configuration
     ---------------------------------------------------------------------- */
  const STORAGE_KEY = "taskflow.tasks.v2";
  const THEME_KEY = "taskflow.theme";
  const SCHEMA_VERSION = 2;
  const MAX_LENGTH = 120;

  /* Copy shown when a filter has nothing to show. */
  const EMPTY_STATES = {
    all: {
      title: "No tasks yet",
      hint: "Add your first task above — start with something small and specific.",
    },
    pending: {
      title: "Nothing pending",
      hint: "You're all caught up — every task is done.",
    },
    completed: {
      title: "No completed tasks yet",
      hint: "Tick a task off and it will show up here.",
    },
  };

  /* -------------------------------------------------------------------------
     03. Storage
     Every access is guarded: private mode, blocked cookies or a hand-edited
     value must never break the app. If writes fail we flip to memory-only.
     ---------------------------------------------------------------------- */
  let canPersist = true;

  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function setSaveStatus(ok) {
    canPersist = ok;
    if (!saveStatus) return;
    saveStatus.textContent = ok
      ? "Saved in this browser"
      : "Storage blocked — this session only";
  }

  function save() {
    if (!canPersist) return;

    const ok = write(
      STORAGE_KEY,
      JSON.stringify({ version: SCHEMA_VERSION, tasks: tasks })
    );
    if (!ok) setSaveStatus(false);
  }

  /* Probe once so the footer tells the truth on first paint. */
  function storageWorks() {
    const probe = "taskflow.probe";
    try {
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      canPersist = true;
    } catch {
      canPersist = false;
    }
    return canPersist;
  }

  function loadTasks() {
    const raw = read(STORAGE_KEY);
    if (!raw) return [];

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }

    // v2 is { version, tasks }. A bare array is tolerated for older saves.
    const candidate = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.tasks)
        ? parsed.tasks
        : [];

    const seen = new Set();
    const result = [];

    for (const rawTask of candidate) {
      const task = sanitizeTask(rawTask, seen);
      if (task) result.push(task);
    }

    return result;
  }

  function sanitizeTask(rawTask, seen) {
    if (!rawTask || typeof rawTask !== "object") return null;

    // Same normalisation as user input: trim, collapse runs of spaces, cap.
    const text =
      typeof rawTask.text === "string" ? normalize(rawTask.text) : "";
    if (!text) return null;

    let id =
      typeof rawTask.id === "string" && rawTask.id.trim()
        ? rawTask.id.trim().slice(0, 64)
        : "";
    // Missing or duplicated ids get a fresh one so the UI stays addressable.
    if (!id || seen.has(id)) id = uid();
    seen.add(id);

    return {
      id: id,
      text: text,
      completed: rawTask.completed === true,
      createdAt: Number.isFinite(rawTask.createdAt)
        ? rawTask.createdAt
        : Date.now(),
    };
  }

  /* -------------------------------------------------------------------------
     04. State
     Single source of truth. Every action mutates this, then calls render().
     ---------------------------------------------------------------------- */
  let tasks = loadTasks();
  let filter = "all";
  let editingId = null;
  let editInput = null;

  /* -------------------------------------------------------------------------
     05. Utilities
     ---------------------------------------------------------------------- */
  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return (
      "t-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 8)
    );
  }

  function normalize(text) {
    return String(text).replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
  }

  function plural(count, one, many) {
    return count === 1 ? one : many;
  }

  let announceTimer = 0;
  function announce(message) {
    if (!announcer) return;
    // Clear first so repeating the same message is still read out.
    window.clearTimeout(announceTimer);
    announcer.textContent = "";
    announceTimer = window.setTimeout(() => {
      announcer.textContent = message;
    }, 50);
  }

  /* -------------------------------------------------------------------------
     06. Rendering
     ---------------------------------------------------------------------- */
  function render() {
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const pending = total - completed;
    const percent = total ? Math.round((completed / total) * 100) : 0;

    statTotal.textContent = String(total);
    statCompleted.textContent = String(completed);

    progressFill.style.width = percent + "%";
    progressLabel.textContent = percent + "% done";
    progressTrack.setAttribute("aria-valuenow", String(percent));
    progressTrack.setAttribute(
      "aria-valuetext",
      completed +
        " of " +
        total +
        " " +
        plural(total, "task", "tasks") +
        " completed"
    );

    itemsLeft.textContent =
      pending + " pending " + plural(pending, "task", "tasks");

    clearButton.disabled = completed === 0;

    renderFilters(total, pending, completed);
    renderList();

    save();
  }

  function renderFilters(total, pending, completed) {
    const counts = { all: total, pending: pending, completed: completed };
    const labels = {
      all: "all tasks",
      pending: "pending",
      completed: "completed",
    };

    for (const button of filterButtons) {
      const key = button.dataset.filter;
      const active = key === filter;
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute(
        "aria-label",
        button.textContent.trim() + " — " + counts[key] + " " + labels[key]
      );
      if (active) {
        button.setAttribute("aria-current", "true");
      } else {
        button.removeAttribute("aria-current");
      }
    }
  }

  function visibleTasks() {
    if (filter === "pending") return tasks.filter((task) => !task.completed);
    if (filter === "completed") return tasks.filter((task) => task.completed);
    return tasks;
  }

  function renderList() {
    const rows = visibleTasks();
    const fragment = document.createDocumentFragment();

    for (const task of rows) {
      fragment.appendChild(buildRow(task));
    }

    list.textContent = "";
    list.appendChild(fragment);

    const isEmpty = rows.length === 0;
    emptyState.hidden = !isEmpty;

    if (isEmpty) {
      const copy = EMPTY_STATES[filter] || EMPTY_STATES.all;
      emptyTitle.textContent = copy.title;
      emptyHint.textContent = copy.hint;
    }
  }

  function buildRow(task) {
    const row = rowTemplate.content.firstElementChild.cloneNode(true);
    row.dataset.id = task.id;
    row.classList.toggle("is-completed", task.completed);

    const check = row.querySelector('[data-action="toggle"]');
    const text = row.querySelector(".task__text");
    const editButton = row.querySelector('[data-action="edit"]');
    const deleteButton = row.querySelector('[data-action="delete"]');

    check.setAttribute("aria-pressed", String(task.completed));
    check.setAttribute(
      "aria-label",
      task.completed
        ? "Mark “" + task.text + "” as pending"
        : "Mark “" + task.text + "” as complete"
    );

    editButton.setAttribute("aria-label", "Edit “" + task.text + "”");
    deleteButton.setAttribute("aria-label", "Delete “" + task.text + "”");

    // textContent, never innerHTML — task text can never become markup.
    text.textContent = task.text;

    return row;
  }

  /* -------------------------------------------------------------------------
     07. Task actions
     ---------------------------------------------------------------------- */
  function addTask(text) {
    const value = normalize(text);
    if (!value) return false;

    tasks.push({
      id: uid(),
      text: value,
      completed: false,
      createdAt: Date.now(),
    });

    // A new task should always be visible, whatever the active filter.
    if (filter === "completed") filter = "all";

    render();
    announce("Task added: " + value);
    return true;
  }

  function toggleTask(id) {
    const task = findTask(id);
    if (!task) return;

    task.completed = !task.completed;
    render();
    announce(task.completed ? "Task completed" : "Task moved back to pending");
  }

  function deleteTask(id) {
    const task = findTask(id);
    if (!task) return;

    if (editingId === id) endEdit(false, false);
    tasks = tasks.filter((item) => item.id !== id);
    render();
    announce("Task deleted");
  }

  function clearCompleted() {
    const completed = tasks.filter((task) => task.completed).length;
    if (!completed) return;

    tasks = tasks.filter((task) => !task.completed);
    render();
    announce(
      completed +
        " completed " +
        plural(completed, "task", "tasks") +
        " cleared"
    );
  }

  function findTask(id) {
    return tasks.find((task) => task.id === id) || null;
  }

  /* -------------------------------------------------------------------------
     08. Validation
     ---------------------------------------------------------------------- */
  function showError(message) {
    input.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
    inputError.textContent = message;
    inputError.hidden = false;
  }

  function clearError() {
    if (!input.classList.contains("is-invalid") && inputError.hidden) return;
    input.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
    inputError.textContent = "";
    inputError.hidden = true;
  }

  /* -------------------------------------------------------------------------
     09. Inline editing
     Edit mode is built in place (no full re-render) so the caret keeps its
     position while the user types.
     ---------------------------------------------------------------------- */
  function startEdit(id) {
    if (editingId !== null) {
      // Committing first keeps two rows from being editable at once.
      endEdit(true, false);
    }

    const task = findTask(id);
    const row = findRow(id);
    if (!task || !row) return;

    const field = document.createElement("input");
    field.type = "text";
    field.className = "task__edit-input";
    field.value = task.text;
    field.maxLength = MAX_LENGTH;
    field.setAttribute("aria-label", "Edit task");
    field.autocomplete = "off";
    field.spellcheck = true;

    row.classList.add("is-editing");
    row.insertBefore(field, row.querySelector(".task__actions"));

    editingId = id;
    editInput = field;

    field.addEventListener("keydown", onEditKeydown);
    field.addEventListener("blur", () => {
      // Ignore blurs caused by this field already being finished.
      if (editInput !== field) return;
      endEdit(true, false);
    });

    field.focus();
    field.select();
  }

  function onEditKeydown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      endEdit(true, true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      endEdit(false, true);
    }
  }

  function endEdit(commit, returnFocus) {
    if (editingId === null || !editInput) return;

    const id = editingId;
    const field = editInput;
    const task = findTask(id);
    let changed = false;

    // Detach before touching the DOM so the blur handler stands down.
    editingId = null;
    editInput = null;

    if (commit && task) {
      const value = normalize(field.value);
      if (value && value !== task.text) {
        task.text = value;
        changed = true;
      }
    }

    render();

    if (changed) announce("Task updated");
    if (returnFocus) focusRow(id);
  }

  /* Look rows up by walking the list: no selector strings, no escaping, and a
     task id can never be reinterpreted as CSS. */
  function findRow(id) {
    for (const row of list.children) {
      if (row.dataset.id === id) return row;
    }
    return null;
  }

  function focusRow(id) {
    const row = findRow(id);
    if (!row) {
      list.focus();
      return;
    }
    const target = row.querySelector('[data-action="edit"]');
    if (target) target.focus();
  }

  /* -------------------------------------------------------------------------
     10. Events
     ---------------------------------------------------------------------- */
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const value = normalize(input.value);
    if (!value) {
      showError("Please enter a task first.");
      announce("Please enter a task first.");
      input.focus();
      return;
    }

    addTask(value);
    clearError();
    input.value = "";
    input.focus();
  });

  input.addEventListener("input", () => {
    if (!inputError.hidden) clearError();
  });

  // Event delegation: one listener serves every row, including future rows.
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || !list.contains(button)) return;

    const row = button.closest(".task");
    const id = row && row.dataset.id;
    if (!id) return;

    switch (button.dataset.action) {
      case "toggle":
        toggleTask(id);
        break;
      case "edit":
        startEdit(id);
        break;
      case "delete":
        deleteTask(id);
        break;
      default:
        break;
    }
  });

  list.addEventListener("dblclick", (event) => {
    const text = event.target.closest(".task__text");
    if (!text) return;

    const row = text.closest(".task");
    if (row && row.dataset.id) startEdit(row.dataset.id);
  });

  for (const button of filterButtons) {
    button.addEventListener("click", () => {
      const next = button.dataset.filter;
      if (!next || next === filter) return;

      if (editingId !== null) endEdit(true, false);
      filter = next;
      render();
      announce(button.textContent.trim() + " tasks shown");
    });
  }

  clearButton.addEventListener("click", clearCompleted);

  /* -------------------------------------------------------------------------
     11. Theme
     The inline <head> script applies the saved theme before first paint;
     this only wires the toggle and keeps it in sync with the OS.
     ---------------------------------------------------------------------- */
  function applyTheme(mode, persist) {
    const dark = mode === "dark";

    if (dark) {
      document.documentElement.dataset.theme = "dark";
    } else {
      delete document.documentElement.dataset.theme;
    }

    themeText.textContent = dark ? "Light mode" : "Dark mode";
    themeToggle.setAttribute(
      "aria-label",
      dark ? "Switch to light mode" : "Switch to dark mode"
    );
    themeToggle.setAttribute("aria-pressed", String(dark));

    if (persist) write(THEME_KEY, dark ? "dark" : "light");
  }

  function initTheme() {
    const stored = read(THEME_KEY);
    const systemDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    const initial =
      stored === "dark" || stored === "light"
        ? stored
        : systemDark
          ? "dark"
          : "light";

    applyTheme(initial, false);
  }

  themeToggle.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme === "dark";
    applyTheme(isDark ? "light" : "dark", true);
    announce(isDark ? "Light mode on" : "Dark mode on");
  });

  if (window.matchMedia) {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (event) => {
      // Only follow the OS when the user hasn't chosen a theme themselves.
      if (read(THEME_KEY)) return;
      applyTheme(event.matches ? "dark" : "light", false);
    };
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", onSystemChange);
    } else if (typeof query.addListener === "function") {
      query.addListener(onSystemChange);
    }
  }

  /* -------------------------------------------------------------------------
     12. Init
     ---------------------------------------------------------------------- */
  initTheme();
  if (!storageWorks()) setSaveStatus(false);

  render();
  announce(
    tasks.length
      ? tasks.length + " " + plural(tasks.length, "task", "tasks") + " loaded"
      : "No tasks yet"
  );
})();
