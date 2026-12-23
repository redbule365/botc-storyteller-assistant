import { getPlayerRealTeam } from "../rules/players";

export function teaGuests(players, roles) {
  return players.flatMap((player, index) => {
    const team = getPlayerRealTeam(player, roles);
    return ["minion", "demon"].includes(team) ? [{ index, team }] : [];
  });
}
export default {
  id: "hatter",
  deathTrigger: "death",
  worksWhenDead: true,
  reminders: { 0: { lifecycle: "event", effect: "teaParty" } },
  shouldWake: ({ player }) => player.reminders.some((m) => m.role === "hatter"),
  action: { players: 0 },
  onUse({ players, roles, characterSlots = {} }) {
    const roleChanges = [];
    const taken = new Set();
    for (const { index, team } of teaGuests(players, roles)) {
      const id = characterSlots[index];
      if (!id) continue;
      const role = roles.get(id);
      if (
        role?.team !== team ||
        taken.has(id) ||
        players.some((p) => p.role.id === id)
      )
        return {};
      taken.add(id);
      roleChanges.push({ playerIndex: index, role });
    }
    return { roleChanges, clearStorytellerKeyPrefix: "hatter-tea-" };
  },
};
