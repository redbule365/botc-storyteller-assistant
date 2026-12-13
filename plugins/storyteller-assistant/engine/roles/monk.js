export default {
  id: "monk",
  action: {
    players: 1,
    excludeSelf: true,
    reminderIndex: 0,
    uniqueReminder: true,
  },
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "monkProtected",
      sourceBound: true,
      expires: "nextDawn",
    },
  },
};
