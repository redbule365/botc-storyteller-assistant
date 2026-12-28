import {
  getPlayerAlignment,
  getInformationPolicy,
  playerHasEffect,
} from "../rules";

export const knownIndex = (players, roles) =>
  players.findIndex((p) => playerHasEffect(p, "bountyKnown", roles));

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
