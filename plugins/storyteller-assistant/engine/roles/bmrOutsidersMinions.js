import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  playerHasEffect,
} from "../rules";
import { evaluateNightKillProtection } from "./bmrProtection";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

/* =========================================================
   TINKER (修补匠)
   ========================================================= */

export const tinkerBehavior = {
  id: "tinker",
  playerWoke: false,
  action: {
    confirmBeforeUse: true,
    confirmPromptKey: "tinkerPrompt",
    confirmSkipLabel: "今晚存活",
    confirmUseLabel: "令修补匠死亡",
    confirmUseIcon: "skull",
    selectionMode: "tinker",
  },
  reminders: {
    0: { lifecycle: "event", effect: "tinkerDead" },
  },
  onUse({ players, roles, step, night, roleStates = {} }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const role = roles?.get?.("tinker");
    if (!source) return {};

    const protection = evaluateNightKillProtection({
      target: source,
      targetIndex: sourceIndex,
      roles,
      roleStates,
      players,
      night,
      isDemonKill: false,
    });
    if (!protection.dies) {
      return {
        suppressGenericReminder: true,
        foolUsedIndexes: protection.consumesFool ? [sourceIndex] : [],
        eventText: `说书人尝试令修补匠（${formatPlayerLabel(
          source,
          sourceIndex,
        )}）死亡，但因${protection.reason}未死亡`,
      };
    }

    const deadName = role?.reminders?.[0] || "死亡";
    return {
      suppressGenericReminder: true,
      deaths: [sourceIndex],
      reminders: [
        {
          playerIndex: sourceIndex,
          reminder: {
            role: "tinker",
            imageAlt: "tinker",
            name: deadName,
            lifecycle: "event",
            effect: "tinkerDead",
            storytellerNight: night,
            storytellerKey: `tinker-dead-${getPlayerKey(source, sourceIndex)}`,
          },
        },
      ],
      eventText: `修补匠（${formatPlayerLabel(
        source,
        sourceIndex,
      )}）于夜晚突然死亡`,
    };
  },
};

/* =========================================================
   MOONCHILD (月之子)
   ========================================================= */

export const findPendingMoonchildSeat = (players = [], roleStates = {}) => {
  const index = players.findIndex((player, idx) => {
    if (!player || !player.isDead) return false;
    if (
      player.role?.id !== "moonchild" &&
      !(
        player.role?.id === "bianlianshi" &&
        player.gainedRole?.id === "moonchild"
      )
    )
      return false;
    const key = getPlayerKey(player, idx);
    const runtime = roleStates?.[key] || {};
    return !runtime.moonchildChosen && !runtime.deathHandled;
  });
  return index >= 0 ? { index, player: players[index] } : null;
};

