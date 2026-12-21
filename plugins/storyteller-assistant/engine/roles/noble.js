import { buildTbIntroReminders } from "./tbInfo";
import {
  canRegisterAsEvil,
  canRegisterAsGood,
  formatPlayerLabel,
  getPlayerAlignment,
} from "../rules";

export const canShowNobleInfo = (targets, roles) =>
  targets.length === 3 &&
  targets.some(
    (player, i) =>
      (getPlayerAlignment(player) === "evil" ||
        canRegisterAsEvil(player, roles)) &&
      targets.every(
        (other, j) =>
          i === j ||
          getPlayerAlignment(other) === "good" ||
          canRegisterAsGood(other, roles),
      ),
  );

export default {
  id: "noble",
  information: true,
  action: { players: 3, excludeSelf: true, selectionMode: "tbIntro" },
  reminders: { 0: { lifecycle: "permanent", effect: "seen" } },
  onUse({ players, roles, step, selectedPlayerIndexes = [] }) {
    if (selectedPlayerIndexes.length !== 3) return {};
    const labels = selectedPlayerIndexes.map((i) =>
      formatPlayerLabel(players, i),
    );
    const index = step?.sourcePlayerIndex ?? step?.actorIndexes?.[0] ?? 0;
    const key =
      players[index]?.storytellerId || players[index]?.id || String(index);
    const prefix = `tb-intro-${key}-`;
    return {
      clearStorytellerKeyPrefix: prefix,
      reminders: buildTbIntroReminders({
        roleId: "noble",
        roles,
        selectedPlayerIndexes,
        keyPrefix: prefix + "noble",
      }),
      eventText: `贵族得知${labels.join("、")}中恰有一名邪恶玩家`,
    };
  },
};
