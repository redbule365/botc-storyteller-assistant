import { isOffSeatRole } from "./roleComposition.js";

const GOOD_TEAMS = new Set(["townsfolk", "outsider"]);

export function getBlindDrawOrder(playerIndexes, firstPlayerIndex) {
  const start = playerIndexes.indexOf(firstPlayerIndex);
  if (start <= 0) return playerIndexes;
  return playerIndexes.slice(start).concat(playerIndexes.slice(0, start));
}

export const BLIND_DISGUISE_CONFIG = Object.freeze({
  drunk: {
    teams: ["townsfolk"],
    excludeInPlay: true,
    preferInPlay: false,
    title: "酒鬼假牌面",
    hint: "选择未在场的镇民放入盲抽袋",
  },
  lunatic: {
    teams: ["demon"],
    excludeInPlay: false,
    preferInPlay: true,
    title: "疯子假牌面",
    hint: "选择恶魔牌面放入盲抽袋",
  },
  marionette: {
    teams: ["townsfolk", "outsider"],
    excludeInPlay: true,
    preferInPlay: false,
    title: "提线木偶额外好人牌",
    hint: "放入一张未在场的善良牌，全员抽完后自动转化恶魔邻座善良玩家",
  },
});

export function isBlindDisguiseRole(roleId) {
  return Boolean(BLIND_DISGUISE_CONFIG[roleId]);
}

export function getDisguiseRequirements(selectedRoleIds = [], roles = new Map()) {
  const counts = {};
  const requirements = [];
  selectedRoleIds.forEach((roleId) => {
    const config = BLIND_DISGUISE_CONFIG[roleId];
    if (!config) return;
    const ordinal = counts[roleId] || 0;
    counts[roleId] = ordinal + 1;
    const role = roles.get(roleId) || { id: roleId, name: roleId };
    requirements.push({
      slotKey: `${roleId}#${ordinal}`,
      roleId,
      role,
      ordinal,
      ...config,
    });
  });
  return requirements;
}

export function getDisguiseCandidates(
  roleId,
  selectedRoleIds = [],
  chosenDisguiseMap = {},
  currentSlotKey = "",
  roles = new Map(),
) {
  const config = BLIND_DISGUISE_CONFIG[roleId];
  if (!config) return [];

  const inPlaySet = new Set(selectedRoleIds);
  const usedByOtherSlots = new Set(
    Object.entries(chosenDisguiseMap)
      .filter(([slotKey, value]) => slotKey !== currentSlotKey && value)
      .map(([, value]) => value),
  );

  const allTeamRoles = Array.from(roles.values()).filter((role) =>
    config.teams.includes(role.team),
  );

  if (config.excludeInPlay) {
    const strict = allTeamRoles.filter(
      (role) => !inPlaySet.has(role.id) && !usedByOtherSlots.has(role.id),
    );
    if (strict.length) return strict;
    const withoutUsed = allTeamRoles.filter(
      (role) => !usedByOtherSlots.has(role.id),
    );
    return withoutUsed.length ? withoutUsed : allTeamRoles;
  }

  if (config.preferInPlay) {
    return [...allTeamRoles].sort((a, b) => {
      const aInPlay = inPlaySet.has(a.id) ? 0 : 1;
      const bInPlay = inPlaySet.has(b.id) ? 0 : 1;
      return aInPlay - bInPlay;
    });
  }

  return allTeamRoles;
}

export function buildDefaultDisguiseMap(
  selectedRoleIds = [],
  roles = new Map(),
  random = Math.random,
) {
  const requirements = getDisguiseRequirements(selectedRoleIds, roles);
  const chosen = {};
  requirements.forEach((req) => {
    const candidates = getDisguiseCandidates(
      req.roleId,
      selectedRoleIds,
      chosen,
      req.slotKey,
      roles,
    );
    if (!candidates.length) return;
    if (req.preferInPlay) {
      const inPlaySet = new Set(selectedRoleIds);
      const inPlayCandidates = candidates.filter((role) =>
        inPlaySet.has(role.id),
      );
      const pool = inPlayCandidates.length ? inPlayCandidates : candidates;
      chosen[req.slotKey] = pool[Math.floor(random() * pool.length)].id;
    } else {
      chosen[req.slotKey] =
        candidates[Math.floor(random() * candidates.length)].id;
    }
  });
  return chosen;
}

