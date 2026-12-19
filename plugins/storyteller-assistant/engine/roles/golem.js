import {
  formatPlayerLabel,
  getPlayerRealTeam,
  isPlayerAbilityActive,
} from "../rules";
import { hasRoleReminder } from "../grimoire";

export const hasGolemUsedNomination = (
  player,
  roles = null,
  roleState = null,
) => {
  if (!player || player.role?.id !== "golem") return false;
  if (roleState?.used) return true;
  const golemRole = roles?.get?.("golem") || player.role;
  const reminderName = golemRole?.reminders?.[0] || "无法提名";
  return hasRoleReminder(player, "golem", reminderName);
};

export const evaluateGolemNomination = ({
  nominator,
  nominatorIndex,
  nominee,
  nomineeIndex,
  roles = null,
  roleState = null,
}) => {
  if (!nominator || nominator.role?.id !== "golem") {
    return { isGolem: false, blocked: false, killsNominee: false };
  }
  if (hasGolemUsedNomination(nominator, roles, roleState)) {
    return {
      isGolem: true,
      blocked: true,
      killsNominee: false,
      reason: `${formatPlayerLabel(
        nominator,
        nominatorIndex,
      )}（魔像）本局已发起过提名，无法再次提名`,
    };
  }
  const active = isPlayerAbilityActive(nominator, roles);
  const nomineeIsDemon = getPlayerRealTeam(nominee, roles) === "demon";
  const killsNominee = Boolean(active && !nomineeIsDemon && !nominee?.isDead);
  return {
    isGolem: true,
    blocked: false,
    abilityActive: active,
    nomineeIsDemon,
    killsNominee,
    endsNomination: killsNominee,
    reason: !active
      ? `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}（魔像）当前醉酒或中毒，未触发击杀`
      : nomineeIsDemon
      ? `${formatPlayerLabel(nominee, nomineeIndex)}是恶魔，魔像能力未将其杀死`
      : `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}（魔像）提名非恶魔，${formatPlayerLabel(
          nominee,
          nomineeIndex,
        )}立即死亡`,
  };
};

export default {
  id: "golem",
  oncePerGame: true,
  usedReminderIndex: 0,
  reminders: {
    0: {
      lifecycle: "usage",
      effect: "abilityUsed",
    },
  },
};
