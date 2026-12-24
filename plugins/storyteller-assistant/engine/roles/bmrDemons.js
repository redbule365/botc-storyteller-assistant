import {
  formatPlayerLabel,
  isPlayerExorcised,
  isZombuulFakeDead,
  playerHasEffect,
} from "../rules";
import { hasRoleReminder } from "../grimoire";
import { evaluateNightKillProtection } from "./bmrProtection";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

/* =========================================================
   ZOMBUUL (僵怖)
   ========================================================= */

export const hasSomeoneDiedToday = (players = [], roles) =>
  players.some((player) => playerHasEffect(player, "zombuulDiedToday", roles));

export const zombuulBehavior = {
  id: "zombuul",
  action: {
    players: 1,
    selectionMode: "zombuul",
    reminderIndex: 0,
  },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: {
      lifecycle: "duration",
      effect: "zombuulDiedToday",
      expires: "nextDawn",
    },
  },
  shouldWake({ phase, player, players, roles }) {
    if (phase !== "otherNight") return false;
    if (!player) return false;
    if (player.isDead && !isZombuulFakeDead(player, roles)) return false;
    if (isPlayerExorcised(player, roles)) return false;
    return !hasSomeoneDiedToday(players, roles);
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
    const role = roles?.get?.("zombuul");
    if (!target) return {};

    const protection = evaluateNightKillProtection({
      target,
      targetIndex,
      roles,
      roleStates,
      isDemonKill: true,
    });
    if (protection.triggersZombuulFakeDeath) {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        zombuulFakeDeadIndexes: [targetIndex],
        eventText: `僵怖选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )}（僵怖首次死亡，进入假死状态）`,
      };
    }
    if (!protection.dies) {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        foolUsedIndexes: protection.consumesFool ? [targetIndex] : [],
        eventText: `僵怖选择 ${formatPlayerLabel(target, targetIndex)}，但因${
          protection.reason
        }未死亡`,
      };
    }

    const deadName = role?.reminders?.[0] || "死亡";
    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      deaths: [targetIndex],
      zombuulTrueDeadIndexes: protection.killsFakeDeadZombuul
        ? [targetIndex]
        : [],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "zombuul",
            imageAlt: "zombuul",
            name: deadName,
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `zombuul-dead-${getPlayerKey(
              target,
              targetIndex,
            )}-${night}`,
          },
        },
      ],
      eventText: `僵怖击杀 ${formatPlayerLabel(target, targetIndex)}`,
    };
  },
};

/* =========================================================
   PUKKA (普卡)
   ========================================================= */

export const getPukkaPoisonedIndexes = (players = [], roles) => {
  const pukkaRole = roles?.get?.("pukka");
  const poisonName = pukkaRole?.reminders?.[1] || "中毒";
  const indexes = [];
  players.forEach((player, index) => {
    const hasPoison = (player.reminders || []).some(
      (reminder) =>
        reminder.role === "pukka" &&
        (reminder.effect === "poisoned" || reminder.name === poisonName),
    );
    if (hasPoison) indexes.push(index);
  });
  return indexes;
};

