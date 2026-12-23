import { isPlayerAbilityActive } from "../rules/players";

export default {
  id: "boomdandy",
  triggers(player, roles) {
    return (player.role?.id === "boomdandy" || (["alchemist", "pixie"].includes(player?.role?.id) && player.gainedRole?.id === "boomdandy")) &&
      isPlayerAbilityActive(player, roles);
  },
  deaths(players, stage, selected, tie) {
    const alive = players.map((p, i) => p.isDead ? -1 : i).filter((i) => i >= 0);
    if (stage === "point" && tie) return [];
    if (selected.length !== (stage === "keep" ? 3 : 1) ||
        new Set(selected).size !== selected.length ||
        selected.some((i) => !alive.includes(i))) return null;
    return stage === "keep" ? alive.filter((i) => !selected.includes(i)) : selected;
  },
};
