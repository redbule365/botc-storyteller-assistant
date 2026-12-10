export default {
  id: "vortox",
  globalModifiers: ["townsfolkInformationMustBeFalse"],
  winConditions: ["evilWinsWithoutExecution"],
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
  },
};

