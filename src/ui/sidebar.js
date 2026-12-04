import { STRINGS } from "../config/strings.en.js";
import { el, icon, clear } from "./dom.js";

function renderTableCard(name, info, onPreview) {
  const columns = Array.isArray(info.columns) ? info.columns : [];
  const chips = columns.slice(0, 5).map((column) => el("span", { class: "badge" }, column));
  if (columns.length > 5) chips.push(el("span", { class: "badge" }, `+${columns.length - 5}`));

  const card = el(
    "button",
    {
      class: "table-card",
      type: "button",
      title: `Preview ${name}`,
    },
    el(
      "div",
      { class: "flex items-center justify-between gap-2" },
      el("span", { class: "table-name" }, icon("database", "icon-sm"), name),
      el("span", { class: "badge" }, `${info.rowCount ?? 0} rows`)
    ),
    el("div", { class: "mt-2 flex flex-wrap gap-1" }, ...chips),
    info.truncated
      ? el("div", { class: "mt-1 text-[10px] text-muted" }, "Trimmed to the row limit")
      : null
  );
  if (typeof onPreview === "function") {
    card.addEventListener("click", () => onPreview(name));
  }
  return card;
}

export function createTablesPanel(store, { onPreviewTable } = {}) {
  const count = el("span", { class: "badge" }, "0");
  const body = el("div", { class: "flex-1 overflow-y-auto p-3" });

  function render() {
    const tables = store.getState().tables || {};
    const names = Object.keys(tables);
    count.textContent = String(names.length);
    clear(body);
    if (!names.length) {
      body.append(
        el(
          "div",
          { class: "empty" },
          el("span", { class: "text-muted" }, STRINGS.workspace.tablesEmpty)
        )
      );
      return;
    }
    for (const name of names) {
      body.append(renderTableCard(name, tables[name], onPreviewTable));
    }
  }

  const unsubscribe = store.subscribe((_state, event) => {
    if (event.type === "tables:set" || event.type === "workspace:reset") render();
  });

  render();

  const wrapper = el(
    "div",
    { class: "flex min-h-0 flex-1 flex-col" },
    el(
      "div",
      { class: "flex items-center justify-between border-b border-line px-4 py-3" },
      el(
        "span",
        { class: "label flex items-center gap-2" },
        icon("table", "icon-sm"),
        STRINGS.workspace.tables
      ),
      count
    ),
    body,
    el(
      "div",
      { class: "border-t border-line px-4 py-2 text-[10.5px] text-muted" },
      "Click a table to preview it."
    )
  );

  return { element: wrapper, refresh: render, unsubscribe };
}

export function renderSidebar(store, { onPreviewTable } = {}) {
  const panel = createTablesPanel(store, { onPreviewTable });

  const aside = el(
    "aside",
    {
      class: "hidden w-[260px] shrink-0 flex-col border-r border-line bg-surface/40 md:flex",
      "aria-label": "Tables",
    },
    panel.element
  );

  return aside;
}
