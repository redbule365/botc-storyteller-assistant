import tbZhCN from "./tb.zh-CN";
import bmrZhCN from "./bmr.zh-CN";
import snvZhCN from "./snv.zh-CN";
import extraZhCN from "./extra.zh-CN";
import projectOverridesJSON from "../../plugins/storyteller-assistant/copy/overrides.json";

const COPY_STORAGE_KEY = "storyteller_copy_overrides_v1";

const parseTimestamp = (value) => {
  if (typeof value !== "string" || !value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

const getActiveRoleAbilityOverrides = () => {
  const project =
    projectOverridesJSON && typeof projectOverridesJSON === "object"
      ? projectOverridesJSON
      : {};
  if (typeof window === "undefined" || !window.localStorage) {
    return project.roles || {};
  }
  try {
    const raw = window.localStorage.getItem(COPY_STORAGE_KEY);
    if (!raw) return project.roles || {};
    const local = JSON.parse(raw);
    if (!local || typeof local !== "object") return project.roles || {};
    if (parseTimestamp(project.updatedAt) > parseTimestamp(local.updatedAt)) {
      return project.roles || {};
    }
    return local.roles || {};
  } catch (e) {
    return project.roles || {};
  }
};

export const EDITION_LOCALES = Object.freeze({
  tb: tbZhCN,
  bmr: bmrZhCN,
  snv: snvZhCN,
  extra: extraZhCN,
});

const ROLE_LOCALE_INDEX = Object.freeze({
  ...extraZhCN,
  ...tbZhCN,
  ...bmrZhCN,
  ...snvZhCN,
});

export const localizeRoleBase = (role) => {
  if (!role || !role.id) return role;
  const localeMap = EDITION_LOCALES[role.edition];
  const localized =
    (localeMap && localeMap[role.id]) || ROLE_LOCALE_INDEX[role.id];
  if (!localized) return role;
  return {
    ...role,
    ...localized,
    nameEnglish: role.nameEnglish || role.name,
  };
};

export const localizeRole = (role) => {
  const base = localizeRoleBase(role);
  if (!base || !base.id) return base;
  const abilityOverride = getActiveRoleAbilityOverrides()?.[base.id]?.ability;
  if (typeof abilityOverride === "string" && abilityOverride.trim()) {
    return {
      ...base,
      ability: abilityOverride,
    };
  }
  return base;
};
