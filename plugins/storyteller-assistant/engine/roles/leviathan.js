import { getPlayerAlignment, isPlayerAbilityActive } from "../rules";

export const LEVIATHAN_MAX_DAYS = 5;
export const LEVIATHAN_GOOD_EXECUTION_LIMIT = 1;

export const getLeviathanDayFromPlayers = (players = [], roles = null) => {
  const role =
    (roles && typeof roles.get === "function" && roles.get("leviathan")) ||
    players.find((player) => player.role?.id === "leviathan")?.role;
  const dayNames = (role?.reminders || []).slice(0, 5);
  let foundDay = 0;
  players.forEach((player) => {
    (player.reminders || []).forEach((reminder) => {
      if (reminder.role !== "leviathan") return;
      const idx = dayNames.indexOf(reminder.name);
      if (idx >= 0) {
        foundDay = Math.max(foundDay, idx + 1);
      } else {
        const match = String(reminder.name || "").match(/Day\s*(\d+)/i);
        if (match) {
          foundDay = Math.max(foundDay, Number(match[1]) || 0);
        }
      }
    });
  });
  return foundDay;
};

export const countLeviathanGoodExecutions = (players = [], roles = null) => {
  const role =
    (roles && typeof roles.get === "function" && roles.get("leviathan")) ||
    players.find((player) => player.role?.id === "leviathan")?.role;
  const execReminder = role?.reminders?.[5] || "善良被处决";
  let count = 0;
  players.forEach((player) => {
    (player.reminders || []).forEach((reminder) => {
      if (
        reminder.role === "leviathan" &&
        (reminder.name === execReminder ||
          reminder.name === "Good player executed" ||
          reminder.effect === "leviathanGoodExecuted")
      ) {
        count += 1;
      }
    });
  });
  return count;
};

export const findActiveLeviathan = (players = [], roles = null) => {
  const index = players.findIndex(
    (player) =>
      player.role?.id === "leviathan" && isPlayerAbilityActive(player, roles),
  );
  return index >= 0 ? { index, player: players[index] } : null;
};

export const evaluateLeviathanExecution = ({
  players = [],
  executee,
  goodExecutionsBefore = 0,
  roles = null,
}) => {
  const active = findActiveLeviathan(players, roles);
  if (!active || !executee) {
    return {
      active: false,
      evilWins: false,
      isGoodExecutee: false,
      goodExecutions: goodExecutionsBefore,
      warning: "",
      reason: "",
    };
  }
  const isGoodExecutee = getPlayerAlignment(executee) === "good";
  if (!isGoodExecutee) {
    return {
      active: true,
      evilWins: false,
      isGoodExecutee: false,
      goodExecutions: goodExecutionsBefore,
      warning: "",
      reason: "",
    };
  }
  const nextCount = goodExecutionsBefore + 1;
  if (nextCount > LEVIATHAN_GOOD_EXECUTION_LIMIT) {
    return {
      active: true,
      evilWins: true,
      isGoodExecutee: true,
      goodExecutions: nextCount,
      warning: "",
      reason: "利维坦在场且超过一名善良玩家被处决，邪恶阵营获胜",
    };
  }
  return {
    active: true,
    evilWins: false,
    isGoodExecutee: true,
    goodExecutions: nextCount,
    warning:
      "已有 1 名善良玩家被处决！再处决任何善良玩家将导致利维坦直接获胜。",
    reason: "",
  };
};

export const evaluateLeviathanDayEnd = ({
  players = [],
  currentDay = 0,
  roles = null,
}) => {
  const active = findActiveLeviathan(players, roles);
  if (!active) {
    return { evilWins: false, reason: "" };
  }
  if (currentDay >= LEVIATHAN_MAX_DAYS) {
    return {
      evilWins: true,
      reason: "利维坦在场且第五个白天已结束，邪恶阵营获胜",
    };
  }
  return { evilWins: false, reason: "" };
};

export default {
  id: "leviathan",
  reminders: {
    0: { lifecycle: "continuous", effect: "leviathanDay", day: 1 },
    1: { lifecycle: "continuous", effect: "leviathanDay", day: 2 },
    2: { lifecycle: "continuous", effect: "leviathanDay", day: 3 },
    3: { lifecycle: "continuous", effect: "leviathanDay", day: 4 },
    4: { lifecycle: "continuous", effect: "leviathanDay", day: 5 },
    5: { lifecycle: "continuous", effect: "leviathanGoodExecuted" },
  },
};
