import {
  getReminderDefinition,
  isSourceBoundReminder,
  reminderHasEffect,
} from "../../engine/rules";
import { evaluateCannibalExecution } from "../../engine/roles/cannibal";
import { LEVIATHAN_MAX_DAYS } from "../../engine/roles/leviathan";

export const SUSPENDED_EFFECTS_KEY = "__suspendedContinuousEffects";

export const keepDemonKillReminder = (reminder, roles) =>
  reminderHasEffect(reminder, "killedByDemon", roles);

export const clearRoleReminder = (commit, { role, name = "" }) => {
  commit(
    "players/filterAllReminders",
    (reminder) =>
      reminder.role !== role || (Boolean(name) && reminder.name !== name),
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
    .filter(({ player }) => player.role?.id === "cannibal" && !player.isDead);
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
    if (evaluation.poisoned) {
      commit(
        "players/setGainedRole",
        { playerIndex: cannibalIndex, role: {} },
        { root: true },
      );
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
    } else if (evaluation.gainedRole) {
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
        definition.expires === "nextDusk" &&
        reminder.storytellerNight < night
      ) {
        return false;
      }
      return true;
    },
    { root: true },
  );
};
