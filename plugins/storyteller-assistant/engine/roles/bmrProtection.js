import {
  formatPlayerLabel,
  getPlayerAlignment,
  getLleechHostIndex,
  isPlayerAbilityActive,
  isPlayerActuallyAlive,
  isPlayerProtectedByInnkeeper,
  isPlayerProtectedByMonk,
  isPlayerProtectedByTeaLady,
  isPlayerSurvivesExecution,
  isRoleAbilityActive,
  isZombuulFakeDead,
  playerHasEffect,
} from "../rules";
import { pixieHasAbility } from "./pixie";
import { hasRoleReminder } from "../grimoire";
import { findAliveNeighbors } from "./tbInfo";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const isLleechProtected = (target, players, roles) => {
  if (target?.role?.id !== "lleech" || !isPlayerAbilityActive(target, roles))
    return false;
  const host = players[getLleechHostIndex(players, roles)];
  return Boolean(host && !host.isDead);
};

export const daoshiProtects = (roleStates, night) =>
  night != null &&
  Object.values(roleStates).some((runtime) => runtime.daoshiNight === night);

export const hasFoolUsedAbility = (
  player,
  playerIndex,
  roles,
  roleStates = {},
) => {
  if (!player) return true;
  const foolRole = roles?.get?.("fool");
  const usedName = foolRole?.reminders?.[0] || "失去能力";
  const key = getPlayerKey(player, playerIndex);
  return Boolean(
    hasRoleReminder(player, "fool", usedName) ||
      playerHasEffect(player, "abilityUsed", roles) ||
      (roleStates?.[key]?.used && roleStates?.[key]?.roleId === "fool"),
  );
};

export const isFoolProtectionReady = (
  player,
  playerIndex,
  roles,
  roleStates = {},
) =>
  Boolean(
    player &&
      player.role?.id === "fool" &&
      !player.isDead &&
      isPlayerAbilityActive(player, roles) &&
      !hasFoolUsedAbility(player, playerIndex, roles, roleStates),
  );

export const isZombuulFirstDeathReady = (
  player,
  playerIndex,
  roles,
  roleStates = {},
) => {
  if (!player || player.role?.id !== "zombuul") return false;
  if (player.isDead) return false;
  if (!isPlayerAbilityActive(player, roles)) return false;
  const key = getPlayerKey(player, playerIndex);
  return !roleStates?.[key]?.zombuulUsedFakeLife;
};

/**
 * Evaluate whether a night kill on `target` succeeds, is prevented, triggers Fool,
 * or triggers Zombuul first fake death.
 */
