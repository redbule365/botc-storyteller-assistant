import { playerHasEffect } from "./reminders";

const GOOD_TEAMS = new Set(["townsfolk", "outsider"]);
const EVIL_TEAMS = new Set(["minion", "demon"]);

export const defaultAlignmentForRole = (role = {}) => {
  if (GOOD_TEAMS.has(role.team)) return "good";
  if (EVIL_TEAMS.has(role.team)) return "evil";
  return role.team === "traveler" ? "traveler" : "";
};

export const getPlayerAlignment = (player = {}) => {
  const manualAlignment = [...(player.reminders || [])]
    .reverse()
    .find((reminder) => ["good", "evil"].includes(reminder.role));
  return (
    manualAlignment?.role ||
    player.alignment ||
    defaultAlignmentForRole(player.role)
  );
};

export const isPlayerDrunk = (player, roles) =>
  playerHasEffect(player, "drunk", roles);

export const isPlayerPoisoned = (player, roles) =>
  playerHasEffect(player, "poisoned", roles);

export const isPlayerSoberAndHealthy = (player, roles) =>
  !isPlayerDrunk(player, roles) && !isPlayerPoisoned(player, roles);

export const getPlayerHealthStatus = (player, roles) => {
  if (isPlayerPoisoned(player, roles)) return "poisoned";
  if (isPlayerDrunk(player, roles)) return "drunk";
  return "healthy";
};

export const hasRetainedAbility = (player, roles) =>
  playerHasEffect(player, "retainedAbility", roles);

export const isPlayerAbilityActive = (player, roles) => {
  if (!player || !player.role?.id) return false;
  if (player.isDead && !hasRetainedAbility(player, roles)) return false;
  return isPlayerSoberAndHealthy(player, roles);
};

export const findActiveRolePlayers = (players, roleId, roles) =>
  players
    .map((player, playerIndex) => ({ player, playerIndex }))
    .filter(
      ({ player }) =>
        player.role?.id === roleId && isPlayerAbilityActive(player, roles),
    );

export const isRoleAbilityActive = (players, roleId, roles) =>
  findActiveRolePlayers(players, roleId, roles).length > 0;

export const snapshotPlayers = (players = []) =>
  players.map((player) => ({
    id: player.id,
    storytellerId: player.storytellerId,
    roleId: player.role?.id || "",
    gainedRoleId: player.gainedRole?.id || "",
    alignment: getPlayerAlignment(player),
    isDead: Boolean(player.isDead),
    isVoteless: Boolean(player.isVoteless),
    isMarked: Boolean(player.isMarked),
    reminders: (player.reminders || []).map((reminder) => ({ ...reminder })),
  }));

export const samePlayerSnapshot = (first = [], second = []) =>
  JSON.stringify(first) === JSON.stringify(second);

export const hydratePlayerSnapshot = (snapshot = [], roles) =>
  snapshot.map((player) => ({
    ...player,
    role: roles.get(player.roleId) || {},
    gainedRole: player.gainedRoleId ? roles.get(player.gainedRoleId) || {} : {},
  }));
