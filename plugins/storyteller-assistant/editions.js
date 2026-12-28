import editionJSON from "@/editions.json";
import { isTeensyvilleEdition as isCoreTeensyvilleEdition } from "@/teensyville";

export const SUPPORTED_EDITIONS = Object.freeze([
  { id: "tb", name: "暗流涌动", shortName: "暗流涌动", isTeensyville: false },
  { id: "bmr", name: "黯月初升", shortName: "黯月初升", isTeensyville: false },
  { id: "snv", name: "梦殒春宵", shortName: "梦殒春宵", isTeensyville: false },
  { id: "ngj", name: "无上愉悦", shortName: "无上愉悦", isTeensyville: true },
  { id: "luf", name: "窃窃私语", shortName: "窃窃私语", isTeensyville: true },
  { id: "wflm", name: "瓦釜雷鸣", shortName: "瓦釜雷鸣", isTeensyville: false },
  { id: "ybkh", name: "夜半狂欢", shortName: "夜半狂欢", isTeensyville: false },
  { id: "xzbh", name: "嚣张跋扈", shortName: "嚣张跋扈", isTeensyville: false },
  { id: "ccml", name: "初出茅庐", shortName: "初出茅庐", isTeensyville: false },
  { id: "fyj", name: "风雅集", shortName: "风雅集", isTeensyville: false },
  { id: "jcjc", name: "将错就错", shortName: "将错就错", isTeensyville: false },
  { id: "jcj", name: "江城★决", shortName: "江城★决", isTeensyville: false },
  { id: "swds", name: "死无定数", shortName: "死无定数", isTeensyville: false },
  { id: "hxbd", name: "横行霸道", shortName: "横行霸道", isTeensyville: false },
  { id: "xwn", name: "小涡牛", shortName: "小涡牛", isTeensyville: false },
]);

export const SUPPORTED_EDITION_IDS = Object.freeze(
  SUPPORTED_EDITIONS.map((edition) => edition.id),
);

export const SUPPORTED_EDITION_SET = new Set(SUPPORTED_EDITION_IDS);

export const SUPPORTED_EDITION_MAP = Object.freeze(
  SUPPORTED_EDITIONS.reduce((acc, edition) => {
    acc[edition.id] = edition;
    return acc;
  }, {}),
);

const EDITION_ROLE_SETS = Object.freeze(
  SUPPORTED_EDITIONS.reduce((acc, edition) => {
    const raw = editionJSON.find((item) => item.id === edition.id);
    acc[edition.id] = new Set(Array.isArray(raw?.roles) ? raw.roles : []);
    return acc;
  }, {}),
);

export const isSupportedEdition = (editionOrId) => {
  const id =
    typeof editionOrId === "string" ? editionOrId : editionOrId?.id || "";
  return SUPPORTED_EDITION_SET.has(id);
};

export const isTeensyvilleEdition = (editionOrId) => {
  const id =
    typeof editionOrId === "string" ? editionOrId : editionOrId?.id || "";
  return Boolean(
    SUPPORTED_EDITION_MAP[id]?.isTeensyville ||
      isCoreTeensyvilleEdition(editionOrId),
  );
};

export const getSupportedEditionName = (editionId) =>
  SUPPORTED_EDITION_MAP[editionId]?.name || editionId || "";

export const getSupportedEditionsForRole = (role) => {
  if (!role || !role.id) return [];
  return SUPPORTED_EDITION_IDS.filter((editionId) => {
    const roleSet = EDITION_ROLE_SETS[editionId];
    if (roleSet && roleSet.size > 0) {
      return roleSet.has(role.id);
    }
    return role.edition === editionId;
  });
};

export const isRoleInSupportedEdition = (role, editionId = "") => {
  const editions = getSupportedEditionsForRole(role);
  if (!editionId || editionId === "all") return editions.length > 0;
  return editions.includes(editionId);
};

export const getPrimarySupportedEditionId = (role) => {
  const editions = getSupportedEditionsForRole(role);
  if (!editions.length) return role?.edition || "";
  if (role?.edition && editions.includes(role.edition)) {
    return role.edition;
  }
  return editions[0];
};