export const moonchildBehavior = {
  id: "moonchild",
  playerWoke: false,
  worksWhenDead: true,
  reminders: {
    0: { lifecycle: "event", effect: "moonchildDead" },
  },
  shouldWake({ phase, player, runtime }) {
    if (phase !== "otherNight") return false;
    if (!player || !player.isDead) return false;
    return Boolean(
      runtime?.moonchildChosen &&
        runtime?.moonchildTargetKey &&
        !runtime?.deathHandled,
    );
  },
  onUse({ players, roles, step, night, roleStates = {} }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const sourceKey = getPlayerKey(source, sourceIndex);
    const runtime = roleStates?.[sourceKey] || {};
    const targetKey = runtime.moonchildTargetKey || "";
    const targetIndex = players.findIndex(
      (p, idx) => getPlayerKey(p, idx) === targetKey,
    );
    const target = targetIndex >= 0 ? players[targetIndex] : null;
    const role = roles?.get?.("moonchild");

    const markHandled = [
      {
        playerKey: sourceKey,
        patch: { deathHandled: true, deathHandledRoleId: "moonchild" },
      },
    ];

    if (!target) {
      return { roleStateUpdates: markHandled };
    }

    const alignment = getPlayerAlignment(target);
    if (alignment !== "good") {
      return {
        roleStateUpdates: markHandled,
        eventText: `月之子白日选择了邪恶玩家 ${formatPlayerLabel(
          target,
          targetIndex,
        )}，今晚无人因此死亡`,
      };
    }

    const protection = evaluateNightKillProtection({
      target,
      targetIndex,
      roles,
      roleStates,
      players,
      night,
      isDemonKill: false,
    });
    if (protection.triggersZombuulFakeDeath) {
      return {
        roleStateUpdates: markHandled,
        zombuulFakeDeadIndexes: [targetIndex],
        eventText: `月之子选择了善良玩家 ${formatPlayerLabel(
          target,
          targetIndex,
        )}（进入假死状态）`,
      };
    }
    if (!protection.dies) {
      return {
        roleStateUpdates: markHandled,
        foolUsedIndexes: protection.consumesFool ? [targetIndex] : [],
        eventText: `月之子选择了善良玩家 ${formatPlayerLabel(
          target,
          targetIndex,
        )}，但因${protection.reason}未死亡`,
      };
    }

    const deadName = role?.reminders?.[0] || "死亡";
    return {
      roleStateUpdates: markHandled,
      deaths: [targetIndex],
      zombuulTrueDeadIndexes: protection.killsFakeDeadZombuul
        ? [targetIndex]
        : [],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "moonchild",
            imageAlt: "moonchild",
            name: deadName,
            lifecycle: "event",
            effect: "moonchildDead",
            storytellerNight: night,
            storytellerKey: `moonchild-dead-${targetKey}`,
          },
        },
      ],
      eventText: `月之子白日选择了善良玩家 ${formatPlayerLabel(
        target,
        targetIndex,
      )}，今晚其死亡`,
    };
  },
};

/* =========================================================
   GODFATHER (教父)
   ========================================================= */

export const getInPlayOutsiders = (players = [], roles) =>
  players
    .map((player, index) => ({
      player,
      playerIndex: index,
      realTeam: getPlayerRealTeam(player, roles),
      realRoleId: getPlayerRealRoleId(player, roles),
    }))
    .filter(({ realTeam }) => realTeam === "outsider")
    .map(({ player, playerIndex, realRoleId }) => ({
      playerIndex,
      roleId: realRoleId,
      role: roles?.get?.(realRoleId) || player.role,
      roleName:
        roles?.get?.(realRoleId)?.name || player.role?.name || realRoleId,
      label: formatPlayerLabel(player, playerIndex),
    }));

export const hasOutsiderDiedToday = (players = [], roles) =>
  players.some((player) => playerHasEffect(player, "outsiderDiedToday", roles));

export const godfatherBehavior = {
  id: "godfather",
  information: true,
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "outsiderDiedToday",
      expires: "nextDawn",
    },
    1: { lifecycle: "event", effect: "godfatherDead" },
  },
  getStepConfig({ phase }) {
    if (phase === "firstNight") {
      return { action: null };
    }
    return {
      action: {
        players: 1,
        selectionMode: "godfather",
      },
    };
  },
  shouldWake({ phase, players, roles }) {
    if (phase === "firstNight") return true;
    return hasOutsiderDiedToday(players, roles);
  },
  onUse({
    players,
    roles,
    night,
    selectedPlayerIndexes = [],
    roleStates = {},
  }) {
    if (night <= 1 || !selectedPlayerIndexes.length) return {};
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    const role = roles?.get?.("godfather");
    if (!target) return {};

    const protection = evaluateNightKillProtection({
      target,
      targetIndex,
      roles,
      roleStates,
      players,
      night,
      isDemonKill: false,
    });
    if (protection.triggersZombuulFakeDeath) {
      return {
        suppressGenericReminder: true,
        zombuulFakeDeadIndexes: [targetIndex],
        eventText: `教父选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )}（僵怖首次死亡，进入假死状态）`,
      };
    }
    if (!protection.dies) {
      return {
        suppressGenericReminder: true,
        foolUsedIndexes: protection.consumesFool ? [targetIndex] : [],
        eventText: `教父选择 ${formatPlayerLabel(target, targetIndex)}，但因${
          protection.reason
        }未死亡`,
      };
    }

    const deadName = role?.reminders?.[1] || "死亡";
    return {
      suppressGenericReminder: true,
      deaths: [targetIndex],
      zombuulTrueDeadIndexes: protection.killsFakeDeadZombuul
        ? [targetIndex]
        : [],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "godfather",
            imageAlt: "godfather",
            name: deadName,
            lifecycle: "event",
            effect: "godfatherDead",
            storytellerNight: night,
            storytellerKey: `godfather-dead-${getPlayerKey(
              target,
              targetIndex,
            )}-${night}`,
          },
        },
      ],
      eventText: `教父于外来者白日死亡后击杀 ${formatPlayerLabel(
        target,
        targetIndex,
      )}`,
    };
  },
};

