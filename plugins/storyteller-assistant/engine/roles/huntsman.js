import { formatPlayerLabel } from "../rules";

export default {
  id: "huntsman",
  oncePerGame: true,
  consumesWhenInactive: true,
  usedReminderIndex: 0,
  reminders: { 0: { lifecycle: "usage", effect: "abilityUsed" } },
  action: {
    players: 1,
    aliveOnly: true,
    optional: true,
    confirmBeforeUse: true,
    characterOnHitRoleId: "damsel",
    characterTeam: "townsfolk",
    characterNotInPlay: true,
  },
  onUse({ players = [], roles, selectedPlayerIndexes = [], characterId = "" }) {
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    if (!target) return {};
    if (target.role?.id !== "damsel") {
      return { eventText: "巡山人未命中落难少女" };
    }
    const newRole = roles?.get?.(characterId);
    if (
      newRole?.team !== "townsfolk" ||
      players.some((player) => player.role?.id === characterId)
    ) {
      return { eventText: "巡山人选中落难少女，但未选择有效的替换镇民" };
    }
    return {
      roleChanges: [
        { playerIndex: targetIndex, role: newRole, preserveAlignment: true },
      ],
      eventText: `巡山人选中落难少女，${formatPlayerLabel(
        target,
        targetIndex,
      )}变成了${newRole.name}`,
    };
  },
};