function shuffleArray(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildBlindDrawDeck(
  selectedRoleIds = [],
  disguiseMap = {},
  random = Math.random,
) {
  const counts = {};
  const cards = selectedRoleIds
    .filter((roleId) => !isOffSeatRole(roleId))
    .map((roleId, index) => {
    if (isBlindDisguiseRole(roleId)) {
      const ordinal = counts[roleId] || 0;
      counts[roleId] = ordinal + 1;
      const slotKey = `${roleId}#${ordinal}`;
      const disguiseRoleId = disguiseMap[slotKey] || roleId;
      if (roleId === "marionette") {
        return {
          id: `card-${index}-${roleId}`,
          actualRoleId: disguiseRoleId,
          displayRoleId: disguiseRoleId,
          isMarionettePlaceholder: true,
        };
      }
      return {
        id: `card-${index}-${roleId}`,
        actualRoleId: roleId,
        displayRoleId: disguiseRoleId,
        isMarionettePlaceholder: false,
      };
    }
    return {
      id: `card-${index}-${roleId}`,
      actualRoleId: roleId,
      displayRoleId: roleId,
      isMarionettePlaceholder: false,
    };
  });

  return shuffleArray(cards, random);
}

export function resolveBlindDrawAssignments(
  draws = [],
  seatCount = 0,
  roles = new Map(),
  random = Math.random,
  { lilMonstaInPlay = false } = {},
) {
  const assignmentBySeat = new Map();
  const marionettePlaceholderSeats = [];

  draws.forEach(({ playerIndex, card }) => {
    if (!card) return;
    const gainedRoleId =
      card.actualRoleId !== card.displayRoleId ? card.displayRoleId : "";
    assignmentBySeat.set(playerIndex, {
      playerIndex,
      roleId: card.actualRoleId,
      gainedRoleId,
      displayRoleId: card.displayRoleId,
    });
    if (card.isMarionettePlaceholder) {
      marionettePlaceholderSeats.push(playerIndex);
    }
  });

  const marionetteSeats = [];
  if (marionettePlaceholderSeats.length && seatCount > 0) {
    const anchorTeam = lilMonstaInPlay ? "minion" : "demon";
    const anchorSeats = Array.from(assignmentBySeat.values())
      .filter(
        (entry) =>
          entry.roleId !== "marionette" &&
          roles.get(entry.roleId)?.team === anchorTeam,
      )
      .map((entry) => entry.playerIndex);

    marionettePlaceholderSeats.forEach((fallbackSeat) => {
      const candidateSeats = [];
      const seen = new Set();
      anchorSeats.forEach((anchorSeat) => {
        const left = (anchorSeat - 1 + seatCount) % seatCount;
        const right = (anchorSeat + 1) % seatCount;
        [left, right].forEach((neighbor) => {
          if (seen.has(neighbor)) return;
          seen.add(neighbor);
          const entry = assignmentBySeat.get(neighbor);
          if (!entry) return;
          const neighborTeam = roles.get(entry.roleId)?.team;
          if (
            GOOD_TEAMS.has(neighborTeam) &&
            entry.roleId !== "marionette"
          ) {
            candidateSeats.push(neighbor);
          }
        });
      });

      const chosenSeat = candidateSeats.length
        ? candidateSeats[Math.floor(random() * candidateSeats.length)]
        : fallbackSeat;

      const target = assignmentBySeat.get(chosenSeat);
      if (target) {
        target.roleId = "marionette";
        target.gainedRoleId = target.displayRoleId;
        marionetteSeats.push(chosenSeat);
      }
    });
  }

  const assignments = draws
    .map(({ playerIndex }) => assignmentBySeat.get(playerIndex))
    .filter(Boolean)
    .map(({ playerIndex, roleId, gainedRoleId }) => ({
      playerIndex,
      roleId,
      gainedRoleId: gainedRoleId || "",
    }));

  return {
    assignments,
    marionetteSeats,
  };
}
