import { seatMarionetteNextToDemon } from "@/marionette";
import { canChooseMarionetteRole } from "@/bluffs";
import gameJSON from "@/game.json";
import {
  adjustCompositionForRoles,
  COMPOSITION_ROLE_IDS,
  getLegalRoleOffsets,
  VARIABLE_OUTSIDER_ROLE_IDS,
} from "@/roleComposition";
import {
  getEditionMaxPlayers,
  getEditionMinPlayers,
  hasDemonBluffs,
} from "@/teensyville";
import { isSupportedEdition } from "../../editions";
import {
  getEvilTwinPlayerIndex,
  getRedHerringPlayerIndex,
} from "../../engine/grimoire";
import {
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  hasFalseGoodRole,
  isPlayerTheMarionette,
} from "../../engine/rules";
import { TB_INTRO_META } from "../../engine/roles/tbInfo";
import { findGrandchildIndex } from "../../engine/roles/bmrTownsfolk";
import {
  findBountyEvilIndex,
  findBountyHunterSeat,
  getBountyEvilCandidateIndexes,
  getBountyKnownCandidateIndexes,
  knownIndex as findBountyKnownIndex,
} from "../../engine/roles/bountyhunter";
import {
  getEvilTwinCandidateIndexes,
  resolveEvilTwinSourceIndex,
} from "./evilTwin";

const TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon"];

export const EXCLUDED_AUTO_BLUFF_ROLE_IDS = new Set([
  "drunk",
  "atheist",
  "lunatic",
]);

const EXCLUDED_AUTO_GRANDCHILD_ROLE_IDS = new Set(["drunk", "lunatic"]);

const pickRandom = (items = [], random = Math.random) => {
  if (!items.length) return undefined;
  const idx = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(random() * items.length)),
  );
  return items[idx];
};

const shuffleList = (items = [], random = Math.random) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const shouldShowDemonBluffs = (players = [], edition = null) => {
  const hasAtheist = players.some((p) => p?.role?.id === "atheist");
  const hasDemon = players.some((p) => p?.role?.team === "demon");
  if (!hasDemon && (hasAtheist || edition?.roles?.includes("lilmonsta")))
    return false;
  return hasDemonBluffs({ players, edition });
};

export const getLunaticExpectedMinionCount = (players = []) => {
  const nonTravelers = players.filter(
    (p) => p?.role?.team !== "traveler",
  ).length;
  const realMinionCount = players.filter(
    (p) => getPlayerRealTeam(p) === "minion",
  ).length;
  if (realMinionCount > 0) return realMinionCount;
  if (nonTravelers >= 13) return 3;
  if (nonTravelers >= 10) return 2;
  return 1;
};

export const findFortuneTellerSetupSeat = (players = [], roles) => {
  const realIdx = players.findIndex(
    (p) => p?.role?.id === "fortuneteller" && !hasFalseGoodRole(p, roles),
  );
  if (realIdx >= 0) {
    return { seatIndex: realIdx, isDrunkDisguise: false };
  }
  const drunkIdx = players.findIndex(
    (p) =>
      (p?.role?.id === "fortuneteller" && hasFalseGoodRole(p, roles)) ||
      (["drunk", "marionette"].includes(p?.role?.id) &&
        p?.gainedRole?.id === "fortuneteller"),
  );
  if (drunkIdx >= 0) {
    return { seatIndex: drunkIdx, isDrunkDisguise: true };
  }
  return { seatIndex: -1, isDrunkDisguise: false };
};

export const findGrandmotherSetupSeat = (players = [], roles) => {
  const realIdx = players.findIndex(
    (p) => p?.role?.id === "grandmother" && !hasFalseGoodRole(p, roles),
  );
  if (realIdx >= 0) {
    return { seatIndex: realIdx, isDrunkDisguise: false };
  }
  const drunkIdx = players.findIndex(
    (p) =>
      (p?.role?.id === "grandmother" && hasFalseGoodRole(p, roles)) ||
      (["drunk", "marionette"].includes(p?.role?.id) &&
        p?.gainedRole?.id === "grandmother"),
  );
  if (drunkIdx >= 0) {
    return { seatIndex: drunkIdx, isDrunkDisguise: true };
  }
  return { seatIndex: -1, isDrunkDisguise: false };
};

