export default {
  id: "seamstress",
  oncePerGame: true,
  usedReminderIndex: 0,
  action: {
    players: 2,
    excludeSelf: true,
    confirmBeforeUse: true,
  },
  reminders: {
    0: { lifecycle: "usage", effect: "abilityUsed" },
  },
};
