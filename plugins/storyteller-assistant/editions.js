export const SUPPORTED_EDITIONS = Object.freeze([
  { id: "tb", name: "暗流涌动", shortName: "暗流涌动" },
  { id: "snv", name: "梦殒春宵", shortName: "梦殒春宵" },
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

export const isSupportedEdition = (editionOrId) => {
  const id =
    typeof editionOrId === "string" ? editionOrId : editionOrId?.id || "";
  return SUPPORTED_EDITION_SET.has(id);
};

export const getSupportedEditionName = (editionId) =>
  SUPPORTED_EDITION_MAP[editionId]?.name || editionId || "";
