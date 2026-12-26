import { formatPlayerLabel } from "../rules";

export default {
  id: "snakecharmer",
  action: { players: 1, aliveOnly: true, excludeSelf: true },
  reminders: {
    0: { lifecycle: "continuous", effect: "poisoned" },
  },
  onUse({ players, roles, step, selectedPlayerIndexes }) {
    const actorIndex = step.actorIndexes[0];
    const targetIndex = selectedPlayerIndexes[0];
    const actor = players[actorIndex];
    const target = players[targetIndex];
    if (!actor || !target || target.role.team !== "demon") return {};

    const actorRoleName = actor.role?.name || "舞蛇人";
    const isDirectSnakeCharmer = actor.role?.id === "snakecharmer";
    const sharedEffects = {
      clearReminders: [{ key: "snakecharmer-poisoned", role: "snakecharmer" }],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "snakecharmer",
            imageAlt: "snakecharmer",
            name: actor.role?.reminders?.[0] || "中毒",
            lifecycle: "continuous",
            effect: "poisoned",
            storytellerKey: "snakecharmer-poisoned",
          },
        },
      ],
      eventText: isDirectSnakeCharmer
        ? `${formatPlayerLabel(
            actor,
            actorIndex,
          )}的舞蛇人选中了恶魔${formatPlayerLabel(
            target,
            targetIndex,
          )}，双方交换角色与阵营`
        : `${formatPlayerLabel(
            actor,
            actorIndex,
          )}以${actorRoleName}获得的舞蛇人能力选中了恶魔${formatPlayerLabel(
            target,
            targetIndex,
          )}，双方交换角色与阵营`,
    };

    if (step.sourceRoleId === "philosopher") {
      const philosopher = roles.get("philosopher");
      if (!philosopher) return {};
      const actorAlignment =
        actor.alignment ||
        (["minion", "demon"].includes(actor.role.team) ? "evil" : "good");
      const targetAlignment =
        target.alignment ||
        (["minion", "demon"].includes(target.role.team) ? "evil" : "good");
      return {
        ...sharedEffects,
        reminders: [
          {
            playerIndex: targetIndex,
            reminder: {
              role: "philosopher",
              imageAlt: "philosopher",
              name: "中毒",
              lifecycle: "continuous",
              effect: "poisoned",
              storytellerKey: "snakecharmer-poisoned",
            },
          },
        ],
        roleChanges: [
          {
            playerIndex: actorIndex,
            role: target.role,
            preserveAlignment: true,
          },
          {
            playerIndex: targetIndex,
            role: philosopher,
            preserveAlignment: true,
          },
        ],
        alignmentChanges: [
          { playerIndex: actorIndex, alignment: targetAlignment },
          { playerIndex: targetIndex, alignment: actorAlignment },
        ],
        eventText: `${formatPlayerLabel(
          actor,
          actorIndex,
        )}以哲学家获得的舞蛇人能力选中了恶魔${formatPlayerLabel(
          target,
          targetIndex,
        )}；前者变成恶魔，后者变成中毒的哲学家，双方交换阵营`,
      };
    }

    return {
      ...sharedEffects,
      roleSwaps: [
        {
          firstPlayerIndex: actorIndex,
          secondPlayerIndex: targetIndex,
          swapAlignments: true,
        },
      ],
    };
  },
};
