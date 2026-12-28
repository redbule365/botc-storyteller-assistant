import defaultEditionsJSON from "./editions.json";
import defaultEditionTabsJSON from "./editionTabs.json";
import { normalizeHexColor } from "./editionThemeColor";

export const EDITIONS_STORAGE_KEY = "botc_storyteller_editions_config_v1";

export const BUILTIN_AUTO_ROLE_EDITION_IDS = Object.freeze([
  "tb",
  "bmr",
  "snv",
]);

export const BUILTIN_OFFICIAL_EDITION_IDS = Object.freeze([
  "tb",
  "bmr",
  "snv",
  "ngj",
  "luf",
]);

const cloneDeep = (value) => JSON.parse(JSON.stringify(value));

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const dedupeStrings = (list) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const str = typeof item === "string" ? item.trim() : "";
    if (!str || seen.has(str)) return;
    seen.add(str);
    result.push(str);
  });
  return result;
};

const normalizeScriptImages = (raw) => {
  if (!isPlainObject(raw)) return null;
  const back = typeof raw.back === "string" ? raw.back.trim() : "";
  const front = typeof raw.front === "string" ? raw.front.trim() : "";
  if (!back && !front) return null;
  const result = {};
  if (back) result.back = back;
  if (front) result.front = front;
  return result;
};

export const resolveScriptImageUrl = (url) => {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:|data:|blob:|\/)/i.test(trimmed)) {
    return trimmed;
  }
  const base =
    typeof process !== "undefined" &&
    process.env &&
    typeof process.env.BASE_URL === "string"
      ? process.env.BASE_URL
      : "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${normalizedBase}${trimmed.replace(/^\.?\//, "")}`;
};

export const hasEditionScriptImages = (edition) => {
  if (!edition || !isPlainObject(edition.scriptImages)) return false;
  const back =
    typeof edition.scriptImages.back === "string"
      ? edition.scriptImages.back.trim()
      : "";
  const front =
    typeof edition.scriptImages.front === "string"
      ? edition.scriptImages.front.trim()
      : "";
  return Boolean(back || front);
};

export const isMediumEdition = (edition) => {
  if (!edition) return false;
  if (edition.isMedium) return true;
  if (
    typeof edition.category === "string" &&
    edition.category.includes("中型")
  ) {
    return true;
  }
  return Number(edition.minPlayers) === 7 && Number(edition.maxPlayers) === 9;
};

export const deriveDefaultTabIds = (edition) => {
  if (!edition) return [];
  const tabs = [];
  if (edition.isOfficial) {
    tabs.push("official");
  } else {
    tabs.push("featured");
  }
  if (isMediumEdition(edition)) {
    tabs.push("medium");
  }
  if (edition.isTeensyville) {
    tabs.push("teensyville");
  }
  return tabs;
};

export const getEditionTabIds = (edition) => {
  if (!edition) return [];
  if (Array.isArray(edition.tabs)) {
    return dedupeStrings(edition.tabs).filter((id) => id !== "all");
  }
  return deriveDefaultTabIds(edition);
};

export const matchesEditionTab = (edition, tabId) => {
  if (!edition) return false;
  if (!tabId || tabId === "all") return true;
  return getEditionTabIds(edition).includes(tabId);
};

export const normalizeEditionTabs = (rawTabs) => {
  const source =
    Array.isArray(rawTabs) && rawTabs.length ? rawTabs : defaultEditionTabsJSON;
  const seen = new Set();
  const normalized = [];

  // Always keep "all" first
  const customAll = source.find((t) => isPlainObject(t) && t.id === "all");
  normalized.push({
    id: "all",
    label:
      typeof customAll?.label === "string" && customAll.label.trim()
        ? customAll.label.trim()
        : "全部",
    isBuiltin: true,
    hidden: false,
  });
  seen.add("all");

  source.forEach((item, index) => {
    if (!isPlainObject(item)) return;
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : `tab_${index}`;
    if (seen.has(id)) return;
    seen.add(id);
    const label =
      typeof item.label === "string" && item.label.trim()
        ? item.label.trim()
        : id;
    const entry = {
      id,
      label,
      isBuiltin: Boolean(item.isBuiltin),
    };
    if (item.hidden) {
      entry.hidden = true;
    }
    normalized.push(entry);
  });

  return normalized;
};