export const pukkaBehavior = {
  id: "pukka",
  action: {
    players: 1,
    selectionMode: "pukka",
  },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: {
      lifecycle: "continuous",
      effect: "poisoned",
      sourceBound: true,
    },
  },
  shouldWake({ phase, player, roles }) {
    if (!player || player.isDead) return false;
    if (phase === "otherNight" && isPlayerExorcised(player, roles)) {
      return false;
    }
    return true;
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
    const pukkaRole = roles?.get?.("pukka");
    if (!target || !pukkaRole) return {};

    const deadName = pukkaRole.reminders?.[0] || "死亡";
    const poisonName = pukkaRole.reminders?.[1] || "中毒";

    // First Night: only poisons the chosen player (no death)
    if (night === 1) {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        clearRoleReminders: [{ role: "pukka", name: poisonName }],
        reminders: [
          {
            playerIndex: targetIndex,
            reminder: {
              role: "pukka",
              imageAlt: "pukka",
              name: poisonName,
              lifecycle: "continuous",
              effect: "poisoned",
              sourceBound: true,
              storytellerNight: night,
              storytellerKey: `pukka-poison-${getPlayerKey(
                target,
                targetIndex,
              )}`,
            },
          },
        ],
        eventText: `普卡在首夜使 ${formatPlayerLabel(
          target,
          targetIndex,
        )} 中毒`,
      };
    }

    // Other Night: previously poisoned player(s) die (evaluated WHILE poisoned!) then become healthy,
    // and newly selected player becomes poisoned.
    const previouslyPoisoned = getPukkaPoisonedIndexes(players, roles);
    const deaths = [];
    const foolUsedIndexes = [];
    const zombuulFakeDeadIndexes = [];
    const zombuulTrueDeadIndexes = [];
    const reminders = [];
    const notes = [];

    previouslyPoisoned.forEach((prevIdx) => {
      const prevPlayer = players[prevIdx];
      if (!prevPlayer) return;
      const protection = evaluateNightKillProtection({
        target: prevPlayer,
        targetIndex: prevIdx,
        roles,
        roleStates,
        isDemonKill: true,
      });
      if (protection.triggersZombuulFakeDeath) {
        zombuulFakeDeadIndexes.push(prevIdx);
        notes.push(
          `${formatPlayerLabel(prevPlayer, prevIdx)} 进入假死并恢复健康`,
        );
      } else if (!protection.dies) {
        if (protection.consumesFool) foolUsedIndexes.push(prevIdx);
        notes.push(
          `${formatPlayerLabel(prevPlayer, prevIdx)} 因${
            protection.reason
          }未死亡并恢复健康`,
        );
      } else {
        deaths.push(prevIdx);
        if (protection.killsFakeDeadZombuul)
          zombuulTrueDeadIndexes.push(prevIdx);
        reminders.push({
          playerIndex: prevIdx,
          reminder: {
            role: "pukka",
            imageAlt: "pukka",
            name: deadName,
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `pukka-dead-${getPlayerKey(
              prevPlayer,
              prevIdx,
            )}-${night}`,
          },
        });
        notes.push(
          `${formatPlayerLabel(prevPlayer, prevIdx)} 毒发死亡并恢复健康`,
        );
      }
    });

    reminders.push({
      playerIndex: targetIndex,
      reminder: {
        role: "pukka",
        imageAlt: "pukka",
        name: poisonName,
        lifecycle: "continuous",
        effect: "poisoned",
        sourceBound: true,
        storytellerNight: night,
        storytellerKey: `pukka-poison-${getPlayerKey(target, targetIndex)}`,
      },
    });

    const summarySuffix = notes.length ? `；${notes.join("、")}` : "";
    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      clearRoleReminders: [{ role: "pukka", name: poisonName }],
      deaths,
      foolUsedIndexes,
      zombuulFakeDeadIndexes,
      zombuulTrueDeadIndexes,
      reminders,
      eventText: `普卡使 ${formatPlayerLabel(
        target,
        targetIndex,
      )} 中毒${summarySuffix}`,
    };
  },
};

/* =========================================================
   SHABALOTH (沙巴洛斯)
   ========================================================= */

export const getShabalothRegurgitateCandidates = ({
  players = [],
  roles,
  runtime = {},
  night = 2,
}) => {
  if (
    !runtime ||
    !Array.isArray(runtime.shabalothLastTargetKeys) ||
    !runtime.shabalothLastTargetKeys.length
  ) {
    return [];
  }
  if (
    typeof runtime.shabalothLastTargetNight === "number" &&
    runtime.shabalothLastTargetNight !== night - 1
  ) {
    return [];
  }
  const keySet = new Set(runtime.shabalothLastTargetKeys);
  return players
    .map((player, index) => ({
      player,
      playerIndex: index,
      key: getPlayerKey(player, index),
    }))
    .filter(
      ({ player, key }) =>
        keySet.has(key) && player.isDead && !isZombuulFakeDead(player, roles),
    )
    .map(({ player, playerIndex }) => ({
      playerIndex,
      label: formatPlayerLabel(player, playerIndex),
      roleName: player.role?.name || "",
    }));
};

