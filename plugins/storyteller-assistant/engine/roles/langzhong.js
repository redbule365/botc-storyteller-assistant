export default {
  id: "langzhong",
  information: true,
  action: { players: 1 },
  onUse({ step, players, selectedPlayerIndexes, secretWord = "", night }) {
    const i = step.sourcePlayerIndex;
    const player = players[i];
    if (!secretWord.trim() || selectedPlayerIndexes.length !== 1) return {};
    return {
      roleStateUpdates: [
        {
          playerKey: player.storytellerId || player.id || String(i),
          patch: {
            secretWord: secretWord.trim(),
            wordNight: night,
            wordTarget: selectedPlayerIndexes[0],
          },
          applyWhenInactive: true,
        },
      ],
      eventText: "郎中得知「" + secretWord.trim() + "」",
    };
  },
};
