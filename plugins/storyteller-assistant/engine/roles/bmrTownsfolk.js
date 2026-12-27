import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerAbilityActive,
  reminderHasEffect,
} from "../rules";
import { findReminderHolderIndex } from "../grimoire";
import { evaluateNightKillProtection } from "./bmrProtection";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

/* =========================================================
   GRANDMOTHER (祖母)
   ========================================================= */

export const findGrandchildIndex = (players = [], roles, sourceKey = "") => {
  const gmRole = roles?.get?.("grandmother");
  const reminderName = gmRole?.reminders?.[0] || "孙子";
  return findReminderHolderIndex(players, {
    roleId: "grandmother",
    reminderName,
    sourceKey,
  });
};

export const isGrandchildKilledByDemonTonight = ({
  players = [],
  roles,
  night = 1,
  sourceKey = "",
}) => {
  const grandchildIdx = findGrandchildIndex(players, roles, sourceKey);
  if (grandchildIdx < 0) return false;
  const grandchild = players[grandchildIdx];
  if (!grandchild || !grandchild.isDead) return false;
  return (grandchild.reminders || []).some(
    (reminder) =>
      reminder.storytellerNight === night &&
      reminderHasEffect(reminder, "killedByDemon", roles),
  );
};

export const resolveGrandmotherDemonKillCascades = ({
  players = [],
  roles,
  night = 1,
  roleStates = {},
}) => {
  if (night <= 1) return [];
  const gmRole = roles?.get?.("grandmother");
  if (!gmRole) return [];
  const deadName = gmRole.reminders?.[1] || "死亡";
  const results = [];
  players.forEach((player, playerIndex) => {
    if (!player || player.isDead) return;
    const isNativeGrandmother =
      getPlayerRealRoleId(player, roles) === "grandmother";
    const isGainedGrandmother = player.gainedRole?.id === "grandmother";
    if (!isNativeGrandmother && !isGainedGrandmother) return;
    if (!isPlayerAbilityActive(player, roles)) return;
    const sourceKey = getPlayerKey(player, playerIndex);
    const alreadyHandledTonight = (player.reminders || []).some(
      (reminder) =>
        reminder.storytellerNight === night &&
        reminderHasEffect(reminder, "grandmotherDead", roles),
    );
    if (alreadyHandledTonight) return;
    if (
      !isGrandchildKilledByDemonTonight({ players, roles, night, sourceKey })
    ) {
      return;
    }
    const protection = evaluateNightKillProtection({
      target: player,
      targetIndex: playerIndex,
      roles,
      roleStates,
      isDemonKill: false,
    });
    if (!protection.dies) {
      results.push({
        playerIndex,
        dies: false,
        consumesFool: Boolean(protection.consumesFool),
        eventText: `祖母孙子今夜被恶魔杀害，但祖母因${protection.reason}未死亡`,
      });
      return;
    }
    results.push({
      playerIndex,
      dies: true,
      consumesFool: false,
      reminder: {
        role: "grandmother",
        imageAlt: "grandmother",
        name: deadName,
        lifecycle: "event",
        effect: "grandmotherDead",
        storytellerNight: night,
        storytellerKey: `grandmother-dead-${sourceKey}`,
      },
      eventText: `祖母（${formatPlayerLabel(
        player,
        playerIndex,
      )}）因孙子被恶魔杀害而一同死亡`,
    });
  });
  return results;
};

