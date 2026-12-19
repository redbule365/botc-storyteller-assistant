import { formatPlayerLabel } from "../rules";

export default {
  id: "noble",
  information: true,
  action: { players: 3, reminderIndex: 0, uniqueReminder: true },
  reminders: { 0: { lifecycle: "permanent", effect: "seen" } },
  onUse({ players, selectedPlayerIndexes = [] }) {
    if (selectedPlayerIndexes.length !== 3) return {};
    const labels = selectedPlayerIndexes.map((i) =>
      formatPlayerLabel(players, i),
    );
    return { eventText: `贵族得知${labels.join("、")}中恰有一名邪恶玩家` };
  },
};
