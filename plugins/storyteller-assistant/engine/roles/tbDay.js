import {
  canRegisterAsEvil,
  canRegisterAsGood,
  getPlayerAlignment,
  getPlayerRealTeam,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  isPlayerTheMarionette,
  isPlayerTheDrunk,
} from "../rules";
import { getPlayerSourceRoleId, hasRoleReminder } from "../grimoire";

export const isAbilitySpentForSeat = ({
  player,
  playerIndex,
  roleId,
  roles,
  roleStates = {},
}) => {
  if (!player) return true;
  const key = player.storytellerId || player.id || String(playerIndex);
  const isGained = Boolean(
    player.role?.id !== roleId && player.gainedRole?.id === roleId,
  );
  if (isGained ? roleStates[key]?.gainedAbilityUsed : roleStates[key]?.used) {
    return true;
  }
  const role =
    (roles && typeof roles.get === "function" && roles.get(roleId)) ||
    player.role;
  const usedReminder = role?.reminders?.[0];
  if (usedReminder && hasRoleReminder(player, roleId, usedReminder)) {
    return true;
  }
  return false;
};

export const findAvailableVirginSeat = (
  players = [],
  roles = null,
  roleStates = {},
  nomineeIndex = null,
) => {
  const index = players.findIndex(
    (player, idx) =>
      (nomineeIndex === null || idx === nomineeIndex) &&
      (player.role?.id === "virgin" ||
        (getPlayerSourceRoleId(player, roles) === "bianlianshi" &&
          player.gainedRole?.id === "virgin")) &&
      !player.isDead &&
      !isAbilitySpentForSeat({
        player,
        playerIndex: idx,
        roleId: "virgin",
        roles,
        roleStates,
      }),
  );
  return index >= 0 ? { index, player: players[index] } : null;
};

export const isSlayerSeat = (player) =>
  player.role?.id === "slayer" ||
  (player.role?.id === "marionette" && player.gainedRole?.id === "slayer");

export const findAvailableSlayerSeat = (
  players = [],
  roles = null,
  roleStates = {},
) => {
  const index = players.findIndex(
    (player, idx) =>
      isSlayerSeat(player) &&
      !player.isDead &&
      !isAbilitySpentForSeat({
        player,
        playerIndex: idx,
        roleId: "slayer",
        roles,
        roleStates,
      }),
  );
  return index >= 0 ? { index, player: players[index] } : null;
};

export const evaluateVirginNomination = ({
  virgin,
  nominator,
  roles = null,
  registerSpyAsTownsfolk = false,
}) => {
  if (!virgin || !nominator) {
    return {
      triggersExecution: false,
      isSpyCandidate: false,
      reason: "无效的提名者或贞洁者",
    };
  }
  const virginActive = isPlayerAbilityActive(virgin, roles);
  if (!virginActive) {
    return {
      triggersExecution: false,
      isSpyCandidate: false,
      reason: isPlayerTheDrunk(virgin, roles)
        ? "贞洁者实为酒鬼，能力不生效"
        : "贞洁者处于中毒/醉酒状态，能力不生效",
    };
  }
  if (isPlayerTheDrunk(nominator, roles)) {
    return {
      triggersExecution: false,
      isSpyCandidate: false,
      reason: "提名者真实身份为酒鬼（外来者），不触发处决",
    };
  }
  if (canRegisterAsGood(nominator, roles)) {
    return {
      triggersExecution: Boolean(registerSpyAsTownsfolk),
      isSpyCandidate: true,
      reason: registerSpyAsTownsfolk
        ? "间谍被当作镇民，触发贞洁者处决"
        : "提名者为间谍（可由说书人决定是否当作镇民）",
    };
  }
  if (getPlayerRealTeam(nominator, roles) === "townsfolk") {
    return {
      triggersExecution: true,
      isSpyCandidate: false,
      reason: "提名者为镇民，立刻触发处决",
    };
  }
  return {
    triggersExecution: false,
    isSpyCandidate: false,
    reason: "提名者非镇民，不触发处决",
  };
};

