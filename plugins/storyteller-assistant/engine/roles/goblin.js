import { hasRoleReminder } from "../grimoire";
import { isPlayerAbilityActive } from "../rules";

export const hasGoblinClaimed = (player, roles = null) => {
  if (!player) return false;
  const goblinRole =
    (roles && typeof roles.get === "function" && roles.get("goblin")) ||
    player.role;
  const reminderName = goblinRole?.reminders?.[0] || "已公开声明";
  return (
    hasRoleReminder(player, "goblin", reminderName) ||
    hasRoleReminder(player, "goblin", "Claimed")
  );
};

export const evaluateGoblinExecution = ({ goblin, roles = null }) => {
  if (!goblin || goblin.role?.id !== "goblin") {
    return { wins: false, reason: "" };
  }
  if (!hasGoblinClaimed(goblin, roles)) {
    return {
      wins: false,
      reason: "哥布林未在被提名后公开宣称身份，不触发获胜",
    };
  }
  if (!isPlayerAbilityActive(goblin, roles)) {
    return {
      wins: false,
      reason: "哥布林处于中毒/醉酒或已死亡状态，能力未生效",
    };
  }
  return {
    wins: true,
    team: "evil",
    reason: "哥布林被提名后公开宣称身份并于当日被处决，邪恶阵营获胜",
  };
};

export default {
  id: "goblin",
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "goblinClaimed",
      expires: "nextDusk",
    },
  },
};
