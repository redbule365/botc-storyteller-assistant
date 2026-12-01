export default {
  id: "barber",
  deathTrigger: "death",
  worksWhenDead: true,
  action: { players: 2, excludeOtherDemons: true },
  onUse({ selectedPlayerIndexes }) {
    if (selectedPlayerIndexes.length !== 2) return {};
    return {
      roleSwaps: [
        {
          firstPlayerIndex: selectedPlayerIndexes[0],
          secondPlayerIndex: selectedPlayerIndexes[1],
          swapAlignments: false,
        },
      ],
    };
  },
};
