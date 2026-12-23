import { isPlayerAbilityActive, isPlayerActuallyAlive } from "../rules/players";

export default {
  id: "zealot",
  phase: "day",
  requiredVoter(players, roles) {
    if (players.filter((p) => isPlayerActuallyAlive(p, roles)).length < 5)
      return -1;
    return players.findIndex(
      (p) =>
        p.role?.id === "zealot" && !p.isDead && isPlayerAbilityActive(p, roles),
    );
  },
};
