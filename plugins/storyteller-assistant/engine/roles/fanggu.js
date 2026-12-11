import { formatPlayerLabel } from "../rules";

export default {
  id: "fanggu",
  action: { players: 1, reminderIndex: 0 },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
    1: { lifecycle: "usage", effect: "abilityUsed" },
  },
  onUse({ players, roles, step, night, selectedPlayerIndexes }) {
    const sourceIndex = step.actorIndexes[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const fangGu = roles.get("fanggu");
    const jumpUsed = players.some((player) =>
      (player.reminders || []).some(
        (reminder) =>
          reminder.role === "fanggu" && reminder.name === fangGu.reminders[1],
      ),
    );
    if (!source || !target || target.role?.team !== "outsider" || jumpUsed) {
      return {};
    }

    return {
      suppressDemonKill: true,
      suppressGenericReminder: true,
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
            effect: "abilityUsed",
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
