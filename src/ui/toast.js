import { el } from "./dom.js";

let host = null;
function ensureHost() {
  if (host && document.body.contains(host)) return host;
  host = el("div", { class: "toast-host", role: "status", "aria-live": "polite" });
  document.body.append(host);
  return host;
}

export function toast(message, options = {}) {
  const settings = typeof options === "number" ? { timeout: options } : options;
  const tone = settings.tone === "error" ? "error" : "info";
  const timeout = settings.timeout ?? (tone === "error" ? 3200 : 1900);

  const node = el("div", {
    class: `toast ${tone === "error" ? "toast-error" : ""}`,
    role: tone === "error" ? "alert" : "status",
  });
  node.textContent = message;

  const hostNode = ensureHost();
  while (hostNode.children.length >= 3) hostNode.firstElementChild?.remove();
  hostNode.append(node);

  requestAnimationFrame(() => node.classList.add("show"));
  setTimeout(() => {
    node.classList.remove("show");
    setTimeout(() => node.remove(), 200);
  }, timeout);
}
