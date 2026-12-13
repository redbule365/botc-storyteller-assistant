import { findReminderHolderIndex } from "../grimoire";
import { getPlayerAlignment } from "../rules";

export const getWidowKnowsPlayerIndex = (players = [], roles = null) => {
  const role =
    (roles && typeof roles.get === "function" && roles.get("widow")) ||
    players.find((player) => player.role?.id === "widow")?.role;
  const reminderName = role?.remindersGlobal?.[0] || "被知晓";
  return findReminderHolderIndex(players, {
    roleId: "widow",
    reminderName,
  });
};

export const getWidowGoodCandidates = (players = []) =>
  players
    .map((player, playerIndex) => ({ player, playerIndex }))
    .filter(({ player }) => getPlayerAlignment(player) === "good");

export default {
  id: "widow",
  action: {
    players: 1,
    reminderIndex: 0,
    uniqueReminder: true,
  },
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "poisoned",
      sourceBound: true,
    },
  },
  remindersGlobal: {
    0: {
      lifecycle: "event",
      effect: "widowKnows",
    },
  },
};
