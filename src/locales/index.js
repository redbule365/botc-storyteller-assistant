import tbZhCN from "./tb.zh-CN";
import bmrZhCN from "./bmr.zh-CN";
import snvZhCN from "./snv.zh-CN";
import extraZhCN from "./extra.zh-CN";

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

export const localizeRole = (role) => {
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
