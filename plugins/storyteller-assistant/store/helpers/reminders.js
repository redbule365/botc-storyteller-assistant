import bingbi from "../../engine/roles/bingbi";
import {
  formatPlayerLabel,
  getPlayerRealTeam,
  getReminderDefinition,
  isPlayerAbilityActive,
  isSourceBoundReminder,
  reminderHasEffect,
} from "../../engine/rules";
import {
  evaluateCannibalExecution,
  getCannibalExecutedIndex,
  hasCannibalAbility,
} from "../../engine/roles/cannibal";
import { getPlayerAlignment } from "../../engine/rules";
import { LEVIATHAN_MAX_DAYS } from "../../engine/roles/leviathan";
import { COURTIER_DRUNK_INDEX_BY_DAYS } from "../../engine/roles/bmrTownsfolk";

export const SUSPENDED_EFFECTS_KEY = "__suspendedContinuousEffects";

export const keepDemonKillReminder = (reminder, roles) =>
  reminderHasEffect(reminder, "killedByDemon", roles) ||
  reminderHasEffect(reminder, "fangguJumpUsed", roles) ||
  reminder?.storytellerKey === "fanggu-jump-used";

export const clearRoleReminder = (
  commit,
  { role, name = "", sourceKey = "", includeLegacy = true },
) => {
  commit(
    "players/filterAllReminders",
    (reminder) =>
      reminder.role !== role ||
      (Boolean(name) && reminder.name !== name) ||
      (sourceKey &&
        (reminder.storytellerSourceKey
          ? reminder.storytellerSourceKey !== sourceKey
          : !includeLegacy)),
    { root: true },
  );
};

export const clearRemindersByKeyPrefix = (commit, prefix) => {
  if (!prefix) return;
  commit(
    "players/filterAllReminders",
    (reminder) => !String(reminder.storytellerKey || "").startsWith(prefix),
    { root: true },
  );
};

export const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const findPlayerIndexByKey = (players = [], playerKey = "") => {
  if (!playerKey) return -1;
  return players.findIndex(
    (player, index) => getPlayerKey(player, index) === playerKey,
  );
};

export const resolveExecutionPlayerIndex = (players = [], execution = {}) => {
  if (!execution) return -1;
  if (execution.playerKey) {
    const byKey = players.findIndex(
      (player, index) => getPlayerKey(player, index) === execution.playerKey,
    );
    if (byKey >= 0) return byKey;
  }
  if (
    Number.isInteger(execution.playerIndex) &&
    execution.playerIndex >= 0 &&
    execution.playerIndex < players.length
  ) {
    return execution.playerIndex;
  }
  return -1;
};

export const applyUndertakerExecutedReminder = (
  commit,
  { targetIndex, target, roles },
) => {
  const undertakerRole = roles?.get("undertaker");
  const reminderName = undertakerRole?.reminders?.[0];
  if (!reminderName || !target) return;
  clearRoleReminder(commit, { role: "undertaker", name: reminderName });
  commit(
    "players/setManagedReminder",
    {
      playerIndex: targetIndex,
      reminder: {
        role: "undertaker",
        imageAlt: "undertaker",
        name: reminderName,
        lifecycle: "event",
        effect: "executedToday",
        storytellerKey: `undertaker-executed-${getPlayerKey(
          target,
          targetIndex,
        )}`,
      },
    },
    { root: true },
  );
};

