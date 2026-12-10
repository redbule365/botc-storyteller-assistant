import { findReminderHolderIndex } from "../grimoire";

const action = {
  characters: 1,
  characterTeams: ["townsfolk", "outsider"],
};

export default {
  id: "philosopher",
  oncePerGame: true,
  action,
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "drunk",
      sourceBound: true,
    },
    1: { lifecycle: "identity", effect: "isPhilosopher" },
  },
  onUse({ players, roles, step, characterId }) {
    const philosopher = players[step.actorIndexes[0]];
    const targetPlayerIndex = players.findIndex(
      (player) => player.role.id === characterId,
    );
    const drunkReminder = philosopher && philosopher.role.reminders[0];
    const selectedRole = roles.get(characterId);
    if (!philosopher || !selectedRole) return {};
    const philosopherKey =
      philosopher.storytellerId || philosopher.id || step.actorIndexes[0];
    const reminders = [];
    if (targetPlayerIndex >= 0 && drunkReminder) {
      reminders.push({
        playerIndex: targetPlayerIndex,
        reminder: {
          role: "philosopher",
          imageAlt: "philosopher",
          name: drunkReminder,
          lifecycle: "continuous",
          effect: "drunk",
          sourceBound: true,
          storytellerKey: `philosopher-drunk-${philosopherKey}`,
        },
      });
    }
    return {
      abilityProjections: [
        {
          playerIndex: step.actorIndexes[0],
          role: selectedRole,
          sourceRoleId: "philosopher",
        },
      ],
      reminders,
    };
  },
  resolveNightRole({ baseRole, player, runtime, roles, players }) {
    if (player?.gainedRole?.id) {
      return roles.get(player.gainedRole.id) || player.gainedRole;
    }
    if (!runtime.used || !runtime.selectedCharacterId) {
      return baseRole;
    }
    const drunkPlayerIndex = findReminderHolderIndex(players, {
      roleId: "philosopher",
      reminderName: baseRole.reminders[0],
    });
    const drunkPlayer = players[drunkPlayerIndex];
    const selectedCharacterId = drunkPlayer
      ? drunkPlayer.role.id
      : runtime.selectedCharacterId;
    return roles.get(selectedCharacterId) || baseRole;
  },
};