export const grandmotherBehavior = {
  id: "grandmother",
  information: true,
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "grandchild",
      sourceBound: false,
    },
    1: { lifecycle: "event", effect: "grandmotherDead" },
  },
  getStepConfig({ phase, players, roles, playerIndex, player }) {
    if (phase === "firstNight") {
      const impaired = !isPlayerAbilityActive(player, roles);
      return {
        playerWoke: true,
        action: {
          players: 1,
          excludeSelf: true,
          excludeTravelers: true,
          selectionMode: "grandmother",
          ...(impaired
            ? {
                characters: 1,
                characterTeams: ["townsfolk", "outsider"],
              }
            : {}),
        },
      };
    }
    const grandchildIdx = findGrandchildIndex(
      players,
      roles,
      getPlayerKey(player, playerIndex),
    );
    return {
      playerWoke: false,
      action: null,
      grandchildIndex: grandchildIdx,
    };
  },
  shouldWake({ phase }) {
    return phase === "firstNight";
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    roleStates = {},
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const gmRole = roles?.get?.("grandmother");
    if (!source || !gmRole) return {};
    const sourceKey = getPlayerKey(source, sourceIndex);

    // First Night: assign Grandchild reminder
    const gainedGrandmother =
      step.sourceRoleId === "bianlianshi" &&
      step.action?.selectionMode === "grandmother";
    if ((night === 1 || gainedGrandmother) && selectedPlayerIndexes.length) {
      const grandchildIndex = selectedPlayerIndexes[0];
      const grandchild = players[grandchildIndex];
      if (!grandchild) return {};
      const reminderName = gmRole.reminders?.[0] || "孙子";
      return {
        suppressGenericReminder: true,
        clearRoleReminders: [
          {
            role: "grandmother",
            name: reminderName,
            sourceKey,
            includeLegacy: !gainedGrandmother,
          },
        ],
        reminders: [
          {
            playerIndex: grandchildIndex,
            reminder: {
              role: "grandmother",
              imageAlt: "grandmother",
              name: reminderName,
              lifecycle: "continuous",
              effect: "grandchild",
              sourceBound: false,
              storytellerSourceKey: sourceKey,
              storytellerKey: `grandmother-grandchild-${sourceKey}`,
            },
          },
        ],
        eventText: `祖母（${formatPlayerLabel(
          source,
          sourceIndex,
        )}）得知孙子为 ${formatPlayerLabel(grandchild, grandchildIndex)}（${
          grandchild.role?.name || "未知角色"
        }）`,
      };
    }

    // Other Night: Grandchild was killed by Demon -> Grandmother dies (subject to protection)
    if (
      night > 1 &&
      isGrandchildKilledByDemonTonight({ players, roles, night, sourceKey })
    ) {
      const protection = evaluateNightKillProtection({
        target: source,
        targetIndex: sourceIndex,
        roles,
        roleStates,
        isDemonKill: false,
      });
      if (!protection.dies) {
        return {
          foolUsedIndexes: protection.consumesFool ? [sourceIndex] : [],
          eventText: `祖母孙子今夜被恶魔杀害，但祖母因${protection.reason}未死亡`,
        };
      }
      const deadName = gmRole.reminders?.[1] || "死亡";
      return {
        deaths: [sourceIndex],
        reminders: [
          {
            playerIndex: sourceIndex,
            reminder: {
              role: "grandmother",
              imageAlt: "grandmother",
              name: deadName,
              lifecycle: "event",
              effect: "grandmotherDead",
              storytellerNight: night,
              storytellerKey: `grandmother-dead-${getPlayerKey(
                source,
                sourceIndex,
              )}`,
            },
          },
        ],
        eventText: `祖母（${formatPlayerLabel(
          source,
          sourceIndex,
        )}）因孙子被恶魔杀害而一同死亡`,
      };
    }

    return {};
  },
};

/* =========================================================
   SAILOR (水手)
   ========================================================= */

export const defaultSailorDrunkMode = ({
  sailorIndex,
  targetIndex,
  players = [],
}) => {
  if (targetIndex === undefined || targetIndex < 0) return "target";
  if (targetIndex === sailorIndex) return "self";
  const target = players[targetIndex];
  if (!target) return "target";
  return getPlayerAlignment(target) === "evil" ? "self" : "target";
};

export const sailorBehavior = {
  id: "sailor",
  action: {
    players: 1,
    aliveOnly: true,
    selectionMode: "sailor",
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    bmrOption = "",
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const sailorRole = roles?.get?.("sailor");
    const drunkName = sailorRole?.reminders?.[0] || "醉酒";
    if (!source || !target) return {};

    const mode =
      targetIndex === sourceIndex
        ? "self"
        : bmrOption === "self" || bmrOption === "target"
        ? bmrOption
        : defaultSailorDrunkMode({
            sailorIndex: sourceIndex,
            targetIndex,
            players,
          });
    const drunkIndex = mode === "self" ? sourceIndex : targetIndex;
    const drunkPlayer = players[drunkIndex];

    return {
      suppressGenericReminder: true,
      clearRoleReminders: [{ role: "sailor", name: drunkName }],
      reminders: [
        {
          playerIndex: drunkIndex,
          reminder: {
            role: "sailor",
            imageAlt: "sailor",
            name: drunkName,
            lifecycle: "duration",
            effect: "drunk",
            sourceBound: true,
            expires: "nextDusk",
            storytellerNight: night,
            storytellerKey: `sailor-drunk-${getPlayerKey(source, sourceIndex)}`,
          },
        },
      ],
      eventText:
        drunkIndex === sourceIndex
          ? `水手（${formatPlayerLabel(
              source,
              sourceIndex,
            )}）选择 ${formatPlayerLabel(
              target,
              targetIndex,
            )}，水手自己醉酒至下个黄昏`
          : `水手（${formatPlayerLabel(
              source,
              sourceIndex,
            )}）选择 ${formatPlayerLabel(
              drunkPlayer,
              drunkIndex,
            )}，令其醉酒至下个黄昏`,
    };
  },
};