export const applyCannibalExecutionEffect = (
  commit,
  { players = [], targetIndex, target, roles },
) => {
  const cannibalRole = roles?.get("cannibal");
  const cannibals = players
    .map((player, index) => ({ player, index }))
    .filter(
      ({ player }) =>
        (player.role?.id === "cannibal" ||
          player.gainedRole?.id === "cannibal") &&
        !player.isDead,
    );
  if (!cannibalRole || !cannibals.length || !target) return;

  const poisonedReminderName = cannibalRole.reminders?.[0] || "中毒";
  const executedReminderName = cannibalRole.reminders?.[1] || "死于处决";

  clearRoleReminder(commit, { role: "cannibal", name: executedReminderName });
  commit(
    "players/setManagedReminder",
    {
      playerIndex: targetIndex,
      reminder: {
        role: "cannibal",
        imageAlt: "cannibal",
        name: executedReminderName,
        lifecycle: "continuous",
        effect: "cannibalExecuted",
        storytellerKey: `cannibal-executed-${getPlayerKey(
          target,
          targetIndex,
        )}`,
      },
    },
    { root: true },
  );

  const evaluation = evaluateCannibalExecution({
    executee: target,
    executeeIndex: targetIndex,
    roles,
  });

  clearRoleReminder(commit, { role: "cannibal", name: poisonedReminderName });

  cannibals.forEach(({ player: cannibal, index: cannibalIndex }) => {
    const isDirectCannibal = cannibal.role?.id === "cannibal";
    if (evaluation.poisoned) {
      if (isDirectCannibal) {
        commit(
          "players/setGainedRole",
          { playerIndex: cannibalIndex, role: {} },
          { root: true },
        );
      }
      commit(
        "players/setManagedReminder",
        {
          playerIndex: cannibalIndex,
          reminder: {
            role: "cannibal",
            imageAlt: "cannibal",
            name: poisonedReminderName,
            lifecycle: "continuous",
            effect: "poisoned",
            sourceBound: true,
            storytellerKey: `cannibal-poisoned-${getPlayerKey(
              cannibal,
              cannibalIndex,
            )}`,
          },
        },
        { root: true },
      );
    } else if (evaluation.gainedRole && isDirectCannibal) {
      commit(
        "players/setGainedRole",
        { playerIndex: cannibalIndex, role: evaluation.gainedRole },
        { root: true },
      );
    }
  });

  if (evaluation.reason) {
    commit("addEvent", {
      type: evaluation.poisoned ? "warning" : "status",
      text: evaluation.reason,
    });
  }
};

export const syncCannibalPoisonedState = (commit, { players = [], roles }) => {
  const cannibalRole = roles?.get("cannibal");
  if (!cannibalRole) return;
  const poisonedReminderName = cannibalRole.reminders?.[0] || "中毒";
  const executedIndex = getCannibalExecutedIndex(players, roles);
  const executee = executedIndex >= 0 ? players[executedIndex] : null;
  const shouldPoison =
    Boolean(executee) && getPlayerAlignment(executee) === "evil";

  const desiredTargets = shouldPoison
    ? players
        .map((player, index) => ({ player, index }))
        .filter(({ player }) => hasCannibalAbility(player) && !player.isDead)
        .map(({ player, index }) => ({
          playerIndex: index,
          storytellerKey: `cannibal-poisoned-${getPlayerKey(player, index)}`,
        }))
    : [];

  const desiredKeys = desiredTargets
    .map(
      ({ playerIndex, storytellerKey }) => `${playerIndex}:${storytellerKey}`,
    )
    .sort();
  const currentKeys = [];
  players.forEach((player, playerIndex) => {
    (player.reminders || []).forEach((reminder) => {
      if (
        reminder.role === "cannibal" &&
        reminder.name === poisonedReminderName
      ) {
        currentKeys.push(`${playerIndex}:${reminder.storytellerKey || ""}`);
      }
    });
  });
  currentKeys.sort();
  if (
    desiredKeys.length === currentKeys.length &&
    desiredKeys.every((key, index) => key === currentKeys[index])
  ) {
    return;
  }

  clearRoleReminder(commit, { role: "cannibal", name: poisonedReminderName });
  desiredTargets.forEach(({ playerIndex, storytellerKey }) => {
    commit(
      "players/setManagedReminder",
      {
        playerIndex,
        reminder: {
          role: "cannibal",
          imageAlt: "cannibal",
          name: poisonedReminderName,
          lifecycle: "continuous",
          effect: "poisoned",
          sourceBound: true,
          storytellerKey,
        },
      },
      { root: true },
    );
  });
};

