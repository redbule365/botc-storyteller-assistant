import { isPlayerDemon, getPlayerRealTeam } from "../rules/players";

export default {
  id: "alsaahir",
  phase: "day",
  matches(players, roles, demonIndex, minionIndexes) {
    return players.every((player, index) => {
      const team = getPlayerRealTeam(player, roles);
      return (
        isPlayerDemon(player, roles) === (index === demonIndex) &&
        (team === "minion") === minionIndexes.includes(index)
      );
    });
  },
};
