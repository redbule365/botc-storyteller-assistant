import { getEvilTwinPlayerIndex } from "../../engine/grimoire";
import {
  defaultAlignmentForRole,
  getPlayerAlignment,
  isPlayerAbilityActive,
} from "../../engine/rules";
import {
  clearRoleReminder,
  findPlayerIndexByKey,
  getPlayerKey,
} from "./reminders";

export const isValidEvilTwinAlignment = (alignment) =>
  alignment === "good" || alignment === "evil";

export const getAlignmentForEvilTwin = (player = {}, phase = "setup") => {
  if (!player || player.role?.team === "traveler") return "";
  if (phase !== "setup") {
    const alignment = getPlayerAlignment(player);
    return isValidEvilTwinAlignment(alignment) ? alignment : "";
  }
  const manualAlignment = [...(player.reminders || [])]
    .reverse()
    .find((reminder) => ["good", "evil"].includes(reminder.role));
  const alignment =
    manualAlignment?.role || defaultAlignmentForRole(player.role || {});
  return isValidEvilTwinAlignment(alignment) ? alignment : "";
};

export const resolveEvilTwinSourceIndex = (
  players = [],
  sourceIndex = -1,
  sourcePlayerKey = "",
) => {
  if (sourcePlayerKey) {
    const byKey = findPlayerIndexByKey(players, sourcePlayerKey);
    if (byKey >= 0 && players[byKey]?.role?.id === "eviltwin") return byKey;
  }
  if (players[sourceIndex]?.role?.id === "eviltwin") return sourceIndex;
  return players.findIndex((player) => player.role?.id === "eviltwin");
};

export const resolveEvilTwinTwinIndex = (players = [], task = null) => {
  if (!task) return -1;
  if (task.twinPlayerKey) {
    const byKey = findPlayerIndexByKey(players, task.twinPlayerKey);
    if (byKey >= 0) return byKey;
  }
  if (
    Number.isInteger(task.twinPlayerIndex) &&
    task.twinPlayerIndex >= 0 &&
    task.twinPlayerIndex < players.length
  ) {
    return task.twinPlayerIndex;
  }
  return getEvilTwinPlayerIndex(players);
};

export const getEvilTwinCandidateIndexes = (
  players = [],
  sourceIndex = -1,
  phase = "setup",
) => {
  const source = players[sourceIndex];
  const sourceAlignment = getAlignmentForEvilTwin(source, phase);
  if (!source || !sourceAlignment) return [];
  return players
    .map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate, index }) => {
      if (!candidate || index === sourceIndex) return false;
      const candidateAlignment = getAlignmentForEvilTwin(candidate, phase);
      return Boolean(
        candidateAlignment && candidateAlignment !== sourceAlignment,
      );
    })
    .map(({ index }) => index);
};

export const isFirstNightEvilTwinStepPending = (
  state,
  rootState,
  evilTwinIndex,
) => {
  if (state.phase !== "firstNight") return false;
  const evilTwin = rootState.players.players[evilTwinIndex];
  if (!evilTwin || evilTwin.role?.id !== "eviltwin") return false;
  const playerKey = getPlayerKey(evilTwin, evilTwinIndex);
  const stepId = `firstNight-${state.night}-eviltwin-eviltwin-${playerKey}`;
  const evilTwinOrder =
    Number(rootState.roles.get("eviltwin")?.firstNight) || 23;
  return (
    evilTwinOrder >= state.nightCursorOrder &&
    !state.completedStepIds.includes(stepId) &&
    !state.skippedStepIds.includes(stepId)
  );
};

export const normalizeEvilTwinTask = (raw = null, legacyConfig = null) => {
  const source = raw || legacyConfig;
  if (!source || typeof source !== "object") return null;
  const stage = ["reconfigure", "introduce", "notifyRoleChange"].includes(
    source.stage,
  )
    ? source.stage
    : "reconfigure";
  return {
    stage,
    reason: source.reason || "setup",
    sourcePlayerIndex: Number.isInteger(source.sourcePlayerIndex)
      ? source.sourcePlayerIndex
      : -1,
    sourcePlayerKey: source.sourcePlayerKey || "",
    twinPlayerIndex: Number.isInteger(source.twinPlayerIndex)
      ? source.twinPlayerIndex
      : -1,
    twinPlayerKey: source.twinPlayerKey || "",
    pendingTargetIndex: Number.isInteger(source.pendingTargetIndex)
      ? source.pendingTargetIndex
      : -1,
    pendingTargetKey: source.pendingTargetKey || "",
    previousTwinPlayerIndex: Number.isInteger(source.previousTwinPlayerIndex)
      ? source.previousTwinPlayerIndex
      : -1,
    previousTwinPlayerKey: source.previousTwinPlayerKey || "",
    previousRoleId: source.previousRoleId || "",
    previousRoleName: source.previousRoleName || "",
    newRoleId: source.newRoleId || "",
    newRoleName: source.newRoleName || "",
    triggerStepId: source.triggerStepId || "",
  };
};

