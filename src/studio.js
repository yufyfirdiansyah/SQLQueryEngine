import "./styles/app.css";
import { renderHeader, renderFooter } from "./ui/header.js";
import { el, clear, icon } from "./ui/dom.js";
import { openModal } from "./ui/modal.js";
import { listDrafts, removeDraft, saveDraft } from "./core/drafts.js";
import { readFileAsText } from "./core/files.js";
import { validateProject } from "./core/projects.js";

const state = {
  editingSlug: null,
  slugTouched: false,
  cases: [],
};

function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    throw new Error(body?.error || `Request failed (${response.status}).`);
  }
  return body;
}

function statusLine(message, tone = "info") {
  const node = el("p", {
    class: `studio-status ${tone === "error" ? "is-error" : tone === "ok" ? "is-ok" : ""}`,
  });
  node.textContent = message || "";
  return node;
}

function field(label, control, hint) {
  return el(
    "label",
    { class: "field" },
    el("span", { class: "label" }, label),
    control,
    hint ? el("span", { class: "field-hint" }, hint) : null
  );
}

function renderLogin(root, message = "") {
  const password = el("input", {
    class: "input",
    type: "password",
    autocomplete: "current-password",
    placeholder: "Owner password",
    "aria-label": "Owner password",
  });
  const note = statusLine(message, message ? "error" : "info");
  const submit = el(
    "button",
    { class: "btn btn-primary mt-1 w-full justify-center", type: "submit" },
    icon("save", "icon-sm"),
    "Sign in"
  );

  const form = el(
    "form",
    { class: "card p-6" },
    el(
      "div",
      { class: "flex items-center gap-2" },
      icon("save", "icon-sm"),
      el("span", { class: "label" }, "Owner studio")
    ),
    el("h1", { class: "mt-3 text-[17px] font-semibold" }, "Sign in to publish"),
    el(
      "p",
      { class: "mt-2 text-[11.5px] text-muted" },
      "Editing and publishing are limited to the owner. Public visitors can only view the portfolio."
    ),
    el("div", { class: "mt-4" }, field("Password", password)),
    submit,
    note
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    note.textContent = "Checking…";
    note.className = "studio-status";
    try {
      await api("/api/auth", { method: "POST", body: JSON.stringify({ password: password.value }) });
      await boot(root);
    } catch (error) {
      note.textContent = error.message;
      note.className = "studio-status is-error";
      submit.disabled = false;
      password.focus();
    }
  });

  clear(root).append(
    el(
      "div",
      { class: "app-shell" },
      renderHeader({ minimal: true, current: "studio" }),
      el("main", { class: "mx-auto grid w-full max-w-[440px] flex-1 place-content-center px-5 py-12" }, form),
      renderFooter()
    )
  );
  password.focus();
}

