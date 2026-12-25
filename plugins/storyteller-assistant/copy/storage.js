import {
  DEFAULT_ROLE_COPY_MAP,
  DEFAULT_SYSTEM_STEP_MAP,
  DEFAULT_UI_ITEM_MAP,
} from "./defaults";
import projectOverridesJSON from "./overrides.json";

export const COPY_STORAGE_KEY = "storyteller_copy_overrides_v1";
export const COPY_CONFIG_VERSION = 1;
export const COPY_API_ENDPOINT = "/__storyteller_copy_api/overrides";

export const createEmptyCopyOverrides = () => ({
  version: COPY_CONFIG_VERSION,
  updatedAt: "",
  roles: {},
  system: {},
  ui: {},
});

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const parseTimestamp = (value) => {
  if (typeof value !== "string" || !value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

export const normalizeCopyOverrides = (raw) => {
  const normalized = createEmptyCopyOverrides();
  if (!isPlainObject(raw)) return normalized;

  if (typeof raw.updatedAt === "string") {
    normalized.updatedAt = raw.updatedAt;
  }

  if (isPlainObject(raw.roles)) {
    Object.keys(raw.roles).forEach((roleId) => {
      const def = DEFAULT_ROLE_COPY_MAP[roleId];
      const entry = raw.roles[roleId];
      if (!def || !isPlainObject(entry)) return;
      const next = {};
      if (
        typeof entry.ability === "string" &&
        entry.ability !== def.defaultAbility
      ) {
        next.ability = entry.ability.trim() ? entry.ability : "";
      }
      if (
        def.hasFirstNight &&
        typeof entry.firstNightReminder === "string" &&
        entry.firstNightReminder !== def.defaultFirstNightReminder
      ) {
        next.firstNightReminder = entry.firstNightReminder.trim()
          ? entry.firstNightReminder
          : "";
      }
      if (
        def.hasOtherNight &&
        typeof entry.otherNightReminder === "string" &&
        entry.otherNightReminder !== def.defaultOtherNightReminder
      ) {
        next.otherNightReminder = entry.otherNightReminder.trim()
          ? entry.otherNightReminder
          : "";
      }
      if (Object.keys(next).length) {
        normalized.roles[roleId] = next;
      }
    });
  }

  if (isPlainObject(raw.system)) {
    Object.keys(raw.system).forEach((stepId) => {
      const def = DEFAULT_SYSTEM_STEP_MAP[stepId];
      const entry = raw.system[stepId];
      if (!def || !isPlainObject(entry)) return;
      const next = {};
      if (
        typeof entry.roleName === "string" &&
        entry.roleName !== def.defaultRoleName
      ) {
        next.roleName = entry.roleName.trim() ? entry.roleName : "";
      }
      if (
        typeof entry.reminder === "string" &&
        entry.reminder !== def.defaultReminder
      ) {
        next.reminder = entry.reminder.trim() ? entry.reminder : "";
      }
      if (Object.keys(next).length) {
        normalized.system[stepId] = next;
      }
    });
  }

  if (isPlainObject(raw.ui)) {
    Object.keys(raw.ui).forEach((key) => {
      const def = DEFAULT_UI_ITEM_MAP[key];
      const value = raw.ui[key];
      if (!def || typeof value !== "string") return;
      if (value !== def.defaultText) {
        normalized.ui[key] = value.trim() ? value : "";
      }
    });
  }

  return normalized;
};

export const getProjectCopyOverrides = () =>
  normalizeCopyOverrides(projectOverridesJSON);

const canonicalBucketString = (overrides) => {
  const safe = normalizeCopyOverrides(overrides);
  const sortObject = (obj) =>
    Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        const val = obj[key];
        acc[key] = isPlainObject(val) ? sortObject(val) : val;
        return acc;
      }, {});
  return JSON.stringify({
    roles: sortObject(safe.roles),
    system: sortObject(safe.system),
    ui: sortObject(safe.ui),
  });
};

export const areCopyOverridesEqual = (a, b) =>
  canonicalBucketString(a) === canonicalBucketString(b);

export const countCopyOverrides = (overrides) => {
  const safe = normalizeCopyOverrides(overrides);
  const roles = Object.values(safe.roles).reduce(
    (sum, item) => sum + Object.keys(item).length,
    0,
  );
  const system = Object.values(safe.system).reduce(
    (sum, item) => sum + Object.keys(item).length,
    0,
  );
  const ui = Object.keys(safe.ui).length;
  return {
    roles,
    system,
    ui,
    total: roles + system + ui,
  };
};

export const loadCopyOverrides = () => {
  const project = getProjectCopyOverrides();
  if (typeof window === "undefined" || !window.localStorage) {
    return project;
  }
  try {
    const raw = window.localStorage.getItem(COPY_STORAGE_KEY);
    if (!raw) return project;
    const local = normalizeCopyOverrides(JSON.parse(raw));
    if (parseTimestamp(project.updatedAt) > parseTimestamp(local.updatedAt)) {
      return project;
    }
    return local;
  } catch (e) {
    return project;
  }
};

export const saveCopyOverrides = (overrides, { updatedAt } = {}) => {
  const normalized = normalizeCopyOverrides(overrides);
  normalized.updatedAt =
    typeof updatedAt === "string" && updatedAt
      ? updatedAt
      : new Date().toISOString();
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(COPY_STORAGE_KEY, JSON.stringify(normalized));
  }
  return normalized;
};

