import { isPlayerSoberAndHealthy } from "../rules/players";

export default {
  id: "heretic",
  worksWhenDead: true,
  adjustVictory(winner, players, roles) {
    if (!winner || !players.some(
      (p) => p.role?.id === "heretic" && isPlayerSoberAndHealthy(p, roles),
    )) return winner;
    return {
      ...winner,
      team: winner.team === "good" ? "evil" : "good",
      reason: [winner.reason, "异端分子对调胜负"].filter(Boolean).join("，"),
    };
  },
};