export const syncEvilTwinTask = (
  { state, rootState, commit },
  { previous = [], triggerStepId = "" } = {},
) => {
  const players = rootState.players.players;
  const roles = rootState.roles;
  const evilTwinIndex = players.findIndex(
    (player) => player.role?.id === "eviltwin",
  );
  if (evilTwinIndex < 0) {
    if (state.pendingEvilTwinTask) commit("finishEvilTwinTask");
    return;
  }

  const evilTwin = players[evilTwinIndex];
  const evilTwinKey = getPlayerKey(evilTwin, evilTwinIndex);
  const evilTwinActive = isPlayerAbilityActive(evilTwin, roles);
  if (!evilTwinActive) {
    if (state.pendingEvilTwinTask) commit("finishEvilTwinTask");
    return;
  }

  const evilTwinAlignment = getAlignmentForEvilTwin(evilTwin, state.phase);
  if (!evilTwinAlignment) {
    if (state.pendingEvilTwinTask) commit("finishEvilTwinTask");
    return;
  }

  const evilTwinRole = roles.get("eviltwin") || evilTwin.role;
  const currentTwinIndex = getEvilTwinPlayerIndex(players);
  const currentTwin = currentTwinIndex >= 0 ? players[currentTwinIndex] : null;
  const currentTwinKey = currentTwin
    ? getPlayerKey(currentTwin, currentTwinIndex)
    : "";
  const currentTwinAlignment = currentTwin
    ? getAlignmentForEvilTwin(currentTwin, state.phase)
    : "";
  const hasValidTwin = Boolean(
    currentTwin &&
      currentTwinIndex !== evilTwinIndex &&
      currentTwinAlignment &&
      currentTwinAlignment !== evilTwinAlignment,
  );

  const prevEvilTwinIndex = previous.findIndex(
    (player) => player.role?.id === "eviltwin",
  );
  const prevEvilTwin =
    prevEvilTwinIndex >= 0 ? previous[prevEvilTwinIndex] : null;
  const prevEvilTwinKey = prevEvilTwin
    ? getPlayerKey(prevEvilTwin, prevEvilTwinIndex)
    : "";
  const prevEvilTwinActive = prevEvilTwin
    ? isPlayerAbilityActive(prevEvilTwin, roles)
    : false;
  const prevTwinIndex = previous.length ? getEvilTwinPlayerIndex(previous) : -1;
  const prevTwin = prevTwinIndex >= 0 ? previous[prevTwinIndex] : null;
  const prevTwinKey = prevTwin ? getPlayerKey(prevTwin, prevTwinIndex) : "";
  const activeTask = state.pendingEvilTwinTask;
  const resolvedTriggerStepId =
    triggerStepId || activeTask?.triggerStepId || "";

  // Priority 1a: Current twin reminder holder now conflicts with Evil Twin's alignment
  if (currentTwinIndex >= 0 && !hasValidTwin) {
    if (evilTwinRole?.reminders?.[0]) {
      clearRoleReminder(commit, {
        role: "eviltwin",
        name: evilTwinRole.reminders[0],
      });
    }
    commit("setEvilTwinPlayer", -1);
    const reason =
      previous.length > 0 &&
      prevEvilTwinKey === evilTwinKey &&
      !prevEvilTwinActive
        ? "recovered"
        : "alignmentConflict";
    const alreadySameReconfigure =
      activeTask?.stage === "reconfigure" &&
      activeTask.sourcePlayerKey === evilTwinKey &&
      activeTask.reason === reason;
    commit("setEvilTwinTask", {
      stage: "reconfigure",
      reason,
      sourcePlayerIndex: evilTwinIndex,
      sourcePlayerKey: evilTwinKey,
      twinPlayerIndex: -1,
      twinPlayerKey: "",
      previousTwinPlayerIndex: currentTwinIndex,
      previousTwinPlayerKey: currentTwinKey,
      triggerStepId: resolvedTriggerStepId,
    });
    if (!alreadySameReconfigure) {
      commit("addEvent", {
        type: state.phase === "day" ? "day" : "night",
        text:
          reason === "recovered"
            ? `镜像双子恢复清醒健康，原对立双子（${currentTwin.name}）阵营冲突，需重新配置对立双子`
            : `镜像双子与原对立双子（${currentTwin.name}）阵营冲突，需立即重新配置对立双子`,
      });
    }
    return;
  }

  // Priority 1b: No current twin reminder exists
  if (currentTwinIndex < 0) {
    if (activeTask?.stage === "reconfigure") {
      commit("setEvilTwinTask", {
        ...activeTask,
        sourcePlayerIndex: evilTwinIndex,
        sourcePlayerKey: evilTwinKey,
        triggerStepId: resolvedTriggerStepId,
      });
      return;
    }
    const isNewOrMovedEvilTwin =
      previous.length > 0 && prevEvilTwinKey !== evilTwinKey;
    const justBecameActive =
      previous.length > 0 &&
      prevEvilTwinKey === evilTwinKey &&
      !prevEvilTwinActive &&
      evilTwinActive;
    if (isNewOrMovedEvilTwin || justBecameActive) {
      const reason = isNewOrMovedEvilTwin ? "created" : "recovered";
      commit("setEvilTwinPlayer", -1);
      commit("setEvilTwinTask", {
        stage: "reconfigure",
        reason,
        sourcePlayerIndex: evilTwinIndex,
        sourcePlayerKey: evilTwinKey,
        twinPlayerIndex: -1,
        twinPlayerKey: "",
        triggerStepId: resolvedTriggerStepId,
      });
      return;
    }
    if (activeTask) commit("finishEvilTwinTask");
    return;
  }

  // Current twin is valid (hasValidTwin === true)
  commit("setEvilTwinPlayer", currentTwinIndex);

  // If Storyteller manually added a valid twin reminder while in reconfigure stage
  if (activeTask?.stage === "reconfigure") {
    if (isFirstNightEvilTwinStepPending(state, rootState, evilTwinIndex)) {
      commit("finishEvilTwinTask");
      return;
    }
    commit("setEvilTwinTask", {
      ...activeTask,
      stage: "introduce",
      sourcePlayerIndex: evilTwinIndex,
      sourcePlayerKey: evilTwinKey,
      twinPlayerIndex: currentTwinIndex,
      twinPlayerKey: currentTwinKey,
      newRoleId: currentTwin.role?.id || "",
      newRoleName: currentTwin.role?.name || "",
      triggerStepId: resolvedTriggerStepId,
    });
    return;
  }

  const firstNightPending = isFirstNightEvilTwinStepPending(
    state,
    rootState,
    evilTwinIndex,
  );

  // If Evil Twin changed to a new player while a valid twin somehow already existed
  if (
    previous.length > 0 &&
    prevEvilTwinKey !== evilTwinKey &&
    !firstNightPending
  ) {
    commit("setEvilTwinTask", {
      stage: "introduce",
      reason: "created",
      sourcePlayerIndex: evilTwinIndex,
      sourcePlayerKey: evilTwinKey,
      twinPlayerIndex: currentTwinIndex,
      twinPlayerKey: currentTwinKey,
      newRoleId: currentTwin.role?.id || "",
      newRoleName: currentTwin.role?.name || "",
      triggerStepId: resolvedTriggerStepId,
    });
    return;
  }

  // Priority 2: Opposing twin's character changed while remaining opposing alignment
  if (previous.length > 0 && prevTwinKey === currentTwinKey) {
    const prevMatchingIndex = findPlayerIndexByKey(previous, currentTwinKey);
    const prevMatchingPlayer =
      prevMatchingIndex >= 0 ? previous[prevMatchingIndex] : null;
    const prevRoleId = prevMatchingPlayer?.role?.id || "";
    const nextRoleId = currentTwin.role?.id || "";
    if (prevRoleId && nextRoleId && prevRoleId !== nextRoleId) {
      if (!firstNightPending) {
        commit("setEvilTwinTask", {
          stage: "notifyRoleChange",
          reason: "roleChanged",
          sourcePlayerIndex: evilTwinIndex,
          sourcePlayerKey: evilTwinKey,
          twinPlayerIndex: currentTwinIndex,
          twinPlayerKey: currentTwinKey,
          previousRoleId: prevRoleId,
          previousRoleName: prevMatchingPlayer?.role?.name || "",
          newRoleId: nextRoleId,
          newRoleName: currentTwin.role?.name || "",
          triggerStepId: resolvedTriggerStepId,
        });
        commit("addEvent", {
          type: state.phase === "day" ? "day" : "night",
          text: `对立双子（${currentTwin.name}）角色变为${
            currentTwin.role?.name || nextRoleId
          }，需立即告知镜像双子`,
        });
      }
      return;
    }
  }

  // Keep existing introduce / notifyRoleChange task synchronized with latest player indices & roles
  if (activeTask) {
    commit("setEvilTwinTask", {
      ...activeTask,
      sourcePlayerIndex: evilTwinIndex,
      sourcePlayerKey: evilTwinKey,
      twinPlayerIndex: currentTwinIndex,
      twinPlayerKey: currentTwinKey,
      newRoleId: currentTwin.role?.id || activeTask.newRoleId || "",
      newRoleName: currentTwin.role?.name || activeTask.newRoleName || "",
    });
  }
};
