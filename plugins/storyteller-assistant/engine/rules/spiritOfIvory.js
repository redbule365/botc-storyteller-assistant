import { getPlayerAlignment } from "./players";

export const hasSpiritOfIvory = (fabled = []) =>
  fabled.some((role) => role.id === "spiritofivory");

export const getInitialEvilCount = (playerCount = 0) => {
  if (playerCount <= 0) return 0;
  if (playerCount < 10) return 2;
  return playerCount < 13 ? 3 : 4;
};

const isNonTraveler = (player) => player.role?.team !== "traveler";

export const countEvilPlayers = (players = []) =>
  players.filter(
    (player) => isNonTraveler(player) && getPlayerAlignment(player) === "evil",
  ).length;

export const canConvertToEvil = ({
  players = [],
  fabled = [],
  initialEvilCount = null,
} = {}) => {
  if (!hasSpiritOfIvory(fabled)) return { allowed: true, reason: "" };
  const base =
    initialEvilCount ??
    getInitialEvilCount(players.filter(isNonTraveler).length);
  if (countEvilPlayers(players) >= base + 1) {
    return {
      allowed: false,
      reason: "圣洁之魂在场：邪恶玩家总数已达上限（最多比初始设置多 1 名）",
    };
  }
  return { allowed: true, reason: "" };
};
