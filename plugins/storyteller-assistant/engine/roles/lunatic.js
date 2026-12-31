import {
  formatPlayerLabel,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerActuallyAlive,
} from "../rules";
import { hasEvilRecognition, isTeensyvilleEdition } from "@/teensyville";

export const getLunaticExpectedMinionCount = (players = [], roles) => {
  const count = players.filter((p) => p.role?.team !== "traveler").length;
  const actual = players.filter(
    (p) => getPlayerRealTeam(p, roles) === "minion",
  ).length;
  return actual || (count >= 13 ? 3 : count >= 10 ? 2 : 1);
};

export const getLunaticTeam = ({ players, roles, edition, setup }) => {
  const actor = players.findIndex(
    (p) => getPlayerRealRoleId(p, roles) === "lunatic",
  );
  const enabled = actor >= 0 && hasEvilRecognition({ players, edition });
  const neighbors =
    enabled && roles?.has?.("marionette")
      ? [(actor + players.length - 1) % players.length, (actor + 1) % players.length]
      : [];
  const puppet = neighbors.includes(setup?.lunaticMarionetteIndex)
    ? setup.lunaticMarionetteIndex
    : -1;
  const total = getLunaticExpectedMinionCount(players, roles);
  const limit = enabled ? total - Number(puppet >= 0) : 0;
  const candidates = players
    .map((_, i) => i)
    .filter(
      (i) =>
        limit > 0 && i !== actor && i !== puppet && players[i].role?.team !== "traveler",
    );
  const minions = (setup?.lunaticMinionIndexes || [])
    .filter((i) => candidates.includes(i))
    .slice(-limit);
  return { neighbors, puppet, limit, candidates, minions };
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const getLunaticPerceivedDemonId = (lunaticPlayer, players = []) => {
  if (lunaticPlayer?.gainedRole?.team === "demon") {
    return lunaticPlayer.gainedRole.id;
  }
  const realDemon = players.find((p) => p.role?.team === "demon");
  return realDemon?.role?.id || "";
};

export const getLunaticAttackIndexes = (players = [], roles = null) => {
  const lunaticRole = roles?.get?.("lunatic");
  const attackNames = new Set(
    lunaticRole?.reminders?.length
      ? lunaticRole.reminders
      : ["被选择1", "被选择2", "被选择3", "Attack 1", "Attack 2", "Attack 3"],
  );
  const indexes = [];
  players.forEach((player, index) => {
    const matched = (player.reminders || []).some(
      (reminder) =>
        reminder.role === "lunatic" &&
        (reminder.effect === "lunaticAttack" || attackNames.has(reminder.name)),
    );
    if (matched) indexes.push(index);
  });
  return indexes;
};

export const didLunaticChooseNoTargetTonight = ({
  players = [],
  roles = null,
  roleStates = null,
  night = 1,
} = {}) => {
  if (!roleStates || typeof roleStates !== "object") return false;
  const lunaticIndex = players.findIndex(
    (p) => getPlayerRealRoleId(p, roles) === "lunatic",
  );
  if (lunaticIndex < 0) return false;
  const lunaticPlayer = players[lunaticIndex];
  const key = getPlayerKey(lunaticPlayer, lunaticIndex);
  const runtime = roleStates[key];
  return (
    Number(runtime?.lunaticNoTargetNight) > 0 &&
    Number(runtime?.lunaticNoTargetNight) === Number(night)
  );
};

export const evaluateLunaticNight = ({
  players = [],
  night = 1,
  nonTravelers = 0,
  edition = null,
  roles = null,
}) => {
  const lunaticIndex = players.findIndex(
    (p) => getPlayerRealRoleId(p, roles) === "lunatic",
  );
  const lunaticPlayer = lunaticIndex >= 0 ? players[lunaticIndex] : null;
  const demonIndexes = players
    .map((p, idx) =>
      p.role?.team === "demon" && isPlayerActuallyAlive(p, roles) ? idx : -1,
    )
    .filter((idx) => idx >= 0);
  const demon = demonIndexes.length ? players[demonIndexes[0]] : null;
  const isTeensyville =
    isTeensyvilleEdition(edition) || (nonTravelers > 0 && nonTravelers <= 6);
  const isLeviathanGame = demon?.role?.id === "leviathan";
  const perceivedDemonId = getLunaticPerceivedDemonId(lunaticPlayer, players);
  const perceivedDemonRole =
    (perceivedDemonId && roles?.get?.(perceivedDemonId)) ||
    lunaticPlayer?.gainedRole ||
    demon?.role ||
    null;
  const isNonNightKillingPerceived =
    perceivedDemonId === "leviathan" || perceivedDemonId === "riot";
  const perceivedDemonWakesFirstNight = Boolean(
    Number(perceivedDemonRole?.firstNight) > 0,
  );
  const attackIndexes = getLunaticAttackIndexes(players, roles);

  return {
    lunaticIndex,
    lunaticLabel:
      lunaticIndex >= 0
        ? formatPlayerLabel(players[lunaticIndex], lunaticIndex)
        : "",
    demonIndexes,
    demonLabel:
      demonIndexes.length > 0
        ? demonIndexes
            .map((idx) => formatPlayerLabel(players[idx], idx))
            .join("、")
        : "",
    perceivedDemonId,
    perceivedDemonName: perceivedDemonRole?.name || "",
    perceivedDemonWakesFirstNight,
    attackIndexes,
    isTeensyville,
    isLeviathanGame,
    isNonNightKillingPerceived,
    showFakeMinionsAndBluffs: night === 1 && !isTeensyville,
    needsFirstNightAttackChoice:
      night === 1 &&
      !isNonNightKillingPerceived &&
      perceivedDemonWakesFirstNight,
    needsNightAttackChoice: !isNonNightKillingPerceived && night > 1,
  };
};

export default {
  id: "lunatic",
  resolveNightRole({ baseRole }) {
    return baseRole;
  },
  reminders: {
    0: { lifecycle: "duration", effect: "lunaticAttack", expires: "nextDawn" },
    1: { lifecycle: "duration", effect: "lunaticAttack", expires: "nextDawn" },
    2: { lifecycle: "duration", effect: "lunaticAttack", expires: "nextDawn" },
  },
  remindersGlobal: {
    0: { lifecycle: "identity", effect: "isLunatic" },
  },
  getStepConfig({
    phase,
    players,
    roles,
    runtime = {},
    night,
    nonTravelers,
    edition,
  }) {
    const info = evaluateLunaticNight({
      players,
      night,
      nonTravelers,
      edition,
      roles,
    });
    if (phase === "firstNight") {
      if (info.needsFirstNightAttackChoice) {
        return {
          action: {
            players: 1,
            aliveOnly: info.perceivedDemonId === "lleech",
            selectionMode: "lunatic",
          },
        };
      }
      return { action: null };
    }
    if (info.needsNightAttackChoice) {
      if (info.perceivedDemonId === "shabaloth") {
        return {
          action: {
            players: 2,
            selectionMode: "lunatic",
          },
        };
      }
      if (info.perceivedDemonId === "alhadikhia") {
        return {
          action: {
            players: 3,
            selectionMode: "lunatic",
          },
        };
      }
      if (info.perceivedDemonId === "po") {
        const charged = Boolean(runtime?.lunaticPoCharged);
        return {
          poCharged: charged,
          action: {
            players: charged ? 3 : 1,
            selectionMode: "lunatic",
            poMode: true,
            poCharged: charged,
          },
        };
      }
      return {
        action: {
          players: 1,
          selectionMode: "lunatic",
        },
      };
    }
    return { action: null };
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    bmrOption = "",
  }) {
    const lunaticRole = roles?.get?.("lunatic");
    const reminderNames = lunaticRole?.reminders?.length
      ? lunaticRole.reminders
      : ["被选择1", "被选择2", "被选择3"];
    const clearRoleReminders = reminderNames.map((name) => ({
      role: "lunatic",
      name,
    }));

    const sourceIndex = step?.sourcePlayerIndex ?? step?.actorIndexes?.[0];
    const source =
      typeof sourceIndex === "number" ? players[sourceIndex] : null;
    const sourceKey = source ? getPlayerKey(source, sourceIndex) : "";
    const isPoMode = Boolean(step?.action?.poMode);
    const poCharged = Boolean(step?.action?.poCharged);

    if (
      isPoMode &&
      !poCharged &&
      (bmrOption === "charge" || !selectedPlayerIndexes.length)
    ) {
      return {
        suppressGenericReminder: true,
        clearRoleReminders,
        reminders: [],
        roleStateUpdates: sourceKey
          ? [
              {
                playerKey: sourceKey,
                patch: { lunaticPoCharged: true, lunaticNoTargetNight: night },
                applyWhenInactive: true,
              },
            ]
          : [],
        eventText: "疯子本夜憋刀（下夜需选择 3 名玩家）",
      };
    }

    const maxTargets = step?.action?.players || 3;
    const picked = selectedPlayerIndexes.slice(0, maxTargets);
    const reminders = picked.map((targetIdx, slotIdx) => ({
      playerIndex: targetIdx,
      reminder: {
        role: "lunatic",
        imageAlt: "lunatic",
        name: reminderNames[slotIdx] || reminderNames[0],
        lifecycle: "duration",
        effect: "lunaticAttack",
        expires: "nextDawn",
        storytellerNight: night,
        storytellerKey: `lunatic-attack-${slotIdx + 1}-${night}`,
      },
    }));

    const roleStatePatch = {};
    if (isPoMode && poCharged) {
      roleStatePatch.lunaticPoCharged = false;
    }
    roleStatePatch.lunaticNoTargetNight = picked.length ? null : night;
    const roleStateUpdates = sourceKey
      ? [
          {
            playerKey: sourceKey,
            patch: roleStatePatch,
            applyWhenInactive: true,
          },
        ]
      : [];

    const labels = picked
      .map((idx) => formatPlayerLabel(players, idx))
      .join("、");
    return {
      suppressGenericReminder: true,
      clearRoleReminders,
      reminders,
      roleStateUpdates,
      eventText: picked.length
        ? `疯子今晚选择了 ${labels}（已贴被选择标记，请在真恶魔回合告知真恶魔）`
        : "疯子今晚未选择攻击目标",
    };
  },
};
