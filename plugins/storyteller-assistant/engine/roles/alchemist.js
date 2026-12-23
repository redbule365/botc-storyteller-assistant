export const absentMinions = (players, roles) =>
  [...roles.values()].filter(
    (role) => role.team === "minion" && !players.some((p) => p.role?.id === role.id),
  );

export default {
  id: "alchemist",
  action: { characters: 1, characterTeams: ["minion"] },
  onUse({ players, roles, step, characterId }) {
    const role = absentMinions(players, roles).find((r) => r.id === characterId);
    if (!role) return {};
    return { abilityProjections: [{ playerIndex: step.actorIndexes[0], role }] };
  },
};