export const applyLeviathanNightDayReminder = (
  commit,
  { players = [], night = 1, roles },
) => {
  const leviathanRole = roles?.get("leviathan");
  const leviathans = players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => player.role?.id === "leviathan" && !player.isDead);
  if (!leviathanRole || !leviathans.length) return 0;

  const dayNum = Math.min(Math.max(1, Number(night) || 1), LEVIATHAN_MAX_DAYS);
  const dayNames = (leviathanRole.reminders || []).slice(0, LEVIATHAN_MAX_DAYS);
  dayNames.forEach((name) => {
    clearRoleReminder(commit, { role: "leviathan", name });
  });
  const reminderName = dayNames[dayNum - 1];
  if (!reminderName) return dayNum;

  leviathans.forEach(({ player, index }) => {
    commit(
      "players/setManagedReminder",
      {
        playerIndex: index,
        reminder: {
          role: "leviathan",
          imageAlt: "leviathan",
          name: reminderName,
          lifecycle: "continuous",
          effect: "leviathanDay",
          day: dayNum,
          storytellerKey: `leviathan-day-${getPlayerKey(player, index)}`,
        },
      },
      { root: true },
    );
  });

  return dayNum;
};

export const clearStorytellerReminder = (commit, { key, role }) => {
  commit(
    "players/filterAllReminders",
    (reminder) =>
      reminder.storytellerKey !== key &&
      (!role || reminder.role !== role || !reminder.storytellerKey),
    { root: true },
  );
};

export const clearInactiveContinuousReminders = (
  commit,
  { inactiveRoleIds, roles },
) => {
  const inactive = new Set(inactiveRoleIds || []);
  commit(
    "players/filterAllReminders",
    (reminder) =>
      !inactive.has(reminder.role) || !isSourceBoundReminder(reminder, roles),
    { root: true },
  );
};

export const normalizeReminderMetadata = (commit, { roles, night }) => {
  commit(
    "players/mapAllReminders",
    (reminder) => {
      const definition = getReminderDefinition(reminder, roles);
      if (!definition.lifecycle && !definition.effect) return reminder;
      return {
        ...reminder,
        ...definition,
        storytellerNight:
          reminder.storytellerNight ||
          (definition.lifecycle === "duration" ||
          definition.effect === "killedByDemon"
            ? night
            : undefined),
      };
    },
    { root: true },
  );
};

export const expireRoleReminders = (commit, { timing, night, roles }) => {
  commit(
    "players/filterAllReminders",
    (reminder) => {
      const definition = getReminderDefinition(reminder, roles);
      if (!reminder.storytellerNight) return true;
      if (
        timing === "dawn" &&
        definition.expires === "nextDawn" &&
        reminder.storytellerNight <= night
      ) {
        return false;
      }
      if (
        timing === "dawn" &&
        definition.expires === "secondDawn" &&
        reminder.storytellerNight < night
      ) {
        return false;
      }
      if (
        timing === "night" &&
        ["dusk", "nextDusk"].includes(definition.expires) &&
        reminder.storytellerNight < night
      ) {
        return false;
      }
      return true;
    },
    { root: true },
  );
};