/* =========================================================
   DEVIL'S ADVOCATE (魔鬼代言人)
   ========================================================= */

export const devilsadvocateBehavior = {
  id: "devilsadvocate",
  action: {
    players: 1,
    aliveOnly: true,
    excludeLastTarget: true,
    selectionMode: "devilsadvocate",
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "survivesExecution",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
  onUse({ players, roles, step, night, selectedPlayerIndexes = [] }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const role = roles?.get?.("devilsadvocate");
    const reminderName = role?.reminders?.[0] || "处决不死";
    if (!source || !target) return {};

    const sourceKey = getPlayerKey(source, sourceIndex);
    const targetKey = getPlayerKey(target, targetIndex);
    return {
      suppressGenericReminder: true,
      clearRoleReminders: [{ role: "devilsadvocate", name: reminderName }],
      roleStateUpdates: [
        {
          playerKey: sourceKey,
          patch: { lastTargetKey: targetKey, lastTargetNight: night },
        },
      ],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "devilsadvocate",
            imageAlt: "devilsadvocate",
            name: reminderName,
            lifecycle: "duration",
            effect: "survivesExecution",
            sourceBound: true,
            expires: "nextDusk",
            storytellerNight: night,
            storytellerKey: `devilsadvocate-survive-${sourceKey}`,
          },
        },
      ],
      eventText: `魔鬼代言人选择 ${formatPlayerLabel(
        target,
        targetIndex,
      )}（明日被处决不会死亡）`,
    };
  },
};

/* =========================================================
   ASSASSIN (刺客)
   ========================================================= */

export const assassinBehavior = {
  id: "assassin",
  oncePerGame: true,
  consumesWhenInactive: true,
  usedReminderIndex: 1,
  action: {
    confirmBeforeUse: true,
    players: 1,
    selectionMode: "assassin",
  },
  reminders: {
    0: { lifecycle: "event", effect: "assassinDead" },
    1: { lifecycle: "usage", effect: "abilityUsed" },
  },
  onUse({
    players,
    roles,
    night,
    selectedPlayerIndexes = [],
    roleStates = {},
  }) {
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    const role = roles?.get?.("assassin");
    if (!target) return {};

    const protection = evaluateNightKillProtection({
      target,
      targetIndex,
      roles,
      roleStates,
      players,
      night,
      isDemonKill: false,
      bypassProtection: true,
    });

    const deadName = role?.reminders?.[0] || "死亡";
    return {
      suppressGenericReminder: true,
      deaths: [targetIndex],
      zombuulTrueDeadIndexes: protection.killsFakeDeadZombuul
        ? [targetIndex]
        : [],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "assassin",
            imageAlt: "assassin",
            name: deadName,
            lifecycle: "event",
            effect: "assassinDead",
            storytellerNight: night,
            storytellerKey: `assassin-dead-${getPlayerKey(
              target,
              targetIndex,
            )}`,
          },
        },
      ],
      eventText: `刺客刺杀 ${formatPlayerLabel(
        target,
        targetIndex,
      )}（无视任何不死保护，直接死亡）`,
    };
  },
};
