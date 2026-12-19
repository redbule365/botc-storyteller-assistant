import { formatPlayerLabel, isPlayerActuallyAlive } from "../rules";

export const resolveAlHadikhiaOutcome = ({
  players = [],
  selectedPlayerIndexes = [],
  choices = [],
  roles = null,
}) => {
  const validIndexes = (selectedPlayerIndexes || []).filter(
    (idx) => Number.isInteger(idx) && idx >= 0 && idx < players.length,
  );
  if (validIndexes.length !== 3) {
    return {
      valid: false,
      allLiveKillsAll: false,
      deaths: [],
      revivals: [],
      entries: [],
    };
  }
  const normalizedChoices = validIndexes.map((_, i) =>
    choices[i] === "live" || choices[i] === "die" ? choices[i] : "",
  );
  if (normalizedChoices.some((c) => !c)) {
    return {
      valid: false,
      allLiveKillsAll: false,
      deaths: [],
      revivals: [],
      entries: [],
    };
  }

  const entries = validIndexes.map((playerIndex, order) => {
    const player = players[playerIndex];
    const wasDead = !isPlayerActuallyAlive(player, roles);
    const choice = normalizedChoices[order];
    const wouldBeAliveAfterChoice = choice === "live";
    return {
      order: order + 1,
      playerIndex,
      player,
      wasDead,
      choice,
      wouldBeAliveAfterChoice,
      wouldRevive: wasDead && choice === "live",
      wouldDie: !wasDead && choice === "die",
    };
  });

  const allLiveKillsAll = entries.every(
    (entry) => entry.wouldBeAliveAfterChoice,
  );
  const deaths = [];
  const revivals = [];

  if (allLiveKillsAll) {
    entries.forEach((entry) => {
      deaths.push(entry.playerIndex);
    });
  } else {
    entries.forEach((entry) => {
      if (entry.choice === "live" && entry.wasDead) {
        revivals.push(entry.playerIndex);
      } else if (entry.choice === "die" && !entry.wasDead) {
        deaths.push(entry.playerIndex);
      }
    });
  }

  return {
    valid: true,
    allLiveKillsAll,
    deaths,
    revivals,
    entries,
  };
};

export default {
  id: "alhadikhia",
  action: {
    selectionMode: "alhadikhia",
    players: 3,
  },
  reminders: {
    0: { lifecycle: "night", effect: "alhadikhiaOrder1" },
    1: { lifecycle: "night", effect: "alhadikhiaOrder2" },
    2: { lifecycle: "night", effect: "alhadikhiaOrder3" },
    3: { lifecycle: "night", effect: "killedByDemon" },
    4: { lifecycle: "night", effect: "alhadikhiaChoseLife" },
  },
  onUse({
    players = [],
    roles,
    night,
    selectedPlayerIndexes = [],
    alhadikhiaChoices = [],
  }) {
    const outcome = resolveAlHadikhiaOutcome({
      players,
      selectedPlayerIndexes,
      choices: alhadikhiaChoices,
      roles,
    });
    if (!outcome.valid) {
      return { suppressDemonKill: true };
    }
    const role = roles?.get?.("alhadikhia");
    const orderNames = [
      role?.reminders?.[0] || "1",
      role?.reminders?.[1] || "2",
      role?.reminders?.[2] || "3",
    ];
    const choseDeathName = role?.reminders?.[3] || "选择死";
    const choseLifeName = role?.reminders?.[4] || "选择生";

    const reminders = [];
    outcome.entries.forEach((entry, idx) => {
      reminders.push({
        playerIndex: entry.playerIndex,
        reminder: {
          role: "alhadikhia",
          imageAlt: "alhadikhia",
          name: orderNames[idx],
          lifecycle: "night",
          storytellerKey: `alhadikhia-order-${idx + 1}`,
          storytellerNight: night,
        },
      });
      const isDeathMark = outcome.allLiveKillsAll || entry.choice === "die";
      reminders.push({
        playerIndex: entry.playerIndex,
        reminder: {
          role: "alhadikhia",
          imageAlt: "alhadikhia",
          name: entry.choice === "live" ? choseLifeName : choseDeathName,
          lifecycle: "night",
          effect: isDeathMark ? "killedByDemon" : "alhadikhiaChoseLife",
          storytellerKey: `alhadikhia-choice-${entry.playerIndex}`,
          storytellerNight: night,
        },
      });
    });

    const summaryParts = outcome.entries.map(
      (entry) =>
        `${entry.order}.${formatPlayerLabel(
          entry.player,
          entry.playerIndex,
        )}（${
          entry.choice === "live"
            ? entry.wasDead
              ? "选生·复活"
              : "选生"
            : "选死"
        }）`,
    );
    const suffix = outcome.allLiveKillsAll ? " → 三人皆存活，全部死亡" : "";

    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      clearRoleReminders: [
        { role: "alhadikhia", name: orderNames[0] },
        { role: "alhadikhia", name: orderNames[1] },
        { role: "alhadikhia", name: orderNames[2] },
        { role: "alhadikhia", name: choseDeathName },
        { role: "alhadikhia", name: choseLifeName },
      ],
      deaths: outcome.deaths,
      revivals: outcome.revivals,
      reminders,
      eventText: `哈迪寂亚结算：${summaryParts.join("、")}${suffix}`,
    };
  },
};
