import { LIMITS } from "../config/tokens.js";
import { STRINGS } from "../config/strings.en.js";
import { el, icon, clear } from "./dom.js";
import { toast } from "./toast.js";
import { openModal } from "./modal.js";
import { runQuery } from "../core/engine.js";
import { createCell } from "../core/store.js";
import { downloadJson, downloadText, readFileAsText } from "../core/files.js";
import {
  buildProject,
  validateProject,
  projectFileName,
  projectMarkdownName,
  projectToMarkdown,
} from "../core/projects.js";
import { rowsToCsv, csvFileName } from "../features/export/csv.js";
import { importGoogleSheet } from "../features/import/index.js";

const MAX_PREVIEW_ROWS = 500;
const results = new Map();
const executors = new Map();

function displayValue(value) {
  if (value === null || value === undefined) return "—";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function collectColumns(rows) {
  const columns = [];
  const seen = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row ?? {})) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }
  return columns;
}

function renderTable(rows, columns, label) {
  const shown = rows.slice(0, MAX_PREVIEW_ROWS);
  const head = el("tr", {});
  for (const column of columns) head.append(el("th", { scope: "col" }, column));

  const body = el("tbody", {});
  for (const row of shown) {
    const tr = el("tr", {});
    for (const column of columns) {
      const value = row[column];
      tr.append(
        el(
          "td",
          { class: typeof value === "number" ? "num" : value === null ? "null" : "" },
          displayValue(value)
        )
      );
    }
    body.append(tr);
  }

  return el(
    "div",
    { class: "result-wrap" },
    el(
      "table",
      { class: "result-table" },
      el("caption", { class: "sr-only" }, `Results for ${label || "query"}`),
      el("thead", {}, head),
      body
    )
  );
}

function exportButtons(cell, rows, columns) {
  const base = cell.title?.trim() || "results";
  const csv = el(
    "button",
    { class: "btn btn-xs", type: "button", title: "Download CSV" },
    icon("download", "icon-sm"),
    STRINGS.output.exportCsv
  );
  csv.addEventListener("click", () => {
    downloadText(csvFileName(base), rowsToCsv(rows, columns), "text/csv;charset=utf-8");
  });

  const json = el(
    "button",
    { class: "btn btn-xs", type: "button", title: "Download JSON" },
    icon("download", "icon-sm"),
    STRINGS.output.exportJson
  );
  json.addEventListener("click", () => {
    downloadJson(csvFileName(base).replace(/\.csv$/, ".json"), rows);
  });

  return el("div", { class: "flex gap-1" }, csv, json);
}

function renderOutput(output, cellId, cell) {
  clear(output);
  output.classList.remove("is-error", "is-running");
  const result = results.get(cellId);

  if (!result) {
    output.append(el("span", { class: "text-[11.5px] text-muted" }, STRINGS.workspace.emptyOutput));
    return;
  }

  if (result.error) {
    output.classList.add("is-error");
    output.append(
      el(
        "div",
        { class: "result-error" },
        icon("alert", "icon-sm"),
        el("div", {}, el("div", { class: "font-semibold" }, STRINGS.output.error), el("p", {}, result.error))
      )
    );
    return;
  }

  const columns = collectColumns(result.rows || []);
  if (!columns.length) {
    output.append(
      el(
        "div",
        { class: "flex flex-wrap items-center gap-2 text-[11.5px] text-muted" },
        icon("check", "icon-sm"),
        result.message || "Statement executed.",
        el("span", {}, `· ${STRINGS.output.duration(result.duration)}`)
      )
    );
    return;
  }

  output.append(
    el(
      "div",
      { class: "result-meta" },
      el(
        "span",
        { class: "flex items-center gap-2" },
        icon("check", "icon-sm"),
        STRINGS.output.rows(result.rows.length),
        el("span", {}, `· ${STRINGS.output.duration(result.duration)}`)
      ),
      exportButtons(cell, result.rows, columns)
    ),
    renderTable(result.rows, columns, cell.title),
    result.rows.length > MAX_PREVIEW_ROWS
      ? el(
          "p",
          { class: "result-note" },
          STRINGS.output.truncated(MAX_PREVIEW_ROWS, result.rows.length)
        )
      : null
  );
}

