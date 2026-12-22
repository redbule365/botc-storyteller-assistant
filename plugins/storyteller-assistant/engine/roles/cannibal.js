import { findReminderHolderIndex } from "../grimoire";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  isPlayerAbilityActive,
  isPlayerPoisoned,
  isPlayerTheDrunk,
} from "../rules";

export const hasCannibalAbility = (player) =>
  Boolean(
    player &&
      (player.role?.id === "cannibal" || player.gainedRole?.id === "cannibal"),
  );

export const getCannibalExecutedIndex = (players = [], roles = null) => {
  const role =
    (roles && typeof roles.get === "function" && roles.get("cannibal")) ||
    players.find((player) => player.role?.id === "cannibal")?.role ||
    players.find((player) => player.gainedRole?.id === "cannibal")?.gainedRole;
  const reminderName = role?.reminders?.[1] || "";
  return findReminderHolderIndex(players, {
    roleId: "cannibal",
    reminderName,
  });
};

export const resolveCannibalDerivedRole = ({
  player,
  players = [],
  roles = null,
}) => {
  if (!player || player.isDead || !hasCannibalAbility(player)) return null;
  if (
    !isPlayerAbilityActive(player, roles) ||
    isPlayerPoisoned(player, roles)
  ) {
    return null;
  }
  const executedIndex = getCannibalExecutedIndex(players, roles);
  if (executedIndex < 0) return null;
  const executee = players[executedIndex];
  if (!executee || getPlayerAlignment(executee) !== "good") return null;
  if (isPlayerTheDrunk(executee, roles)) {
    return (
      (roles && typeof roles.get === "function" && roles.get("drunk")) ||
      executee.role ||
      null
    );
  }
  return (
    (executee.role?.id &&
      roles &&
      typeof roles.get === "function" &&
      roles.get(executee.role.id)) ||
    executee.role ||
    null
  );
};

export const evaluateCannibalExecution = ({
  executee,
  executeeIndex = -1,
  roles = null,
}) => {
  if (!executee) {
    return {
      poisoned: false,
      gainedRole: null,
      reason: "无效的处决目标",
    };
  }
  const alignment = getPlayerAlignment(executee);
  const label = formatPlayerLabel(executee, executeeIndex);
  if (alignment === "evil") {
    return {
      poisoned: true,
      gainedRole: null,
      reason: `${label} 为邪恶阵营，食人族中毒（直到下个善良玩家死于处决）`,
    };
  }
  if (isPlayerTheDrunk(executee, roles)) {
    const drunkRole =
      roles && typeof roles.get === "function" ? roles.get("drunk") : null;
    return {
      poisoned: false,
      gainedRole: drunkRole || executee.role || null,
      isDrunkExecutee: true,
      reason: `${label} 真实身份为酒鬼，食人族获得酒鬼能力（可按假镇民能力误导）`,
    };
  }
  const gainedRole =
    (executee.role?.id &&
      roles &&
      typeof roles.get === "function" &&
      roles.get(executee.role.id)) ||
    executee.role ||
    null;
  return {
    poisoned: false,
    gainedRole,
    reason: `${label}（${
      gainedRole?.name || "未知"
    }）死于处决，食人族获得其能力`,
  };
};

export default {
  id: "cannibal",
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "poisoned",
      sourceBound: true,
    },
    1: {
      lifecycle: "continuous",
      effect: "cannibalExecuted",
    },
  },
  resolveNightRole({ baseRole, player, roles, players = [] }) {
    if (player?.role?.id === "cannibal" && player?.gainedRole?.id) {
      return roles.get(player.gainedRole.id) || player.gainedRole;
    }
    const derived = resolveCannibalDerivedRole({ player, players, roles });
    if (derived && (derived.firstNight || derived.otherNight)) {
      return derived;
    }
    return baseRole;
  },
};
