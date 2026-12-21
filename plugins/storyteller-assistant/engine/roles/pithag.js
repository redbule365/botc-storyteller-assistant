import { formatPlayerLabel } from "../rules";

export default {
  id: "pithag",
  action: { players: 1, characters: 1, characterNotInPlay: true },
  onUse({
    players,
    roles,
    selectedPlayerIndexes,
    characterId,
    damselTargetIndex = -1,
    fabled = [],
  }) {
    // 由调用方指定相克目标，无需再检查灯神是否在场。
    void fabled;
    const redirected =
      characterId === "damsel" &&
      damselTargetIndex >= 0 &&
      players[damselTargetIndex];
    const playerIndex = redirected
      ? damselTargetIndex
      : selectedPlayerIndexes[0];
    const note = redirected ? "（灯神相克：由说书人指定落难少女目标）" : "";
    const player = players[playerIndex];
    const role = roles.get(characterId);
    if (!player || !role) return {};
    if (players.some((candidate) => candidate.role?.id === characterId)) {
      return { eventText: `麻脸巫婆选择了在场角色，没有发生角色变化${note}` };
    }
    const previousRole = player.role;
    const becomeDrunkFromTownsfolk =
      role.id === "drunk" && previousRole?.team === "townsfolk";
    const demonCreated = role.team === "demon";
    let arbitraryDeathScenario = "";
    let arbitraryDeathRecommendation = "";
    if (demonCreated && player.role?.team === "demon") {
      arbitraryDeathScenario = "demonChanged";
      arbitraryDeathRecommendation = "原恶魔变换种类，建议本夜无人死亡";
    } else if (demonCreated && player.alignment === "evil") {
      arbitraryDeathScenario = "evilDemonCreated";
      arbitraryDeathRecommendation =
        "创造了新的邪恶恶魔，建议原恶魔与另一名玩家死亡";
    } else if (demonCreated) {
      arbitraryDeathScenario = "goodDemonCreated";
      arbitraryDeathRecommendation = "创造了善良恶魔，建议善良恶魔死亡";
    }
    return {
      roleChanges: [
        {
          playerIndex,
          role,
          preserveAlignment: true,
        },
      ],
      ...(becomeDrunkFromTownsfolk
        ? {
            abilityProjections: [
              {
                playerIndex,
                role: previousRole,
              },
            ],
          }
        : {}),
      arbitraryDeathsTonight: demonCreated,
      arbitraryDeathScenario,
      arbitraryDeathRecommendation,
      eventText: `${formatPlayerLabel(player, playerIndex)}变成了${role.name}${
        becomeDrunkFromTownsfolk ? `（认知覆盖为${previousRole.name}）` : ""
      }${note}`,
    };
  },
};
