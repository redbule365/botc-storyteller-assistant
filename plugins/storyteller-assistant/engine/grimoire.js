export const findReminderHolderIndex = (
  players,
  { roleId, reminderName = "" },
) => {
  const matches = players
    .map((player, playerIndex) => ({
      playerIndex,
      reminder: (player.reminders || []).find(
        (reminder) =>
          reminder.role === roleId &&
          (!reminderName || reminder.name === reminderName),
      ),
    }))
    .filter(({ reminder }) => reminder);
  const manual = matches.find(({ reminder }) => !reminder.storytellerKey);
  return manual ? manual.playerIndex : matches[0]?.playerIndex ?? -1;
};

export const hasRoleReminder = (player, roleId, reminderName) =>
  (player.reminders || []).some(
    (reminder) =>
      reminder.role === roleId &&
      (!reminderName || reminder.name === reminderName),
  );

export const getEvilTwinPlayerIndex = (players) => {
  const evilTwin = players.find((player) => player.role.id === "eviltwin");
  const reminderName = evilTwin && evilTwin.role.reminders[0];
  if (!reminderName) return -1;
  return findReminderHolderIndex(players, {
    roleId: "eviltwin",
    reminderName,
  });
};

export const getRedHerringPlayerIndex = (players = [], roles = null) => {
  const ftRole =
    (roles && typeof roles.get === "function" && roles.get("fortuneteller")) ||
    players.find((player) => player.role?.id === "fortuneteller")?.role;
  const reminderName = ftRole?.reminders?.[0] || "";
  return findReminderHolderIndex(players, {
    roleId: "fortuneteller",
    reminderName,
  });
};

export const getUndertakerExecutedIndex = (players = [], roles = null) => {
  const role =
    (roles && typeof roles.get === "function" && roles.get("undertaker")) ||
    players.find((player) => player.role?.id === "undertaker")?.role;
  const reminderName = role?.reminders?.[0] || "";
  return findReminderHolderIndex(players, {
    roleId: "undertaker",
    reminderName,
  });
};

export const getPlayerSourceRoleId = (player, roles) => {
  const philosopher = roles?.get("philosopher");
  const identityReminder = philosopher?.reminders?.[1];
  const isPhilosopher = (player?.reminders || []).some(
    (reminder) =>
      reminder.role === "philosopher" &&
      (reminder.effect === "isPhilosopher" ||
        (identityReminder && reminder.name === identityReminder)),
  );
  return isPhilosopher ? "philosopher" : player?.role?.id || "";
};