export const normalizeEdition = (raw, fallbackIndex = 0) => {
  if (!isPlainObject(raw)) return null;
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `custom_edition_${fallbackIndex}`;
  const isOfficial = Boolean(raw.isOfficial);
  const isTeensyville = Boolean(raw.isTeensyville);
  const isMedium = Boolean(raw.isMedium);

  const next = {
    id,
    name:
      typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id,
    author: typeof raw.author === "string" ? raw.author.trim() : "",
    description: typeof raw.description === "string" ? raw.description : "",
    playerRange:
      typeof raw.playerRange === "string" && raw.playerRange.trim()
        ? raw.playerRange.trim()
        : isTeensyville
        ? "支持5 - 6"
        : "支持7 - 15",
    level:
      typeof raw.level === "string" && raw.level.trim()
        ? raw.level.trim()
        : "进阶",
    roles: dedupeStrings(raw.roles),
    isOfficial,
  };

  const minPlayers = Number(raw.minPlayers);
  if (Number.isFinite(minPlayers) && minPlayers > 0) {
    next.minPlayers = Math.round(minPlayers);
  }
  const maxPlayers = Number(raw.maxPlayers);
  if (Number.isFinite(maxPlayers) && maxPlayers > 0) {
    next.maxPlayers = Math.round(maxPlayers);
  }
  if (isTeensyville) {
    next.isTeensyville = true;
    if (!next.maxPlayers || next.maxPlayers > 6) {
      next.maxPlayers = 6;
    }
  }
  if (isMedium) {
    next.isMedium = true;
  }
  if (typeof raw.category === "string" && raw.category.trim()) {
    next.category = raw.category.trim();
  }
  if (typeof raw.version === "string" && raw.version.trim()) {
    next.version = raw.version.trim();
  }
  if (Array.isArray(raw.fabled)) {
    const fabled = dedupeStrings(raw.fabled);
    if (fabled.length) {
      next.fabled = fabled;
    }
  }
  if (Array.isArray(raw.jinxes)) {
    const jinxes = raw.jinxes
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => item.trim());
    if (jinxes.length) {
      next.jinxes = jinxes;
    }
  }
  if (Array.isArray(raw.tabs)) {
    next.tabs = dedupeStrings(raw.tabs).filter((tabId) => tabId !== "all");
  }
  if (raw.hidden) {
    next.hidden = true;
  }
  if (typeof raw.coverImage === "string" && raw.coverImage.trim()) {
    next.coverImage = raw.coverImage.trim();
  }
  const themeColor = normalizeHexColor(raw.themeColor);
  if (themeColor) {
    next.themeColor = themeColor;
  }
  const scriptImages = normalizeScriptImages(raw.scriptImages);
  if (scriptImages) {
    next.scriptImages = scriptImages;
  }

  return next;
};

export const normalizeEditionsList = (rawList) => {
  const source = Array.isArray(rawList) ? rawList : defaultEditionsJSON;
  const seen = new Set();
  const result = [];
  source.forEach((item, index) => {
    const normalized = normalizeEdition(item, index);
    if (!normalized || seen.has(normalized.id)) return;
    seen.add(normalized.id);
    result.push(normalized);
  });
  return result;
};

export const getDefaultEditionsConfig = () => ({
  version: 1,
  updatedAt: "",
  editions: normalizeEditionsList(cloneDeep(defaultEditionsJSON)),
  tabs: normalizeEditionTabs(cloneDeep(defaultEditionTabsJSON)),
});

export const sanitizeEditionsConfig = (raw) => {
  if (!isPlainObject(raw)) {
    return getDefaultEditionsConfig();
  }
  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
    editions: normalizeEditionsList(
      Array.isArray(raw.editions) ? raw.editions : defaultEditionsJSON,
    ),
    tabs: normalizeEditionTabs(
      Array.isArray(raw.tabs) ? raw.tabs : defaultEditionTabsJSON,
    ),
  };
};

export const mergeMissingDefaultEditions = (editions) => {
  const list = Array.isArray(editions) ? [...editions] : [];
  const existingById = new Map(list.map((item) => [item.id, item]));
  normalizeEditionsList(cloneDeep(defaultEditionsJSON)).forEach((builtin) => {
    const existing = existingById.get(builtin.id);
    if (!existing) {
      list.push(builtin);
      existingById.set(builtin.id, builtin);
    } else if (!hasEditionScriptImages(existing) && builtin.scriptImages) {
      existing.scriptImages = cloneDeep(builtin.scriptImages);
    }
  });
  return list;
};

export const loadEditionsConfig = () => {
  if (typeof window === "undefined" || !window.localStorage) {
    return getDefaultEditionsConfig();
  }
  try {
    const raw = window.localStorage.getItem(EDITIONS_STORAGE_KEY);
    if (!raw) {
      return getDefaultEditionsConfig();
    }
    const parsed = sanitizeEditionsConfig(JSON.parse(raw));
    parsed.editions = mergeMissingDefaultEditions(parsed.editions);
    return parsed;
  } catch (e) {
    return getDefaultEditionsConfig();
  }
};

export const saveEditionsConfig = (config) => {
  const sanitized = sanitizeEditionsConfig(config);
  sanitized.updatedAt = new Date().toISOString();
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(
        EDITIONS_STORAGE_KEY,
        JSON.stringify(sanitized),
      );
    } catch (e) {
      // Ignore localStorage quota errors (e.g. pending large base64 script images before saving to disk)
    }
  }
  return sanitized;
};

export const resetEditionsConfig = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem(EDITIONS_STORAGE_KEY);
  }
  return getDefaultEditionsConfig();
};

export const hasLocalEditionsOverride = () => {
  if (typeof window === "undefined" || !window.localStorage) return false;
  return Boolean(window.localStorage.getItem(EDITIONS_STORAGE_KEY));
};

export const getEditions = () => loadEditionsConfig().editions;

export const getVisibleEditions = () =>
  loadEditionsConfig().editions.filter((edition) => !edition.hidden);

export const getEditionById = (editionId) => {
  if (!editionId) return null;
  return (
    loadEditionsConfig().editions.find((edition) => edition.id === editionId) ||
    null
  );
};

export const getEditionTabs = () => loadEditionsConfig().tabs;

export const getVisibleEditionTabs = () =>
  loadEditionsConfig().tabs.filter((tab) => !tab.hidden);

export const subscribeEditionsStorage = (handler) => {
  if (typeof window === "undefined" || typeof handler !== "function") {
    return () => {};
  }
  const onStorage = (event) => {
    if (!event || event.key === EDITIONS_STORAGE_KEY || event.key === null) {
      handler(loadEditionsConfig());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
};
