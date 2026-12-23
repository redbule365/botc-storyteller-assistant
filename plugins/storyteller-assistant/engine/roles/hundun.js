import { getImpTargetProtectionReason } from "./imp";

export default {
  id: "hundun",
  action: { players: 1, reminderIndex: 0 },
  reminders: { 0: { lifecycle: "event", effect: "killedByDemon" } },
  onUse({ players, roles, selectedPlayerIndexes }) {
    const target = players[selectedPlayerIndexes[0]];
    if (!target || getImpTargetProtectionReason(target, roles))
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        eventText: "混沌的击杀被保护阻止",
      };
    return {};
  },
};
