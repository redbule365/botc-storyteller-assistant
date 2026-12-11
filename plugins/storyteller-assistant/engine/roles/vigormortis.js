export const getVigormortisPoisonCandidates = (players, minionIndex) => {
  if (minionIndex < 0 || players.length < 2) return [];
  const targets = [];
  for (const direction of [-1, 1]) {
    for (let distance = 1; distance < players.length; distance += 1) {
      const index =
        (minionIndex + direction * distance + players.length) % players.length;
      if (players[index].role?.team === "townsfolk") {
        targets.push(index);
        break;
      }
    }
  }
  return [...new Set(targets)];
};

export default {
  id: "vigormortis",
  action: {
    players: 2,
    selectionMode: "vigormortis",
    reminderIndex: 0,
    reminderTargets: "first",
  },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: {
      lifecycle: "continuous",
      effect: "retainedAbility",
      sourceBound: true,
    },
    2: {
      lifecycle: "continuous",
      effect: "poisoned",
      sourceBound: true,
    },
  },
  onUse({ players, roles, selectedPlayerIndexes }) {
    const killedIndex = selectedPlayerIndexes[0];
    const poisonedIndex = selectedPlayerIndexes[1];
    const killed = players[killedIndex];
    if (!killed || killed.role?.team !== "minion") return {};

    const reminders = [
      {
        playerIndex: killedIndex,
        reminder: {
          role: "vigormortis",
          imageAlt: "vigormortis",
          name: roles.get("vigormortis").reminders[1],
          lifecycle: "continuous",
          effect: "retainedAbility",
          sourceBound: true,
          storytellerKey: `vigormortis-ability-${
            killed.storytellerId || killedIndex
          }`,
        },
      },
    ];
    if (poisonedIndex !== undefined) {
      reminders.push({
        playerIndex: poisonedIndex,
        reminder: {
          role: "vigormortis",
          imageAlt: "vigormortis",
          name: roles.get("vigormortis").reminders[2],
          lifecycle: "continuous",
          effect: "poisoned",
          sourceBound: true,
          storytellerKey: `vigormortis-poison-${
            killed.storytellerId || killedIndex
          }`,
        },
      });
    }
    return { reminders };
  },
};
