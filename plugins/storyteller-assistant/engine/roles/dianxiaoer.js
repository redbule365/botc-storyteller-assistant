import { getPlayerAlignment } from "../rules/players";

const reminders = {
  0: { lifecycle: "permanent", effect: "seen" },
  1: { lifecycle: "continuous", effect: "drunk", sourceBound: true },
};
export default {
  id: "dianxiaoer",
  information: true,
  reminders,
  action: { players: 2, excludeSelf: true, learnAlignment: "good" },
  onUse({ step, players, roles, selectedPlayerIndexes: targets }) {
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
    return {
      reminders: targets.map((playerIndex, i) => ({
        playerIndex,
        applyWhenInactive: true,
        reminder: {
          role: "dianxiaoer",
          imageAlt: "dianxiaoer",
          name: roles.get("dianxiaoer").reminders[i],
          storytellerKey: step.id + "-" + i,
          ...reminders[i],
          effect: step.abilityActive ? reminders[i].effect : "seen",
          sourceBound: !!step.abilityActive && i === 1,
        },
      })),
    };
  },
};