export const tickCourtierDrunkReminders = (commit, { roles, night }) => {
  const courtierRole = roles?.get?.("courtier");
  const names = courtierRole?.reminders || [
    "醉酒1",
    "醉酒2",
    "醉酒3",
    "失去能力",
  ];
  const resolveDays = (reminder) => {
    if (Number.isInteger(reminder.courtierDays)) return reminder.courtierDays;
    if (reminder.name === names[2]) return 3;
    if (reminder.name === names[1]) return 2;
    if (reminder.name === names[0]) return 1;
    return 0;
  };
  commit(
    "players/filterAllReminders",
    (reminder) => {
      if (reminder.role !== "courtier") return true;
      const days = resolveDays(reminder);
      if (days <= 0) return true;
      // Don't tick reminders placed tonight
      if (reminder.storytellerNight && reminder.storytellerNight >= night) {
        return true;
      }
      return days > 1;
    },
    { root: true },
  );
  commit(
    "players/mapAllReminders",
    (reminder) => {
      if (reminder.role !== "courtier") return reminder;
      const days = resolveDays(reminder);
      if (days <= 1) return reminder;
      if (reminder.storytellerNight && reminder.storytellerNight >= night) {
        return reminder;
      }
      const nextDays = days - 1;
      const nextIdx = COURTIER_DRUNK_INDEX_BY_DAYS[nextDays];
      return {
        ...reminder,
        courtierDays: nextDays,
        name: names[nextIdx] || `醉酒${nextDays}`,
      };
    },
    { root: true },
  );
};

export const applyMinstrelDrunkEffect = (
  commit,
  { players = [], roles, night = 1 },
) => {
  const activeMinstrels = players
    .map((player, index) => ({ player, index }))
    .filter(
      ({ player }) =>
        player.role?.id === "minstrel" && isPlayerAbilityActive(player, roles),
    );
  if (!activeMinstrels.length) return false;
  const minstrelRole = roles?.get?.("minstrel");
  const reminderName = minstrelRole?.reminders?.[0] || "全员醉酒";
  const minstrelIndexSet = new Set(activeMinstrels.map((item) => item.index));

  clearRoleReminder(commit, { role: "minstrel", name: reminderName });
  players.forEach((player, index) => {
    if (!player || player.role?.team === "traveler") return;
    if (minstrelIndexSet.has(index)) return;
    commit(
      "players/setManagedReminder",
      {
        playerIndex: index,
        reminder: {
          role: "minstrel",
          imageAlt: "minstrel",
          name: reminderName,
          lifecycle: "duration",
          effect: "drunk",
          sourceBound: true,
          expires: "nextDusk",
          storytellerNight: (Number(night) || 1) + 1,
          storytellerKey: `minstrel-drunk-${getPlayerKey(player, index)}`,
        },
      },
      { root: true },
    );
  });
  commit("addEvent", {
    type: "status",
    text: "吟游诗人能力触发：除吟游诗人与旅行者外，全员醉酒直到明天黄昏",
  });
  return true;
};

export const markDayDeathReminders = (
  commit,
  { players = [], targetIndex, target, roles, night = 1 },
) => {
  if (!target) return;
  const nextNight = (Number(night) || 1) + 1;

  if (target.role?.id === "bingbi" || target.gainedRole?.id === "bingbi") {
    commit(
      "players/setManagedReminder",
      {
        playerIndex: targetIndex,
        reminder: {
          role: "bingbi",
          imageAlt: "bingbi",
          name: roles.get("bingbi").reminders[0],
          ...bingbi.reminders[0],
          storytellerNight: nextNight,
          storytellerKey: `bingbi-day-${getPlayerKey(target, targetIndex)}`,
        },
      },
      { root: true },
    );
  }

  // Zombuul: track that someone died today
  const zombuulRole = roles?.get?.("zombuul");
  const zombuulDiedName = zombuulRole?.reminders?.[1] || "死于今日";
  players.forEach((player, idx) => {
    if (player.role?.id !== "zombuul") return;
    commit(
      "players/setManagedReminder",
      {
        playerIndex: idx,
        reminder: {
          role: "zombuul",
          imageAlt: "zombuul",
          name: zombuulDiedName,
          lifecycle: "duration",
          effect: "zombuulDiedToday",
          expires: "nextDawn",
          storytellerNight: nextNight,
          storytellerKey: `zombuul-died-today-${getPlayerKey(player, idx)}`,
        },
      },
      { root: true },
    );
  });

  // Godfather: track if an Outsider died today
  const hasGodfather = players.some((p) => p.role?.id === "godfather");
  if (hasGodfather && getPlayerRealTeam(target, roles) === "outsider") {
    const gfRole = roles?.get?.("godfather");
    const gfDiedName = gfRole?.reminders?.[0] || "死于今日";
    commit(
      "players/setManagedReminder",
      {
        playerIndex: targetIndex,
        reminder: {
          role: "godfather",
          imageAlt: "godfather",
          name: gfDiedName,
          lifecycle: "duration",
          effect: "outsiderDiedToday",
          expires: "nextDawn",
          storytellerNight: nextNight,
          storytellerKey: `godfather-outsider-died-${getPlayerKey(
            target,
            targetIndex,
          )}`,
        },
      },
      { root: true },
    );
  }
};

