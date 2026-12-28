import heretic from "../roles/heretic";
import {
  getPlayerAlignment,
  isPlayerAbilityActive,
  isPlayerActuallyAlive,
  isPlayerDemon,
  isPlayerHoldingLilMonsta,
  isRoleAbilityActive,
} from "./players";
import { getEvilTwinPlayerIndex } from "../grimoire";

const GOOD = "good";
const EVIL = "evil";

const pickWinner = (candidates) => {
  const good = candidates.some((candidate) => candidate.team === GOOD);
  const evil = candidates.some((candidate) => candidate.team === EVIL);
  if (good) return candidates.find((candidate) => candidate.team === GOOD);
  if (evil) return candidates.find((candidate) => candidate.team === EVIL);
  return null;
};

const activeGoodWinBlocker = (players, roles) => {
  const evilTwinIndex = players.findIndex(
    (player) =>
      player.role?.id === "eviltwin" && isPlayerAbilityActive(player, roles),
  );
  if (evilTwinIndex < 0) return false;
  const goodTwinIndex = getEvilTwinPlayerIndex(players);
  if (goodTwinIndex < 0 || goodTwinIndex === evilTwinIndex) return false;
  const evilTwinAlignment = getPlayerAlignment(players[evilTwinIndex]);
  const goodTwinAlignment = getPlayerAlignment(players[goodTwinIndex]);
  if (
    !["good", "evil"].includes(evilTwinAlignment) ||
    !["good", "evil"].includes(goodTwinAlignment) ||
    evilTwinAlignment === goodTwinAlignment
  ) {
    return false;
  }
  return !players[evilTwinIndex].isDead && !players[goodTwinIndex].isDead;
};

const baseVictory = ({
  players = [],
  roles,
  specialCandidates = [],
  mastermindActive = false,
  lilMonstaInPlay = false,
  pendingLilMonstaKey = "",
}) => {
  if (!players.length) return null;

  const goodBlocked = activeGoodWinBlocker(players, roles);
  const unblockedSpecial = specialCandidates.filter(
    (candidate) => candidate.team !== GOOD || !goodBlocked,
  );
  const specialWinner = pickWinner(unblockedSpecial);
  if (specialWinner) return { ...specialWinner, priority: "special" };

  const livingNonTravelers = players.filter(
    (player) =>
      isPlayerActuallyAlive(player, roles) && player.role?.team !== "traveler",
  );
  const livingDemons = players.filter(
    (player) =>
      isPlayerActuallyAlive(player, roles) && isPlayerDemon(player, roles),
  );
  const mastermindHold =
    Boolean(mastermindActive) &&
    isRoleAbilityActive(players, "mastermind", roles);
  const atheistInPlay = players.some((player) => player.role?.id === "atheist");
  const normalCandidates = [];
  if (
    !livingDemons.length &&
    !pendingLilMonstaKey &&
    (!lilMonstaInPlay ||
      players.some((p) => isPlayerHoldingLilMonsta(p, roles))) &&
    !goodBlocked &&
    !mastermindHold &&
    !atheistInPlay
  ) {
    normalCandidates.push({
      team: GOOD,
      reason: "所有恶魔均已死亡",
    });
  }
  if (livingNonTravelers.length <= 2) {
    normalCandidates.push({
      team: EVIL,
      reason: "场上只剩两名非旅行者玩家存活",
    });
  }

  const normalWinner = pickWinner(normalCandidates);
  return normalWinner ? { ...normalWinner, priority: "normal" } : null;
};

export const evaluateVictory = (options) =>
  heretic.adjustVictory(baseVictory(options), options.players, options.roles);

export const makeRoleWinCandidate = ({
  roleId,
  player,
  condition,
  loses = false,
  reason,
}) => {
  const alignment = getPlayerAlignment(player);
  const team = loses ? (alignment === GOOD ? EVIL : GOOD) : alignment;
  return { roleId, condition, team, reason };
};