function renderCell(cell, index, total, store) {
  const title = el("input", {
    class: "cell-title",
    type: "text",
    value: cell.title,
    maxlength: LIMITS.maxTitleLength,
    placeholder: STRINGS.workspace.descriptionPlaceholder,
    "aria-label": `Query title ${index + 1}`,
  });
  title.value = cell.title;
  title.addEventListener("input", () => {
    store.updateCell(cell.id, { title: title.value });
  });

  const sql = el("textarea", {
    class: "input cell-sql",
    maxlength: LIMITS.maxSqlLength,
    placeholder: STRINGS.workspace.sqlPlaceholder,
    "aria-label": `SQL query ${index + 1}`,
    spellcheck: "false",
  });
  sql.value = cell.sql;
  sql.addEventListener("input", () => {
    store.updateCell(cell.id, { sql: sql.value });
  });

  const remove = el(
    "button",
    {
      class: "icon-btn",
      type: "button",
      "aria-label": STRINGS.workspace.deleteCell,
      title: STRINGS.workspace.deleteCell,
      disabled: total <= 1,
    },
    icon("trash")
  );
  remove.addEventListener("click", () => {
    const result = store.removeCell(cell.id);
    if (!result.ok && result.reason === "last") toast(STRINGS.toast.lastCell);
  });

  const run = el(
    "button",
    { class: "btn btn-primary btn-run", type: "button" },
    icon("play", "icon-sm"),
    STRINGS.workspace.run
  );

  const output = el("div", { class: "cell-output" });
  renderOutput(output, cell.id, cell);

  async function execute() {
    const current = store.getState().cells.find((item) => item.id === cell.id);
    if (!current) return;
    if (!current.sql.trim()) {
      toast(STRINGS.output.emptyQuery);
      return;
    }

    run.disabled = true;
    output.classList.add("is-running");
    clear(output).append(el("span", { class: "text-[11.5px] text-muted" }, STRINGS.workspace.running));

    try {
      const result = await runQuery(current.sql);
      results.set(cell.id, { rows: result.rows, duration: result.duration, message: result.message });
    } catch (error) {
      results.set(cell.id, { error: error?.message || STRINGS.output.error });
    } finally {
      run.disabled = false;
      renderOutput(output, cell.id, current);
    }
  }

  run.addEventListener("click", execute);
  sql.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      execute();
    }
  });

  executors.set(cell.id, execute);

  return el(
    "article",
    { class: "card cell", "data-cell": cell.id },
    el(
      "div",
      { class: "cell-head" },
      el(
        "span",
        { class: "cell-index" },
        icon("code", "icon-sm"),
        `${STRINGS.workspace.cellIndex} [ ${index + 1} ]`
      ),
      title,
      el("div", { class: "cell-actions" }, run, remove)
    ),
    el("div", { class: "cell-body" }, sql),
    output
  );
}

function defaultProjectTitle(state) {
  if (state.source?.fileName) return state.source.fileName.replace(/\.[^.]+$/, "");
  return STRINGS.project.defaultTitle;
}

function askProjectTitle(defaultValue) {
  return new Promise((resolve) => {
    const input = el("input", {
      class: "input",
      type: "text",
      value: defaultValue,
      maxlength: 120,
      "aria-label": STRINGS.project.titlePrompt,
    });

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const modal = openModal({
      title: STRINGS.project.titlePrompt,
      body: input,
      actions: [
        { label: STRINGS.project.cancel, onClick: (done) => {
          finish(null);
          done();
        } },
        {
          label: STRINGS.project.download,
          primary: true,
          icon: "download",
          onClick: (done) => {
            finish(input.value.trim() || defaultValue);
            done();
          },
        },
      ],
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        finish(input.value.trim() || defaultValue);
        modal.close();
      }
    });

    const observer = new MutationObserver(() => {
      if (!document.body.contains(modal.dialog)) {
        observer.disconnect();
        finish(null);
      }
    });
    observer.observe(document.body, { childList: true });

    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
  });
}

