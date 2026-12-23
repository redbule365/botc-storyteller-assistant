import { isPlayerAbilityActive } from "../rules/players";

export const pixieHasAbility = (player, roleId) =>
  player?.role?.id === "pixie" && player.gainedRole?.id === roleId;

export default {
  id: "pixie",
  information: true,
  action: { players: 1, reminderIndex: 0, uniqueReminder: true },
  reminders: {
    0: { lifecycle: "permanent", effect: "pixieMad" },
    1: { lifecycle: "permanent", effect: "pixieAbility" },
  },
  actor(players, roles) {
    return players.findIndex((p) => p.role?.id === "pixie" &&
      !p.gainedRole?.id && isPlayerAbilityActive(p, roles));
  },
};
