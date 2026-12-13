import tbZhCN from "./tb.zh-CN";
import snvZhCN from "./snv.zh-CN";

export const EDITION_LOCALES = Object.freeze({
  tb: tbZhCN,
  snv: snvZhCN,
});

export const localizeRole = (role) => {
  if (!role || !role.id) return role;
  const localeMap = EDITION_LOCALES[role.edition];
  const localized = localeMap && localeMap[role.id];
  if (!localized) return role;
  return {
    ...role,
    ...localized,
    nameEnglish: role.nameEnglish || role.name,
  };
};