/* =========================================================
   EXORCIST (驱魔人)
   ========================================================= */

export const exorcistBehavior = {
  id: "exorcist",
  action: {
    players: 1,
    excludeLastTarget: true,
    selectionMode: "exorcist",
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "exorcised",
      sourceBound: true,
      expires: "nextDawn",
    },
  },
  onUse({ players, roles, step, night, selectedPlayerIndexes = [] }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const role = roles?.get?.("exorcist");
    const reminderName = role?.reminders?.[0] || "被选择";
    if (!source || !target) return {};

    const sourceKey = getPlayerKey(source, sourceIndex);
    const targetKey = getPlayerKey(target, targetIndex);
    const hitDemon = target.role?.team === "demon";

    return {
      suppressGenericReminder: true,
      clearRoleReminders: [{ role: "exorcist", name: reminderName }],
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
            role: "exorcist",
            imageAlt: "exorcist",
            name: reminderName,
            lifecycle: "duration",
            effect: "exorcised",
            sourceBound: true,
            expires: "nextDawn",
            storytellerNight: night,
            storytellerKey: `exorcist-chosen-${sourceKey}`,
          },
        },
      ],
      eventText: hitDemon
        ? `驱魔人（${formatPlayerLabel(
            source,
            sourceIndex,
          )}）选中了恶魔 ${formatPlayerLabel(
            target,
            targetIndex,
          )}！请告知恶魔驱魔人身份，恶魔今晚不会因自身能力被唤醒`
        : `驱魔人（${formatPlayerLabel(
            source,
            sourceIndex,
          )}）选择 ${formatPlayerLabel(target, targetIndex)}（非恶魔）`,
    };
  },
};

/* =========================================================
   INNKEEPER (旅店老板)
   ========================================================= */

export const innkeeperBehavior = {
  id: "innkeeper",
  action: {
    players: 2,
    selectionMode: "innkeeper",
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "innkeeperProtected",
      sourceBound: true,
      expires: "nextDawn",
    },
    1: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    bmrSecondaryIndex = -1,
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const role = roles?.get?.("innkeeper");
    if (!source || selectedPlayerIndexes.length < 2) return {};

    const protectedName = role?.reminders?.[0] || "不会死亡";
    const drunkName = role?.reminders?.[1] || "醉酒";
    const drunkIndex = selectedPlayerIndexes.includes(bmrSecondaryIndex)
      ? bmrSecondaryIndex
      : selectedPlayerIndexes[0];
    const sourceKey = getPlayerKey(source, sourceIndex);

    const reminders = selectedPlayerIndexes.map((targetIdx) => ({
      playerIndex: targetIdx,
      reminder: {
        role: "innkeeper",
        imageAlt: "innkeeper",
        name: protectedName,
        lifecycle: "duration",
        effect: "innkeeperProtected",
        sourceBound: true,
        expires: "nextDawn",
        storytellerNight: night,
        storytellerKey: `innkeeper-protected-${sourceKey}-${targetIdx}`,
      },
    }));

    reminders.push({
      playerIndex: drunkIndex,
      reminder: {
        role: "innkeeper",
        imageAlt: "innkeeper",
        name: drunkName,
        lifecycle: "duration",
        effect: "drunk",
        sourceBound: true,
        expires: "nextDusk",
        storytellerNight: night,
        storytellerKey: `innkeeper-drunk-${sourceKey}`,
      },
    });

    const targetLabels = selectedPlayerIndexes
      .map((idx) => formatPlayerLabel(players, idx))
      .join("、");
    return {
      suppressGenericReminder: true,
      clearRoleReminders: [
        { role: "innkeeper", name: protectedName },
        { role: "innkeeper", name: drunkName },
      ],
      reminders,
      eventText: `旅店老板保护 ${targetLabels} 今晚不会死亡，${formatPlayerLabel(
        players,
        drunkIndex,
      )}醉酒至下个黄昏`,
    };
  },
};

