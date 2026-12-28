import {
  countPlayerEffect,
  playerHasEffect,
  reminderHasEffect,
} from "./reminders";

const GOOD_TEAMS = new Set(["townsfolk", "outsider"]);
const EVIL_TEAMS = new Set(["minion", "demon"]);

const CIRCLED_SEAT_NUMBERS = [
  "❶",
  "❷",
  "❸",
  "❹",
  "❺",
  "❻",
  "❼",
  "❽",
  "❾",
  "❿",
  "⓫",
  "⓬",
  "⓭",
  "⓮",
  "⓯",
  "⓰",
  "⓱",
  "⓲",
  "⓳",
  "⓴",
];

const CIRCLED_SEAT_TO_NUMBER = Object.fromEntries(
  CIRCLED_SEAT_NUMBERS.map((glyph, idx) => [glyph, String(idx + 1)]),
);

const CIRCLED_SEAT_SEGMENT_RE = /([❶-❿⓫-⓴])([^\s]?)/gu;

const DEFAULT_EMPTY_PLAYER_NAMES = new Set(["空座位"]);

export const parseCircledSeatSegments = (input) => {
  const text = input === null || input === undefined ? "" : String(input);
  if (!text) return [];
  CIRCLED_SEAT_SEGMENT_RE.lastIndex = 0;
  if (!CIRCLED_SEAT_SEGMENT_RE.test(text)) {
    return [{ type: "text", text }];
  }
  CIRCLED_SEAT_SEGMENT_RE.lastIndex = 0;
  const segments = [];
  let cursor = 0;
  let match;
  while ((match = CIRCLED_SEAT_SEGMENT_RE.exec(text)) !== null) {
    if (match.index > cursor) {
      segments.push({ type: "text", text: text.slice(cursor, match.index) });
    }
    segments.push({
      type: "seat",
      seat: CIRCLED_SEAT_TO_NUMBER[match[1]] || match[1],
      anchor: match[2] || "",
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) {
    segments.push({ type: "text", text: text.slice(cursor) });
  }
  return segments;
};

export const formatCircledSeat = (index) => {
  const seatNumber = Number(index) + 1;
  if (!Number.isInteger(seatNumber) || seatNumber < 1) return "";
  return CIRCLED_SEAT_NUMBERS[seatNumber - 1] || `${seatNumber}号`;
};

export const formatPlayerLabel = (playersOrPlayer, index) => {
  const player = Array.isArray(playersOrPlayer)
    ? playersOrPlayer[index]
    : playersOrPlayer;
  const seatNumber = Number(index) + 1;
  const fallbackSeat =
    Number.isInteger(seatNumber) && seatNumber >= 1 ? `${seatNumber}号` : "";
  if (!player) return fallbackSeat;
  const trimmed = (player.name || "").trim();
  if (
    !trimmed ||
    DEFAULT_EMPTY_PLAYER_NAMES.has(trimmed) ||
    (fallbackSeat && trimmed === fallbackSeat)
  ) {
    return fallbackSeat || trimmed;
  }
  const badge = formatCircledSeat(index);
  return badge ? `${badge}${trimmed}` : trimmed;
};

export const defaultAlignmentForRole = (role = {}) => {
  if (GOOD_TEAMS.has(role.team)) return "good";
  if (EVIL_TEAMS.has(role.team)) return "evil";
  return role.team === "traveler" ? "traveler" : "";
};

export const isPlayerHoldingLilMonsta = (player, roles) =>
  playerHasEffect(player, "isLilMonsta", roles) ||
  Boolean(
    player?.reminders?.some(
      (r) =>
        r.role === "lilmonsta" && ["Is the Demon", "是恶魔"].includes(r.name),
    ),
  );
export const isPlayerDemon = (player, roles) =>
  player?.role?.team === "demon" || isPlayerHoldingLilMonsta(player, roles);

export const getPlayerAlignment = (player = {}, roles) => {
  const manualAlignment = [...(player.reminders || [])]
    .reverse()
    .find(
      (r) =>
        ["good", "evil"].includes(r.role) ||
        (r.role === "bountyhunter" &&
          (r.effect === "bountyEvil" || ["邪恶", "Evil"].includes(r.name))),
    );
  return (
    (manualAlignment?.role === "bountyhunter"
      ? "evil"
      : manualAlignment?.role) ||
    (isPlayerTheMarionette(player, roles) && "evil") ||
    player.alignment ||
    defaultAlignmentForRole(player.role)
  );
};

export const isPlayerTheDrunk = (player, roles) => {
  if (!player) return false;
  if (player.role?.id === "drunk") return true;
  const drunkRole =
    roles && typeof roles.get === "function" ? roles.get("drunk") : null;
  const globalName = drunkRole?.remindersGlobal?.[0];
  return (player.reminders || []).some(
    (reminder) =>
      reminder.role === "drunk" &&
      (reminder.effect === "drunk" ||
        (globalName && reminder.name === globalName) ||
        reminder.name === "是酒鬼" ||
        reminder.name === "Drunk"),
  );
};

export const isPlayerTheMarionette = (player, roles) => {
  if (player?.role?.id === "marionette") return true;
  if (!GOOD_TEAMS.has(player?.role?.team)) return false;
  const name = roles?.get?.("marionette")?.remindersGlobal?.[0];
  return (player.reminders || []).some(
    (r) =>
      r.role === "marionette" &&
      (r.effect === "isMarionette" ||
        (name && r.name === name) ||
        r.name === "是提线木偶" ||
        r.name === "Is the Marionette"),
  );
};

export const findMarionetteIndex = (players, roles) => {
  const native = players.findIndex((p) => p.role?.id === "marionette");
  return native >= 0
    ? native
    : players.findIndex((p) => isPlayerTheMarionette(p, roles));
};

export const hasFalseGoodRole = (player, roles) =>
  isPlayerTheDrunk(player, roles) || isPlayerTheMarionette(player, roles);

export const getPlayerRealTeam = (player, roles) => {
  if (!player) return "";
  if (isPlayerTheMarionette(player, roles)) return "minion";
  if (isPlayerTheDrunk(player, roles)) return "outsider";
  return player.role?.team || "";
};

export const getPlayerRealRoleId = (player, roles) => {
  if (!player) return "";
  if (isPlayerTheMarionette(player, roles)) return "marionette";
  if (isPlayerTheDrunk(player, roles)) return "drunk";
  return player.role?.id || "";
};

export const isPlayerProtectedByMonk = (player, roles) =>
  playerHasEffect(player, "monkProtected", roles);

export const isPlayerProtectedByInnkeeper = (player, roles) =>
  playerHasEffect(player, "innkeeperProtected", roles);

export const isPlayerProtectedByTeaLady = (player, roles) =>
  playerHasEffect(player, "tealadyProtected", roles);

export const isPlayerSurvivesExecution = (player, roles) =>
  playerHasEffect(player, "survivesExecution", roles);

export const isPlayerExorcised = (player, roles) =>
  playerHasEffect(player, "exorcised", roles);

export const isZombuulFakeDead = (player, roles) =>
  Boolean(
    player &&
      player.role?.id === "zombuul" &&
      player.isDead &&
      playerHasEffect(player, "zombuulFakeDead", roles),
  );

export const isPlayerFakeDead = (player, roles) =>
  isZombuulFakeDead(player, roles);

export const isPlayerActuallyAlive = (player, roles) =>
  Boolean(player && (!player.isDead || isZombuulFakeDead(player, roles)));

export const isPlayerDrunk = (player, roles) =>
  isPlayerTheDrunk(player, roles) || playerHasEffect(player, "drunk", roles);

export const getLleechHostIndex = (players, roles) =>
  players.findIndex((player) =>
    player.reminders?.some(
      (r) => r.role === "lleech" && reminderHasEffect(r, "poisoned", roles),
    ),
  );

export const isPlayerPoisoned = (player, roles) =>
  playerHasEffect(player, "poisoned", roles);

export const getPlayerPoisonSources = (player, roles) => {
  const sources = [];
  (player?.reminders || []).forEach((reminder) => {
    if (!reminderHasEffect(reminder, "poisoned", roles)) return;
    const roleId = reminder?.role || "";
    if (roleId && !sources.includes(roleId)) {
      sources.push(roleId);
    }
  });
  return sources;
};

export const isPlayerSoberAndHealthy = (player, roles) =>
  !isPlayerDrunk(player, roles) && !isPlayerPoisoned(player, roles);

export const getPlayerHealthStatus = (player, roles) => {
  const poisoned = isPlayerPoisoned(player, roles);
  const drunk = isPlayerDrunk(player, roles);
  if (poisoned && drunk) return "both";
  if (poisoned) return "poisoned";
  if (drunk) return "drunk";
  return "healthy";
};

export const getPlayerHealthSnapshot = (player, roles) => {
  const poisonedCount = countPlayerEffect(player, "poisoned", roles);
  const drunkCount = countPlayerEffect(player, "drunk", roles);
  let status = "healthy";
  if (poisonedCount > 0 && drunkCount > 0) status = "both";
  else if (poisonedCount > 0) status = "poisoned";
  else if (drunkCount > 0) status = "drunk";
  return { status, poisonedCount, drunkCount };
};

export const hasRetainedAbility = (player, roles) =>
  playerHasEffect(player, "retainedAbility", roles);

export const isPlayerAbilityActive = (player, roles) => {
  if (!player?.role?.id || isPlayerTheMarionette(player, roles)) return false;
  if (
    player.isDead &&
    !isZombuulFakeDead(player, roles) &&
    !hasRetainedAbility(player, roles)
  )
    return false;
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

export const canRegisterAsEvil = (player, roles) =>
  Boolean(
    (player?.role?.id === "recluse" &&
      !isPlayerTheMarionette(player, roles) &&
      isPlayerSoberAndHealthy(player, roles)) ||
      (player?.role?.id === "bianlianshi" &&
        player.gainedRole?.id === "recluse" &&
        isPlayerAbilityActive(player, roles)),
  );

export const canRegisterAsGood = (player, roles) =>
  Boolean(player?.role?.id === "spy" && isPlayerSoberAndHealthy(player, roles));

export const snapshotPlayers = (players = []) =>
  players.map((player) => ({
    id: player.id || "",
    storytellerId: player.storytellerId || "",
    name: player.name || "",
    pronouns: player.pronouns || "",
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
