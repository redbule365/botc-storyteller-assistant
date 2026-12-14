import { formatPlayerLabel } from "../rules";
import { isTeensyvilleEdition } from "@/teensyville";

export const evaluateLunaticNight = ({
  players = [],
  night = 1,
  nonTravelers = 0,
  edition = null,
}) => {
  const lunaticIndex = players.findIndex((p) => p.role?.id === "lunatic");
  const demonIndexes = players
    .map((p, idx) => (p.role?.team === "demon" && !p.isDead ? idx : -1))
    .filter((idx) => idx >= 0);
  const demon = demonIndexes.length ? players[demonIndexes[0]] : null;
  const isTeensyville =
    isTeensyvilleEdition(edition) || (nonTravelers > 0 && nonTravelers <= 6);
  const isLeviathanGame = demon?.role?.id === "leviathan";

  return {
    lunaticIndex,
    lunaticLabel:
      lunaticIndex >= 0
        ? formatPlayerLabel(players[lunaticIndex], lunaticIndex)
        : "",
    demonIndexes,
    demonLabel:
      demonIndexes.length > 0
        ? demonIndexes
            .map((idx) => formatPlayerLabel(players[idx], idx))
            .join("、")
        : "",
    isTeensyville,
    isLeviathanGame,
    showFakeMinionsAndBluffs: night === 1 && !isTeensyville,
    needsNightAttackChoice: !isLeviathanGame && night > 1,
  };
};

export default {
  id: "lunatic",
  reminders: {
    0: { lifecycle: "event", effect: "lunaticAttack" },
    1: { lifecycle: "event", effect: "lunaticAttack" },
    2: { lifecycle: "event", effect: "lunaticAttack" },
  },
};
