const countRole = (roleCounts, roleId) => roleCounts[roleId] || 0;

export const OFF_SEAT_ROLE_IDS = new Set(["lilmonsta"]);

export const isOffSeatRole = (roleId) => OFF_SEAT_ROLE_IDS.has(roleId);

export const COMPOSITION_ROLE_IDS = new Set([
  "atheist",
  "baron",
  "godfather",
  "fanggu",
  "vigormortis",
  "balloonist",
  "huntsman",
  "taowu",
  "lilmonsta",
  "xaan",
  "lordoftyphon",
]);

export const VARIABLE_OUTSIDER_ROLES = {
  sentinel: {
    options: [-1, 0, 1],
  },
  godfather: {
    options: [-1, 1],
  },
  balloonist: {
    options: [0, 1],
  },
};

export const VARIABLE_OUTSIDER_ROLE_IDS = Object.keys(VARIABLE_OUTSIDER_ROLES);

export const getRoleOffsetOptions = (roleId) =>
  VARIABLE_OUTSIDER_ROLES[roleId]?.options || [];

const getPreSentinelOutsiderCount = (
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  const baseOutsider = baseComposition?.outsider || 0;
  const balloonistCount = countRole(roleCounts, "balloonist");
  const balloonistDelta = balloonistCount
    ? resolveRoleOffset(
        "balloonist",
        baseComposition,
        roleCounts,
        roleOffsets,
      ) * balloonistCount
    : 0;
  return (
    baseOutsider +
    countRole(roleCounts, "baron") * 2 +
    countRole(roleCounts, "taowu") +
    countRole(roleCounts, "fanggu") -
    countRole(roleCounts, "vigormortis") +
    balloonistDelta +
    countRole(roleCounts, "huntsman")
  );
};

const getNonGodfatherOutsiderCount = (
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  const sentinelCount = countRole(roleCounts, "sentinel");
  const sentinelDelta = sentinelCount
    ? resolveRoleOffset("sentinel", baseComposition, roleCounts, roleOffsets) *
      sentinelCount
    : 0;
  return (
    getPreSentinelOutsiderCount(baseComposition, roleCounts, roleOffsets) +
    sentinelDelta
  );
};

export const getLegalRoleOffsets = (
  roleId,
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  const options = getRoleOffsetOptions(roleId);
  if (!options.length) return [];
  if (roleId === "sentinel") {
    const count = Math.max(1, countRole(roleCounts, "sentinel"));
    const otherOutsiders = getPreSentinelOutsiderCount(
      baseComposition,
      roleCounts,
      roleOffsets,
    );
    return options.filter((delta) => otherOutsiders + delta * count >= 0);
  }
  if (roleId === "godfather") {
    const count = Math.max(1, countRole(roleCounts, "godfather"));
    const otherOutsiders = getNonGodfatherOutsiderCount(
      baseComposition,
      roleCounts,
      roleOffsets,
    );
    return options.filter((delta) => otherOutsiders + delta * count >= 0);
  }
  return [...options];
};

export const getDefaultRoleOffset = (
  roleId,
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  const legal = getLegalRoleOffsets(
    roleId,
    baseComposition,
    roleCounts,
    roleOffsets,
  );
  if (!legal.length) return 0;
  if (roleId === "sentinel") {
    return legal.includes(0) ? 0 : legal[0];
  }
  if (roleId === "godfather") {
    return legal.includes(-1) ? -1 : legal[0];
  }
  if (roleId === "balloonist") {
    return legal.includes(1) ? 1 : legal[0];
  }
  return legal[0];
};

export const resolveRoleOffset = (
  roleId,
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  const legal = getLegalRoleOffsets(
    roleId,
    baseComposition,
    roleCounts,
    roleOffsets,
  );
  if (!legal.length) return 0;
  const preferred = roleOffsets?.[roleId];
  if (typeof preferred === "number" && legal.includes(preferred)) {
    return preferred;
  }
  return getDefaultRoleOffset(roleId, baseComposition, roleCounts, roleOffsets);
};

export const adjustCompositionForRoles = (
  baseComposition,
  roleCounts = {},
  roleOffsets = {},
) => {
  if (!baseComposition || !Object.keys(baseComposition).length) return {};

  const totalPlayers = Object.values(baseComposition).reduce(
    (total, count) => total + count,
    0,
  );
  const godfatherCount = countRole(roleCounts, "godfather");
  const godfatherDelta = godfatherCount
    ? resolveRoleOffset("godfather", baseComposition, roleCounts, roleOffsets) *
      godfatherCount
    : 0;
  const outsider = Math.max(
    0,
    Math.min(
      totalPlayers,
      getNonGodfatherOutsiderCount(baseComposition, roleCounts, roleOffsets) +
        godfatherDelta,
    ),
  );
  const hasAtheist = countRole(roleCounts, "atheist") > 0;
  const lilmonstaCount = countRole(roleCounts, "lilmonsta");
  const minionDelta = lilmonstaCount + countRole(roleCounts, "lordoftyphon");
  const minion = hasAtheist
    ? 0
    : Math.max(
        0,
        Math.min(
          totalPlayers - outsider,
          (baseComposition.minion || 0) + minionDelta,
        ),
      );
  const demon = hasAtheist
    ? 0
    : Math.max(
        0,
        Math.min(
          totalPlayers - outsider - minion,
          (baseComposition.demon || 0) - lilmonstaCount,
        ),
      );

  return {
    townsfolk: Math.max(0, totalPlayers - outsider - minion - demon),
    outsider,
    minion,
    demon,
  };
};
