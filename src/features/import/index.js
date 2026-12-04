import { STRINGS } from "../../config/strings.en.js";
import { LIMITS } from "../../config/tokens.js";
import { loadDatasetFromUrl, loadWorkbookFromFile, loadWorkbookFromGoogleSheet } from "../../core/engine.js";
import { formatBytes } from "../../core/files.js";
import { el, icon } from "../../ui/dom.js";
import { openModal } from "../../ui/modal.js";
import { toast } from "../../ui/toast.js";

const ACCEPTED_EXTENSIONS = [".xlsx", ".xls", ".csv"];

function extensionOf(name) {
  const index = String(name ?? "").lastIndexOf(".");
  return index === -1 ? "" : name.slice(index).toLowerCase();
}

function validateFile(file) {
  if (!file) return { ok: false, message: STRINGS.import.invalidType };
  if (!ACCEPTED_EXTENSIONS.includes(extensionOf(file.name))) {
    return { ok: false, message: STRINGS.import.invalidType };
  }
  if (file.size > LIMITS.maxFileBytes) {
    return { ok: false, message: STRINGS.import.tooLarge(formatBytes(LIMITS.maxFileBytes)) };
  }
  return { ok: true };
}

function applyTables(store, result, source) {
  if (!result.sheetCount) throw new Error(STRINGS.import.empty);
  store.setTables(result.tables);
  store.setSource(source);
  toast(STRINGS.import.success(result.sheetCount, result.totalRows));
  if (result.truncated) toast(STRINGS.import.truncated(LIMITS.maxSheetRows), { tone: "error", timeout: 4200 });
  return result;
}

export async function importSpreadsheetFile(file, store) {
  const check = validateFile(file);
  if (!check.ok) {
    toast(check.message, { tone: "error" });
    return null;
  }
  try {
    toast(STRINGS.import.loading);
    const result = await loadWorkbookFromFile(file);
    return applyTables(store, result, { type: "file", fileName: file.name });
  } catch (error) {
    toast(error?.message || STRINGS.import.empty, { tone: "error" });
    return null;
  }
}

export async function importDataset(url, store) {
  try {
    toast(STRINGS.import.loading);
    const result = await loadDatasetFromUrl(url);
    return applyTables(store, result, { type: "dataset", url, fileName: "" });
  } catch (error) {
    toast(error?.message || STRINGS.import.datasetFailed, { tone: "error" });
    return null;
  }
}

export async function importGoogleSheet(url, store) {
  const link = String(url ?? "").trim();
  if (!link) {
    toast(STRINGS.import.sheetUnknown, { tone: "error" });
    return null;
  }
  try {
    toast(STRINGS.import.loading);
    const result = await loadWorkbookFromGoogleSheet(link);
    return applyTables(store, result, { type: "gsheet", url: link });
  } catch (error) {
    toast(error?.message || STRINGS.import.sheetFailed, { tone: "error" });
    return null;
  }
}

export function pickSpreadsheetFile(store) {
  const input = el("input", {
    type: "file",
    accept: ACCEPTED_EXTENSIONS.join(","),
    class: "hidden",
  });
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.remove();
    if (file) importSpreadsheetFile(file, store);
  });
  document.body.append(input);
  input.click();
}

export function openSheetDialog(store) {
  const input = el("input", {
    class: "input",
    type: "url",
    placeholder: STRINGS.import.sheetPlaceholder,
    "aria-label": STRINGS.import.sheetLabel,
  });

  const submit = () => {
    const url = input.value.trim();
    if (!url) {
      toast(STRINGS.import.sheetUnknown, { tone: "error" });
      return;
    }
    close();
    importGoogleSheet(url, store);
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") submit();
  });

  const body = el(
    "div",
    { class: "grid gap-2" },
    el("label", { class: "label", for: "sheet-url" }, STRINGS.import.sheetLabel),
    input,
    el(
      "p",
      { class: "flex items-start gap-1.5 text-[11px] text-muted" },
      icon("link", "icon-sm"),
      STRINGS.import.sheetHint
    )
  );
  input.id = "sheet-url";

  const { close } = openModal({
    title: STRINGS.import.sheetTitle,
    body,
    actions: [
      { label: STRINGS.project.cancel, onClick: (done) => done() },
      { label: STRINGS.import.sheetConnect, primary: true, icon: "download", onClick: submit },
    ],
  });

  if (close) setTimeout(() => input.focus(), 0);
}
