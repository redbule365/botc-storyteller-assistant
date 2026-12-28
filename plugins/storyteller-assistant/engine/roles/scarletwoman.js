import {
  isPlayerDemon,
  isPlayerHoldingLilMonsta,
  isPlayerAbilityActive,
} from "../rules";

export const findScarletWomanTakeoverTarget = ({
  players = [],
  previous = [],
  roles = null,
}) => {
  if (!players.length) return null;

  const livingDemonsNow = players.filter(
    (player) => !player.isDead && isPlayerDemon(player, roles),
  );
  if (livingDemonsNow.length > 0) return null;

  // Must have had a demon in the game (prefer the one that just died)
  const previousLivingDemon = previous.find(
    (player) => !player.isDead && isPlayerDemon(player, roles),
  );
  const deadDemon =
    previousLivingDemon ||
    players.find((player) => player.isDead && isPlayerDemon(player, roles));
  if (!deadDemon) return null;

  // Official rule: 5 or more non-travelers alive BEFORE the Demon's death
  const livingNonTravelersBefore = previous.length
    ? previous.filter(
        (player) => !player.isDead && player.role?.team !== "traveler",
      ).length
    : players.filter(
        (player) => !player.isDead && player.role?.team !== "traveler",
      ).length + 1;

  if (livingNonTravelersBefore < 5) return null;

  const scarletWomanIndex = players.findIndex(
    (player) =>
      player.role?.id === "scarletwoman" &&
      isPlayerAbilityActive(player, roles),
  );
  if (scarletWomanIndex < 0) return null;

  const demonRoleId = isPlayerHoldingLilMonsta(deadDemon, roles)
    ? "lilmonsta"
    : deadDemon.role?.id || "imp";
  const demonRole =
    (roles && typeof roles.get === "function" && roles.get(demonRoleId)) ||
    deadDemon.role;
  if (!demonRole || !demonRole.id) return null;

  return {
    scarletWomanIndex,
    demonRole,
    livingNonTravelersBefore,
  };
};

export default {
  id: "scarletwoman",
  reminders: {
    0: { lifecycle: "identity", effect: "scarletWomanDemon" },
  },
  shouldWake() {
    // Normal Scarlet Woman does not wake; takeover notification is injected
    // dynamically when runtime.scarletWomanNotifyPending is set.
    return false;
  },
};
