import { findReminderHolderIndex } from "../grimoire";

export const resolveDamselGuess = ({
  players = [],
  targetIndex = -1,
  damselAbilityActive = true,
}) => {
  if (targetIndex < 0 || !players[targetIndex]) {
    return { valid: false, matched: false, winner: "", eventText: "" };
  }
  if (players[targetIndex].role?.id === "damsel" && damselAbilityActive) {
    return {
      valid: true,
      matched: true,
      winner: "evil",
      eventText: "爪牙公开猜中落难少女，邪恶阵营获胜",
    };
  }
  return {
    valid: true,
    matched: false,
    winner: "",
    eventText: "爪牙猜测落难少女失败，本局无法再次猜测",
  };
};

export const isDamselGuessUsed = (players = [], roles = null) => {
  const role =
    roles?.get?.("damsel") ||
    players.find((player) => player.role?.id === "damsel")?.role;
  return (
    findReminderHolderIndex(players, {
      roleId: "damsel",
      reminderName: role?.reminders?.[0] || "已被猜测",
    }) >= 0
  );
};

export default {
  id: "damsel",
  reminders: { 0: { lifecycle: "usage", effect: "guessUsed" } },
};
