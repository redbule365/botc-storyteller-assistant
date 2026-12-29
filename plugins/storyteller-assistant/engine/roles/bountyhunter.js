import {
  canConvertToEvil,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  getInformationPolicy,
  hasFalseGoodRole,
  playerHasEffect,
} from "../rules";

export const knownIndex = (players, roles) =>
  players.findIndex((p) => playerHasEffect(p, "bountyKnown", roles));

export const findBountyHunterSeat = (players = [], roles) =>
  players.findIndex((p) => getPlayerRealRoleId(p, roles) === "bountyhunter");

export function findBountyHunterSetupSeat(players = [], roles) {
  const realIdx = findBountyHunterSeat(players, roles);
  if (realIdx >= 0) return { seatIndex: realIdx, isDrunkDisguise: false };
  const drunkIdx = players.findIndex(
    (p) =>
      (p.role?.id === "bountyhunter" && hasFalseGoodRole(p, roles)) ||
      (["drunk", "marionette"].includes(p?.role?.id) &&
        p.gainedRole?.id === "bountyhunter"),
  );
  if (drunkIdx >= 0) return { seatIndex: drunkIdx, isDrunkDisguise: true };
  return { seatIndex: -1, isDrunkDisguise: false };
}

export function getBountyKnownCandidateIndexes({ players = [], roles } = {}) {
  const { seatIndex, isDrunkDisguise } = findBountyHunterSetupSeat(
    players,
    roles,
  );
  if (seatIndex < 0) return [];
  if (isDrunkDisguise) {
    return players.flatMap((p, i) => (p && !p.isDead ? [i] : []));
  }
  return bountyCandidates(players, roles, players[seatIndex]);
}

export const findBountyEvilIndex = (players = [], roles) =>
  players.findIndex(
    (p) =>
      getPlayerRealTeam(p, roles) === "townsfolk" &&
      (playerHasEffect(p, "bountyEvil", roles) ||
        p.reminders?.some(
          (r) =>
            r.role === "evil" ||
            (r.role === "bountyhunter" && ["Evil", "邪恶"].includes(r.name)),
        )),
  );

export function getBountyEvilCandidateIndexes({
  players = [],
  roles,
  fabled = [],
} = {}) {
  const bountyHunterIdx = findBountyHunterSeat(players, roles);
  if (bountyHunterIdx < 0) return [];
  const currentIdx = findBountyEvilIndex(players, roles);
  if (currentIdx < 0) {
    const initialEvilCount = players.filter((p) =>
      ["minion", "demon"].includes(getPlayerRealTeam(p, roles)),
    ).length;
    if (!canConvertToEvil({ players, fabled, initialEvilCount }).allowed) {
      return [];
    }
  }
  return players.flatMap((p, i) =>
    i !== bountyHunterIdx &&
    getPlayerRealTeam(p, roles) === "townsfolk" &&
    (getPlayerAlignment(p, roles) === "good" || i === currentIdx)
      ? [i]
      : [],
  );
}

export function bountyCandidates(players, roles, actor) {
  const policy = getInformationPolicy({ actor, players, roles });
  return players.flatMap((p, i) => {
    const evil = getPlayerAlignment(p, roles) === "evil";
    return !p.isDead && (policy === "arbitrary" || evil === (policy === "true"))
      ? [i]
      : [];
  });
}

export default {
  id: "bountyhunter",
  reminders: {
    0: { lifecycle: "continuous", effect: "bountyKnown" },
    1: { lifecycle: "identity", effect: "bountyEvil" },
  },
  action: {
    players: 1,
    reminderIndex: 0,
    uniqueReminder: true,
    learnAlignment: "evil",
  },
  shouldWake({ players, roles, phase }) {
    const known = players[knownIndex(players, roles)];
    return phase === "firstNight" || !known || known.isDead;
  },
};