export const getMarionettePerceivedRoleIds = (players = [], roles) => {
  const ids = new Set();
  (players || []).forEach((p) => {
    if (!isPlayerTheMarionette(p, roles)) return;
    const id = p.role?.id === "marionette" ? p.gainedRole?.id : p.role?.id;
    if (id) ids.add(id);
  });
  return ids;
};

export const hasMarionetteBluffConflict = (players, bluffs, roles) => {
  const marionetteRoleIds = getMarionettePerceivedRoleIds(players, roles);
  if (!marionetteRoleIds.size) return false;
  return (bluffs || []).some((entry) => {
    const id = typeof entry === "string" ? entry : entry?.id;
    return Boolean(id && marionetteRoleIds.has(id));
  });
};

export const hasFixableLunaticBluffOverlap = ({
  players = [],
  roles,
  demonBluffs = [],
  lunaticBluffs = [],
  excludedRoleIds = EXCLUDED_AUTO_BLUFF_ROLE_IDS,
  count = 3,
} = {}) => {
  const demonBluffIds = new Set(
    (demonBluffs || [])
      .map((entry) => (typeof entry === "string" ? entry : entry?.id))
      .filter(Boolean),
  );
  if (!demonBluffIds.size) return false;
  const hasOverlap = (lunaticBluffs || []).some((entry) => {
    const id = typeof entry === "string" ? entry : entry?.id;
    return Boolean(id && demonBluffIds.has(id));
  });
  if (!hasOverlap || !roles) return false;

  const inPlayIds = new Set();
  const marionetteRoleIds = getMarionettePerceivedRoleIds(players, roles);
  (players || []).forEach((p) => {
    if (p?.role?.id) inPlayIds.add(p.role.id);
    if (p?.gainedRole?.id) inPlayIds.add(p.gainedRole.id);
  });
  let primaryCount = 0;
  for (const role of roles.values()) {
    if (
      role &&
      role.id &&
      (role.team === "townsfolk" || role.team === "outsider") &&
      !inPlayIds.has(role.id) &&
      !marionetteRoleIds.has(role.id) &&
      !excludedRoleIds.has(role.id) &&
      !demonBluffIds.has(role.id)
    ) {
      primaryCount += 1;
      if (primaryCount >= count) return true;
    }
  }
  return false;
};

