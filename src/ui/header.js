import { APP, ROUTES } from "../config/tokens.js";
import { STRINGS } from "../config/strings.en.js";
import { el, icon } from "./dom.js";

export function renderHeader({ onNewWorkspace, onImportFile, onConnectSheet, minimal = false, current = "tool" } = {}) {
  const nav = el(
    "nav",
    { class: "flex items-center gap-1", "aria-label": "Sections" },
    el(
      "a",
      {
        href: ROUTES.tool,
        class: "btn btn-ghost-gold",
        "aria-label": STRINGS.nav.tool,
        "aria-current": current === "tool" ? "page" : null,
      },
      icon("database", "icon-sm"),
      el("span", { class: "hidden sm:inline" }, STRINGS.nav.tool)
    ),
    el(
      "a",
      {
        href: ROUTES.portfolio,
        class: "btn",
        "aria-label": STRINGS.nav.portfolio,
        "aria-current": current === "portfolio" ? "page" : null,
      },
      icon("folder", "icon-sm"),
      el("span", { class: "hidden sm:inline" }, STRINGS.nav.portfolio)
    )
  );

  const connect = el(
    "button",
    { class: "btn hidden sm:inline-flex", type: "button", id: "connectSheet", title: STRINGS.header.connectSheet },
    icon("link", "icon-sm"),
    el("span", { class: "hidden sm:inline" }, STRINGS.header.connectSheet)
  );

  const importButton = el(
    "button",
    {
      class: "btn btn-primary",
      type: "button",
      id: "importFile",
      title: STRINGS.header.importExcel,
      "aria-label": STRINGS.header.importExcel,
    },
    icon("upload", "icon-sm"),
    el("span", { class: "hidden sm:inline" }, STRINGS.header.importExcel)
  );

  const header = el(
    "header",
    { class: "topbar" },
    el(
      "a",
      { href: ROUTES.tool, class: "brand", "aria-label": APP.name },
      el("span", { class: "brand-mark" }, "YF"),
      el(
        "span",
        { class: "grid" },
        el("span", { class: "brand-name whitespace-nowrap" }, APP.name),
        el("span", { class: "brand-sub hidden sm:block" }, STRINGS.header.kicker)
      )
    ),
    el("span", { class: "mx-1 hidden h-6 w-px bg-line sm:block", "aria-hidden": "true" }),
    nav,
    minimal
      ? null
      : el(
          "div",
          { class: "ml-auto flex items-center gap-2" },
          el(
            "button",
            {
              class: "btn",
              type: "button",
              id: "newWorkspace",
              "aria-label": STRINGS.header.newWorkspace,
            },
            icon("plus", "icon-sm"),
            el("span", { class: "hidden sm:inline" }, STRINGS.header.newWorkspace)
          ),
          connect,
          importButton
        )
  );

  const newWorkspaceButton = header.querySelector("#newWorkspace");
  if (newWorkspaceButton && typeof onNewWorkspace === "function") {
    newWorkspaceButton.addEventListener("click", onNewWorkspace);
  }
  if (typeof onConnectSheet === "function") {
    connect.addEventListener("click", onConnectSheet);
  }
  if (typeof onImportFile === "function") {
    importButton.addEventListener("click", onImportFile);
  }

  return header;
}

export function renderFooter() {
  return el(
    "footer",
    { class: "site-footer" },
    el(
      "span",
      {},
      STRINGS.footer.built + " ",
      el("a", { href: "https://yufy.info", target: "_blank", rel: "noopener" }, APP.owner),
      " · " + APP.site
    ),
    el("span", { class: "hidden sm:inline" }, STRINGS.footer.privacy)
  );
}