export function renderNotebook(store, { onOpenTables } = {}) {
  const list = el("div", { class: "space-y-4" });
  const count = el("span", { class: "badge" }, "");
  const saveButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("save", "icon-sm"),
    STRINGS.workspace.saveProject
  );
  const openButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("folder", "icon-sm"),
    STRINGS.workspace.openProject
  );

  function updateCount() {
    const total = store.getState().cells.length;
    count.textContent = `${total} / ${LIMITS.maxCells}`;
    const hasQueries = store
      .getState()
      .cells.some((cell) => cell.sql.trim().length > 0);
    saveButton.disabled = !hasQueries;
  }

  function renderCells(focusId = null) {
    clear(list);
    executors.clear();
    const { cells } = store.getState();
    cells.forEach((cell, index) => list.append(renderCell(cell, index, cells.length, store)));
    updateCount();
    if (focusId) {
      const target = list.querySelector(`[data-cell="${focusId}"] .cell-sql`);
      if (target) {
        target.focus();
        target.setSelectionRange(target.value.length, target.value.length);
      }
    }
  }

  store.subscribe((_state, event) => {
    if (event.type === "cells:add") {
      renderCells(event.cellId);
    } else if (event.type === "cells:remove") {
      results.delete(event.cellId);
      renderCells();
    } else if (event.type === "workspace:reset") {
      results.clear();
      renderCells();
    } else if (event.type === "cell:update") {
      updateCount();
    }
  });

  const tablesButton = el(
    "button",
    { class: "btn md:hidden", type: "button", id: "tablesToggle" },
    icon("table", "icon-sm"),
    STRINGS.workspace.tables
  );
  if (typeof onOpenTables === "function") tablesButton.addEventListener("click", onOpenTables);

  const addCell = el(
    "button",
    { class: "btn", type: "button", title: STRINGS.workspace.addCell },
    icon("plus", "icon-sm"),
    STRINGS.workspace.addCell
  );
  addCell.addEventListener("click", () => {
    const result = store.addCell();
    if (!result.ok) toast(STRINGS.toast.limit);
  });

  const runAll = el(
    "button",
    { class: "btn", type: "button" },
    icon("play", "icon-sm"),
    STRINGS.workspace.runAll
  );
  runAll.addEventListener("click", async () => {
    const ids = store
      .getState()
      .cells.filter((cell) => cell.sql.trim())
      .map((cell) => cell.id);
    if (!ids.length) {
      toast(STRINGS.output.noQueries);
      return;
    }

    runAll.disabled = true;
    let ok = 0;
    for (const id of ids) {
      const execute = executors.get(id);
      if (!execute) continue;
      await execute();
      const result = results.get(id);
      if (result && !result.error) ok += 1;
    }
    runAll.disabled = false;
    toast(STRINGS.output.ranAll(ok, ids.length));
  });

  saveButton.addEventListener("click", async () => {
    const state = store.getState();
    const title = await askProjectTitle(defaultProjectTitle(state));
    if (title === null) return;
    const project = buildProject(state, { title });
    downloadJson(projectFileName(title), project);
    setTimeout(() => {
      downloadText(projectMarkdownName(title), projectToMarkdown(project), "text/markdown;charset=utf-8");
    }, 400);
    toast(STRINGS.project.saved);
  });

  const loadInput = el("input", {
    type: "file",
    accept: ".json,application/json",
    class: "hidden",
  });
  document.body.append(loadInput);
  loadInput.addEventListener("change", async () => {
    const file = loadInput.files && loadInput.files[0];
    loadInput.value = "";
    if (!file) return;
    if (file.size > LIMITS.maxProjectBytes) {
      toast(STRINGS.project.tooLarge, { tone: "error" });
      return;
    }
    try {
      const text = await readFileAsText(file);
      const project = validateProject(JSON.parse(text));
      const cells = project.cells.map((cell) => createCell(cell));
      store.replaceCells(cells);
      store.setSource(project.source);
      toast(STRINGS.project.loaded);
      if (project.source?.type === "gsheet" && project.source.url) {
        await importGoogleSheet(project.source.url, store);
      } else if (project.source) {
        toast(STRINGS.project.importSource);
      }
    } catch (error) {
      toast(`${STRINGS.project.invalid} ${error?.message || ""}`.trim(), { tone: "error" });
    }
  });
  openButton.addEventListener("click", () => loadInput.click());

  const publish = el(
    "button",
    {
      class: "btn btn-ghost-gold",
      type: "button",
      disabled: true,
      title: "Publishing ships in phase 4",
    },
    icon("share", "icon-sm"),
    STRINGS.workspace.publish
  );

  const main = el(
    "main",
    { class: "min-w-0 flex-1 overflow-y-auto px-5 py-5", id: "notebook" },
    el(
      "div",
      { class: "mb-4 flex flex-wrap items-end justify-between gap-3" },
      el(
        "div",
        {},
        el("div", { class: "kicker" }, "Notebook"),
        el(
          "h1",
          { class: "mt-1 flex items-center gap-2 text-[15px] font-semibold tracking-tight" },
          STRINGS.workspace.notebook,
          count
        ),
        el("p", { class: "mt-1 text-[11.5px] text-muted" }, STRINGS.workspace.notebookHint)
      ),
      el(
        "div",
        { class: "flex flex-wrap items-center gap-2" },
        tablesButton,
        addCell,
        runAll,
        openButton,
        saveButton,
        publish
      )
    ),
    list,
    el(
      "div",
      { class: "panel mt-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3" },
      el(
        "p",
        { class: "text-[11.5px] text-muted" },
        STRINGS.workspace.hint
      ),
      el("span", { class: "badge badge-gold" }, "Local")
    )
  );

  renderCells();
  return main;
}
