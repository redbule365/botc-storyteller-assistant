const countRole = (roleCounts, roleId) => roleCounts[roleId] || 0;

export const COMPOSITION_ROLE_IDS = new Set([
  "baron",
  "godfather",
  "fanggu",
  "vigormortis",
  "balloonist",
  "huntsman",
  "lilmonsta",
]);

export const adjustCompositionForRoles = (baseComposition, roleCounts = {}) => {
  if (!baseComposition || !Object.keys(baseComposition).length) return {};

  const totalPlayers = Object.values(baseComposition).reduce(
    (total, count) => total + count,
    0,
  );
  const godfatherDelta = countRole(roleCounts, "godfather")
    ? baseComposition.outsider
      ? -countRole(roleCounts, "godfather")
      : countRole(roleCounts, "godfather")
    : 0;
  const outsiderDelta =
    countRole(roleCounts, "baron") * 2 +
    countRole(roleCounts, "fanggu") -
    countRole(roleCounts, "vigormortis") +
    countRole(roleCounts, "balloonist") +
    countRole(roleCounts, "huntsman") +
    godfatherDelta;
  const minionDelta = countRole(roleCounts, "lilmonsta");
  const outsider = Math.max(
    0,
    Math.min(totalPlayers, (baseComposition.outsider || 0) + outsiderDelta),
  );
  const minion = Math.max(
    0,
    Math.min(
      totalPlayers - outsider,
      (baseComposition.minion || 0) + minionDelta,
    ),
  );
  const demon = Math.max(
    0,
    Math.min(totalPlayers - outsider - minion, baseComposition.demon || 0),
  );

  return {
    townsfolk: Math.max(0, totalPlayers - outsider - minion - demon),
    outsider,
    minion,
    demon,
  };
};
