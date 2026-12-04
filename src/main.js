import "./styles/app.css";
import { createCell, createStore } from "./core/store.js";
import { clearSession, readSession, writeSession } from "./core/session.js";
import { STRINGS } from "./config/strings.en.js";
import { renderHeader, renderFooter } from "./ui/header.js";
import { createTablesPanel, renderSidebar } from "./ui/sidebar.js";
import { renderNotebook } from "./ui/notebook.js";
import { el, clear } from "./ui/dom.js";
import { toast } from "./ui/toast.js";
import { openDrawer } from "./ui/modal.js";
import { importDataset, importGoogleSheet, openSheetDialog, pickSpreadsheetFile } from "./features/import/index.js";

const saved = readSession();
const store = createStore(saved ? { cells: saved.cells } : {});

let saveTimer = null;

function persist(event) {
  if (event && event.type === "cell:update") {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeSession(store.getState()), 250);
    return;
  }
  clearTimeout(saveTimer);
  writeSession(store.getState());
}

store.subscribe((_state, event) => persist(event));

window.addEventListener("pagehide", () => {
  clearTimeout(saveTimer);
  writeSession(store.getState());
});

function startNewWorkspace() {
  if (!window.confirm(STRINGS.confirm.reset)) return;
  clearTimeout(saveTimer);
  store.reset();
  clearSession();
  writeSession(store.getState());
  toast(STRINGS.toast.workspaceReady);
}

function insertTablePreview(name) {
  const result = store.addCell(null, {
    title: `Preview ${name}`,
    sql: `SELECT * FROM ${name} LIMIT 10;`,
  });
  if (!result.ok) toast(STRINGS.toast.limit);
}

function openTablesDrawer() {
  let drawer = null;
  const panel = createTablesPanel(store, {
    onPreviewTable: (name) => {
      insertTablePreview(name);
      drawer?.close();
    },
  });
  drawer = openDrawer({ title: STRINGS.workspace.tables, content: panel.element });
}

function render(root) {
  clear(root).append(
    el(
      "div",
      { class: "app-shell" },
      el("a", { href: "#notebook", class: "skip-link" }, "Skip to notebook"),
      renderHeader({
        onNewWorkspace: startNewWorkspace,
        onImportFile: () => pickSpreadsheetFile(store),
        onConnectSheet: () => openSheetDialog(store),
        onToggleTables: openTablesDrawer,
      }),
      el(
        "div",
        { class: "flex min-h-0 flex-1" },
        renderSidebar(store, { onPreviewTable: insertTablePreview }),
        renderNotebook(store, { onOpenTables: openTablesDrawer })
      ),
      renderFooter()
    )
  );
}

async function openCaseFromUrl() {
  const slug = new URLSearchParams(window.location.search).get("case");
  if (!slug) return;

  try {
    const response = await fetch("/portfolio/cases.json", { cache: "no-store" });
    if (!response.ok) throw new Error(STRINGS.case.notFound);
    const list = await response.json();
    const item = Array.isArray(list) ? list.find((entry) => entry.slug === slug) : null;
    if (!item) {
      toast(STRINGS.case.notFound, { tone: "error" });
      return;
    }

    const queries =
      Array.isArray(item.notebook) && item.notebook.length
        ? item.notebook
        : [{ title: item.title, sql: item.sql }];

    store.replaceCells(
      queries.slice(0, 50).map((query) => createCell({ title: query.title, sql: query.sql }))
    );
    store.setSource(item.source || null);

    if (item.source?.type === "dataset") await importDataset(item.source.url, store);
    else if (item.source?.type === "gsheet") await importGoogleSheet(item.source.url, store);

    toast(STRINGS.case.loaded(item.title));
  } catch (error) {
    toast(error?.message || STRINGS.case.notFound, { tone: "error" });
  }
}

const root = document.getElementById("app");
if (root) render(root);

persist();
openCaseFromUrl();
