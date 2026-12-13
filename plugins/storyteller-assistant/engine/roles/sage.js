import { reminderHasEffect } from "../rules";

export const findSageKillerIndex = ({
  player,
  players = [],
  roles,
  night,
} = {}) => {
  if (!player || !players.length) return -1;
  const killReminders = (player.reminders || []).filter(
    (reminder) =>
      reminderHasEffect(reminder, "killedByDemon", roles) &&
      (night === undefined || reminder.storytellerNight === night),
  );
  const latestReminder = killReminders[killReminders.length - 1];
  if (latestReminder?.storytellerSourceId) {
    const bySourceId = players.findIndex(
      (candidate, index) =>
        (candidate?.storytellerId || candidate?.id || String(index)) ===
        latestReminder.storytellerSourceId,
    );
    if (bySourceId >= 0) return bySourceId;
  }
  if (latestReminder?.role) {
    const aliveMatch = players.findIndex(
      (candidate) =>
        candidate?.role?.id === latestReminder.role && !candidate.isDead,
    );
    if (aliveMatch >= 0) return aliveMatch;
    const anyMatch = players.findIndex(
      (candidate) => candidate?.role?.id === latestReminder.role,
    );
    if (anyMatch >= 0) return anyMatch;
  }
  const aliveDemon = players.findIndex(
    (candidate) => candidate?.role?.team === "demon" && !candidate.isDead,
  );
  if (aliveDemon >= 0) return aliveDemon;
  return players.findIndex((candidate) => candidate?.role?.team === "demon");
};

export default {
  id: "sage",
  information: true,
  deathTrigger: "demonKill",
  worksWhenDead: true,
  action: {
    players: 2,
    excludeSelf: true,
    excludeTravelers: true,
    selectionMode: "sage",
  },
};
