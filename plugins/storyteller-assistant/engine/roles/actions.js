export const COMMON_ROLE_ACTIONS = {
  dreamer: { players: 1, excludeSelf: true, excludeTravelers: true },
  klutz: { players: 1, aliveOnly: true },
  barber: { players: 2 },
  witch: { players: 1, reminderIndex: 0, uniqueReminder: true },
  cerenovus: {
    players: 1,
    characters: 1,
    characterTeams: ["townsfolk", "outsider"],
    reminderIndex: 0,
    uniqueReminder: true,
  },
  pithag: { players: 1, characters: 1, characterNotInPlay: true },
  fanggu: { players: 1, reminderIndex: 0 },
  vigormortis: { players: 1, reminderIndex: 0 },
  nodashii: { players: 1, reminderIndex: 0 },
  vortox: { players: 1, reminderIndex: 0 },
};
