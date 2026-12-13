import { formatPlayerLabel, getPlayerRealTeam } from "../rules";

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

export const getBalloonistReminderIndexForTeam = (team) =>
  BALLOONIST_TEAM_ORDER.indexOf(team);

export const getBalloonistSeenTeams = (players = [], roles = null) => {
  const balloonistRole =
    roles && typeof roles.get === "function" ? roles.get("balloonist") : null;
  const remindersList = balloonistRole?.reminders || [];
  const seenTeams = new Set();

  players.forEach((player) => {
    (player.reminders || []).forEach((reminder) => {
      if (reminder.role !== "balloonist") return;
      const idx = remindersList.indexOf(reminder.name);
      if (idx >= 0 && BALLOONIST_TEAM_ORDER[idx]) {
        seenTeams.add(BALLOONIST_TEAM_ORDER[idx]);
      } else if (
        reminder.team &&
        BALLOONIST_TEAM_ORDER.includes(reminder.team)
      ) {
        seenTeams.add(reminder.team);
      }
    });
  });

  return seenTeams;
};

export const getBalloonistCandidates = ({ players = [], roles = null }) => {
  const seenTeams = getBalloonistSeenTeams(players, roles);
  const inPlayTeams = new Set();
  const byTeam = {};

  players.forEach((player, playerIndex) => {
    const team = getPlayerRealTeam(player, roles);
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

  const unseenTeams = BALLOONIST_TEAM_ORDER.filter(
    (team) => inPlayTeams.has(team) && !seenTeams.has(team),
  );

  return {
    seenTeams: Array.from(seenTeams),
    unseenTeams,
    byTeam,
    exhausted: unseenTeams.length === 0,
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
    0: { lifecycle: "continuous", effect: "balloonistSeen", team: "townsfolk" },
    1: { lifecycle: "continuous", effect: "balloonistSeen", team: "outsider" },
    2: { lifecycle: "continuous", effect: "balloonistSeen", team: "minion" },
    3: { lifecycle: "continuous", effect: "balloonistSeen", team: "demon" },
    4: { lifecycle: "continuous", effect: "balloonistSeen", team: "traveler" },
  },
  onUse({ players, roles, selectedPlayerIndexes = [] }) {
    const targetIndex = selectedPlayerIndexes[0];
    if (targetIndex === undefined || targetIndex < 0) return {};
    const target = players[targetIndex];
    if (!target) return {};
    const team = getPlayerRealTeam(target, roles) || target.role?.team || "";
    const reminderIndex = getBalloonistReminderIndexForTeam(team);
    if (reminderIndex < 0) return {};
    const balloonistRole =
      roles && typeof roles.get === "function" ? roles.get("balloonist") : null;
    const reminderName = balloonistRole?.reminders?.[reminderIndex];
    if (!reminderName) return {};
    return {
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
            storytellerKey: `balloonist-seen-${team}`,
          },
        },
      ],
    };
  },
};