export const shabalothBehavior = {
  id: "shabaloth",
  action: {
    players: 2,
    selectionMode: "shabaloth",
  },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "event", effect: "resurrected" },
  },
  shouldWake({ phase, player, roles }) {
    if (phase !== "otherNight") return false;
    if (!player || player.isDead) return false;
    return !isPlayerExorcised(player, roles);
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    bmrSecondaryIndex = -1,
    roleStates = {},
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const sourceKey = getPlayerKey(source, sourceIndex);
    const runtime = roleStates?.[sourceKey] || {};
    const shabRole = roles?.get?.("shabaloth");
    if (!source || !shabRole) return {};

    const deadName = shabRole.reminders?.[0] || "死亡";
    const aliveName = shabRole.reminders?.[1] || "复活";
    const candidates = getShabalothRegurgitateCandidates({
      players,
      roles,
      runtime,
      night,
    });
    const revivals = [];
    const reminders = [];
    const eventParts = [];

    if (
      bmrSecondaryIndex >= 0 &&
      candidates.some((c) => c.playerIndex === bmrSecondaryIndex)
    ) {
      revivals.push(bmrSecondaryIndex);
      reminders.push({
        playerIndex: bmrSecondaryIndex,
        reminder: {
          role: "shabaloth",
          imageAlt: "shabaloth",
          name: aliveName,
          lifecycle: "event",
          effect: "resurrected",
          storytellerNight: night,
          storytellerKey: `shabaloth-alive-${getPlayerKey(
            players[bmrSecondaryIndex],
            bmrSecondaryIndex,
          )}-${night}`,
        },
      });
      eventParts.push(
        `反刍复活了 ${formatPlayerLabel(players, bmrSecondaryIndex)}`,
      );
    }

    const deaths = [];
    const foolUsedIndexes = [];
    const zombuulFakeDeadIndexes = [];
    const zombuulTrueDeadIndexes = [];
    const targetKeys = [];

    selectedPlayerIndexes.forEach((targetIndex) => {
      const target = players[targetIndex];
      if (!target) return;
      targetKeys.push(getPlayerKey(target, targetIndex));
      const protection = evaluateNightKillProtection({
        target,
        targetIndex,
        roles,
        roleStates,
        isDemonKill: true,
      });
      if (protection.triggersZombuulFakeDeath) {
        zombuulFakeDeadIndexes.push(targetIndex);
        eventParts.push(
          `${formatPlayerLabel(target, targetIndex)} 进入假死状态`,
        );
      } else if (!protection.dies) {
        if (protection.consumesFool) foolUsedIndexes.push(targetIndex);
        eventParts.push(
          `${formatPlayerLabel(target, targetIndex)} 因${
            protection.reason
          }未死亡`,
        );
      } else {
        deaths.push(targetIndex);
        if (protection.killsFakeDeadZombuul) {
          zombuulTrueDeadIndexes.push(targetIndex);
        }
        reminders.push({
          playerIndex: targetIndex,
          reminder: {
            role: "shabaloth",
            imageAlt: "shabaloth",
            name: deadName,
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `shabaloth-dead-${getPlayerKey(
              target,
              targetIndex,
            )}-${night}`,
          },
        });
        eventParts.push(`击杀 ${formatPlayerLabel(target, targetIndex)}`);
      }
    });

    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      revivals,
      deaths,
      foolUsedIndexes,
      zombuulFakeDeadIndexes,
      zombuulTrueDeadIndexes,
      reminders,
      roleStateUpdates: [
        {
          playerKey: sourceKey,
          patch: {
            shabalothLastTargetKeys: targetKeys,
            shabalothLastTargetNight: night,
          },
        },
      ],
      eventText: `沙巴洛斯：${eventParts.join("；")}`,
    };
  },
};

