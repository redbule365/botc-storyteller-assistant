import { getPlayerAlignment } from "../rules/players";

const reminders = {
  0: { lifecycle: "permanent", effect: "seen" },
  1: { lifecycle: "continuous", effect: "drunk", sourceBound: true },
};
export default {
  id: "dianxiaoer",
  information: true,
  reminders,
  action: {
    players: 2,
    excludeSelf: true,
    learnAlignment: "good",
    selectionMode: "tbIntro",
  },
  onUse({
    step,
    players,
    roles,
    selectedPlayerIndexes: targets,
    bmrSecondaryIndex = -1,
  }) {
    if (
      targets.length !== 2 ||
      new Set(targets).size !== 2 ||
      targets.some(
        (i) =>
          !players[i] ||
          i === step.sourcePlayerIndex ||
          (step.informationPolicy === "true" &&
            getPlayerAlignment(players[i], roles) !== "good"),
      )
    )
      return {};
    const drunkIndex = targets.includes(bmrSecondaryIndex)
      ? bmrSecondaryIndex
      : targets[1];
    const guestIndex = targets.find((i) => i !== drunkIndex);
    const orderedTargets = [guestIndex, drunkIndex];
    const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? 0;
    const actor = players[actorIndex];
    const key = actor?.storytellerId || actor?.id || String(actorIndex);
    const prefix = `tb-intro-${key}-`;
    return {
      clearStorytellerKeyPrefix: prefix,
      reminders: orderedTargets.map((playerIndex, i) => ({
        playerIndex,
        applyWhenInactive: true,
        reminder: {
          role: "dianxiaoer",
          imageAlt: "dianxiaoer",
          name: roles.get("dianxiaoer").reminders[i],
          storytellerKey: `${prefix}dianxiaoer-${i}`,
          ...reminders[i],
          effect: step.abilityActive ? reminders[i].effect : "seen",
          sourceBound: !!step.abilityActive && i === 1,
        },
      })),
    };
  },
};
