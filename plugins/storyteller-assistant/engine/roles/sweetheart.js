export default {
  id: "sweetheart",
  deathTrigger: "death",
  instantDeathEvent: true,
  worksWhenDead: true,
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: { lifecycle: "continuous", effect: "drunk" },
  },
};