export const evaluateNightKillProtection = ({
  target,
  targetIndex,
  roles,
  roleStates = {},
  players = [],
  night,
  isDemonKill = false,
  bypassProtection = false,
}) => {
  if (!target) {
    return {
      dies: false,
      outcome: "none",
      reason: "",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  const protectedByDao = daoshiProtects(roleStates, night);
  if (protectedByDao || isLleechProtected(target, players, roles)) {
    return {
      dies: false,
      outcome: "protected",
      reason: protectedByDao ? "道士保护" : "痢蛭宿主存活",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  // Already fake-dead Zombuul being killed again (e.g. Assassin/Gossip/Gambler/etc.)
  if (isZombuulFakeDead(target, roles)) {
    if (!bypassProtection) {
      if (isPlayerProtectedByInnkeeper(target, roles)) {
        return {
          dies: false,
          outcome: "protected",
          reason: "旅店老板保护（当晚不会死亡）",
          consumesFool: false,
          triggersZombuulFakeDeath: false,
          killsFakeDeadZombuul: false,
        };
      }
      if (isPlayerProtectedByTeaLady(target, roles)) {
        return {
          dies: false,
          outcome: "protected",
          reason: "茶艺师保护（不会死亡）",
          consumesFool: false,
          triggersZombuulFakeDeath: false,
          killsFakeDeadZombuul: false,
        };
      }
    }
    return {
      dies: true,
      outcome: "zombuulTrueDeath",
      reason: "假死僵怖再次被杀，真正死亡",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: true,
    };
  }

  if (target.isDead) {
    return {
      dies: false,
      outcome: "alreadyDead",
      reason: "目标已死亡",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if (bypassProtection) {
    return {
      dies: true,
      outcome: "kill",
      reason: "无视所有保护直接死亡",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if (isDemonKill) {
    if (isPlayerProtectedByMonk(target, roles)) {
      return {
        dies: false,
        outcome: "protected",
        reason: "僧侣保护免疫恶魔杀害",
        consumesFool: false,
        triggersZombuulFakeDeath: false,
        killsFakeDeadZombuul: false,
      };
    }
    if (target.role?.id === "soldier" && isPlayerAbilityActive(target, roles)) {
      return {
        dies: false,
        outcome: "protected",
        reason: "士兵免疫恶魔杀害",
        consumesFool: false,
        triggersZombuulFakeDeath: false,
        killsFakeDeadZombuul: false,
      };
    }
  }

  if (isPlayerProtectedByInnkeeper(target, roles)) {
    return {
      dies: false,
      outcome: "protected",
      reason: "旅店老板保护（当晚不会死亡）",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if (isPlayerProtectedByTeaLady(target, roles)) {
    return {
      dies: false,
      outcome: "protected",
      reason: "茶艺师保护（不会死亡）",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if ((target.role?.id === "sailor" || pixieHasAbility(target, "sailor")) && isPlayerAbilityActive(target, roles)) {
    return {
      dies: false,
      outcome: "protected",
      reason: "水手清醒健康，不会死亡",
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if (isFoolProtectionReady(target, targetIndex, roles, roleStates)) {
    return {
      dies: false,
      outcome: "foolSaved",
      reason: "弄臣首次将要死亡，免于死亡并失去能力",
      consumesFool: true,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
    };
  }

  if (isZombuulFirstDeathReady(target, targetIndex, roles, roleStates)) {
    return {
      dies: false,
      outcome: "zombuulFakeDeath",
      reason: "僵怖首次死亡，进入假死状态（挂寿衣但仍存活）",
      consumesFool: false,
      triggersZombuulFakeDeath: true,
      killsFakeDeadZombuul: false,
    };
  }

  return {
    dies: true,
    outcome: "kill",
    reason: "",
    consumesFool: false,
    triggersZombuulFakeDeath: false,
    killsFakeDeadZombuul: false,
  };
};

export const resolveNightDeaths = (ctx, indexes, reminderIndex = 0) => {
  const { players, roles, roleStates, step, night } = ctx;
  const role = roles.get(step.roleId);
  const deaths = [],
    reminders = [],
    foolUsedIndexes = [];
  for (const targetIndex of indexes) {
    const target = players[targetIndex];
    const result = evaluateNightKillProtection({
      target,
      targetIndex,
      players,
      roles,
      roleStates,
      night,
      isDemonKill: role.team === "demon",
    });
    if (result.consumesFool) foolUsedIndexes.push(targetIndex);
    if (!result.dies) continue;
    deaths.push(targetIndex);
    reminders.push({
      playerIndex: targetIndex,
      reminder: {
        role: role.id,
        imageAlt: role.id,
        name: role.reminders[reminderIndex],
        lifecycle: "event",
        effect: role.team === "demon" ? "killedByDemon" : "nightDeath",
        storytellerNight: night,
        storytellerKey: step.id + "-dead-" + targetIndex,
      },
    });
  }
  return {
    deaths,
    reminders,
    foolUsedIndexes,
    suppressDemonKill: true,
    eventText:
      role.name +
      (deaths.length
        ? "：" + deaths.map((i) => i + 1 + "号死亡").join("、")
        : "：无人死亡"),
  };
};

/**
 * Evaluate BMR daytime execution survival & Zombuul fake death.
 */
export const evaluateExecutionSurvival = ({
  target,
  targetIndex,
  players = [],
  roles,
  roleStates = {},
  pacifistSaves = false,
}) => {
  if (!target) {
    return {
      survives: false,
      reasons: [],
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
      pacifistEligible: false,
    };
  }

  // Second execution on a fake-dead Zombuul truly kills them (unless DA/Tea Lady protects!)
  const fakeDeadZombuul = isZombuulFakeDead(target, roles);

  const reasons = [];
  if (isLleechProtected(target, players, roles)) reasons.push("痢蛭宿主存活");
  if (isPlayerSurvivesExecution(target, roles)) {
    reasons.push("魔鬼代言人「处决不死」生效");
  }
  if (
    !target.isDead &&
    (target.role?.id === "sailor" || pixieHasAbility(target, "sailor")) &&
    isPlayerAbilityActive(target, roles)
  ) {
    reasons.push("水手清醒健康，不会死亡");
  }
  if (isPlayerProtectedByTeaLady(target, roles)) {
    reasons.push("茶艺师保护生效，不会死亡");
  }

  const pacifistEligible = Boolean(
    !target.isDead &&
      getPlayerAlignment(target) === "good" &&
      isRoleAbilityActive(players, "pacifist", roles),
  );
  if (pacifistEligible && pacifistSaves) {
    reasons.push("和平主义者能力生效，善良玩家免于处决死亡");
  }

  if (reasons.length > 0) {
    return {
      survives: true,
      reasons,
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
      pacifistEligible,
    };
  }

  if (isFoolProtectionReady(target, targetIndex, roles, roleStates)) {
    return {
      survives: true,
      reasons: ["弄臣首次将要死亡，免于死亡并失去能力"],
      consumesFool: true,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: false,
      pacifistEligible,
    };
  }

  if (isZombuulFirstDeathReady(target, targetIndex, roles, roleStates)) {
    return {
      survives: false,
      reasons: ["僵怖首次死于处决，挂寿衣进入假死状态（仍存活）"],
      consumesFool: false,
      triggersZombuulFakeDeath: true,
      killsFakeDeadZombuul: false,
      pacifistEligible,
    };
  }

  if (fakeDeadZombuul) {
    return {
      survives: false,
      reasons: ["假死僵怖再次被处决，真正死亡"],
      consumesFool: false,
      triggersZombuulFakeDeath: false,
      killsFakeDeadZombuul: true,
      pacifistEligible,
    };
  }

  return {
    survives: false,
    reasons: [],
    consumesFool: false,
    triggersZombuulFakeDeath: false,
    killsFakeDeadZombuul: false,
    pacifistEligible,
  };
};

/**
 * Tea Lady: if BOTH alive (non-dead) neighbors are good, both cannot die.
 */
export const getTeaLadyProtectedTargets = (players = [], roles) => {
  const targets = [];
  const seen = new Set();
  players.forEach((player, index) => {
    if (
      (player.role?.id !== "tealady" && !pixieHasAbility(player, "tealady")) ||
      !isPlayerAbilityActive(player, roles)
    ) {
      return;
    }
    const neighbors = findAliveNeighbors(players, index);
    if (neighbors.length < 2) return;
    const bothGood = neighbors.every(
      (neighborIdx) => getPlayerAlignment(players[neighborIdx]) === "good",
    );
    if (!bothGood) return;
    const teaLadyKey = getPlayerKey(player, index);
    neighbors.forEach((neighborIdx) => {
      const dedupeKey = `${neighborIdx}:${teaLadyKey}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      targets.push({
        playerIndex: neighborIdx,
        teaLadyIndex: index,
        storytellerKey: `tealady-protected-${teaLadyKey}-${neighborIdx}`,
      });
    });
  });
  return targets;
};

/**
 * Roles whose night step is NOT a player choosing target(s) with their own ability,
 * and therefore NEVER trigger Goon.
 */
const NON_GOON_TRIGGERING_ROLES = new Set([
  "lunatic",
  "gossip",
  "tinker",
  "moonchild",
  "grandmother",
  "courtier",
  "barber",
  "sage",
  "washerwoman",
  "librarian",
  "investigator",
  "balloonist",
  "widow",
  "amnesiac",
  "teensyville-info",
  "minion-info",
  "demon-info",
  "eviltwin",
]);

export const canRoleTriggerGoon = (roleId = "") =>
  Boolean(roleId && !NON_GOON_TRIGGERING_ROLES.has(roleId));

export const hasGoonTriggeredTonight = (players = [], night = 0) =>
  players.some((player) =>
    (player.reminders || []).some(
      (reminder) =>
        reminder.role === "goon" &&
        reminder.effect === "drunk" &&
        reminder.storytellerNight === night,
    ),
  );

export const findActiveGoonTrigger = ({
  players = [],
  roles,
  step,
  selectedPlayerIndexes = [],
  night = 0,
}) => {
  if (!step || !step.abilityActive) return null;
  if (!canRoleTriggerGoon(step.roleId)) return null;
  if (!Array.isArray(selectedPlayerIndexes) || !selectedPlayerIndexes.length) {
    return null;
  }
  if (hasGoonTriggeredTonight(players, night)) return null;

  const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
  if (actorIndex < 0 || !players[actorIndex]) return null;

  const goonIndex = selectedPlayerIndexes.find((idx) => {
    if (idx === actorIndex) return false;
    const candidate = players[idx];
    return Boolean(
      candidate &&
        candidate.role?.id === "goon" &&
        isPlayerAbilityActive(candidate, roles),
    );
  });

  if (goonIndex === undefined || goonIndex < 0) return null;
  const actor = players[actorIndex];
  const actorAlignment = getPlayerAlignment(actor);
  if (!["good", "evil"].includes(actorAlignment)) return null;

  return {
    goonIndex,
    goonPlayer: players[goonIndex],
    actorIndex,
    actorPlayer: actor,
    newAlignment: actorAlignment,
    goonLabel: formatPlayerLabel(players, goonIndex),
    actorLabel: formatPlayerLabel(players, actorIndex),
  };
};

/**
 * Mastermind: check if executing and truly killing the last living Demon
 * should activate the Mastermind extra night + extra day.
 */
export const shouldActivateMastermind = ({
  players = [],
  roles,
  executedPlayer,
  trulyDiedFromExecution = false,
  mastermindAlreadyActive = false,
}) => {
  if (mastermindAlreadyActive || !trulyDiedFromExecution || !executedPlayer) {
    return false;
  }
  if (executedPlayer.role?.team !== "demon") return false;
  const remainingDemons = players.filter(
    (player) =>
      player.role?.team === "demon" && isPlayerActuallyAlive(player, roles),
  );
  if (remainingDemons.length > 0) return false;
  return isRoleAbilityActive(players, "mastermind", roles);
};

export const evaluateMastermindDayExecution = ({
  players = [],
  roles,
  executee,
  executeeIndex,
  mastermindState = null,
  currentDay = 0,
}) => {
  if (
    !mastermindState?.active ||
    !executee ||
    currentDay <= (mastermindState.triggerDay || 0)
  ) {
    return null;
  }
  if (!isRoleAbilityActive(players, "mastermind", roles)) {
    return null;
  }
  const alignment = getPlayerAlignment(executee);
  if (!["good", "evil"].includes(alignment)) return null;
  const winningTeam = alignment === "good" ? "evil" : "good";
  const label = formatPlayerLabel(executee, executeeIndex);
  return {
    roleId: "mastermind",
    team: winningTeam,
    condition: "mastermindDayExecution",
    reason:
      alignment === "good"
        ? `主谋日处决了善良玩家 ${label}，善良阵营落败`
        : `主谋日处决了邪恶玩家 ${label}，邪恶阵营落败`,
  };
};

export const tealadyBehavior = {
  id: "tealady",
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "tealadyProtected",
      sourceBound: true,
    },
  },
};

export const pacifistBehavior = {
  id: "pacifist",
};

export const foolBehavior = {
  id: "fool",
  oncePerGame: true,
  usedReminderIndex: 0,
  reminders: {
    0: { lifecycle: "usage", effect: "abilityUsed" },
  },
};

export const minstrelBehavior = {
  id: "minstrel",
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
};

export const goonBehavior = {
  id: "goon",
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: false,
      expires: "nextDusk",
    },
  },
};

export const mastermindBehavior = {
  id: "mastermind",
};
