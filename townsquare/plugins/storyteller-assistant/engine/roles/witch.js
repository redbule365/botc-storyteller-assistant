export default {
  id: "witch",
  shouldWake({ players }) {
    return players.filter((player) => !player.isDead).length > 3;
  },
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "cursed",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
};
