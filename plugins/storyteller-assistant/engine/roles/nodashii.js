import { getPlayerRealTeam } from "../rules";

export const getNoDashiiPoisonTargets = (players, demonIndex, roles) => {
  if (demonIndex < 0 || players.length < 2) return [];
  const targets = [];
  for (const direction of [-1, 1]) {
    for (let distance = 1; distance < players.length; distance += 1) {
      const index =
        (demonIndex + direction * distance + players.length) % players.length;
      if (getPlayerRealTeam(players[index], roles) === "townsfolk") {
        targets.push(index);
        break;
      }
    }
  }
  return [...new Set(targets)];
};

export default {
  id: "nodashii",
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: {
      lifecycle: "continuous",
      effect: "poisoned",
      sourceBound: true,
    },
  },
};
