import { formatPlayerLabel, getPlayerRealTeam, isPlayerDemon } from "../rules";

export const BALLOONIST_TEAM_ORDER = [
  "townsfolk",
  "outsider",
  "minion",
  "demon",
  "traveler",
];

export const BALLOONIST_TEAM_LABELS = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
  traveler: "旅行者",
};

export const getBalloonistLastSeen = (players = [], roles = null) => {
  for (let playerIndex = 0; playerIndex < players.length; playerIndex += 1) {
    const player = players[playerIndex];
    const reminder = (player?.reminders || []).find(
      (item) => item.role === "balloonist",
    );
    if (!reminder) continue;
    const realTeam = isPlayerDemon(player, roles)
      ? "demon"
      : getPlayerRealTeam(player, roles) || player?.role?.team || "";
    const team = BALLOONIST_TEAM_ORDER.includes(reminder.team)
      ? reminder.team
      : BALLOONIST_TEAM_ORDER.includes(realTeam)
      ? realTeam
      : "";
    return {
      playerIndex,
      label: formatPlayerLabel(player, playerIndex),
      roleName: player?.role?.name || player?.role?.id || "",
      team,
      teamLabel: BALLOONIST_TEAM_LABELS[team] || team,
    };
  }
  return null;
};

export const getBalloonistCandidates = ({ players = [], roles = null }) => {
  const lastSeen = getBalloonistLastSeen(players, roles);
  const lastSeenTeam = lastSeen?.team || null;
  const inPlayTeams = new Set();
  const byTeam = {};

  players.forEach((player, playerIndex) => {
    const team = isPlayerDemon(player, roles)
      ? "demon"
      : getPlayerRealTeam(player, roles);
    if (!team || !BALLOONIST_TEAM_ORDER.includes(team)) return;
    inPlayTeams.add(team);
    if (!byTeam[team]) byTeam[team] = [];
    byTeam[team].push({
      playerIndex,
      label: formatPlayerLabel(player, playerIndex),
      roleName: player?.role?.name || player?.role?.id || "",
      team,
      teamLabel: BALLOONIST_TEAM_LABELS[team] || team,
    });
  });

  const availableTeams = BALLOONIST_TEAM_ORDER.filter(
    (team) => inPlayTeams.has(team) && team !== lastSeenTeam,
  );

  return {
    lastSeen,
    lastSeenTeam,
    availableTeams,
    byTeam,
  };
};

export default {
  id: "balloonist",
  information: true,
  action: {
    players: 1,
    excludeSelf: false,
  },
  reminders: {
    0: { lifecycle: "continuous", effect: "balloonistSeen" },
  },
  onUse({ players, roles, selectedPlayerIndexes = [] }) {
    const targetIndex = selectedPlayerIndexes[0];
    if (targetIndex === undefined || targetIndex < 0) return {};
    const target = players[targetIndex];
    if (!target) return {};
    const team = isPlayerDemon(target, roles)
      ? "demon"
      : getPlayerRealTeam(target, roles) || target.role?.team || "";
    const balloonistRole =
      roles && typeof roles.get === "function" ? roles.get("balloonist") : null;
    const reminderName = balloonistRole?.reminders?.[0] || "得知";
    return {
      clearRoleReminders: [{ role: "balloonist" }],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "balloonist",
            imageAlt: "balloonist",
            name: reminderName,
            lifecycle: "continuous",
            effect: "balloonistSeen",
            team,
            storytellerKey: "balloonist-seen",
          },
        },
      ],
    };
  },
};
