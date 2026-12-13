export default {
  id: "poisoner",
  action: {
    players: 1,
    reminderIndex: 0,
    uniqueReminder: true,
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "poisoned",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
};