export const applyFoolUsedReminder = (
  commit,
  { playerIndex, player, roles, night = 1 },
) => {
  if (!player || playerIndex < 0) return;
  const foolRole = roles?.get?.("fool");
  const usedName = foolRole?.reminders?.[0] || "失去能力";
  const playerKey = getPlayerKey(player, playerIndex);
  commit("useRoleAbility", {
    playerIndex,
    playerKey,
    roleId: "fool",
    night,
    scope: "base",
  });
  commit(
    "players/setManagedReminder",
    {
      playerIndex,
      reminder: {
        role: "fool",
        imageAlt: "fool",
        name: usedName,
        lifecycle: "usage",
        effect: "abilityUsed",
        storytellerKey: `ability-used-${playerKey}-fool`,
      },
    },
    { root: true },
  );
};

export const applyZombuulFakeDeath = (commit, { playerIndex, player }) => {
  if (!player || playerIndex < 0) return;
  const playerKey = getPlayerKey(player, playerIndex);
  if (!player.isDead) {
    commit(
      "players/update",
      { player, property: "isDead", value: true },
      { root: true },
    );
  }
  commit("patchRoleState", {
    playerKey,
    patch: { zombuulUsedFakeLife: true },
  });
  commit(
    "players/setManagedReminder",
    {
      playerIndex,
      reminder: {
        role: "zombuul",
        imageAlt: "zombuul",
        name: "假死存活",
        lifecycle: "identity",
        effect: "zombuulFakeDead",
        storytellerKey: `zombuul-fake-dead-${playerKey}`,
      },
    },
    { root: true },
  );
};

export const clearZombuulFakeDeath = (commit, { playerIndex, player }) => {
  if (!player || playerIndex < 0) return;
  const playerKey = getPlayerKey(player, playerIndex);
  clearStorytellerReminder(commit, { key: `zombuul-fake-dead-${playerKey}` });
  commit(
    "players/filterAllReminders",
    (reminder) =>
      !(reminder.role === "zombuul" && reminder.effect === "zombuulFakeDead"),
    { root: true },
  );
};

export const applyResurrection = (commit, { playerIndex, player, roles }) => {
  if (!player || playerIndex < 0) return;
  const playerKey = getPlayerKey(player, playerIndex);
  if (player.isDead) {
    commit(
      "players/update",
      { player, property: "isDead", value: false },
      { root: true },
    );
  }
  if (player.isVoteless) {
    commit(
      "players/update",
      { player, property: "isVoteless", value: false },
      { root: true },
    );
  }
  // Remove any abilityUsed reminders on the resurrected player so they regain a fresh ability
  const remainingReminders = (player.reminders || []).filter(
    (reminder) => !reminderHasEffect(reminder, "abilityUsed", roles),
  );
  if (remainingReminders.length !== (player.reminders || []).length) {
    commit(
      "players/update",
      { player, property: "reminders", value: remainingReminders },
      { root: true },
    );
  }
  commit("clearPlayerRoleState", playerKey);
  commit("addEvent", {
    type: "status",
    text: `${formatPlayerLabel(player, playerIndex)} 复活并恢复新鲜能力`,
  });
};
