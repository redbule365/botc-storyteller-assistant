export default {
  id: "xaan",
  playerWoke: false,
  reminders: {
    0: { lifecycle: "event", effect: "night1" },
    1: { lifecycle: "event", effect: "night2" },
    2: { lifecycle: "event", effect: "night3" },
    3: {
      lifecycle: "duration",
      effect: "poisoned",
      expires: "dusk",
      sourceBound: true,
    },
  },
  shouldWake: ({ night, initialOutsiderCount }) =>
    night > 0 && night === initialOutsiderCount,
};
