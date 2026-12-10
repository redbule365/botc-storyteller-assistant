export default {
  id: "cerenovus",
  action: {
    players: 1,
    characters: 1,
    characterTeams: ["townsfolk", "outsider"],
    reminderIndex: 0,
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "mad",
      sourceBound: true,
      expires: "secondDawn",
    },
  },
};

