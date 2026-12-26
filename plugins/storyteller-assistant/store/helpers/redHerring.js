import {
  getPlayerSourceRoleId,
  getRedHerringPlayerIndex,
} from "../../engine/grimoire";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  hasFalseGoodRole,
} from "../../engine/rules";
import {
  clearRoleReminder,
  findPlayerIndexByKey,
  getPlayerKey,
} from "./reminders";

const GAINED_FORTUNETELLER_SOURCE_ROLES = new Set([
  "bianlianshi",
  "pixie",
  "cannibal",
]);

export const isRealFortuneTellerSource = (player, roles) => {
  if (!player || player.isDead) return false;
  if (player.role?.id === "fortuneteller") {
    return !hasFalseGoodRole(player, roles);
  }
  if (player.gainedRole?.id === "fortuneteller") {
    const sourceRoleId = getPlayerSourceRoleId(player, roles);
    return (
      GAINED_FORTUNETELLER_SOURCE_ROLES.has(sourceRoleId) &&
      !hasFalseGoodRole(player, roles)
    );
  }
  return false;
};

export const isGainedFortuneTellerSource = (player) =>
  Boolean(
    player &&
      player.role?.id !== "fortuneteller" &&
      player.gainedRole?.id === "fortuneteller",
  );

export const resolveRedHerringSourceIndex = (
  players = [],
  roles = null,
  sourceIndex = -1,
  sourcePlayerKey = "",
) => {
  if (sourcePlayerKey) {
    const byKey = findPlayerIndexByKey(players, sourcePlayerKey);
    if (byKey >= 0 && isRealFortuneTellerSource(players[byKey], roles)) {
      return byKey;
    }
  }
  if (
    Number.isInteger(sourceIndex) &&
    sourceIndex >= 0 &&
    sourceIndex < players.length &&
    isRealFortuneTellerSource(players[sourceIndex], roles)
  ) {
    return sourceIndex;
  }
  return players.findIndex((player) =>
    isRealFortuneTellerSource(player, roles),
  );
};

export const getRedHerringCandidateIndexes = (players = [], roles = null) =>
  players
    .map((candidate, index) => ({ candidate, index }))
    .filter(
      ({ candidate }) =>
        candidate &&
        candidate.role?.team !== "traveler" &&
        getPlayerAlignment(candidate, roles) === "good",
    )
    .map(({ index }) => index);

export const normalizeRedHerringTask = (raw = null) => {
  if (!raw || typeof raw !== "object") return null;
  return {
    reason: raw.reason || "turnedEvil",
    sourcePlayerIndex: Number.isInteger(raw.sourcePlayerIndex)
      ? raw.sourcePlayerIndex
      : -1,
    sourcePlayerKey: raw.sourcePlayerKey || "",
    previousRedHerringPlayerIndex: Number.isInteger(
      raw.previousRedHerringPlayerIndex,
    )
      ? raw.previousRedHerringPlayerIndex
      : -1,
    previousRedHerringPlayerKey: raw.previousRedHerringPlayerKey || "",
    previousRedHerringName: raw.previousRedHerringName || "",
    triggerStepId: raw.triggerStepId || "",
  };
};

export const syncRedHerringTask = (
  { state, rootState, commit },
  { triggerStepId = "" } = {},
) => {
  const players = rootState.players.players || [];
  const roles = rootState.roles;
  const ftRole = roles?.get("fortuneteller");
  const reminderName = ftRole?.reminders?.[0] || "宿敌";
  const activeTask = state.pendingRedHerringTask;
  const resolvedTriggerStepId =
    triggerStepId || activeTask?.triggerStepId || "";

  const sources = players
    .map((player, index) => ({
      player,
      index,
      key: getPlayerKey(player, index),
      gained: isGainedFortuneTellerSource(player),
    }))
    .filter(({ player }) => isRealFortuneTellerSource(player, roles));

  if (!sources.length) {
    if (activeTask) commit("finishRedHerringTask");
    return;
  }

  // If there is already a pending reconfigure task, keep it synced or finish it when resolved
  if (activeTask) {
    const activeSource = sources.find(
      ({ key, index }) =>
        (activeTask.sourcePlayerKey && key === activeTask.sourcePlayerKey) ||
        (!activeTask.sourcePlayerKey && index === activeTask.sourcePlayerIndex),
    );
    if (activeSource) {
      const currentRhIdx = getRedHerringPlayerIndex(
        players,
        roles,
        activeSource.key,
      );
      const currentRh = currentRhIdx >= 0 ? players[currentRhIdx] : null;
      const hasValidGoodRedHerring = Boolean(
        currentRh &&
          currentRh.role?.team !== "traveler" &&
          getPlayerAlignment(currentRh, roles) === "good",
      );
      if (hasValidGoodRedHerring) {
        commit("finishRedHerringTask");
      } else {
        if (currentRh && getPlayerAlignment(currentRh, roles) === "evil") {
          clearRoleReminder(commit, {
            role: "fortuneteller",
            name: reminderName,
            sourceKey: activeSource.key,
            includeLegacy: !activeSource.gained,
          });
        }
        commit("setRedHerringTask", {
          ...activeTask,
          sourcePlayerIndex: activeSource.index,
          sourcePlayerKey: activeSource.key,
          triggerStepId: resolvedTriggerStepId,
        });
        return;
      }
    } else {
      commit("finishRedHerringTask");
    }
  }

  // Detect any surviving real Fortune Teller whose red herring has turned evil
  for (const source of sources) {
    const rhIndex = getRedHerringPlayerIndex(players, roles, source.key);
    if (rhIndex < 0) continue;
    const rhPlayer = players[rhIndex];
    if (!rhPlayer || getPlayerAlignment(rhPlayer, roles) !== "evil") continue;

    clearRoleReminder(commit, {
      role: "fortuneteller",
      name: reminderName,
      sourceKey: source.key,
      includeLegacy: !source.gained,
    });
    const rhKey = getPlayerKey(rhPlayer, rhIndex);
    commit("setRedHerringTask", {
      reason: "turnedEvil",
      sourcePlayerIndex: source.index,
      sourcePlayerKey: source.key,
      previousRedHerringPlayerIndex: rhIndex,
      previousRedHerringPlayerKey: rhKey,
      previousRedHerringName: rhPlayer.name || "",
      triggerStepId: resolvedTriggerStepId,
    });
    commit("addEvent", {
      type: state.phase === "day" ? "day" : "night",
      text: `占卜师的原宿敌（${formatPlayerLabel(
        rhPlayer,
        rhIndex,
      )}）已加入邪恶阵营，需立即重新配置善良宿敌`,
    });
    return;
  }
};