/* =========================================================
   PO (珀)
   ========================================================= */

export const isPoCharged = (player, roles) => {
  if (!player) return false;
  const poRole = roles?.get?.("po");
  const chargeName = poRole?.reminders?.[1] || "攻击三次";
  return Boolean(
    playerHasEffect(player, "poCharged", roles) ||
      hasRoleReminder(player, "po", chargeName),
  );
};

export const poBehavior = {
  id: "po",
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "continuous", effect: "poCharged" },
  },
  getStepConfig({ player, roles }) {
    const charged = isPoCharged(player, roles);
    return {
      poCharged: charged,
      action: {
        players: charged ? 3 : 1,
        selectionMode: "po",
        poCharged: charged,
      },
    };
  },
  shouldWake({ phase, player, roles }) {
    if (phase !== "otherNight") return false;
    if (!player || player.isDead) return false;
    return !isPlayerExorcised(player, roles);
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    bmrOption = "",
    roleStates = {},
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const poRole = roles?.get?.("po");
    if (!source || !poRole) return {};

    const deadName = poRole.reminders?.[0] || "死亡";
    const chargeName = poRole.reminders?.[1] || "攻击三次";
    const charged = isPoCharged(source, roles);

    // Charging night (choosing no one while not charged)
    if (!charged && (bmrOption === "charge" || !selectedPlayerIndexes.length)) {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        reminders: [
          {
            playerIndex: sourceIndex,
            reminder: {
              role: "po",
              imageAlt: "po",
              name: chargeName,
              lifecycle: "continuous",
              effect: "poCharged",
              storytellerNight: night,
              storytellerKey: `po-charged-${getPlayerKey(source, sourceIndex)}`,
            },
          },
        ],
        eventText: `珀（${formatPlayerLabel(
          source,
          sourceIndex,
        )}）本夜未选择玩家，已憋刀（下夜需选择 3 名玩家）`,
      };
    }

    const deaths = [];
    const foolUsedIndexes = [];
    const zombuulFakeDeadIndexes = [];
    const zombuulTrueDeadIndexes = [];
    const reminders = [];
    const notes = [];

    selectedPlayerIndexes.forEach((targetIndex) => {
      const target = players[targetIndex];
      if (!target) return;
      const protection = evaluateNightKillProtection({
        target,
        targetIndex,
        roles,
        roleStates,
        isDemonKill: true,
      });
      if (protection.triggersZombuulFakeDeath) {
        zombuulFakeDeadIndexes.push(targetIndex);
        notes.push(`${formatPlayerLabel(target, targetIndex)} 进入假死状态`);
      } else if (!protection.dies) {
        if (protection.consumesFool) foolUsedIndexes.push(targetIndex);
        notes.push(
          `${formatPlayerLabel(target, targetIndex)} 因${
            protection.reason
          }未死亡`,
        );
      } else {
        deaths.push(targetIndex);
        if (protection.killsFakeDeadZombuul) {
          zombuulTrueDeadIndexes.push(targetIndex);
        }
        reminders.push({
          playerIndex: targetIndex,
          reminder: {
            role: "po",
            imageAlt: "po",
            name: deadName,
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `po-dead-${getPlayerKey(
              target,
              targetIndex,
            )}-${night}`,
          },
        });
        notes.push(`击杀 ${formatPlayerLabel(target, targetIndex)}`);
      }
    });

    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      clearRoleReminders: charged ? [{ role: "po", name: chargeName }] : [],
      deaths,
      foolUsedIndexes,
      zombuulFakeDeadIndexes,
      zombuulTrueDeadIndexes,
      reminders,
      eventText: charged
        ? `珀发动三次攻击：${notes.join("；")}`
        : `珀：${notes.join("；")}`,
    };
  },
};
