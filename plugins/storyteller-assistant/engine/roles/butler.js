export default {
  id: "butler",
  action: {
    players: 1,
    excludeSelf: true,
    reminderIndex: 0,
    uniqueReminder: true,
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "master",
      sourceBound: true,
      expires: "nextDusk",
    },
  },
};
