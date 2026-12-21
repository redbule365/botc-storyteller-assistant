import {
  formatPlayerLabel,
  getPlayerRealRoleId,
  isPlayerActuallyAlive,
} from "../rules";
import { isTeensyvilleEdition } from "@/teensyville";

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
  getStepConfig({ phase, players, roles, night, nonTravelers, edition }) {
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
            multiSelect: true,
            minPlayers: 0,
            maxPlayers: 1,
            selectionMode: "lunatic",
          },
        };
      }
      return { action: null };
    }
    if (info.needsNightAttackChoice) {
      return {
        action: {
          players: 3,
          multiSelect: true,
          minPlayers: 0,
          maxPlayers: 3,
          selectionMode: "lunatic",
        },
      };
    }
    return { action: null };
  },
  onUse({ players, roles, night, selectedPlayerIndexes = [] }) {
    const lunaticRole = roles?.get?.("lunatic");
    const reminderNames = lunaticRole?.reminders?.length
      ? lunaticRole.reminders
      : ["被选择1", "被选择2", "被选择3"];
    const clearRoleReminders = reminderNames.map((name) => ({
      role: "lunatic",
      name,
    }));

    const picked = selectedPlayerIndexes.slice(0, 3);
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

    const labels = picked
      .map((idx) => formatPlayerLabel(players, idx))
      .join("、");
    return {
      suppressGenericReminder: true,
      clearRoleReminders,
      reminders,
      eventText: picked.length
        ? `疯子今晚选择了 ${labels}（已贴被选择标记，请在真恶魔回合告知真恶魔）`
        : "疯子今晚未选择攻击目标",
    };
  },
};