/* =========================================================
   GAMBLER (赌徒)
   ========================================================= */

export const evaluateGamblerGuess = ({
  gambler,
  gamblerIndex,
  target,
  targetIndex,
  guessedRoleId,
  roles,
  roleStates = {},
}) => {
  if (!gambler || !target || !guessedRoleId) return null;
  const realRoleId = getPlayerRealRoleId(target, roles);
  const realRoleName =
    roles?.get?.(realRoleId)?.name || target.role?.name || "未知角色";
  const guessedRoleName = roles?.get?.(guessedRoleId)?.name || guessedRoleId;
  const correct = realRoleId === guessedRoleId;
  const protection = correct
    ? null
    : evaluateNightKillProtection({
        target: gambler,
        targetIndex: gamblerIndex,
        roles,
        roleStates,
        isDemonKill: false,
      });

  return {
    correct,
    realRoleId,
    realRoleName,
    guessedRoleId,
    guessedRoleName,
    targetLabel: formatPlayerLabel(target, targetIndex),
    gamblerDies: Boolean(!correct && protection?.dies),
    protection,
  };
};

export const gamblerBehavior = {
  id: "gambler",
  action: {
    players: 1,
    characters: 1,
    selectionMode: "gambler",
  },
  reminders: {
    0: { lifecycle: "event", effect: "gamblerDead" },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    characterId = "",
    roleStates = {},
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const role = roles?.get?.("gambler");
    if (!source || !target || !characterId) return {};

    const evaluation = evaluateGamblerGuess({
      gambler: source,
      gamblerIndex: sourceIndex,
      target,
      targetIndex,
      guessedRoleId: characterId,
      roles,
      roleStates,
    });
    if (!evaluation) return {};

    if (evaluation.correct) {
      return {
        suppressGenericReminder: true,
        eventText: `赌徒猜测 ${evaluation.targetLabel} 为「${evaluation.guessedRoleName}」：猜对，赌徒存活`,
      };
    }

    if (!evaluation.gamblerDies) {
      return {
        suppressGenericReminder: true,
        foolUsedIndexes: evaluation.protection?.consumesFool
          ? [sourceIndex]
          : [],
        eventText: `赌徒猜测 ${evaluation.targetLabel} 为「${
          evaluation.guessedRoleName
        }」（实际为「${evaluation.realRoleName}」）：猜错，但因${
          evaluation.protection?.reason || "保护"
        }未死亡`,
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
            role: "gambler",
            imageAlt: "gambler",
            name: deadName,
            lifecycle: "event",
            effect: "gamblerDead",
            storytellerNight: night,
            storytellerKey: `gambler-dead-${getPlayerKey(source, sourceIndex)}`,
          },
        },
      ],
      eventText: `赌徒猜测 ${evaluation.targetLabel} 为「${evaluation.guessedRoleName}」（实际为「${evaluation.realRoleName}」）：猜错，赌徒死亡`,
    };
  },
};

/* =========================================================
   GOSSIP (造谣者)
   ========================================================= */

export const gossipBehavior = {
  id: "gossip",
  playerWoke: false,
  action: {
    players: 1,
    confirmBeforeUse: true,
    confirmPromptKey: "gossipPrompt",
    confirmSkipLabel: "声明为假 / 未声明",
    confirmUseLabel: "声明为真",
    confirmUseIcon: "skull",
    selectionMode: "gossip",
  },
  reminders: {
    0: { lifecycle: "event", effect: "gossipDead" },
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
    const role = roles?.get?.("gossip");
    if (!target) return {};

    const protection = evaluateNightKillProtection({
      target,
      targetIndex,
      roles,
      roleStates,
      isDemonKill: false,
    });

    if (protection.triggersZombuulFakeDeath) {
      return {
        suppressGenericReminder: true,
        zombuulFakeDeadIndexes: [targetIndex],
        eventText: `造谣者声明为真，说书人选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )}（僵怖首次死亡，进入假死状态）`,
      };
    }

    if (!protection.dies) {
      return {
        suppressGenericReminder: true,
        foolUsedIndexes: protection.consumesFool ? [targetIndex] : [],
        eventText: `造谣者声明为真，说书人选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )}，但因${protection.reason}未死亡`,
      };
    }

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
            role: "gossip",
            imageAlt: "gossip",
            name: deadName,
            lifecycle: "event",
            effect: "gossipDead",
            storytellerNight: night,
            storytellerKey: `gossip-dead-${getPlayerKey(
              target,
              targetIndex,
            )}-${night}`,
          },
        },
      ],
      eventText: `造谣者声明为真，${formatPlayerLabel(
        target,
        targetIndex,
      )}死亡`,
    };
  },
};

