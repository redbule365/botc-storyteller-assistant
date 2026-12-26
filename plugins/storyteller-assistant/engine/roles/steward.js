import { buildTbIntroReminders } from "./tbInfo";
import { formatPlayerLabel } from "../rules";

export default {
  id: "steward",
  information: true,
  action: {
    players: 1,
    excludeSelf: true,
    learnAlignment: "good",
    selectionMode: "tbIntro",
  },
  reminders: { 0: { lifecycle: "permanent", effect: "seen" } },
  onUse({ players, roles, step, selectedPlayerIndexes = [] }) {
    if (selectedPlayerIndexes.length !== 1) return {};
    const index = step?.sourcePlayerIndex ?? step?.actorIndexes?.[0] ?? 0;
    const key =
      players[index]?.storytellerId || players[index]?.id || String(index);
    const prefix = `tb-intro-${key}-`;
    return {
      suppressGenericReminder: true,
      clearStorytellerKeyPrefix: prefix,
      reminders: buildTbIntroReminders({
        roleId: "steward",
        roles,
        selectedPlayerIndexes,
        keyPrefix: prefix + "steward",
      }),
      eventText: `事务官得知善良玩家：${formatPlayerLabel(players, selectedPlayerIndexes[0])}`,
    };
  },
};
