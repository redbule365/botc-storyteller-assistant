export default {
  id: "sweetheart",
  deathTrigger: "death",
  worksWhenDead: true,
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: { lifecycle: "continuous", effect: "drunk" },
  },
};
