import { resolveNightDeaths } from "./bmrProtection";

export default {
  id: "lleech",
  action: { players: 1 },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "continuous", effect: "poisoned", sourceBound: true },
  },
  getStepConfig({ phase }) {
    if (phase === "firstNight")
      return {
        action: {
          players: 1,
          aliveOnly: true,
          reminderIndex: 1,
          uniqueReminder: true,
        },
      };
  },
  onUse(ctx) {
    if (ctx.step.action.reminderIndex === 1) return { suppressDemonKill: true };
    return resolveNightDeaths(ctx, ctx.selectedPlayerIndexes);
  },
};