async function loadCases() {
  try {
    const data = await api("/api/cases");
    return Array.isArray(data?.cases) ? data.cases : [];
  } catch {
    try {
      const response = await fetch("/portfolio/cases.json", { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }
}

function renderEditor(root) {
  const titleInput = el("input", { class: "input", type: "text", maxlength: 120, placeholder: "Case title" });
  const slugInput = el("input", { class: "input", type: "text", maxlength: 80, placeholder: "case-slug" });
  const summaryInput = el("textarea", {
    class: "input",
    rows: 3,
    maxlength: 320,
    placeholder: "One paragraph on the question and the insight.",
  });
  const tagsInput = el("input", { class: "input", type: "text", placeholder: "Liquidity, FX, Risk" });

  const MAX_QUERIES = 40;
  const queryList = el("div", { class: "grid gap-2" });
  const addQueryButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("plus", "icon-sm"),
    "Add query"
  );

  function addQueryBlock(data = {}) {
    const index = queryList.children.length + 1;
    const title = el("input", {
      class: "input",
      type: "text",
      maxlength: 120,
      placeholder: `Query ${index} title`,
      value: data.title || "",
      "aria-label": `Query ${index} title`,
    });
    const sql = el("textarea", {
      class: "input cell-sql",
      placeholder: "SELECT * FROM my_table LIMIT 10;",
      spellcheck: "false",
      "aria-label": `SQL query ${index}`,
    });
    sql.value = data.sql || "";
    const remove = el(
      "button",
      { class: "icon-btn", type: "button", "aria-label": `Remove query ${index}` },
      icon("trash")
    );
    const row = el(
      "div",
      { class: "query-block" },
      el("div", { class: "query-block-head" }, title, remove),
      sql
    );
    remove.addEventListener("click", () => {
      if (queryList.children.length <= 1) return;
      row.remove();
    });
    queryList.append(row);
    addQueryButton.disabled = queryList.children.length >= MAX_QUERIES;
  }

  function setQueries(items) {
    clear(queryList);
    const list = Array.isArray(items) && items.length ? items : [{ title: "", sql: "" }];
    list.slice(0, MAX_QUERIES).forEach(addQueryBlock);
  }

  function collectQueries() {
    return [...queryList.children]
      .map((row) => {
        const title = row.querySelector("input");
        const sql = row.querySelector("textarea");
        return { title: title.value.trim(), sql: sql.value.trim() };
      })
      .filter((query) => query.sql);
  }

  addQueryButton.addEventListener("click", () => addQueryBlock());

  const sourceType = el(
    "select",
    { class: "input" },
    el("option", { value: "none" }, "Not shared"),
    el("option", { value: "gsheet" }, "Google Sheet link"),
    el("option", { value: "file" }, "Uploaded spreadsheet"),
    el("option", { value: "dataset" }, "Bundled dataset")
  );
  const sourceUrl = el("input", { class: "input", type: "url", placeholder: "https://docs.google.com/spreadsheets/d/…" });
  const sourceFile = el("input", { class: "input", type: "text", maxlength: 120, placeholder: "sales-2026.xlsx" });

  const sourceFields = el("div", { class: "grid gap-2" });
  function syncSource() {
    clear(sourceFields);
    if (sourceType.value === "gsheet") sourceFields.append(field("Sheet link", sourceUrl));
    if (sourceType.value === "dataset") {
      sourceUrl.placeholder = "/datasets/seduhcoffee-public.xlsx";
      sourceFields.append(field("Dataset path", sourceUrl));
    } else {
      sourceUrl.placeholder = "https://docs.google.com/spreadsheets/d/?";
    }
    if (sourceType.value === "file") sourceFields.append(field("File name", sourceFile));
  }
  sourceType.addEventListener("change", syncSource);
  syncSource();

  const note = statusLine("");
  const publishButton = el(
    "button",
    { class: "btn btn-primary", type: "button" },
    icon("share", "icon-sm"),
    "Publish"
  );
  const deleteButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("trash", "icon-sm"),
    "Unpublish"
  );
  deleteButton.hidden = true;

  const saveDraftButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("save", "icon-sm"),
    "Save draft"
  );

  const list = el("div", { class: "grid gap-2", "data-published-list": "" });
  const listCount = el("span", { class: "badge" }, "0");
  const draftList = el("div", { class: "grid gap-2", "data-drafts-list": "" });
  const draftCount = el("span", { class: "badge" }, "0");

  function draftPayload() {
    return {
      slug: slugInput.value.trim() || slugify(titleInput.value) || `draft-${Date.now()}`,
      title: titleInput.value,
      summary: summaryInput.value,
      tags: tagsInput.value,
      notebook: collectQueries(),
      source: {
        type: sourceType.value,
        url: sourceUrl.value,
        fileName: sourceFile.value,
      },
      updatedAt: new Date().toISOString(),
    };
  }

  function renderDrafts() {
    const drafts = listDrafts();
    clear(draftList);
    draftCount.textContent = String(drafts.length);
    if (!drafts.length) {
      draftList.append(el("p", { class: "text-[11px] text-muted" }, "No drafts saved in this browser."));
      return;
    }
    for (const draft of drafts) {
      const row = el("div", { class: "flex items-center gap-1" });
      const open = el(
        "button",
        { class: `studio-case ${state.editingSlug === draft.slug ? "is-active" : ""}`, type: "button" },
        el("span", { class: "studio-case-title" }, draft.title || "(untitled draft)"),
        el("span", { class: "studio-case-meta" }, draft.slug)
      );
      open.addEventListener("click", () => fillForm(draft, { draft: true }));
      const remove = el(
        "button",
        { class: "icon-btn", type: "button", "aria-label": `Delete draft ${draft.slug}` },
        icon("trash")
      );
      remove.addEventListener("click", () => {
        if (!window.confirm(`Delete draft “${draft.slug}”?`)) return;
        removeDraft(draft.slug);
        if (state.editingSlug === draft.slug) resetForm();
        renderDrafts();
      });
      row.append(open, remove);
      draftList.append(row);
    }
  }

  function resetForm() {
    state.editingSlug = null;
    state.slugTouched = false;
    titleInput.value = "";
    slugInput.value = "";
    slugInput.disabled = false;
    summaryInput.value = "";
    tagsInput.value = "";
    setQueries([]);
    sourceType.value = "none";
    sourceUrl.value = "";
    sourceFile.value = "";
    syncSource();
    deleteButton.hidden = true;
    note.textContent = "";
    note.className = "studio-status";
    renderList();
    titleInput.focus();
  }

  function fillForm(item, { draft = false } = {}) {
    state.editingSlug = item.slug;
    state.slugTouched = true;
    titleInput.value = item.title || "";
    slugInput.value = item.slug || "";
    slugInput.disabled = true;
    summaryInput.value = item.summary || "";
    tagsInput.value = (item.tags || []).join(", ");
    setQueries(Array.isArray(item.notebook) && item.notebook.length ? item.notebook : [{ title: item.title || "Main query", sql: item.sql || "" }]);
    sourceType.value =
      item.source?.type === "gsheet" || item.source?.type === "file" || item.source?.type === "dataset"
        ? item.source.type
        : "none";
    sourceUrl.value = item.source?.url || "";
    sourceFile.value = item.source?.fileName || "";
    syncSource();
    deleteButton.hidden = draft;
    note.textContent = draft
      ? `Draft “${item.slug}”. Publish it to make it public.`
      : item.updatedAt
        ? `Editing “${item.slug}”.`
        : "";
    note.className = "studio-status";
    renderList();
    renderDrafts();
    titleInput.focus();
  }

  function renderList() {
    clear(list);
    listCount.textContent = String(state.cases.length);
    if (!state.cases.length) {
      list.append(el("p", { class: "text-[11px] text-muted" }, "Nothing published yet."));
      return;
    }
    for (const item of state.cases) {
      const button = el(
        "button",
        { class: `studio-case ${state.editingSlug === item.slug ? "is-active" : ""}`, type: "button" },
        el("span", { class: "studio-case-title" }, item.title),
        el("span", { class: "studio-case-meta" }, item.slug)
      );
      button.addEventListener("click", () => fillForm(item));
      list.append(button);
    }
  }

  titleInput.addEventListener("input", () => {
    if (!state.slugTouched && !state.editingSlug) slugInput.value = slugify(titleInput.value);
  });
  slugInput.addEventListener("input", () => {
    state.slugTouched = true;
  });

  publishButton.addEventListener("click", async () => {
    const notebook = collectQueries();
    const payload = {
      slug: slugInput.value.trim() || slugify(titleInput.value),
      title: titleInput.value,
      summary: summaryInput.value,
      tags: tagsInput.value,
      notebook,
      source: {
        type: sourceType.value,
        url: sourceUrl.value,
        fileName: sourceFile.value,
      },
    };

    publishButton.disabled = true;
    note.textContent = "Publishing…";
    note.className = "studio-status";
    try {
      const result = await api("/api/publish", { method: "POST", body: JSON.stringify(payload) });
      note.textContent = `Published ${result.slug}. Live after the next build.`;
      note.className = "studio-status is-ok";
      state.editingSlug = result.slug;
      slugInput.value = result.slug;
      slugInput.disabled = true;
      deleteButton.hidden = false;
      removeDraft(result.slug);
      state.cases = await loadCases();
      renderList();
      renderDrafts();
    } catch (error) {
      note.textContent = error.message;
      note.className = "studio-status is-error";
    } finally {
      publishButton.disabled = false;
    }
  });

  deleteButton.addEventListener("click", async () => {
    if (!state.editingSlug) return;
    if (!window.confirm(`Unpublish “${state.editingSlug}”? The case is moved to drafts in this browser.`)) return;
    deleteButton.disabled = true;
    try {
      saveDraft(draftPayload());
      await api(`/api/publish?slug=${encodeURIComponent(state.editingSlug)}`, { method: "DELETE" });
      state.cases = state.cases.filter((item) => item.slug !== state.editingSlug);
      resetForm();
      renderDrafts();
      note.textContent = "Unpublished and moved to drafts.";
      note.className = "studio-status is-ok";
    } catch (error) {
      note.textContent = error.message;
      note.className = "studio-status is-error";
    } finally {
      deleteButton.disabled = false;
    }
  });

  const newButton = el(
    "button",
    { class: "btn", type: "button" },
    icon("plus", "icon-sm"),
    "New case"
  );

  function openNewPicker() {
    const body = el("div", { class: "grid gap-2" });
    let close = null;

    const blank = el("button", { class: "btn justify-center", type: "button" }, "Blank case");
    blank.addEventListener("click", () => {
      resetForm();
      close?.();
    });
    body.append(blank);

    for (const draft of listDrafts()) {
      const button = el(
        "button",
        { class: "btn justify-start", type: "button" },
        `Draft: ${draft.title || draft.slug}`
      );
      button.addEventListener("click", () => {
        fillForm(draft, { draft: true });
        close?.();
      });
      body.append(button);
    }

    const importInput = el("input", {
      type: "file",
      accept: ".json,application/json",
      class: "hidden",
    });
    const importButton = el(
      "button",
      { class: "btn justify-center", type: "button" },
      "Import project file"
    );
    importButton.addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async () => {
      const file = importInput.files && importInput.files[0];
      importInput.value = "";
      if (!file) return;
      try {
        const project = validateProject(JSON.parse(await readFileAsText(file)));
        titleInput.value = project.title;
        slugInput.value = "";
        state.slugTouched = false;
        summaryInput.value = "";
        tagsInput.value = "";
        setQueries(project.cells.map((cell) => ({ title: cell.title, sql: cell.sql })));
        close?.();
        note.textContent = "Project imported. Review it, then publish or save as a draft.";
        note.className = "studio-status is-ok";
      } catch (error) {
        note.textContent = `Import failed: ${error.message}`;
        note.className = "studio-status is-error";
      }
    });
    body.append(importInput, importButton);

    const modal = openModal({ title: "Start a case", body });
    close = modal.close;
  }

  saveDraftButton.addEventListener("click", () => {
    if (!collectQueries().length) {
      note.textContent = "Add at least one query before saving a draft.";
      note.className = "studio-status is-error";
      return;
    }
    saveDraft(draftPayload());
    renderDrafts();
    note.textContent = "Draft saved in this browser.";
    note.className = "studio-status is-ok";
  });

  newButton.addEventListener("click", openNewPicker);

  const logout = el(
    "button",
    { class: "btn", type: "button" },
    icon("x", "icon-sm"),
    "Sign out"
  );
  logout.addEventListener("click", async () => {
    try {
      await api("/api/auth", { method: "DELETE" });
    } catch {
      /* ignore */
    }
    renderLogin(root);
  });

  const form = el(
    "div",
    { class: "card p-5" },
    el(
      "div",
      { class: "flex flex-wrap items-center justify-between gap-2" },
      el("span", { class: "label" }, "Case editor"),
      el("div", { class: "flex gap-2" }, newButton, logout)
    ),
    el(
      "div",
      { class: "mt-4 grid gap-3" },
      field("Title", titleInput),
      field("Slug", slugInput, "Locked while editing so links stay stable."),
      field("Summary", summaryInput, "Max 320 characters."),
      field("Tags", tagsInput, "Comma separated, up to 6."),
      field("Data source", sourceType),
      sourceFields,
      el("div", { class: "divider" }),
      el(
        "div",
        { class: "flex items-center justify-between" },
        el("span", { class: "label" }, "Queries"),
        addQueryButton
      ),
      queryList,
      el(
        "div",
        { class: "flex flex-wrap items-center gap-2" },
        publishButton,
        saveDraftButton,
        deleteButton
      ),
      note
    )
  );

  clear(root).append(
    el(
      "div",
      { class: "app-shell" },
      renderHeader({ minimal: true }),
      el(
        "main",
        { class: "mx-auto w-full max-w-[1040px] flex-1 px-5 py-7" },
        el(
          "div",
          { class: "mb-5 flex flex-wrap items-end justify-between gap-3" },
          el(
            "div",
            {},
            el("div", { class: "kicker" }, "Studio"),
            el("h1", { class: "mt-1 text-[19px] font-semibold tracking-tight" }, "Publish a case study"),
            el(
              "p",
              { class: "mt-1 max-w-[62ch] text-[11.5px] text-muted" },
              "Saving commits one JSON file to GitHub. Vercel rebuilds the static portfolio automatically."
            )
          )
        ),
        el(
          "div",
          { class: "studio-grid" },
          form,
          el(
            "aside",
            { class: "card p-4" },
            el(
              "div",
              { class: "flex items-center justify-between" },
              el("span", { class: "label" }, "Published"),
              listCount
            ),
            el("div", { class: "mt-3" }, list),
            el(
              "div",
              { class: "mt-4 flex items-center justify-between border-t border-line pt-3" },
              el("span", { class: "label" }, "Drafts"),
              draftCount
            ),
            el("div", { class: "mt-2" }, draftList)
          )
        )
      ),
      renderFooter()
    )
  );

  renderList();
  renderDrafts();
  resetForm();
  if (new URLSearchParams(window.location.search).get("new")) openNewPicker();
}

async function boot(root) {
  try {
    const session = await api("/api/auth");
    if (!session?.authenticated) {
      renderLogin(root);
      return;
    }
  } catch {
    renderLogin(root, "Studio API is unavailable in this environment. Deploy to Vercel (or run vercel dev) to sign in.");
    return;
  }

  state.cases = await loadCases();
  renderEditor(root);
}

const root = document.getElementById("app");
if (root) boot(root);