export const clearCopyOverrides = () => {
  const empty = createEmptyCopyOverrides();
  const project = getProjectCopyOverrides();
  if (countCopyOverrides(project).total === 0) {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(COPY_STORAGE_KEY);
    }
    return empty;
  }
  return saveCopyOverrides(empty);
};

export const fetchProjectCopyStatus = async () => {
  if (typeof fetch !== "function") {
    return {
      available: false,
      filePath: "",
      overrides: getProjectCopyOverrides(),
    };
  }
  try {
    const response = await fetch(COPY_API_ENDPOINT, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) {
      return {
        available: false,
        filePath: "",
        overrides: getProjectCopyOverrides(),
      };
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return {
        available: false,
        filePath: "",
        overrides: getProjectCopyOverrides(),
      };
    }
    const data = await response.json();
    if (!data || !data.available) {
      return {
        available: false,
        filePath: "",
        overrides: getProjectCopyOverrides(),
      };
    }
    return {
      available: true,
      filePath: data.filePath || "",
      overrides: normalizeCopyOverrides(data.overrides),
    };
  } catch (e) {
    return {
      available: false,
      filePath: "",
      overrides: getProjectCopyOverrides(),
    };
  }
};

export const persistCopyOverridesToProject = async (overrides) => {
  const normalized = normalizeCopyOverrides(overrides);
  const response = await fetch(COPY_API_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ overrides: normalized }),
  });
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    data = null;
  }
  if (!response.ok || !data || !data.ok) {
    throw new Error(
      (data && data.error) ||
        "无法写入项目文件，请确认当前是通过 npm run serve 启动的本地开发环境。",
    );
  }
  const persisted = saveCopyOverrides(data.overrides, {
    updatedAt: data.overrides?.updatedAt,
  });
  return {
    filePath: data.filePath || "",
    overrides: persisted,
  };
};

export const serializeCopyExport = (overrides) => {
  const normalized = normalizeCopyOverrides(overrides);
  return JSON.stringify(
    {
      app: "botc-storyteller-assistant",
      type: "storyteller-copy-config",
      version: COPY_CONFIG_VERSION,
      exportedAt: new Date().toISOString(),
      overrides: {
        roles: normalized.roles,
        system: normalized.system,
        ui: normalized.ui,
      },
    },
    null,
    2,
  );
};

export const parseCopyImport = (jsonText) => {
  if (typeof jsonText !== "string" || !jsonText.trim()) {
    throw new Error("导入内容为空，请提供有效的 JSON 配置文件。");
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e) {
    throw new Error("JSON 格式解析失败，请检查括号、引号或逗号是否完整。");
  }
  if (!isPlainObject(parsed)) {
    throw new Error("配置根节点必须是 JSON 对象。");
  }
  const source = isPlainObject(parsed.overrides) ? parsed.overrides : parsed;
  const hasKnownBucket =
    isPlainObject(source.roles) ||
    isPlainObject(source.system) ||
    isPlainObject(source.ui);
  if (!hasKnownBucket) {
    throw new Error(
      "未识别到有效的文案配置字段（需包含 roles、system 或 ui）。",
    );
  }
  const overrides = normalizeCopyOverrides(source);
  const stats = countCopyOverrides(overrides);
  return { overrides, stats };
};

export const resolveRoleAbility = (overrides, roleId, fallback = "") => {
  const custom = overrides?.roles?.[roleId]?.ability;
  if (typeof custom === "string") {
    return custom;
  }
  if (fallback) return fallback;
  return DEFAULT_ROLE_COPY_MAP[roleId]?.defaultAbility || "";
};

export const resolveRoleReminder = (
  overrides,
  roleId,
  phase,
  fallback = "",
) => {
  const key =
    phase === "firstNight" ? "firstNightReminder" : "otherNightReminder";
  const custom = overrides?.roles?.[roleId]?.[key];
  if (typeof custom === "string") {
    return custom;
  }
  if (fallback) return fallback;
  const def = DEFAULT_ROLE_COPY_MAP[roleId];
  if (!def) return "";
  return phase === "firstNight"
    ? def.defaultFirstNightReminder
    : def.defaultOtherNightReminder;
};

export const formatCopyTemplate = (template, vars) => {
  if (typeof template !== "string" || !template) return "";
  if (!vars || typeof vars !== "object") return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key)) {
      const value = vars[key];
      return value === null || value === undefined ? "" : String(value);
    }
    return match;
  });
};

export const resolveSystemStepCopy = (overrides, stepId, vars) => {
  const def = DEFAULT_SYSTEM_STEP_MAP[stepId];
  const custom = overrides?.system?.[stepId] || {};
  const roleName =
    typeof custom.roleName === "string"
      ? custom.roleName
      : def?.defaultRoleName || "";
  const reminder =
    typeof custom.reminder === "string"
      ? custom.reminder
      : def?.defaultReminder || "";
  return {
    roleName: vars ? formatCopyTemplate(roleName, vars) : roleName,
    reminder: vars ? formatCopyTemplate(reminder, vars) : reminder,
  };
};

export const resolveUiCopy = (overrides, key, vars) => {
  const custom = overrides?.ui?.[key];
  const template =
    typeof custom === "string"
      ? custom
      : DEFAULT_UI_ITEM_MAP[key]?.defaultText || "";
  return vars ? formatCopyTemplate(template, vars) : template;
};
