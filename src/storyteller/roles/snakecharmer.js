export default {
  id: "snakecharmer",
  action: { players: 1, aliveOnly: true, excludeSelf: true },
  reminders: {
    0: { lifecycle: "continuous", effect: "poisoned" },
  },
  onUse({ players, step, selectedPlayerIndexes }) {
    const actorIndex = step.actorIndexes[0];
    const targetIndex = selectedPlayerIndexes[0];
    const actor = players[actorIndex];
    const target = players[targetIndex];
    if (!actor || !target || target.role.team !== "demon") return {};

    return {
      clearReminders: [{ key: "snakecharmer-poisoned", role: "snakecharmer" }],
      roleSwaps: [
        {
          firstPlayerIndex: actorIndex,
          secondPlayerIndex: targetIndex,
          swapAlignments: true,
        },
      ],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "snakecharmer",
            imageAlt: "snakecharmer",
            name: actor.role.reminders[0],
            lifecycle: "continuous",
            effect: "poisoned",
            storytellerKey: "snakecharmer-poisoned",
          },
        },
      ],
      eventText: `${actor.name}的舞蛇人选中了恶魔${target.name}，双方交换角色与阵营`,
    };
  },
};