export const evaluateSlayerShot = ({
  slayer,
  target,
  roles = null,
  registerRecluseAsDemon = false,
}) => {
  if (!slayer || !target) {
    return {
      killsTarget: false,
      isRecluseCandidate: false,
      reason: "无效的猎手或目标",
    };
  }
  const slayerActive = isPlayerAbilityActive(slayer, roles);
  if (!slayerActive) {
    return {
      killsTarget: false,
      isRecluseCandidate: false,
      reason: isPlayerTheMarionette(slayer, roles)
        ? "提线木偶，开枪无效"
        : isPlayerTheDrunk(slayer, roles)
        ? "猎手实为酒鬼，开枪无效"
        : "猎手处于中毒/醉酒状态，开枪无效",
    };
  }
  if (target.role?.team === "demon") {
    return {
      killsTarget: true,
      isRecluseCandidate: false,
      reason: "命中恶魔，目标立即死亡",
    };
  }
  if (canRegisterAsEvil(target, roles)) {
    return {
      killsTarget: Boolean(registerRecluseAsDemon),
      isRecluseCandidate: true,
      reason: registerRecluseAsDemon
        ? "陌客被当作恶魔，目标立即死亡"
        : "目标为陌客（可由说书人决定是否当作恶魔）",
    };
  }
  return {
    killsTarget: false,
    isRecluseCandidate: false,
    reason: "目标非恶魔，无事发生",
  };
};

export const checkSaintExecutionLoss = ({
  target,
  wasAlreadyDead = false,
  roles = null,
}) => {
  if (!target || wasAlreadyDead) return null;
  if (target.role?.id !== "saint") return null;
  if (!isPlayerSoberAndHealthy(target, roles)) return null;
  const alignment = getPlayerAlignment(target);
  return {
    roleId: "saint",
    team: alignment === "good" ? "evil" : "good",
    condition: "saintExecuted",
    reason: "圣徒死于处决，其所属阵营落败",
  };
};

export const checkMayorPeacefulDayWin = ({
  players = [],
  hasExecutionToday = false,
  roles = null,
}) => {
  if (hasExecutionToday) return null;
  const livingNonTravelers = players.filter(
    (player) => !player.isDead && player.role?.team !== "traveler",
  );
  if (livingNonTravelers.length !== 3) return null;
  const activeMayor = players.find(
    (player) =>
      player.role?.id === "mayor" && isPlayerAbilityActive(player, roles),
  );
  if (!activeMayor) return null;
  return {
    roleId: "mayor",
    team: getPlayerAlignment(activeMayor) === "evil" ? "evil" : "good",
    condition: "mayorThreeAliveNoExecution",
    reason: "仅剩三名玩家存活且今日无人被处决，镇长能力触发获胜",
  };
};

export const computeTbDayStatusBadges = ({
  players = [],
  roles = null,
  hasExecutionToday = false,
}) => {
  const badges = [];
  const livingNonTravelers = players.filter(
    (player) => !player.isDead && player.role?.team !== "traveler",
  );
  const livingCount = livingNonTravelers.length;

  const activeMayor = players.find(
    (player) =>
      player.role?.id === "mayor" && isPlayerAbilityActive(player, roles),
  );
  if (activeMayor && livingCount === 3 && !hasExecutionToday) {
    badges.push({
      id: "mayor-win",
      tone: "good",
      text: "3人存活无处决 → 镇长胜",
    });
  }

  const activeSaint = players.find(
    (player) =>
      player.role?.id === "saint" && isPlayerAbilityActive(player, roles),
  );
  if (activeSaint) {
    badges.push({
      id: "saint-risk",
      tone: "warning",
      text: "圣徒被处决即邪恶胜",
    });
  }

  const activeScarletWoman = players.find(
    (player) =>
      player.role?.id === "scarletwoman" &&
      isPlayerAbilityActive(player, roles),
  );
  if (activeScarletWoman && livingCount >= 5) {
    badges.push({
      id: "scarletwoman-ready",
      tone: "evil",
      text: `红唇女郎满足接班条件（${livingCount}人存活≥5）`,
    });
  }

  return badges;
};
