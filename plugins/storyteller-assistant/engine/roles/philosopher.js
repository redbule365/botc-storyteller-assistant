import { getPlayerSourceRoleId } from "../grimoire";
import { isPlayerAbilityActive } from "../rules";

const action = {
  characters: 1,
  characterTeams: ["townsfolk", "outsider"],
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const getPhilosopherTargetRoleId = (player, roles) => {
  if (!player) return "";
  if (getPlayerSourceRoleId(player, roles) !== "philosopher") return "";
  if (player.gainedRole?.id) {
    return player.gainedRole.id;
  }
  if (player.role?.id && player.role.id !== "philosopher") {
    return player.role.id;
  }
  return "";
};

export const getPhilosopherDrunkTargets = (players = [], roles) => {
  const targets = [];
  const seenKeys = new Set();
  players.forEach((source, sourceIndex) => {
    const targetRoleId = getPhilosopherTargetRoleId(source, roles);
    if (!targetRoleId || !isPlayerAbilityActive(source, roles)) return;
    const philosopherKey = getPlayerKey(source, sourceIndex);
    const storytellerKey = `philosopher-drunk-${philosopherKey}`;
    players.forEach((candidate, candidateIndex) => {
      if (candidateIndex === sourceIndex) return;
      if (candidate?.role?.id !== targetRoleId) return;
      const dedupeKey = `${candidateIndex}:${storytellerKey}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      targets.push({
        playerIndex: candidateIndex,
        storytellerKey,
        targetRoleId,
      });
    });
  });
  return targets;
};

export default {
  id: "philosopher",
  oncePerGame: true,
  consumesWhenInactive: true,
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
    const selectedRole = roles.get(characterId);
    if (!philosopher || !selectedRole) return {};
    return {
      abilityProjections: [
        {
          playerIndex: step.actorIndexes[0],
          role: selectedRole,
          sourceRoleId: "philosopher",
        },
      ],
    };
  },
  resolveNightRole({ baseRole, player, runtime, roles }) {
    if (player?.gainedRole?.id) {
      return roles.get(player.gainedRole.id) || player.gainedRole;
    }
    if (!runtime?.used || !runtime?.selectedCharacterId) {
      return baseRole;
    }
    return roles.get(runtime.selectedCharacterId) || baseRole;
  },
};
