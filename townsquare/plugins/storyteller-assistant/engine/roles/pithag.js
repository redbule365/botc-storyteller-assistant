export default {
  id: "pithag",
  action: { players: 1, characters: 1, characterNotInPlay: true },
  onUse({ players, roles, selectedPlayerIndexes, characterId }) {
    const playerIndex = selectedPlayerIndexes[0];
    const player = players[playerIndex];
    const role = roles.get(characterId);
    if (!player || !role) return {};
    if (players.some((candidate) => candidate.role?.id === characterId)) {
      return { eventText: "麻脸巫婆选择了在场角色，没有发生角色变化" };
    }
    const demonCreated = role.team === "demon";
    let arbitraryDeathRecommendation = "";
    if (demonCreated && player.role?.team === "demon") {
      arbitraryDeathRecommendation = "原恶魔变换种类，建议本夜无人死亡";
    } else if (demonCreated && player.alignment === "evil") {
      arbitraryDeathRecommendation =
        "创造了新的邪恶恶魔，建议原恶魔与另一名玩家死亡";
    } else if (demonCreated) {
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
      arbitraryDeathsTonight: demonCreated,
      arbitraryDeathRecommendation,
      configureEvilTwinPlayerIndex:
        role.id === "eviltwin" ? playerIndex : -1,
      eventText: `${player.name}变成了${role.name}`,
    };
  },
};
