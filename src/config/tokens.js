export const APP = {
  name: "SQL Query Studio",
  owner: "Yufi Firdiansyah",
  site: "yufy.info",
  version: "2.0.0",
};

export const ROUTES = {
  tool: "/",
  portfolio: "/portfolio",
  studio: "/studio.html",
};

export const LIMITS = {
  maxFileBytes: 10 * 1024 * 1024,
  maxCells: 50,
  maxPreviewRows: 500,
  maxSheetRows: 250000,
  maxProjectBytes: 1024 * 1024,
  maxSqlLength: 20000,
  maxTitleLength: 120,
  maxTableNameLength: 48,
};

export const STORAGE_KEYS = {
  session: "sqlstudio.session",
  ownerDraft: "sqlstudio.owner.draft",
};
