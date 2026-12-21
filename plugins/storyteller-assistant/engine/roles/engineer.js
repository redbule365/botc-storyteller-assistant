import { formatPlayerLabel } from "../rules";

export default {
  id: "engineer",
  oncePerGame: true,
  consumesWhenInactive: true,
  usedReminderIndex: 0,
  reminders: { 0: { lifecycle: "usage", effect: "abilityUsed" } },
  action: { optional: true, engineerMode: true },
  onUse({
    players = [],
    roles,
    characterId = "",
    engineerCharacterIds = [],
    engineerTargetTeam = "",
  }) {
    const demon = characterId && roles?.get?.(characterId);
    const roleChanges = [];
    if (
      engineerTargetTeam === "demon" ||
      (!engineerCharacterIds.length && demon?.team === "demon")
    ) {
      if (demon?.team !== "demon") return {};
      let playerIndex = players.findIndex(
        (player) => player.role?.team === "demon" && !player.isDead,
      );
      if (playerIndex < 0) {
        playerIndex = players.findIndex(
          (player) => player.role?.team === "demon",
        );
      }
      if (playerIndex < 0) return {};
      roleChanges.push({ playerIndex, role: demon, preserveAlignment: true });
    } else if (engineerTargetTeam === "minion" || engineerCharacterIds.length) {
      if (new Set(engineerCharacterIds).size !== engineerCharacterIds.length)
        return {};
      for (const [playerIndex, player] of players.entries()) {
        if (player.role?.team !== "minion") continue;
        const role = roles?.get?.(engineerCharacterIds[roleChanges.length]);
        if (role?.team !== "minion") return {};
        roleChanges.push({ playerIndex, role, preserveAlignment: true });
      }
      if (roleChanges.length !== engineerCharacterIds.length) return {};
    }
    if (!roleChanges.length) return {};
    const changes = roleChanges.map(
      ({ playerIndex, role }) =>
        `${formatPlayerLabel(players, playerIndex)}变成了${role.name}`,
    );
    return { roleChanges, eventText: `工程师使${changes.join("，")}` };
  },
};