export const getSetupAutoStatus = ({ state, getters, rootState }) => {
  const players = rootState.players?.players || [];
  const bluffs = rootState.players?.bluffs || [];
  const fabled = rootState.players?.fabled || [];
  const roles = rootState.roles;
  const edition = rootState.edition;
  const minPlayers = getEditionMinPlayers(edition);
  const maxPlayers = getEditionMaxPlayers(edition);
  const nonTravelerCount = players.filter(
    (p) => p?.role?.team !== "traveler",
  ).length;

  const canAutoSetup = Boolean(
    state.phase === "setup" &&
      isSupportedEdition(edition) &&
      players.length >= minPlayers &&
      players.length <= maxPlayers &&
      nonTravelerCount >= minPlayers,
  );

  if (!canAutoSetup) {
    return { canAutoSetup: false, isFullyConfigured: false };
  }

  const assignedCount = players.filter((p) => p?.role?.id).length;
  if (assignedCount !== players.length) {
    return { canAutoSetup: true, isFullyConfigured: false };
  }

  if (
    edition?.id === "xwn" &&
    !xwnComposition(players, roles, state.lilMonstaInPlay).valid
  )
    return { canAutoSetup: true, isFullyConfigured: false };
  const showBluffs =
    !state.lilMonstaInPlay && shouldShowDemonBluffs(players, edition);
  if (showBluffs) {
    const validBluffsCount = bluffs.filter((role) => role && role.id).length;
    if (
      validBluffsCount < 3 ||
      hasMarionetteBluffConflict(players, bluffs, roles)
    ) {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
  }

  // Perceived good roles
  const missingDisguise = players.some(
    (p) =>
      ["drunk", "marionette", "wudaozhe"].includes(p?.role?.id) &&
      !p?.gainedRole?.id,
  );
  if (missingDisguise) {
    return { canAutoSetup: true, isFullyConfigured: false };
  }

  // Lunatic disguise & optional extras (fake minions + fake bluffs)
  const lunaticIndex = players.findIndex(
    (p) => getPlayerRealRoleId(p, roles) === "lunatic",
  );
  if (lunaticIndex >= 0) {
    const lunatic = players[lunaticIndex];
    if (lunatic?.gainedRole?.team !== "demon") {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
    if (showBluffs) {
      const expectedMinions = getLunaticExpectedMinionCount(players);
      const validMinions = (state.setup?.lunaticMinionIndexes || []).filter(
        (idx) =>
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < players.length &&
          idx !== lunaticIndex &&
          players[idx]?.role?.team !== "traveler",
      );
      if (validMinions.length < expectedMinions) {
        return { canAutoSetup: true, isFullyConfigured: false };
      }
      const validLunaticBluffs = (state.setup?.lunaticBluffIds || []).filter(
        (id) => {
          const role = roles?.get(id);
          return Boolean(
            role && (role.team === "townsfolk" || role.team === "outsider"),
          );
        },
      );
      if (
        validLunaticBluffs.length < 3 ||
        hasMarionetteBluffConflict(players, validLunaticBluffs, roles) ||
        hasFixableLunaticBluffOverlap({
          players,
          roles,
          demonBluffs: bluffs,
          lunaticBluffs: validLunaticBluffs,
        })
      ) {
        return { canAutoSetup: true, isFullyConfigured: false };
      }
    }
  }

  // Evil Twin
  const evilTwinSourceIdx = resolveEvilTwinSourceIndex(players);
  if (evilTwinSourceIdx >= 0) {
    const candidates = getEvilTwinCandidateIndexes(
      players,
      evilTwinSourceIdx,
      "setup",
    );
    if (candidates.length > 0) {
      const twinIdx = getEvilTwinPlayerIndex(players);
      if (!candidates.includes(twinIdx)) {
        return { canAutoSetup: true, isFullyConfigured: false };
      }
    }
  }

  // TB Intro items (real and perceived)
  const tbIntroItems = getters?.tbIntroSetupItems || [];
  if (tbIntroItems.some((item) => !item.configured)) {
    return { canAutoSetup: true, isFullyConfigured: false };
  }

  // Fortune Teller Red Herring (real and perceived)
  const ftInfo = findFortuneTellerSetupSeat(players, roles);
  if (ftInfo.seatIndex >= 0) {
    const rhIdx = getRedHerringPlayerIndex(players, roles);
    const validRh =
      rhIdx >= 0 &&
      rhIdx < players.length &&
      players[rhIdx]?.role?.team !== "traveler" &&
      (ftInfo.isDrunkDisguise ||
        getPlayerAlignment(players[rhIdx], roles) === "good");
    if (!validRh) {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
  }

  // Grandmother Grandchild (real and perceived)
  const gmInfo = findGrandmotherSetupSeat(players, roles);
  if (gmInfo.seatIndex >= 0) {
    const gcIdx = findGrandchildIndex(players, roles);
    const validGc =
      gcIdx >= 0 &&
      gcIdx < players.length &&
      gcIdx !== gmInfo.seatIndex &&
      players[gcIdx]?.role?.team !== "traveler" &&
      (gmInfo.isDrunkDisguise ||
        getPlayerAlignment(players[gcIdx], roles) === "good");
    if (!validGc) {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
  }

  // Bounty Hunter Evil Townsfolk & Known Evil (real only for required check)
  if (findBountyHunterSeat(players, roles) >= 0) {
    const evilIdx = findBountyEvilIndex(players, roles);
    if (
      evilIdx < 0 &&
      getBountyEvilCandidateIndexes({ players, roles, fabled }).length > 0
    ) {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
    const knownIdx = findBountyKnownIndex(players, roles);
    const knownCandidates = getBountyKnownCandidateIndexes({ players, roles });
    if (knownCandidates.length > 0 && !knownCandidates.includes(knownIdx)) {
      return { canAutoSetup: true, isFullyConfigured: false };
    }
  }

  return { canAutoSetup: true, isFullyConfigured: true };
};

export function xwnComposition(players, roles, lilMonstaInPlay) {
  const seats = players.filter((p) => p.role?.team !== "traveler");
  const base = gameJSON[Math.min(seats.length, 15) - 5];
  if (!base) return { valid: false };
  const ids = seats.map((p) => getPlayerRealRoleId(p, roles));
  const count = (team) =>
    seats.filter((p) => getPlayerRealTeam(p, roles) === team).length;
  const typhon = ids.includes("lordoftyphon");
  const puppet = seats.find((p) => isPlayerTheMarionette(p, roles));
  const balloon =
    puppet &&
    (puppet.role.id === "balloonist" || puppet.gainedRole?.id === "balloonist");
  const minion = base.minion + Number(typhon || lilMonstaInPlay);
  const demon = lilMonstaInPlay ? 0 : 1;
  const outsiderCounts = allowedOutsiders(
    base,
    ids,
    balloon,
    roles,
    seats.length - minion - demon,
  );
  return {
    minion,
    demon,
    outsiderCounts,
    valid:
      count("minion") === minion &&
      count("demon") === demon &&
      outsiderCounts.includes(count("outsider")) &&
      ids.every(Boolean),
  };
}

function allowedOutsiders(base, ids, balloon, roles, good) {
  const max = Math.min(
    good,
    Array.from(roles.values()).filter((r) => r.team === "outsider").length,
  );
  if (ids.includes("lordoftyphon") || ids.includes("xaan"))
    return Array.from({ length: max + 1 }, (_, i) => i).filter(
      (n) => !balloon || n > 0,
    );
  const values = new Set();
  for (const delta of ids.includes("godfather") ? [-1, 1] : [0]) {
    for (const extra of ids.includes("balloonist") ? [0, 1] : [0]) {
      const n = base.outsider + delta + extra + Number(Boolean(balloon));
      if (n >= 0 && n <= max) values.add(n);
    }
  }
  return [...values];
}

function rollXwn({ roles, random, base, indexes, demonId }) {
  const pool = (team) =>
    Array.from(roles.values())
      .filter((r) => r.team === team)
      .map((r) => r.id);
  const demon = pool("demon").includes(demonId)
    ? demonId
    : pickRandom(pool("demon"), random);
  const baby = demon === "lilmonsta",
    typhon = demon === "lordoftyphon";
  const minions = shuffleList(pool("minion"), random).slice(
    0,
    base.minion + Number(baby || typhon),
  );
  const good = indexes.length - minions.length - Number(!baby);
  const town = shuffleList(pool("townsfolk"), random);
  const outsiders = shuffleList(pool("outsider"), random);
  const puppet = minions.includes("marionette");
  const plans = [];
  for (let n = 0; n <= Math.min(good, outsiders.length); n++) {
    const chosen = town.slice(0, good - n);
    if (chosen.length !== good - n) continue;
    const disguises = puppet ? town.slice(good - n) : [""];
    const legal = disguises.filter((id) =>
      allowedOutsiders(
        base,
        [demon, ...minions, ...chosen],
        id === "balloonist",
        roles,
        good,
      ).includes(n),
    );
    if (legal.length) plans.push({ chosen, n, legal });
  }
  const plan = pickRandom(plans, random);
  if (!plan) return [];
  const disguise = pickRandom(plan.legal, random);
  const goods = shuffleList(
    [...plan.chosen, ...outsiders.slice(0, plan.n)],
    random,
  );
  let ids;
  if (typhon) {
    const middle = Math.floor(minions.length / 2);
    const puppetIndex = minions.indexOf("marionette");
    if (puppetIndex >= 0)
      [minions[puppetIndex], minions[middle]] = [
        minions[middle],
        minions[puppetIndex],
      ];
    ids = [
      ...minions.slice(0, middle),
      demon,
      ...minions.slice(middle),
      ...goods,
    ];
  } else {
    ids = shuffleList(
      [
        ...goods,
        ...minions.filter((id) => id !== "marionette"),
        ...(baby ? [] : [demon]),
      ],
      random,
    );
    if (puppet) {
      const neighbor = baby
        ? ids.findIndex((id) => minions.includes(id))
        : ids.indexOf(demon);
      ids.splice(neighbor + 1, 0, "marionette");
    }
  }
  const offset = Math.min(ids.length - 1, Math.floor(random() * ids.length));
  return indexes.map((playerIndex, i) => {
    const roleId = ids[(i + offset) % ids.length];
    return {
      playerIndex,
      roleId,
      ...(roleId === "marionette" ? { disguise } : {}),
    };
  });
}

export const rollRandomRoleAssignments = ({
  demonId,
  players = [],
  roles,
  fabled = [],
  random = Math.random,
}) => {
  const targetPlayerIndexes = players
    .map((player, index) => (player?.role?.team === "traveler" ? -1 : index))
    .filter((index) => index >= 0);
  const nonTravelers = targetPlayerIndexes.length;
  if (nonTravelers < 5 || !roles) return [];

  const baseComposition = gameJSON[Math.min(nonTravelers, 15) - 5] || {};
  if (roles.has("lordoftyphon") || roles.has("xaan") || roles.has("lilmonsta"))
    return rollXwn({
      roles,
      random,
      base: baseComposition,
      indexes: targetPlayerIndexes,
      demonId,
    });
  const availableRoles = Array.from(roles.values()).filter((role) =>
    TEAM_ORDER.includes(role.team),
  );
  const roleGroups = TEAM_ORDER.map((team) => ({
    team,
    roles: availableRoles.filter((role) => role.team === team),
  })).filter(({ roles: teamRoles }) => teamRoles.length);

  const hasSentinelFabled = (fabled || []).some(
    (role) => role?.id === "sentinel",
  );
  const selectedRoleCounts = {};
  const roleOffsets = {};

  const getCount = (roleId) => selectedRoleCounts[roleId] || 0;
  const getCompositionRoleCounts = () =>
    hasSentinelFabled
      ? { ...selectedRoleCounts, sentinel: 1 }
      : selectedRoleCounts;
  const getComposition = () =>
    adjustCompositionForRoles(
      baseComposition,
      getCompositionRoleCounts(),
      roleOffsets,
    );
  const getSelectedTeamCount = (team) => {
    const group = roleGroups.find((g) => g.team === team);
    if (!group) return 0;
    return group.roles.reduce((sum, role) => sum + getCount(role.id), 0);
  };
  const getSelectedTotal = () =>
    Object.values(selectedRoleCounts).reduce((sum, c) => sum + c, 0);

  const syncHuntsmanDamsel = () => {
    if (
      getCount("huntsman") > 0 &&
      roles.has("damsel") &&
      getCount("damsel") === 0
    ) {
      selectedRoleCounts.damsel = 1;
    }
  };

  const randomizeVariableOffsets = (onlyMissing = false) => {
    const orderedIds = ["balloonist", "sentinel", "godfather"];
    orderedIds.forEach((roleId) => {
      const compCounts = getCompositionRoleCounts();
      if (!(compCounts[roleId] || 0)) return;
      if (onlyMissing && typeof roleOffsets[roleId] === "number") return;
      const legal = getLegalRoleOffsets(
        roleId,
        baseComposition,
        compCounts,
        roleOffsets,
      );
      if (legal.length) {
        roleOffsets[roleId] = pickRandom(legal, random);
      }
    });
  };

  Object.entries(baseComposition).forEach(([team, count]) => {
    const group = roleGroups.find((g) => g.team === team);
    const available = group ? group.roles : [];
    for (let i = 0; i < count; i += 1) {
      const candidates = available.filter((role) => !getCount(role.id));
      if (!candidates.length) break;
      const picked = pickRandom(candidates, random);
      selectedRoleCounts[picked.id] = 1;
    }
  });

  syncHuntsmanDamsel();
  randomizeVariableOffsets(false);

  for (let pass = 0; pass < 12; pass += 1) {
    let changed = false;
    if (
      getCount("huntsman") > 0 &&
      roles.has("damsel") &&
      getCount("damsel") === 0
    ) {
      selectedRoleCounts.damsel = 1;
      changed = true;
    }
    TEAM_ORDER.forEach((team) => {
      const group = roleGroups.find((g) => g.team === team);
      if (!group) return;
      const target = getComposition()[team] || 0;
      while (getSelectedTeamCount(team) > target) {
        const selected = group.roles.filter((role) => getCount(role.id) > 0);
        const nonComposition = selected.filter(
          (role) =>
            !COMPOSITION_ROLE_IDS.has(role.id) &&
            !(role.id === "damsel" && getCount("huntsman") > 0),
        );
        const removable = nonComposition.length
          ? pickRandom(nonComposition, random)
          : pickRandom(selected, random);
        if (!removable) break;
        selectedRoleCounts[removable.id] = 0;
        if (removable.id in roleOffsets) {
          delete roleOffsets[removable.id];
        }
        changed = true;
      }
      while (getSelectedTeamCount(team) < target) {
        const available = group.roles.filter((role) => !getCount(role.id));
        if (!available.length) break;
        const picked = pickRandom(available, random);
        selectedRoleCounts[picked.id] = 1;
        if (picked.id === "huntsman") {
          syncHuntsmanDamsel();
        }
        if (VARIABLE_OUTSIDER_ROLE_IDS.includes(picked.id)) {
          randomizeVariableOffsets(true);
        }
        changed = true;
      }
    });
    if (!changed) break;
  }

  if (getCount("atheist") > 0 && getSelectedTotal() < nonTravelers) {
    const outsiderGroup = roleGroups.find((g) => g.team === "outsider");
    while (outsiderGroup && getSelectedTotal() < nonTravelers) {
      const available = outsiderGroup.roles.filter(
        (role) => !getCount(role.id),
      );
      if (!available.length) break;
      const picked = pickRandom(available, random);
      selectedRoleCounts[picked.id] = 1;
    }
  }

  const chosenRoleIds = roleGroups.flatMap(({ roles: teamRoles }) =>
    teamRoles.flatMap((role) => Array(getCount(role.id)).fill(role.id)),
  );
  const shuffledRoleIds = shuffleList(chosenRoleIds, random);

  seatMarionetteNextToDemon(
    shuffledRoleIds,
    targetPlayerIndexes,
    players.length,
    roles,
    random,
  );

  return targetPlayerIndexes
    .map((playerIndex, idx) => ({
      playerIndex,
      roleId: shuffledRoleIds[idx] || "",
    }))
    .filter((entry) => Boolean(entry.roleId));
};

export const pickMarionetteDisguiseRole = ({
  bluffs = [],
  players = [],
  roles,
  random = Math.random,
}) =>
  pickRandom(
    Array.from(roles.values()).filter((role) =>
      canChooseMarionetteRole(role, players, -1, bluffs),
    ),
    random,
  ) || null;

export const pickDrunkDisguiseRole = ({
  team = "townsfolk",
  players = [],
  roles,
  random = Math.random,
}) => {
  if (!roles) return null;
  const inPlayIds = new Set(
    players.flatMap((p) => [p?.role?.id, p?.gainedRole?.id]).filter(Boolean),
  );
  const townsfolk = Array.from(roles.values()).filter(
    (role) => role?.team === team,
  );
  const notInPlay = townsfolk.filter((role) => !inPlayIds.has(role.id));
  return pickRandom(notInPlay.length ? notInPlay : townsfolk, random) || null;
};

export const pickLunaticDemonRole = ({
  players = [],
  roles,
  random = Math.random,
}) => {
  if (!roles) return null;
  const inPlayDemons = players
    .map((p) => p?.role)
    .filter((role) => role && role.id && role.team === "demon");
  if (inPlayDemons.length) {
    return pickRandom(inPlayDemons, random);
  }
  const allDemons = Array.from(roles.values()).filter(
    (role) => role?.team === "demon",
  );
  return pickRandom(allDemons, random) || null;
};

export const pickBluffRoles = ({
  players = [],
  roles,
  existingBluffs = [],
  excludedRoleIds = new Set(),
  preferredExcludedRoleIds = new Set(),
  count = 3,
  allowInPlayFallback = false,
  random = Math.random,
}) => {
  if (!roles) return [];
  const inPlayIds = new Set();
  const marionetteRoleIds = getMarionettePerceivedRoleIds(players, roles);
  players.forEach((p) => {
    if (p?.role?.id) inPlayIds.add(p.role.id);
    if (p?.gainedRole?.id) inPlayIds.add(p.gainedRole.id);
  });

  const goodRoles = Array.from(roles.values()).filter(
    (role) =>
      role &&
      role.id &&
      (role.team === "townsfolk" || role.team === "outsider"),
  );
  const primaryCandidates = goodRoles.filter(
    (role) =>
      !inPlayIds.has(role.id) &&
      !marionetteRoleIds.has(role.id) &&
      !excludedRoleIds.has(role.id) &&
      !preferredExcludedRoleIds.has(role.id),
  );
  const allowFallback = allowInPlayFallback && primaryCandidates.length < count;

  const kept = [];
  const usedIds = new Set();
  (existingBluffs || []).forEach((role) => {
    if (
      role &&
      role.id &&
      (role.team === "townsfolk" || role.team === "outsider") &&
      !usedIds.has(role.id) &&
      !excludedRoleIds.has(role.id) &&
      !marionetteRoleIds.has(role.id) &&
      (allowFallback ||
        (!inPlayIds.has(role.id) && !preferredExcludedRoleIds.has(role.id)))
    ) {
      kept.push(role);
      usedIds.add(role.id);
    }
  });

  const primaryPool = shuffleList(
    primaryCandidates.filter((role) => !usedIds.has(role.id)),
    random,
  );

  const result = kept.slice(0, count);
  for (const role of primaryPool) {
    if (result.length >= count) break;
    result.push(role);
    usedIds.add(role.id);
  }

  if (result.length < count && allowInPlayFallback) {
    const fallbackPool = shuffleList(
      goodRoles.filter(
        (role) =>
          !usedIds.has(role.id) &&
          !marionetteRoleIds.has(role.id) &&
          !excludedRoleIds.has(role.id),
      ),
      random,
    );
    for (const role of fallbackPool) {
      if (result.length >= count) break;
      result.push(role);
      usedIds.add(role.id);
    }
  }

  return result;
};

export const pickLunaticMinionIndexes = ({
  players = [],
  roles,
  lunaticIndex = -1,
  existingIndexes = [],
  random = Math.random,
}) => {
  if (lunaticIndex < 0) return [];
  const expected = getLunaticExpectedMinionCount(players);
  const eligible = players
    .map((p, idx) => ({ p, idx }))
    .filter(
      ({ p, idx }) => idx !== lunaticIndex && p?.role?.team !== "traveler",
    )
    .map(({ idx }) => idx);

  const result = [];
  (existingIndexes || []).forEach((idx) => {
    if (eligible.includes(idx) && !result.includes(idx)) {
      result.push(idx);
    }
  });

  const remaining = eligible.filter((idx) => !result.includes(idx));
  const evilRemaining = shuffleList(
    remaining.filter((idx) => getPlayerAlignment(players[idx], roles) === "evil"),
    random,
  );
  const otherRemaining = shuffleList(
    remaining.filter((idx) => getPlayerAlignment(players[idx], roles) !== "evil"),
    random,
  );
  for (const idx of [...evilRemaining, ...otherRemaining]) {
    if (result.length >= expected) break;
    result.push(idx);
  }
  return result.slice(0, expected);
};

export const pickEvilTwinIndex = ({
  players = [],
  sourceIndex = -1,
  random = Math.random,
}) => {
  const candidates = getEvilTwinCandidateIndexes(players, sourceIndex, "setup");
  if (!candidates.length) return -1;
  return pickRandom(candidates, random);
};

export const pickTbIntroConfig = ({
  roleId,
  actorIndex,
  isDrunkDisguise = false,
  players = [],
  roles,
  random = Math.random,
}) => {
  const meta = TB_INTRO_META[roleId];
  if (!meta || !roles) return null;

  const otherIndexes = players
    .map((p, idx) => ({ p, idx }))
    .filter(({ p, idx }) => idx !== actorIndex && Boolean(p))
    .map(({ idx }) => idx);

  if (roleId === "noble") {
    if (otherIndexes.length < 3) return null;
    const pool = shuffleList(otherIndexes, random);
    const evil = pool.filter(
      (i) => getPlayerAlignment(players[i], roles) === "evil",
    );
    const good = pool.filter(
      (i) => getPlayerAlignment(players[i], roles) === "good",
    );
    const playerIndexes =
      !isDrunkDisguise && evil.length && good.length >= 2
        ? shuffleList([evil[0], good[0], good[1]], random)
        : pool.slice(0, 3);
    return { playerIndexes, characterId: "", zeroOutsiders: false };
  }

  if (roleId === "steward") {
    const candidates = otherIndexes.filter(
      (i) => getPlayerRealRoleId(players[i], roles) !== "lunatic",
    );
    if (candidates.length < 1) return null;
    const pool = shuffleList(candidates, random);
    const good = pool.filter(
      (i) => getPlayerAlignment(players[i], roles) === "good",
    );
    const playerIndexes =
      !isDrunkDisguise && good.length >= 1 ? good.slice(0, 1) : pool.slice(0, 1);
    return { playerIndexes, characterId: "", zeroOutsiders: false };
  }

  if (roleId === "dianxiaoer") {
    if (otherIndexes.length < 2) return null;
    const pool = shuffleList(otherIndexes, random);
    const good = pool.filter(
      (i) => getPlayerAlignment(players[i], roles) === "good",
    );
    const playerIndexes =
      !isDrunkDisguise && good.length >= 2
        ? good.slice(0, 2)
        : pool.slice(0, 2);
    return {
      playerIndexes,
      characterId: "",
      drunkPlayerIndex: playerIndexes[1],
      zeroOutsiders: false,
    };
  }

  const teamRoles = Array.from(roles.values()).filter(
    (role) => role && role.id && role.team === meta.teamTarget,
  );

  if (!isDrunkDisguise) {
    const realMatches = otherIndexes
      .map((idx) => {
        const player = players[idx];
        const realTeam = getPlayerRealTeam(player, roles);
        const realRoleId = getPlayerRealRoleId(player, roles);
        if (realTeam !== meta.teamTarget || !realRoleId) return null;
        return { idx, roleId: realRoleId };
      })
      .filter(Boolean);

    if (roleId === "librarian" && realMatches.length === 0) {
      return {
        zeroOutsiders: true,
        playerIndexes: [],
        characterId: "",
      };
    }

    if (realMatches.length > 0 && otherIndexes.length >= 2) {
      const chosen = pickRandom(realMatches, random);
      const decoys = otherIndexes.filter((idx) => idx !== chosen.idx);
      const decoyIdx = pickRandom(decoys, random);
      return {
        zeroOutsiders: false,
        playerIndexes: shuffleList([chosen.idx, decoyIdx], random),
        characterId: chosen.roleId,
      };
    }
  }

  // Drunk disguise or fallback when no real match exists
  if (
    roleId === "librarian" &&
    (!teamRoles.length || otherIndexes.length < 2)
  ) {
    return {
      zeroOutsiders: true,
      playerIndexes: [],
      characterId: "",
    };
  }
  if (otherIndexes.length < 2 || !teamRoles.length) return null;

  const pickedPair = shuffleList(otherIndexes, random).slice(0, 2);
  const pickedRole = pickRandom(teamRoles, random);
  return {
    zeroOutsiders: false,
    playerIndexes: pickedPair,
    characterId: pickedRole.id,
  };
};

export const pickRedHerringIndex = ({
  players = [],
  roles,
  isDrunkDisguise = false,
  random = Math.random,
}) => {
  const candidates = players
    .map((p, idx) => ({ p, idx }))
    .filter(
      ({ p }) =>
        Boolean(p) &&
        p.role?.team !== "traveler" &&
        (isDrunkDisguise || getPlayerAlignment(p, roles) === "good"),
    )
    .map(({ idx }) => idx);
  if (!candidates.length) return -1;
  return pickRandom(candidates, random);
};

export const pickGrandchildIndex = ({
  players = [],
  roles,
  gmIndex = -1,
  isDrunkDisguise = false,
  random = Math.random,
}) => {
  const candidates = players
    .map((p, idx) => ({ p, idx }))
    .filter(
      ({ p, idx }) =>
        Boolean(p) &&
        idx !== gmIndex &&
        p.role?.team !== "traveler" &&
        !EXCLUDED_AUTO_GRANDCHILD_ROLE_IDS.has(getPlayerRealRoleId(p, roles)) &&
        (isDrunkDisguise || getPlayerAlignment(p, roles) === "good"),
    )
    .map(({ idx }) => idx);
  if (!candidates.length) return -1;
  return pickRandom(candidates, random);
};

export const pickBountyEvilIndex = ({
  players = [],
  roles,
  fabled = [],
  random = Math.random,
} = {}) => {
  const candidates = getBountyEvilCandidateIndexes({ players, roles, fabled });
  if (!candidates.length) return -1;
  return pickRandom(candidates, random);
};

export const pickBountyKnownIndex = ({
  players = [],
  roles,
  random = Math.random,
} = {}) => {
  const candidates = getBountyKnownCandidateIndexes({ players, roles });
  if (!candidates.length) return -1;
  return pickRandom(candidates, random);
};
