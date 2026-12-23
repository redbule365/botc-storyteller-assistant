export default {
  id: "hundun",
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "duration", effect: "poisoned", expires: "nextDusk" },
  },
};
