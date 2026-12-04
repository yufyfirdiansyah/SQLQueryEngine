export const DRAFT_KEY = "sqlstudio.owner.drafts";

export function listDrafts() {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveDraft(draft) {
  const drafts = listDrafts().filter((item) => item.slug !== draft.slug);
  drafts.unshift(draft);
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}

export function removeDraft(slug) {
  const drafts = listDrafts().filter((item) => item.slug !== slug);
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}
