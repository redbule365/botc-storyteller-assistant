import {
  formatPlayerLabel,
  getPlayerRealTeam,
  isPlayerTheDrunk,
} from "../rules";

export default {
  id: "fanggu",
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "usage", effect: "fangguJumpUsed" },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes,
    fangguJumpUsed = false,
  }) {
    const sourceIndex = step.actorIndexes[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const fangGu = roles.get("fanggu");
    const jumpUsed =
      Boolean(fangguJumpUsed) ||
      players.some((player) =>
        (player.reminders || []).some(
          (reminder) =>
            reminder.role === "fanggu" &&
            (reminder.name === fangGu?.reminders?.[1] ||
              reminder.storytellerKey === "fanggu-jump-used" ||
              reminder.effect === "fangguJumpUsed"),
        ),
      );
    if (
      !source ||
      !target ||
      getPlayerRealTeam(target, roles) !== "outsider" ||
      jumpUsed
    ) {
      return {};
    }

    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
      markFangguJumpUsed: true,
      ...(isPlayerTheDrunk(target, roles)
        ? { clearReminders: [{ role: "drunk" }] }
        : {}),
      deaths: [sourceIndex],
      roleChanges: [
        {
          playerIndex: targetIndex,
          role: fangGu,
          preserveAlignment: true,
        },
      ],
      alignmentChanges: [{ playerIndex: targetIndex, alignment: "evil" }],
      reminders: [
        {
          playerIndex: sourceIndex,
          reminder: {
            role: "fanggu",
            imageAlt: "fanggu",
            name: fangGu.reminders[0],
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `fanggu-dead-${
              source.storytellerId || sourceIndex
            }`,
          },
        },
        {
          playerIndex: targetIndex,
          reminder: {
            role: "fanggu",
            imageAlt: "fanggu",
            name: fangGu.reminders[1],
            lifecycle: "usage",
            effect: "fangguJumpUsed",
            storytellerKey: "fanggu-jump-used",
          },
        },
      ],
      eventText: `${formatPlayerLabel(
        target,
        targetIndex,
      )}成为邪恶的方古，原方古${formatPlayerLabel(source, sourceIndex)}死亡`,
    };
  },
};
