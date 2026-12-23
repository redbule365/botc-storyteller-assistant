import { getPlayerAlignment, isPlayerAbilityActive } from "../rules/players";

export function awakeningTarget(step, indexes, players, roles) {
  if (step?.awakeningIndex >= 0) return step.awakeningIndex;
  if (
    !step?.abilityActive ||
    getPlayerAlignment(players[step.sourcePlayerIndex], roles) !== "evil"
  )
    return -1;
  return (
    indexes.find(
      (i) =>
        players[i]?.reminders.some((m) => m.role === "wudaozhe") &&
        isPlayerAbilityActive(players[i], roles),
    ) ?? -1
  );
}
export function awakeningRoles(players, roles) {
  return Array.from(roles.values()).filter(
    (role) =>
      role.team === "townsfolk" &&
      role.id !== "wudaozhe" &&
      !players.some((p) => p.role.id === role.id),
  );
}
export default {
  id: "wudaozhe",
  remindersGlobal: { 0: { lifecycle: "identity", effect: "wudaozhe" } },
  resolveNightRole: ({ baseRole }) => baseRole,
};
