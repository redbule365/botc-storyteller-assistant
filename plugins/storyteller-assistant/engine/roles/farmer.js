import { formatPlayerLabel, getPlayerAlignment } from "../rules";

export default {
  id: "farmer",
  deathTrigger: "nightDeath",
  worksWhenDead: true,
  action: { players: 1, aliveOnly: true, excludeSelf: true, goodOnly: true },
  onUse({ players = [], roles, selectedPlayerIndexes = [] }) {
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    const farmerRole = roles?.get?.("farmer");
    if (
      !target ||
      target.isDead ||
      getPlayerAlignment(target) !== "good" ||
      !farmerRole
    )
      return {};
    return {
      roleChanges: [
        { playerIndex: targetIndex, role: farmerRole, preserveAlignment: true },
      ],
      eventText: `农夫夜间死亡，${formatPlayerLabel(
        target,
        targetIndex,
      )}变成了农夫`,
    };
  },
};