/* =========================================================
   COURTIER (侍臣)
   ========================================================= */

// In bmr.zh-CN.js: reminders = ["醉酒1", "醉酒2", "醉酒3", "失去能力"]
export const COURTIER_DRUNK_INDEX_BY_DAYS = Object.freeze({
  1: 0,
  2: 1,
  3: 2,
});

export const courtierBehavior = {
  id: "courtier",
  oncePerGame: true,
  consumesWhenInactive: true,
  usedReminderIndex: 3,
  action: {
    characters: 1,
    selectionMode: "courtier",
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      courtierDays: 1,
    },
    1: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      courtierDays: 2,
    },
    2: {
      lifecycle: "duration",
      effect: "drunk",
      sourceBound: true,
      courtierDays: 3,
    },
    3: { lifecycle: "usage", effect: "abilityUsed" },
  },
  onUse({ players, roles, step, night, characterId = "" }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const courtierRole = roles?.get?.("courtier");
    const chosenRole = roles?.get?.(characterId);
    if (!source || !courtierRole || !chosenRole) return {};

    const targetIndex = players.findIndex(
      (candidate) =>
        candidate &&
        (candidate.role?.id === characterId ||
          getPlayerRealRoleId(candidate, roles) === characterId),
    );
    if (targetIndex < 0) {
      return {
        suppressGenericReminder: true,
        eventText: `侍臣选择「${chosenRole.name}」，但该角色当前不在场（侍臣失去能力）`,
      };
    }

    const drunk3Name = courtierRole.reminders?.[2] || "醉酒3";
    const sourceKey = getPlayerKey(source, sourceIndex);
    return {
      suppressGenericReminder: true,
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "courtier",
            imageAlt: "courtier",
            name: drunk3Name,
            lifecycle: "duration",
            effect: "drunk",
            sourceBound: true,
            courtierDays: 3,
            storytellerNight: night,
            storytellerKey: `courtier-drunk-${sourceKey}`,
          },
        },
      ],
      eventText: `侍臣选择「${chosenRole.name}」，${formatPlayerLabel(
        players,
        targetIndex,
      )}醉酒三天三夜（剩余 3）`,
    };
  },
};

/* =========================================================
   PROFESSOR (教授)
   ========================================================= */

export const professorBehavior = {
  id: "professor",
  oncePerGame: true,
  consumesWhenInactive: true,
  usedReminderIndex: 1,
  action: {
    confirmBeforeUse: true,
    players: 1,
    deadOnly: true,
    selectionMode: "professor",
  },
  reminders: {
    0: { lifecycle: "event", effect: "resurrected" },
    1: { lifecycle: "usage", effect: "abilityUsed" },
  },
  onUse({ players, roles, night, selectedPlayerIndexes = [] }) {
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    const role = roles?.get?.("professor");
    if (!target) return {};

    const realTeam = getPlayerRealTeam(target, roles);
    if (realTeam !== "townsfolk" || !target.isDead) {
      return {
        suppressGenericReminder: true,
        eventText: `教授尝试复活 ${formatPlayerLabel(
          target,
          targetIndex,
        )}（非镇民），复活失败（教授失去能力）`,
      };
    }

    const aliveName = role?.reminders?.[0] || "复活";
    return {
      suppressGenericReminder: true,
      revivals: [targetIndex],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "professor",
            imageAlt: "professor",
            name: aliveName,
            lifecycle: "event",
            effect: "resurrected",
            storytellerNight: night,
            storytellerKey: `professor-alive-${getPlayerKey(
              target,
              targetIndex,
            )}`,
          },
        },
      ],
      eventText: `教授复活了镇民 ${formatPlayerLabel(target, targetIndex)}（${
        target.role?.name || ""
      }）`,
    };
  },
};
