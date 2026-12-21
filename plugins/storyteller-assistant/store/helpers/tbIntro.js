import { TB_INTRO_ROLE_IDS } from "../../engine/roles/tbInfo";
import { findPlayerIndexByKey } from "./reminders";

export const resolveTbIntroSeatRoleId = (player) => {
  if (!player) return "";
  if (TB_INTRO_ROLE_IDS.includes(player.role?.id)) {
    return player.role.id;
  }
  if (
    ["drunk", "marionette"].includes(player?.role?.id) &&
    TB_INTRO_ROLE_IDS.includes(player.gainedRole?.id)
  ) {
    return player.gainedRole.id;
  }
  return "";
};

export const resolveSavedTbIntroConfig = (
  savedConfig,
  { players = [], actorIndex = -1, roleId = "" },
) => {
  if (!savedConfig || savedConfig.roleId !== roleId) return null;
  if (savedConfig.zeroOutsiders && roleId === "librarian") {
    return {
      roleId,
      playerIndexes: [],
      characterId: "",
      zeroOutsiders: true,
      valid: true,
    };
  }
  const resolvedIndexes = [];
  const rawKeys = Array.isArray(savedConfig.playerKeys)
    ? savedConfig.playerKeys
    : [];
  const rawIndexes = Array.isArray(savedConfig.playerIndexes)
    ? savedConfig.playerIndexes
    : [];
  if (rawKeys.length) {
    rawKeys.forEach((key, pos) => {
      let idx = findPlayerIndexByKey(players, key);
      if (idx < 0 && Number.isInteger(rawIndexes[pos])) {
        idx = rawIndexes[pos];
      }
      if (
        idx >= 0 &&
        idx < players.length &&
        idx !== actorIndex &&
        !resolvedIndexes.includes(idx)
      ) {
        resolvedIndexes.push(idx);
      }
    });
  } else {
    rawIndexes.forEach((idx) => {
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < players.length &&
        idx !== actorIndex &&
        !resolvedIndexes.includes(idx)
      ) {
        resolvedIndexes.push(idx);
      }
    });
  }
  const characterId = savedConfig.characterId || "";
  return {
    roleId,
    playerIndexes: resolvedIndexes.slice(0, roleId === "noble" ? 3 : 2),
    characterId,
    zeroOutsiders: false,
    valid:
      roleId === "noble"
        ? resolvedIndexes.length === 3
        : resolvedIndexes.length === 2 && Boolean(characterId),
  };
};
