import { el, icon } from "./dom.js";

let currentOverlay = null;
let previousFocus = null;
let cleanup = null;
let bodyOverflow = "";

function focusables(root) {
  return [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
    (node) => node.offsetParent !== null || node === document.activeElement
  );
}

function onKey(event) {
  if (!currentOverlay) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeModal();
    return;
  }
  if (event.key !== "Tab") return;

  const dialog = currentOverlay.querySelector(".modal, .drawer");
  if (!dialog) return;
  const items = focusables(dialog);
  if (!items.length) {
    event.preventDefault();
    dialog.focus();
    return;
  }

  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function closeModal() {
  if (!currentOverlay) return;
  currentOverlay.remove();
  currentOverlay = null;
  document.removeEventListener("keydown", onKey);
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
  document.body.style.overflow = bodyOverflow;
  if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  previousFocus = null;
}

function lockBody() {
  bodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
}

export function openModal({ title, body, actions = [], hint = "" }) {
  closeModal();
  previousFocus = document.activeElement;

  const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;
  const footer = el("div", { class: "modal-foot" });
  for (const action of actions) {
    const button = el(
      "button",
      {
        class: action.primary ? "btn btn-primary" : "btn",
        type: "button",
      },
      action.icon ? icon(action.icon, "icon-sm") : null,
      action.label
    );
    button.addEventListener("click", () => action.onClick?.(closeModal));
    footer.append(button);
  }

  const dialog = el(
    "div",
    {
      class: "modal",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": titleId,
      tabindex: "-1",
    },
    el(
      "div",
      { class: "modal-head" },
      el("h2", { class: "text-[14px] font-semibold", id: titleId }, title),
      el(
        "button",
        { class: "icon-btn", type: "button", "aria-label": "Close dialog" },
        icon("x")
      )
    ),
    el("div", { class: "modal-body" }, body, hint ? el("p", { class: "modal-hint" }, hint) : null),
    footer
  );
  dialog.querySelector(".modal-head .icon-btn").addEventListener("click", closeModal);

  const overlay = el("div", { class: "modal-overlay" }, dialog);
  overlay.addEventListener("mousedown", (event) => {
    if (event.target === overlay) closeModal();
  });

  document.body.append(overlay);
  currentOverlay = overlay;
  lockBody();
  document.addEventListener("keydown", onKey);

  const firstInput = overlay.querySelector("input, textarea, button.btn-primary");
  if (firstInput) firstInput.focus();
  else dialog.focus();

  return { close: closeModal, dialog };
}

export function openDrawer({ title, content }) {
  closeModal();
  previousFocus = document.activeElement;

  const titleId = `drawer-title-${Math.random().toString(36).slice(2, 8)}`;
  const panel = el(
    "div",
    {
      class: "drawer",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": titleId,
      tabindex: "-1",
    },
    el(
      "div",
      { class: "drawer-head" },
      el("h2", { class: "label", id: titleId }, title),
      el("button", { class: "icon-btn", type: "button", "aria-label": "Close tables" }, icon("x"))
    ),
    el("div", { class: "drawer-body" }, content)
  );
  const closeButton = panel.querySelector(".drawer-head .icon-btn");
  closeButton.addEventListener("click", closeModal);

  const overlay = el("div", { class: "drawer-overlay" }, panel);
  overlay.addEventListener("mousedown", (event) => {
    if (event.target === overlay) closeModal();
  });

  document.body.append(overlay);
  currentOverlay = overlay;
  lockBody();
  document.addEventListener("keydown", onKey);

  const desktop = window.matchMedia("(min-width: 768px)");
  const onChange = () => {
    if (desktop.matches) closeModal();
  };
  desktop.addEventListener("change", onChange);
  cleanup = () => desktop.removeEventListener("change", onChange);
  closeButton.focus();

  return { close: closeModal, panel };
}
