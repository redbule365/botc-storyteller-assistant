import { isPlayerSoberAndHealthy } from "../rules/players";

export const findActivePolitician = (players = [], roles = null) => {
  const index = players.findIndex(
    (player) =>
      player?.role?.id === "politician" &&
      isPlayerSoberAndHealthy(player, roles),
  );
  if (index < 0) return null;
  return { index, player: players[index] };
};

export default {
  id: "politician",
  worksWhenDead: true,
};
