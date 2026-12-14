import {
  getRoleBehavior,
  isRoleAbilitySpent,
  resolveNightRole,
} from "../engine/roles";
import {
  countNonTravelers,
  hasEvilRecognition,
  isTeensyvilleGame,
} from "@/teensyville";
import {
  getEvilTwinPlayerIndex,
  getPlayerSourceRoleId,
  hasRoleReminder,
} from "../engine/grimoire";
import {
  defaultAlignmentForRole,
  evaluateVictory,
  formatPlayerLabel,
  getInformationPolicy,
  getPlayerAlignment,
  getPlayerHealthStatus,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  getReminderDefinition,
  hydratePlayerSnapshot,
  hasRetainedAbility,
  isRoleAbilityActive,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  isPlayerTheDrunk,
  isSourceBoundReminder,
  reminderHasEffect,
  snapshotPlayers,
} from "../engine/rules";
import {
  TB_INTRO_META,
  TB_INTRO_ROLE_IDS,
  buildTbIntroReminders,
} from "../engine/roles/tbInfo";
import { getNoDashiiPoisonTargets } from "../engine/roles/nodashii";
import { getPhilosopherDrunkTargets } from "../engine/roles/philosopher";
import { findSageKillerIndex } from "../engine/roles/sage";
import { getVigormortisPoisonCandidates } from "../engine/roles/vigormortis";
import {
  getImpMayorBounceCandidates,
  getImpStarpassCandidates,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../engine/roles/imp";
import { findScarletWomanTakeoverTarget } from "../engine/roles/scarletwoman";
import {
  checkMayorPeacefulDayWin,
  checkSaintExecutionLoss,
  evaluateSlayerShot,
  evaluateVirginNomination,
  findAvailableVirginSeat,
} from "../engine/roles/tbDay";
import { evaluateCannibalExecution } from "../engine/roles/cannibal";
import {
  evaluateGoblinExecution,
  hasGoblinClaimed,
} from "../engine/roles/goblin";
import {
  LEVIATHAN_GOOD_EXECUTION_LIMIT,
  LEVIATHAN_MAX_DAYS,
  countLeviathanGoodExecutions,
  evaluateLeviathanDayEnd,
  evaluateLeviathanExecution,
  findActiveLeviathan,
  getLeviathanDayFromPlayers,
} from "../engine/roles/leviathan";
import { evaluateLunaticNight } from "../engine/roles/lunatic";
import {
  loadCopyOverrides,
  normalizeCopyOverrides,
  resolveRoleReminder,
  resolveSystemStepCopy,
  resolveUiCopy,
} from "../copy/storage";

const NON_NIGHT_KILLING_DEMONS = new Set(["leviathan", "riot"]);

const getSageLockedKillerIndex = (step, players = []) => {
  if (
    step?.action?.selectionMode !== "sage" ||
    step.informationPolicy !== "true"
  ) {
    return -1;
  }
  const idx = step.killerIndex;
  if (typeof idx !== "number" || idx < 0 || idx >= players.length) return -1;
  if (idx === step.sourcePlayerIndex) return -1;
  const killer = players[idx];
  if (!killer || killer.role?.team === "traveler") return -1;
  return idx;
};

const normalizeSageSelectionIndexes = (step, rawIndexes = [], players = []) => {
  const validIndexes = (rawIndexes || []).filter((idx) => {
    const player = players[idx];
    if (!player) return false;
    if (idx === step.sourcePlayerIndex) return false;
    if (player.role?.team === "traveler") return false;
    if (step.informationPolicy === "false" && player.role?.team === "demon") {
      return false;
    }
    return true;
  });
  const unique = Array.from(new Set(validIndexes));
  const lockedKiller = getSageLockedKillerIndex(step, players);
  if (lockedKiller >= 0) {
    const decoy = unique.find((idx) => idx !== lockedKiller);
    return decoy !== undefined ? [lockedKiller, decoy] : [lockedKiller];
  }
  return unique.slice(0, 2);
};

const isNightKillingDemonRole = (role) =>
  Boolean(
    role &&
      role.team === "demon" &&
      Number(role.otherNight) > 0 &&
      !NON_NIGHT_KILLING_DEMONS.has(role.id),
  );

const isKillingDemonStep = (step, roles) =>
  Boolean(
    step &&
      step.team === "demon" &&
      !step.skipDead &&
      isNightKillingDemonRole(
        roles?.get(step.roleId) || {
          id: step.roleId,
          team: step.team,
          otherNight: step.order,
        },
      ),
  );

const isArbitraryDemonKillStep = (state, step, roles) =>
  Boolean(
    state.phase === "otherNight" &&
      state.arbitraryDeathsTonight &&
      step &&
      step.abilityActive &&
      isKillingDemonStep(step, roles),
  );

const needsVigormortisPoisonSelection = (
  state,
  step,
  players,
  roles,
  selection,
) => {
  if (!step || step.action?.selectionMode !== "vigormortis") return false;
  if (!step.abilityActive) return false;
  if (
    isArbitraryDemonKillStep(state, step, roles) &&
    selection?.demonKillDecision !== "allow"
  ) {
    return false;
  }
  const firstIndex = selection?.playerIndexes?.[0];
  if (firstIndex === undefined) return false;
  const killed = players[firstIndex];
  if (killed?.role?.team !== "minion") return false;
  return getVigormortisPoisonCandidates(players, firstIndex).length > 0;
};

const SUSPENDED_EFFECTS_KEY = "__suspendedContinuousEffects";

const keepDemonKillReminder = (reminder, roles) =>
  reminderHasEffect(reminder, "killedByDemon", roles);

const clearRoleReminder = (commit, { role, name = "" }) => {
  commit(
    "players/filterAllReminders",
    (reminder) =>
      reminder.role !== role || (Boolean(name) && reminder.name !== name),
    { root: true },
  );
};

const clearRemindersByKeyPrefix = (commit, prefix) => {
  if (!prefix) return;
  commit(
    "players/filterAllReminders",
    (reminder) => !String(reminder.storytellerKey || "").startsWith(prefix),
    { root: true },
  );
};

const resolveTbIntroSeatRoleId = (player) => {
  if (!player) return "";
  if (TB_INTRO_ROLE_IDS.includes(player.role?.id)) {
    return player.role.id;
  }
  if (
    player.role?.id === "drunk" &&
    TB_INTRO_ROLE_IDS.includes(player.gainedRole?.id)
  ) {
    return player.gainedRole.id;
  }
  return "";
};

const resolveSavedTbIntroConfig = (
  savedConfig,
  { players = [], actorIndex = -1, roleId = "" },
) => {
  if (!savedConfig || savedConfig.roleId !== roleId) return null;
  if (savedConfig.zeroOutsiders && roleId === "librarian") {
    return {
      roleId,
      playerIndexes: [],
      characterId: "",
      zeroOutsiders: true,
      valid: true,
    };
  }
  const resolvedIndexes = [];
  const rawKeys = Array.isArray(savedConfig.playerKeys)
    ? savedConfig.playerKeys
    : [];
  const rawIndexes = Array.isArray(savedConfig.playerIndexes)
    ? savedConfig.playerIndexes
    : [];
  if (rawKeys.length) {
    rawKeys.forEach((key, pos) => {
      let idx = findPlayerIndexByKey(players, key);
      if (idx < 0 && Number.isInteger(rawIndexes[pos])) {
        idx = rawIndexes[pos];
      }
      if (
        idx >= 0 &&
        idx < players.length &&
        idx !== actorIndex &&
        !resolvedIndexes.includes(idx)
      ) {
        resolvedIndexes.push(idx);
      }
    });
  } else {
    rawIndexes.forEach((idx) => {
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < players.length &&
        idx !== actorIndex &&
        !resolvedIndexes.includes(idx)
      ) {
        resolvedIndexes.push(idx);
      }
    });
  }
  const characterId = savedConfig.characterId || "";
  return {
    roleId,
    playerIndexes: resolvedIndexes.slice(0, 2),
    characterId,
    zeroOutsiders: false,
    valid: resolvedIndexes.length === 2 && Boolean(characterId),
  };
};

const applyUndertakerExecutedReminder = (
  commit,
  { targetIndex, target, roles },
) => {
  const undertakerRole = roles?.get("undertaker");
  const reminderName = undertakerRole?.reminders?.[0];
  if (!reminderName || !target) return;
  clearRoleReminder(commit, { role: "undertaker", name: reminderName });
  commit(
    "players/setManagedReminder",
    {
      playerIndex: targetIndex,
      reminder: {
        role: "undertaker",
        imageAlt: "undertaker",
        name: reminderName,
        lifecycle: "event",
        effect: "executedToday",
        storytellerKey: `undertaker-executed-${getPlayerKey(
          target,
          targetIndex,
        )}`,
      },
    },
    { root: true },
  );
};

const applyCannibalExecutionEffect = (
  commit,
  { players = [], targetIndex, target, roles },
) => {
  const cannibalRole = roles?.get("cannibal");
  const cannibals = players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => player.role?.id === "cannibal" && !player.isDead);
  if (!cannibalRole || !cannibals.length || !target) return;

  const poisonedReminderName = cannibalRole.reminders?.[0] || "中毒";
  const executedReminderName = cannibalRole.reminders?.[1] || "死于处决";

  clearRoleReminder(commit, { role: "cannibal", name: executedReminderName });
  commit(
    "players/setManagedReminder",
    {
      playerIndex: targetIndex,
      reminder: {
        role: "cannibal",
        imageAlt: "cannibal",
        name: executedReminderName,
        lifecycle: "continuous",
        effect: "cannibalExecuted",
        storytellerKey: `cannibal-executed-${getPlayerKey(
          target,
          targetIndex,
        )}`,
      },
    },
    { root: true },
  );

  const evaluation = evaluateCannibalExecution({
    executee: target,
    executeeIndex: targetIndex,
    roles,
  });

  clearRoleReminder(commit, { role: "cannibal", name: poisonedReminderName });

  cannibals.forEach(({ player: cannibal, index: cannibalIndex }) => {
    if (evaluation.poisoned) {
      commit(
        "players/setGainedRole",
        { playerIndex: cannibalIndex, role: {} },
        { root: true },
      );
      commit(
        "players/setManagedReminder",
        {
          playerIndex: cannibalIndex,
          reminder: {
            role: "cannibal",
            imageAlt: "cannibal",
            name: poisonedReminderName,
            lifecycle: "continuous",
            effect: "poisoned",
            sourceBound: true,
            storytellerKey: `cannibal-poisoned-${getPlayerKey(
              cannibal,
              cannibalIndex,
            )}`,
          },
        },
        { root: true },
      );
    } else if (evaluation.gainedRole) {
      commit(
        "players/setGainedRole",
        { playerIndex: cannibalIndex, role: evaluation.gainedRole },
        { root: true },
      );
    }
  });

  if (evaluation.reason) {
    commit("addEvent", {
      type: evaluation.poisoned ? "warning" : "status",
      text: evaluation.reason,
    });
  }
};

const applyLeviathanNightDayReminder = (
  commit,
  { players = [], night = 1, roles },
) => {
  const leviathanRole = roles?.get("leviathan");
  const leviathans = players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => player.role?.id === "leviathan" && !player.isDead);
  if (!leviathanRole || !leviathans.length) return 0;

  const dayNum = Math.min(Math.max(1, Number(night) || 1), LEVIATHAN_MAX_DAYS);
  const dayNames = (leviathanRole.reminders || []).slice(0, LEVIATHAN_MAX_DAYS);
  dayNames.forEach((name) => {
    clearRoleReminder(commit, { role: "leviathan", name });
  });
  const reminderName = dayNames[dayNum - 1];
  if (!reminderName) return dayNum;

  leviathans.forEach(({ player, index }) => {
    commit(
      "players/setManagedReminder",
      {
        playerIndex: index,
        reminder: {
          role: "leviathan",
          imageAlt: "leviathan",
          name: reminderName,
          lifecycle: "continuous",
          effect: "leviathanDay",
          day: dayNum,
          storytellerKey: `leviathan-day-${getPlayerKey(player, index)}`,
        },
      },
      { root: true },
    );
  });

  return dayNum;
};

const clearStorytellerReminder = (commit, { key, role }) => {
  commit(
    "players/filterAllReminders",
    (reminder) =>
      reminder.storytellerKey !== key &&
      (!role || reminder.role !== role || !reminder.storytellerKey),
    { root: true },
  );
};

const clearInactiveContinuousReminders = (
  commit,
  { inactiveRoleIds, roles },
) => {
  const inactive = new Set(inactiveRoleIds || []);
  commit(
    "players/filterAllReminders",
    (reminder) =>
      !inactive.has(reminder.role) || !isSourceBoundReminder(reminder, roles),
    { root: true },
  );
};

const normalizeReminderMetadata = (commit, { roles, night }) => {
  commit(
    "players/mapAllReminders",
    (reminder) => {
      const definition = getReminderDefinition(reminder, roles);
      if (!definition.lifecycle && !definition.effect) return reminder;
      return {
        ...reminder,
        ...definition,
        storytellerNight:
          reminder.storytellerNight ||
          (definition.lifecycle === "duration" ||
          definition.effect === "killedByDemon"
            ? night
            : undefined),
      };
    },
    { root: true },
  );
};

const expireRoleReminders = (commit, { timing, night, roles }) => {
  commit(
    "players/filterAllReminders",
    (reminder) => {
      const definition = getReminderDefinition(reminder, roles);
      if (!reminder.storytellerNight) return true;
      if (
        timing === "dawn" &&
        definition.expires === "nextDawn" &&
        reminder.storytellerNight <= night
      ) {
        return false;
      }
      if (
        timing === "dawn" &&
        definition.expires === "secondDawn" &&
        reminder.storytellerNight < night
      ) {
        return false;
      }
      if (
        timing === "night" &&
        definition.expires === "nextDusk" &&
        reminder.storytellerNight < night
      ) {
        return false;
      }
      return true;
    },
    { root: true },
  );
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

const findPlayerIndexByKey = (players = [], playerKey = "") => {
  if (!playerKey) return -1;
  return players.findIndex(
    (player, index) => getPlayerKey(player, index) === playerKey,
  );
};

const isValidEvilTwinAlignment = (alignment) =>
  alignment === "good" || alignment === "evil";

const getAlignmentForEvilTwin = (player = {}, phase = "setup") => {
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

const resolveEvilTwinSourceIndex = (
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

const resolveEvilTwinTwinIndex = (players = [], task = null) => {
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

const getEvilTwinCandidateIndexes = (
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

const isFirstNightEvilTwinStepPending = (state, rootState, evilTwinIndex) => {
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

const normalizeEvilTwinTask = (raw = null, legacyConfig = null) => {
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

const syncEvilTwinTask = (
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

const resolveExecutionPlayerIndex = (players = [], execution = {}) => {
  if (!execution) return -1;
  if (execution.playerKey) {
    const byKey = players.findIndex(
      (player, index) => getPlayerKey(player, index) === execution.playerKey,
    );
    if (byKey >= 0) return byKey;
  }
  if (
    Number.isInteger(execution.playerIndex) &&
    execution.playerIndex >= 0 &&
    execution.playerIndex < players.length
  ) {
    return execution.playerIndex;
  }
  return -1;
};

const emptySelection = () => ({
  stepId: "",
  playerIndexes: [],
  characterId: "",
  characterSlots: {},
  abilityConfirmed: false,
  demonKillDecision: "block",
  impDecision: "",
  impSecondaryIndex: -1,
  librarianZeroOutsiders: false,
});

const DEMON_KILL_SHROUD_DELAY_MS = 550;
const DEMON_KILL_ANIMATION_DURATION_MS = 1000;
let demonKillAnimationSeq = 0;
const pendingDemonKillTimers = new Set();

const clearPendingDemonKillTimers = () => {
  pendingDemonKillTimers.forEach((timerId) => clearTimeout(timerId));
  pendingDemonKillTimers.clear();
};

const initialState = () => ({
  enabled: true,
  collapsed: false,
  roleEditLocked: false,
  phase: "setup",
  day: 0,
  night: 0,
  stepIndex: 0,
  completedStepIds: [],
  skippedStepIds: [],
  events: [],
  startedAt: "",
  winner: "",
  resultReason: "",
  setup: {
    evilTwinPlayerIndex: -1,
    initialRoleIds: [],
    initialAlignments: [],
    tbIntroConfigs: {},
  },
  selection: emptySelection(),
  manualStep: null,
  nightDeadPlayerIndexes: [],
  lastNightDeathIndexes: [],
  dayExecutions: [],
  dayNominations: [],
  nominationMode: false,
  nominationDrag: null,
  roleStates: {},
  specialWinCandidates: [],
  stepTransactions: {},
  stepHistoryIds: [],
  undoStack: [],
  nightCursorOrder: 0,
  endUndo: null,
  arbitraryDeathsTonight: false,
  arbitraryDeathScenario: "",
  arbitraryDeathRecommendation: "",
  arbitraryDeathPanelOpen: false,
  arbitraryDeathSelection: [],
  arbitraryDeathPanelKilledKeys: [],
  arbitraryDeathNoDeathConfirmed: false,
  sweetheartPanelOpen: false,
  sweetheartSelection: -1,
  sweetheartHandledRecords: {},
  madnessPanelOpen: false,
  madnessSelectionKey: "",
  reviewStep: null,
  isApplyingTransaction: false,
  roleChangeAnimationKeys: [],
  statusChangeAnimations: {},
  demonKillAnimations: {},
  pendingEvilTwinTask: null,
  selectingRedHerring: false,
  tbIntroDraft: null,
  amnesiacNote: "",
  copyOverrides: loadCopyOverrides(),
});

const makeEvent = (type, text, details = {}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  type,
  text,
  details,
  timestamp: new Date().toISOString(),
});

const cloneState = (value) => JSON.parse(JSON.stringify(value));

const getPhaseInstanceKey = (state) => {
  if (state.phase === "day") return `day:${state.day}`;
  if (state.phase === "firstNight" || state.phase === "otherNight") {
    return `night:${state.night}`;
  }
  return state.phase || "setup";
};

const snapshotStepState = (state) => {
  const snapshot = {};
  Object.keys(initialState()).forEach((key) => {
    if (
      [
        "collapsed",
        "roleEditLocked",
        "stepTransactions",
        "undoStack",
        "isApplyingTransaction",
        "roleChangeAnimationKeys",
        "statusChangeAnimations",
        "demonKillAnimations",
        "copyOverrides",
        "arbitraryDeathPanelOpen",
        "arbitraryDeathSelection",
        "sweetheartPanelOpen",
        "sweetheartSelection",
        "madnessPanelOpen",
        "madnessSelectionKey",
        "nominationMode",
        "nominationDrag",
        "tbIntroDraft",
      ].includes(key)
    )
      return;
    snapshot[key] = cloneState(state[key]);
  });
  return snapshot;
};

export const captureUndoSnapshot = (state, rootState, overrides = {}) => ({
  players: snapshotPlayers(rootState.players.players),
  bluffs: (rootState.players.bluffs || []).map((role) => role?.id || ""),
  fabled: (rootState.players.fabled || []).map((item) =>
    item && typeof item === "object" ? cloneState(item) : item,
  ),
  markedPlayer: Number.isInteger(rootState.session?.markedPlayer)
    ? rootState.session.markedPlayer
    : -1,
  isNight:
    typeof overrides.isNight === "boolean"
      ? overrides.isNight
      : Boolean(rootState.grimoire?.isNight),
  storyteller: snapshotStepState(state),
});

export const createUndoEntry = ({
  kind = "action",
  label = "上一步",
  before,
  automatic = false,
  reviewStep = null,
}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  kind,
  label,
  automatic: Boolean(automatic),
  reviewStep: reviewStep ? cloneState(reviewStep) : null,
  before,
});

const buildNightSteps = (state, rootState) => {
  if (!["firstNight", "otherNight"].includes(state.phase)) return [];
  const orderKey = state.phase === "firstNight" ? "firstNight" : "otherNight";
  const reminderKey =
    state.phase === "firstNight" ? "firstNightReminder" : "otherNightReminder";
  const steps = [];

  const nonTravelerCount = countNonTravelers(rootState.players.players);
  const teensyContext = {
    players: rootState.players.players,
    nonTravelers: nonTravelerCount,
    edition: rootState.edition,
  };
  if (state.phase === "firstNight" && isTeensyvilleGame(teensyContext)) {
    const teensyInfoCopy = resolveSystemStepCopy(
      state.copyOverrides,
      "teensyville-info",
    );
    steps.push({
      id: "firstNight-teensyville-info",
      order: 0.5,
      roleId: "teensyville-info",
      roleName: teensyInfoCopy.roleName,
      team: "system",
      playerIndexes: [],
      reminder: teensyInfoCopy.reminder,
    });
  }
  if (state.phase === "firstNight" && hasEvilRecognition(teensyContext)) {
    const minionInfoCopy = resolveSystemStepCopy(
      state.copyOverrides,
      "minion-info",
    );
    const demonInfoCopy = resolveSystemStepCopy(
      state.copyOverrides,
      "demon-info",
    );
    steps.push(
      {
        id: "firstNight-minion-info",
        order: 5,
        roleId: "minion-info",
        roleName: minionInfoCopy.roleName,
        team: "minion",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role.team === "minion" ? index : -1))
          .filter((index) => index >= 0),
        reminder: minionInfoCopy.reminder,
      },
      {
        id: "firstNight-demon-info",
        order: 8,
        roleId: "demon-info",
        roleName: demonInfoCopy.roleName,
        team: "demon",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role.team === "demon" ? index : -1))
          .filter((index) => index >= 0),
        reminder: demonInfoCopy.reminder,
      },
    );
  }

  rootState.players.players.forEach((player, index) => {
    const baseRole = player.role || {};
    const sourceRoleId = getPlayerSourceRoleId(player, rootState.roles);
    const sourceRole = rootState.roles.get(sourceRoleId) || baseRole;
    const playerKey = player.storytellerId || player.id || String(index);
    const runtime =
      state.roleStates[playerKey] || state.roleStates[index] || {};
    const role = resolveNightRole({
      baseRole: sourceRole,
      player,
      runtime,
      roles: rootState.roles,
      night: state.night,
      players: rootState.players.players,
    });
    if (
      state.phase === "otherNight" &&
      runtime.scarletWomanNotifyPending &&
      !player.isDead
    ) {
      const swRole = rootState.roles.get("scarletwoman");
      steps.push({
        id: `otherNight-${state.night}-scarletwoman-notify-${playerKey}`,
        order: Number(swRole?.otherNight) || 19,
        roleId: "scarletwoman",
        sourceRoleId: "scarletwoman",
        roleName: `${swRole?.name || "红唇女郎"}（接班恶魔）`,
        team: "demon",
        playerIndexes: [index],
        playerNames: [player.name],
        isDead: false,
        skipDead: false,
        ability: swRole?.ability || "",
        reminder: resolveRoleReminder(
          state.copyOverrides,
          "scarletwoman",
          "otherNight",
          swRole?.otherNightReminder || "",
        ),
        actorIndexes: [index],
        sourcePlayerIndex: index,
        killerIndex: -1,
        action: null,
        oncePerGame: false,
        abilityStateScope: "base",
        usedReminderName: "",
        informationPolicy: "",
        healthStatus: getPlayerHealthStatus(player, rootState.roles),
        abilityActive: true,
        deathTrigger: "",
        isScarletWomanNotify: true,
      });
    }
    if (!role[orderKey]) return;
    const sourceBehavior = getRoleBehavior(sourceRoleId);
    const effectiveBehavior = getRoleBehavior(role.id);
    if (effectiveBehavior.instantDeathEvent || sourceBehavior.instantDeathEvent)
      return;
    const deathTrigger =
      effectiveBehavior.deathTrigger || sourceBehavior.deathTrigger || "";
    const worksWhenDead = Boolean(
      effectiveBehavior.worksWhenDead || sourceBehavior.worksWhenDead,
    );
    if (
      isRoleAbilitySpent({
        sourceRoleId,
        effectiveRoleId: role.id,
        runtime,
        night: state.night,
        hasUsedReminder:
          sourceRole.reminders &&
          getRoleBehavior(sourceRoleId).usedReminderIndex !== undefined
            ? hasRoleReminder(
                player,
                sourceRoleId,
                sourceRole.reminders[
                  getRoleBehavior(sourceRoleId).usedReminderIndex
                ],
              )
            : false,
      })
    )
      return;
    const killedByDemonTonight = (player.reminders || []).some(
      (reminder) =>
        reminder.storytellerNight === state.night &&
        reminderHasEffect(reminder, "killedByDemon", rootState.roles),
    );
    const diedTonight =
      killedByDemonTonight ||
      (player.isDead && !(state.nightDeadPlayerIndexes || []).includes(index));
    if (deathTrigger === "demonKill" && !killedByDemonTonight) return;
    if (deathTrigger === "nightDeath" && !diedTonight) return;
    if (deathTrigger && runtime.deathHandled) return;
    if (deathTrigger && !player.isDead) return;
    if (
      player.isDead &&
      !deathTrigger &&
      !hasRetainedAbility(player, rootState.roles)
    )
      return;
    const configuredTwinIndex = getEvilTwinPlayerIndex(
      rootState.players.players,
    );
    const actorIndexes =
      role.id === "barber"
        ? rootState.players.players
            .map((candidate, candidateIndex) =>
              candidate.role.team === "demon" && !candidate.isDead
                ? candidateIndex
                : -1,
            )
            .filter((candidateIndex) => candidateIndex >= 0)
        : [index];
    const playerIndexes = [...actorIndexes];
    if (
      state.phase === "firstNight" &&
      role.id === "eviltwin" &&
      configuredTwinIndex >= 0 &&
      configuredTwinIndex < rootState.players.players.length &&
      configuredTwinIndex !== index
    ) {
      playerIndexes.push(configuredTwinIndex);
    }
    if (
      state.phase === "otherNight" &&
      role.id === "lunatic" &&
      !evaluateLunaticNight({
        players: rootState.players.players,
        night: state.night,
        nonTravelers: nonTravelerCount,
        edition: rootState.edition,
      }).needsNightAttackChoice
    ) {
      return;
    }
    if (
      effectiveBehavior.shouldWake &&
      !effectiveBehavior.shouldWake({
        player,
        playerIndex: index,
        players: rootState.players.players,
        roles: rootState.roles,
        night: state.night,
      })
    )
      return;
    const isGainedAbility = Boolean(role.id && role.id !== sourceRoleId);
    const informationPolicy = effectiveBehavior.information
      ? getInformationPolicy({
          actor: player,
          players: rootState.players.players,
          roles: rootState.roles,
        })
      : "";
    const killerIndex =
      role.id === "sage"
        ? findSageKillerIndex({
            player,
            players: rootState.players.players,
            roles: rootState.roles,
            night: state.night,
          })
        : -1;
    steps.push({
      id: `${state.phase}-${state.night}-${sourceRoleId}-${role.id}-${playerKey}`,
      order: role[orderKey],
      roleId: role.id,
      sourceRoleId,
      roleName: isGainedAbility
        ? sourceRoleId === "drunk"
          ? `${sourceRole.name}（伪装${role.name}）`
          : `${sourceRole.name}（${role.name}能力）`
        : role.name,
      team: role.team,
      playerIndexes,
      playerNames: [player.name],
      isDead: player.isDead,
      skipDead:
        player.isDead &&
        !deathTrigger &&
        !hasRetainedAbility(player, rootState.roles),
      ability: role.ability,
      reminder: resolveRoleReminder(
        state.copyOverrides,
        role.id,
        state.phase,
        role[reminderKey] || "",
      ),
      actorIndexes,
      sourcePlayerIndex: index,
      killerIndex,
      action: effectiveBehavior.action,
      oncePerGame: isGainedAbility
        ? Boolean(effectiveBehavior.oncePerGame)
        : Boolean(sourceBehavior.oncePerGame),
      abilityStateScope: isGainedAbility ? "gained" : "base",
      usedReminderName:
        !isGainedAbility && sourceBehavior.usedReminderIndex !== undefined
          ? sourceRole.reminders[sourceBehavior.usedReminderIndex]
          : "",
      informationPolicy,
      healthStatus: getPlayerHealthStatus(player, rootState.roles),
      abilityActive:
        worksWhenDead && player.isDead
          ? isPlayerSoberAndHealthy(player, rootState.roles)
          : isPlayerAbilityActive(player, rootState.roles),
      deathTrigger,
    });
  });

  rootState.players.fabled.forEach((role) => {
    if (!role[orderKey]) return;
    steps.push({
      id: `${state.phase}-${state.night}-${role.id}-fabled`,
      order: role[orderKey],
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes: [],
      ability: role.ability,
      reminder: role[reminderKey] || "",
    });
  });

  steps.sort((a, b) => a.order - b.order);

  return steps;
};

const state = initialState;

const getters = {
  nightSteps: (state, getters, rootState) => buildNightSteps(state, rootState),
  remainingNightSteps: (state, getters) =>
    getters.nightSteps.filter(
      (step) =>
        step.order >= state.nightCursorOrder &&
        !state.completedStepIds.includes(step.id) &&
        !state.skippedStepIds.includes(step.id),
    ),
  currentStep: (state, getters) =>
    state.reviewStep || getters.remainingNightSteps[0] || null,
  activeActionStep: (state, getters) => getters.currentStep || state.manualStep,
  currentSelection: (state, getters, rootState) => {
    const step = getters.activeActionStep;
    let base =
      step && state.selection.stepId === step.id
        ? state.selection
        : emptySelection();
    if (
      step &&
      state.phase === "firstNight" &&
      step.action?.selectionMode === "tbIntro" &&
      state.selection.stepId !== step.id
    ) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      const actor =
        actorIndex >= 0 ? rootState.players.players[actorIndex] : null;
      if (actor) {
        const playerKey = getPlayerKey(actor, actorIndex);
        const saved = state.setup?.tbIntroConfigs?.[playerKey];
        const resolved = resolveSavedTbIntroConfig(saved, {
          players: rootState.players.players,
          actorIndex,
          roleId: step.roleId,
        });
        if (resolved && resolved.valid) {
          base = {
            ...emptySelection(),
            stepId: step.id,
            playerIndexes: resolved.playerIndexes,
            characterId: resolved.characterId,
            librarianZeroOutsiders: Boolean(resolved.zeroOutsiders),
          };
        }
      }
    }
    if (step?.action?.selectionMode === "sage") {
      const normalizedIndexes = normalizeSageSelectionIndexes(
        step,
        base.playerIndexes,
        rootState.players.players,
      );
      return {
        ...base,
        stepId: step.id,
        playerIndexes: normalizedIndexes,
      };
    }
    return base;
  },
  tbIntroSetupItems: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const configs = state.setup?.tbIntroConfigs || {};
    const draft = state.tbIntroDraft;
    const items = [];
    players.forEach((player, playerIndex) => {
      const roleId = resolveTbIntroSeatRoleId(player);
      if (!roleId) return;
      const meta = TB_INTRO_META[roleId];
      if (!meta) return;
      const playerKey = getPlayerKey(player, playerIndex);
      const roleObj = roles?.get(roleId);
      const resolved = resolveSavedTbIntroConfig(configs[playerKey], {
        players,
        actorIndex: playerIndex,
        roleId,
      });
      items.push({
        playerIndex,
        playerKey,
        roleId,
        roleName: roleObj?.name || roleId,
        teamTarget: meta.teamTarget,
        teamLabel: meta.teamLabel,
        allowZeroOutsiders: Boolean(meta.allowZeroOutsiders),
        isDrunkDisguise: isPlayerTheDrunk(player, roles),
        config: resolved,
        configured: Boolean(resolved?.valid),
        isActive: Boolean(
          draft && draft.playerKey === playerKey && draft.roleId === roleId,
        ),
      });
    });
    return items;
  },
  isTbIntroConfigured: (state, getters) =>
    getters.tbIntroSetupItems.every((item) => item.configured),
  activeEvilTwinTask: (state, getters, rootState) => {
    const task = state.pendingEvilTwinTask;
    if (!task) return null;
    const players = rootState.players.players;
    const sourcePlayerIndex = resolveEvilTwinSourceIndex(
      players,
      task.sourcePlayerIndex,
      task.sourcePlayerKey,
    );
    if (sourcePlayerIndex < 0) return null;
    const sourcePlayer = players[sourcePlayerIndex];
    const sourceAlignment = getAlignmentForEvilTwin(sourcePlayer, state.phase);
    const targetAlignment =
      sourceAlignment === "evil"
        ? "good"
        : sourceAlignment === "good"
        ? "evil"
        : "";
    const twinPlayerIndex =
      task.stage === "reconfigure"
        ? -1
        : resolveEvilTwinTwinIndex(players, task);
    const twinPlayer = twinPlayerIndex >= 0 ? players[twinPlayerIndex] : null;
    const previousTwinPlayerIndex = task.previousTwinPlayerKey
      ? findPlayerIndexByKey(players, task.previousTwinPlayerKey)
      : Number.isInteger(task.previousTwinPlayerIndex) &&
        task.previousTwinPlayerIndex >= 0 &&
        task.previousTwinPlayerIndex < players.length
      ? task.previousTwinPlayerIndex
      : -1;
    const candidateIndexes =
      task.stage === "reconfigure"
        ? getEvilTwinCandidateIndexes(players, sourcePlayerIndex, state.phase)
        : [];
    const lastStepId = state.stepHistoryIds[state.stepHistoryIds.length - 1];
    const canUndoTrigger = Boolean(
      (state.undoStack && state.undoStack.length > 0) ||
        (["firstNight", "otherNight"].includes(state.phase) &&
          task.triggerStepId &&
          lastStepId === task.triggerStepId &&
          state.stepTransactions[task.triggerStepId]),
    );
    return {
      ...task,
      sourcePlayerIndex,
      sourcePlayer,
      sourceAlignment,
      targetAlignment,
      twinPlayerIndex,
      twinPlayer,
      previousTwinPlayerIndex,
      candidateIndexes,
      canUndoTrigger,
    };
  },
  isArbitraryDeathPanelActive: (state, getters) =>
    Boolean(
      state.phase === "otherNight" &&
        state.arbitraryDeathsTonight &&
        state.arbitraryDeathPanelOpen &&
        !getters.activeEvilTwinTask,
    ),
  isSweetheartPanelActive: (state, getters) =>
    Boolean(
      getters.sweetheartDeathWindowInfo.active &&
        state.sweetheartPanelOpen &&
        !getters.activeEvilTwinTask,
    ),
  isMadnessPanelActive: (state, getters) =>
    Boolean(
      getters.madnessWindowInfo.active &&
        state.madnessPanelOpen &&
        !getters.activeEvilTwinTask,
    ),
  selectedTargetPlayerIndexes: (state, getters, rootState) => {
    if (state.phase === "setup" && state.tbIntroDraft) {
      return state.tbIntroDraft.playerIndexes || [];
    }
    const task = getters.activeEvilTwinTask;
    if (task) {
      return task.stage !== "reconfigure" && task.twinPlayerIndex >= 0
        ? [task.twinPlayerIndex]
        : [];
    }
    if (getters.isArbitraryDeathPanelActive) {
      const players = rootState.players.players;
      return (state.arbitraryDeathSelection || []).filter((idx) => {
        const player = players[idx];
        return Boolean(player && !player.isDead);
      });
    }
    if (getters.isSweetheartPanelActive) {
      const info = getters.sweetheartDeathWindowInfo;
      if (info.handled) {
        return info.record && info.record.targetPlayerIndex >= 0
          ? [info.record.targetPlayerIndex]
          : [];
      }
      return info.pendingTargetIndex >= 0 ? [info.pendingTargetIndex] : [];
    }
    if (getters.isMadnessPanelActive) {
      const info = getters.madnessWindowInfo;
      const selected = info.candidates.find(
        (item) => item.key === info.selectedKey,
      );
      return selected && selected.playerIndex >= 0
        ? [selected.playerIndex]
        : [];
    }
    return getters.currentSelection.playerIndexes;
  },
  canSelectPlayer: (state, getters, rootState) => (playerIndex) => {
    if (state.phase === "setup" && state.tbIntroDraft) {
      if (state.tbIntroDraft.zeroOutsiders) return false;
      const candidate = rootState.players.players[playerIndex];
      return Boolean(
        candidate && playerIndex !== state.tbIntroDraft.playerIndex,
      );
    }
    if (state.phase === "setup" && state.selectingRedHerring) {
      const candidate = rootState.players.players[playerIndex];
      return Boolean(
        candidate &&
          candidate.role?.team !== "traveler" &&
          getPlayerAlignment(candidate) === "good",
      );
    }
    const task = getters.activeEvilTwinTask;
    if (task) {
      if (task.stage !== "reconfigure") return false;
      return task.candidateIndexes.includes(playerIndex);
    }
    const player = rootState.players.players[playerIndex];
    if (getters.isArbitraryDeathPanelActive) {
      if (getters.arbitraryDeathWindowInfo.killedPlayers.length > 0) {
        return false;
      }
      return Boolean(player && !player.isDead);
    }
    if (getters.isSweetheartPanelActive) {
      if (getters.sweetheartDeathWindowInfo.handled) {
        return false;
      }
      return Boolean(player);
    }
    if (getters.isMadnessPanelActive) {
      return false;
    }
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action || !action.players || !player) return false;
    if (action.confirmBeforeUse && !getters.currentSelection.abilityConfirmed)
      return false;
    if (action.aliveOnly && player.isDead) return false;
    if (action.excludeTravelers && player.role.team === "traveler")
      return false;
    if (
      action.excludeSelf &&
      (step.actorIndexes || step.playerIndexes || []).includes(playerIndex)
    )
      return false;
    if (
      action.excludeOtherDemons &&
      player.role.team === "demon" &&
      !(step.actorIndexes || []).includes(playerIndex)
    )
      return false;
    if (action.selectionMode === "sage") {
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (lockedKiller >= 0 && playerIndex === lockedKiller) {
        return false;
      }
      if (step.informationPolicy === "false" && player.role.team === "demon") {
        return false;
      }
      return true;
    }
    if (action.selectionMode === "vigormortis") {
      const selection = getters.currentSelection;
      const selected = selection.playerIndexes;
      if (
        !needsVigormortisPoisonSelection(
          state,
          step,
          rootState.players.players,
          rootState.roles,
          selection,
        )
      ) {
        return true;
      }
      if (selected[0] === playerIndex) return true;
      return getVigormortisPoisonCandidates(
        rootState.players.players,
        selected[0],
      ).includes(playerIndex);
    }
    if (
      action.allowZeroOutsiders &&
      getters.currentSelection.librarianZeroOutsiders
    ) {
      return false;
    }
    return true;
  },
  isCurrentArbitraryDemonKillStep: (state, getters, rootState) =>
    isArbitraryDemonKillStep(state, getters.currentStep, rootState.roles),
  vigormortisPoisonStepActive: (state, getters, rootState) =>
    needsVigormortisPoisonSelection(
      state,
      getters.currentStep,
      rootState.players.players,
      rootState.roles,
      getters.currentSelection,
    ),
  arbitraryDeathWindowInfo: (state, getters, rootState) => {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) {
      return {
        active: false,
        panelOpen: false,
        remainingDemons: [],
        scenario: "",
        recommendation: "",
        pendingIndexes: [],
        killedPlayers: [],
        noDeathConfirmed: false,
        handled: false,
      };
    }
    const players = rootState.players.players;
    const remainingDemons = getters.remainingNightSteps
      .filter((step) => isKillingDemonStep(step, rootState.roles))
      .map((step) => ({
        stepId: step.id,
        roleId: step.roleId,
        roleName: step.roleName,
        playerIndex: step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1,
      }));
    const pendingIndexes = (state.arbitraryDeathSelection || []).filter(
      (idx) => {
        const player = players[idx];
        return Boolean(player && !player.isDead);
      },
    );
    const killedPlayers = (state.arbitraryDeathPanelKilledKeys || [])
      .map((playerKey) => {
        const playerIndex = findPlayerIndexByKey(players, playerKey);
        const player = playerIndex >= 0 ? players[playerIndex] : null;
        if (!player || !player.isDead) return null;
        return {
          playerIndex,
          playerKey,
          name: player.name,
          roleName: player.role?.name || "",
          team: player.role?.team || "",
        };
      })
      .filter(Boolean);
    const noDeathConfirmed = Boolean(state.arbitraryDeathNoDeathConfirmed);
    return {
      active: true,
      panelOpen: Boolean(
        state.arbitraryDeathPanelOpen && !getters.activeEvilTwinTask,
      ),
      remainingDemons,
      scenario: state.arbitraryDeathScenario || "",
      recommendation: state.arbitraryDeathRecommendation || "",
      pendingIndexes,
      killedPlayers,
      noDeathConfirmed,
      handled: killedPlayers.length > 0 || noDeathConfirmed,
    };
  },
  sweetheartDeathWindowInfo: (state, getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      sweetheartIndex: -1,
      sweetheartKey: "",
      sweetheartLabel: "",
      healthStatus: "healthy",
      pendingTargetIndex: -1,
      record: null,
    };
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return empty;
    }
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const currentPhaseKey = getPhaseInstanceKey(state);
    const records = state.sweetheartHandledRecords || {};

    let pendingItem = null;
    let handledItem = null;

    players.forEach((player, index) => {
      if (!player || !player.isDead) return;
      const isSweetheart =
        player.role?.id === "sweetheart" ||
        player.gainedRole?.id === "sweetheart";
      if (!isSweetheart) return;
      const playerKey = getPlayerKey(player, index);
      const runtime = state.roleStates?.[playerKey] || {};
      const record = records[playerKey] || null;
      if (!runtime.deathHandled) {
        if (!pendingItem) {
          pendingItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: false,
            record: null,
          };
        }
      } else if (record && record.phaseKey === currentPhaseKey) {
        if (!handledItem) {
          handledItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: true,
            record,
          };
        }
      }
    });

    const activeItem = pendingItem || handledItem;
    if (!activeItem) return empty;

    const pendingTargetIndex =
      !activeItem.handled &&
      Number.isInteger(state.sweetheartSelection) &&
      state.sweetheartSelection >= 0 &&
      Boolean(players[state.sweetheartSelection])
        ? state.sweetheartSelection
        : -1;

    let resolvedRecord = null;
    if (activeItem.record) {
      const resolvedTargetIdx =
        activeItem.record.mode === "drunk"
          ? resolveExecutionPlayerIndex(players, {
              playerKey: activeItem.record.targetPlayerKey,
              playerIndex: activeItem.record.targetPlayerIndex,
            })
          : -1;
      const resolvedTarget =
        resolvedTargetIdx >= 0 ? players[resolvedTargetIdx] : null;
      resolvedRecord = {
        ...activeItem.record,
        targetPlayerIndex: resolvedTargetIdx,
        targetLabel: resolvedTarget
          ? formatPlayerLabel(resolvedTarget, resolvedTargetIdx)
          : "",
      };
    }

    return {
      active: true,
      panelOpen: Boolean(
        state.sweetheartPanelOpen && !getters.activeEvilTwinTask,
      ),
      handled: Boolean(activeItem.handled),
      sweetheartIndex: activeItem.playerIndex,
      sweetheartKey: activeItem.playerKey,
      sweetheartLabel: formatPlayerLabel(
        activeItem.player,
        activeItem.playerIndex,
      ),
      healthStatus: getPlayerHealthStatus(activeItem.player, roles),
      pendingTargetIndex,
      record: resolvedRecord,
    };
  },
  madnessWindowInfo: (state, getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      candidates: [],
      selectedKey: "",
      executedEntries: [],
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const cerenovusRole = roles?.get("cerenovus");
    const cerenovusMadName = cerenovusRole?.reminders?.[0];

    const cerenovusSources = players.filter(
      (player) =>
        player &&
        (player.role?.id === "cerenovus" ||
          player.gainedRole?.id === "cerenovus"),
    );
    const activeCerenovusSource =
      cerenovusSources.find(
        (player) => !player.isDead || hasRetainedAbility(player, roles),
      ) ||
      cerenovusSources[0] ||
      null;
    let cerenovusSourceWarning = "";
    if (!activeCerenovusSource) {
      cerenovusSourceWarning = "洗脑师当前不在场，建议确认是否仍生效";
    } else if (
      activeCerenovusSource.isDead &&
      !hasRetainedAbility(activeCerenovusSource, roles)
    ) {
      cerenovusSourceWarning = "洗脑师已死亡，能力通常已失效";
    } else {
      const status = getPlayerHealthStatus(activeCerenovusSource, roles);
      if (status !== "healthy") {
        cerenovusSourceWarning =
          status === "both"
            ? "洗脑师当前同时中毒且醉酒，能力失效"
            : status === "poisoned"
            ? "洗脑师当前中毒，能力失效"
            : "洗脑师当前醉酒，能力失效";
      }
    }

    const candidates = [];

    players.forEach((player, index) => {
      if (!player) return;
      const madReminder = (player.reminders || []).find(
        (reminder) =>
          reminder &&
          reminder.role === "cerenovus" &&
          (reminderHasEffect(reminder, "mad", roles) ||
            (cerenovusMadName && reminder.name === cerenovusMadName)),
      );
      if (madReminder) {
        const madRoleId = madReminder.storytellerCharacterId || "";
        const madRoleName = madRoleId ? roles?.get(madRoleId)?.name || "" : "";
        candidates.push({
          key: `cerenovus:${index}`,
          source: "cerenovus",
          sourceName: "洗脑师",
          sourceLabel: "洗脑师疯狂",
          playerIndex: index,
          playerKey: getPlayerKey(player, index),
          playerLabel: formatPlayerLabel(player, index),
          isDead: Boolean(player.isDead),
          madRoleId,
          madRoleName,
          detailText: madRoleName
            ? `需对「${madRoleName}」保持疯狂`
            : "需对洗脑师指定角色保持疯狂",
          sourceWarning: cerenovusSourceWarning,
        });
      }
    });

    players.forEach((player, index) => {
      if (!player) return;
      const isMutant =
        player.role?.id === "mutant" || player.gainedRole?.id === "mutant";
      if (!isMutant) return;
      if (player.isDead && !hasRetainedAbility(player, roles)) return;
      const status = getPlayerHealthStatus(player, roles);
      const sourceWarning =
        status === "both"
          ? "畸形秀演员当前同时中毒且醉酒，能力失效"
          : status === "poisoned"
          ? "畸形秀演员当前中毒，能力失效"
          : status === "drunk"
          ? "畸形秀演员当前醉酒，能力失效"
          : "";
      candidates.push({
        key: `mutant:${index}`,
        source: "mutant",
        sourceName: "畸形秀演员",
        sourceLabel: "畸形秀演员疯狂",
        playerIndex: index,
        playerKey: getPlayerKey(player, index),
        playerLabel: formatPlayerLabel(player, index),
        isDead: Boolean(player.isDead),
        madRoleId: "",
        madRoleName: "",
        detailText: "不可对自己是外来者保持疯狂",
        sourceWarning,
      });
    });

    const executedEntries = getters.dayExecutionEntries.filter(
      (entry) => entry.source === "cerenovus" || entry.source === "mutant",
    );
    const active = candidates.length > 0 || executedEntries.length > 0;
    if (!active) return empty;

    const validSelected = candidates.some(
      (item) => item.key === state.madnessSelectionKey,
    )
      ? state.madnessSelectionKey
      : candidates.length === 1
      ? candidates[0].key
      : "";

    return {
      active: true,
      panelOpen: Boolean(state.madnessPanelOpen && !getters.activeEvilTwinTask),
      handled: executedEntries.length > 0,
      candidates,
      selectedKey: validSelected,
      executedEntries,
    };
  },
  isActionComplete: (state, getters, rootState) => {
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action) return true;
    const selection = getters.currentSelection;
    if (action.allowZeroOutsiders && selection.librarianZeroOutsiders) {
      return true;
    }
    if (action.multiSelect) {
      const minPlayers = action.minPlayers ?? 0;
      return (
        (!action.confirmBeforeUse || selection.abilityConfirmed) &&
        selection.playerIndexes.length >= minPlayers
      );
    }
    const requiredPlayers =
      action.selectionMode === "vigormortis"
        ? needsVigormortisPoisonSelection(
            state,
            step,
            rootState.players.players,
            rootState.roles,
            selection,
          )
          ? 2
          : 1
        : action.players || 0;
    const hasRequiredCharacters = (() => {
      if (!action.characters) return true;
      if (
        Array.isArray(action.characterSlots) &&
        action.characterSlots.length
      ) {
        const slots = selection.characterSlots || {};
        return action.characterSlots.every((slot) => Boolean(slots[slot.key]));
      }
      return Boolean(selection.characterId);
    })();
    const sageValid = (() => {
      if (action.selectionMode !== "sage") return true;
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (
        lockedKiller >= 0 &&
        !selection.playerIndexes.includes(lockedKiller)
      ) {
        return false;
      }
      if (
        step.informationPolicy === "false" &&
        selection.playerIndexes.some(
          (idx) => rootState.players.players[idx]?.role?.team === "demon",
        )
      ) {
        return false;
      }
      return true;
    })();
    const impValid = (() => {
      if (action.selectionMode !== "imp") return true;
      if (!selection.playerIndexes.length) return false;
      if (!step.abilityActive) return true;
      const targetIndex = selection.playerIndexes[0];
      const target = rootState.players.players[targetIndex];
      if (isImpSelfTarget(step, targetIndex)) {
        const candidates = getImpStarpassCandidates(
          rootState.players.players,
          step.sourcePlayerIndex ?? step.actorIndexes?.[0],
          rootState.roles,
        );
        if (!candidates.length) return true;
        return candidates.includes(selection.impSecondaryIndex);
      }
      if (isImpTargetActiveMayor(target, rootState.roles)) {
        const mode = selection.impDecision || "bounce";
        if (mode === "bounce") {
          const bounceCandidates = getImpMayorBounceCandidates(
            rootState.players.players,
            targetIndex,
          );
          if (!bounceCandidates.length) return true;
          return bounceCandidates.includes(selection.impSecondaryIndex);
        }
      }
      return true;
    })();
    return (
      (!action.confirmBeforeUse || selection.abilityConfirmed) &&
      selection.playerIndexes.length === requiredPlayers &&
      hasRequiredCharacters &&
      sageValid &&
      impValid
    );
  },
  highlightedPlayerIndexes: (state, getters) => {
    const task = getters.activeEvilTwinTask;
    if (task) {
      return task.sourcePlayerIndex >= 0 ? [task.sourcePlayerIndex] : [];
    }
    if (getters.isArbitraryDeathPanelActive) {
      return [];
    }
    if (getters.isSweetheartPanelActive) {
      const idx = getters.sweetheartDeathWindowInfo.sweetheartIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isMadnessPanelActive) {
      return [];
    }
    return getters.activeActionStep && !getters.activeActionStep.skipDead
      ? getters.activeActionStep.playerIndexes
      : [];
  },
  referenceHighlight: (state, getters, rootState) => {
    if (
      state.pendingEvilTwinTask ||
      getters.isArbitraryDeathPanelActive ||
      getters.isSweetheartPanelActive ||
      getters.isMadnessPanelActive
    ) {
      return { team: "", playerIndexes: [] };
    }
    const step = getters.activeActionStep;
    if (!step || step.skipDead) {
      return { team: "", playerIndexes: [] };
    }
    if (step.roleId === "minion-info") {
      return {
        team: "demon",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role?.team === "demon" ? index : -1))
          .filter((index) => index >= 0),
      };
    }
    if (step.roleId === "demon-info") {
      return {
        team: "minion",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role?.team === "minion" ? index : -1))
          .filter((index) => index >= 0),
      };
    }
    if (getters.vigormortisPoisonStepActive) {
      const selectedMinionIndex = getters.currentSelection.playerIndexes[0];
      return {
        team: "vigormortis-poison",
        playerIndexes: getVigormortisPoisonCandidates(
          rootState.players.players,
          selectedMinionIndex,
        ),
        lockedDim: true,
      };
    }
    return { team: "", playerIndexes: [] };
  },
  progress: (state, getters) => {
    const total =
      state.stepHistoryIds.length + getters.remainingNightSteps.length;
    return {
      current: total ? Math.min(state.stepHistoryIds.length + 1, total) : 0,
      total,
    };
  },
  potentialEnd: (state, getters, rootState) => {
    const players = rootState.players.players;
    if (!players.length || state.phase === "setup" || state.phase === "ended")
      return "";
    const alive = players.filter((player) => !player.isDead);
    const demons = players.filter((player) => player.role?.team === "demon");
    const allDemonsDead =
      demons.length > 0 && demons.every((player) => player.isDead);
    const hasEvilTwin = players.some(
      (player) => player.role?.id === "eviltwin",
    );
    if (allDemonsDead) {
      return hasEvilTwin
        ? resolveUiCopy(state.copyOverrides, "potentialEndDemonDeadTwin")
        : resolveUiCopy(state.copyOverrides, "potentialEndDemonDead");
    }
    if (alive.length <= 2) {
      return resolveUiCopy(state.copyOverrides, "potentialEndTwoAlive");
    }
    if (getters.leviathanStatus.active) {
      if (
        getters.leviathanStatus.goodExecutions >= LEVIATHAN_GOOD_EXECUTION_LIMIT
      ) {
        return "利维坦在场且已处决 1 名善良玩家，再处决善良玩家将导致邪恶直接获胜！";
      }
      if (state.phase === "day" && state.day >= LEVIATHAN_MAX_DAYS) {
        return "利维坦第 5 天！今日未处决利维坦将在入夜时判定邪恶获胜。";
      }
    }
    return "";
  },
  wokeTonightPlayerIndexes: (state, getters) => {
    const completedSet = new Set(state.completedStepIds || []);
    const woke = new Set();
    (getters.nightSteps || []).forEach((step) => {
      if (!completedSet.has(step.id)) return;
      if (
        step.roleId === "teensyville-info" ||
        step.roleId === "minion-info" ||
        step.roleId === "demon-info" ||
        step.roleId === "leviathan"
      ) {
        return;
      }
      (step.actorIndexes || []).forEach((idx) => {
        if (Number.isInteger(idx) && idx >= 0) woke.add(idx);
      });
    });
    return Array.from(woke);
  },
  leviathanStatus: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const inPlay = players.some((p) => p.role?.id === "leviathan");
    const active = Boolean(findActiveLeviathan(players, roles));
    const currentDay =
      getLeviathanDayFromPlayers(players, roles) || state.day || 0;
    const goodExecutions = countLeviathanGoodExecutions(players, roles);
    return {
      inPlay,
      active,
      currentDay,
      goodExecutions,
      maxDays: LEVIATHAN_MAX_DAYS,
      goodLimit: LEVIATHAN_GOOD_EXECUTION_LIMIT,
    };
  },
  isActiveVortox: (state, getters, rootState) =>
    rootState.players.players.some(
      (player) =>
        player.role?.id === "vortox" &&
        isPlayerAbilityActive(player, rootState.roles),
    ),
  dayExecutionEntries: (state, getters, rootState) => {
    const players = rootState.players.players;
    return (state.dayExecutions || [])
      .map((entry) => {
        const resolvedIndex = resolveExecutionPlayerIndex(players, entry);
        return {
          ...entry,
          resolvedIndex,
          player: resolvedIndex >= 0 ? players[resolvedIndex] : null,
        };
      })
      .filter((entry) => entry.resolvedIndex >= 0 && entry.player);
  },
  canExecuteAgain: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const executedTodayIndexes = new Set(
      getters.dayExecutionEntries.map((entry) => entry.resolvedIndex),
    );
    return players.some((player, index) => {
      const roleIds = [player.role?.id, player.gainedRole?.id].filter(Boolean);
      return roleIds.some((roleId) => {
        if (roleId === "atheist") return true;
        if (roleId === "butcher") return !player.isDead;
        if (roleId === "cerenovus") {
          return !player.isDead || hasRetainedAbility(player, roles);
        }
        if (roleId === "mutant") {
          return !player.isDead || executedTodayIndexes.has(index);
        }
        return false;
      });
    });
  },
  isExecutingDay: (state) =>
    Boolean(state.phase === "day" && state.manualStep?.kind === "execution"),
  isNominatingDay: (state, getters, rootState) =>
    Boolean(
      state.phase === "day" &&
        state.nominationMode &&
        !state.manualStep &&
        !rootState.session?.nomination,
    ),
  dayNominationEntries: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const markedPlayer = rootState.session?.markedPlayer;
    return (state.dayNominations || [])
      .map((entry) => {
        const resolvedNominatorIndex = resolveExecutionPlayerIndex(players, {
          playerKey: entry.nominatorKey,
          playerIndex: entry.nominatorIndex,
        });
        const resolvedNomineeIndex = resolveExecutionPlayerIndex(players, {
          playerKey: entry.nomineeKey,
          playerIndex: entry.nomineeIndex,
        });
        return {
          ...entry,
          resolvedNominatorIndex,
          resolvedNomineeIndex,
          nominator:
            resolvedNominatorIndex >= 0
              ? players[resolvedNominatorIndex]
              : null,
          nominee:
            resolvedNomineeIndex >= 0 ? players[resolvedNomineeIndex] : null,
          isMarked:
            resolvedNomineeIndex >= 0 && markedPlayer === resolvedNomineeIndex,
        };
      })
      .filter(
        (entry) =>
          entry.resolvedNominatorIndex >= 0 &&
          entry.resolvedNomineeIndex >= 0 &&
          entry.nominator &&
          entry.nominee,
      );
  },
  dayNominatorIndexes: (state, getters) => [
    ...new Set(
      getters.dayNominationEntries.map((entry) => entry.resolvedNominatorIndex),
    ),
  ],
  dayNomineeIndexes: (state, getters) => [
    ...new Set(
      getters.dayNominationEntries.map((entry) => entry.resolvedNomineeIndex),
    ),
  ],
  markedExecutionCandidate: (state, getters, rootState) => {
    const idx = rootState.session?.markedPlayer;
    if (!Number.isInteger(idx) || idx < 0) return null;
    const player = rootState.players.players[idx];
    if (!player || player.role?.team === "traveler") return null;
    return { index: idx, player };
  },
  canUndo: (state) =>
    Boolean(
      (Array.isArray(state.undoStack) && state.undoStack.length > 0) ||
        (state.phase === "ended" && state.endUndo?.players),
    ),
  nextUndoEntry: (state) => {
    const stack = Array.isArray(state.undoStack) ? state.undoStack : [];
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      if (!stack[i]?.automatic) return stack[i];
    }
    return stack[stack.length - 1] || null;
  },
  nextUndoLabel: (state, getters) => getters.nextUndoEntry?.label || "",
};

const mutations = {
  restore(state, saved = {}) {
    const restored = { ...saved };
    delete restored.history;
    delete restored.copyOverrides;
    delete restored.pendingEvilTwinConfiguration;
    delete restored.daySignals;
    delete state.history;
    delete state.daySignals;
    const copyOverrides = state.copyOverrides || loadCopyOverrides();
    Object.assign(state, initialState(), restored, {
      copyOverrides,
      roleEditLocked:
        typeof saved.roleEditLocked === "boolean"
          ? saved.roleEditLocked
          : Boolean(saved.phase && saved.phase !== "setup"),
      events: Array.isArray(saved.events) ? saved.events : [],
      setup: {
        ...initialState().setup,
        ...(saved.setup || {}),
        tbIntroConfigs:
          saved.setup?.tbIntroConfigs &&
          typeof saved.setup.tbIntroConfigs === "object"
            ? { ...saved.setup.tbIntroConfigs }
            : {},
      },
      selection: {
        ...emptySelection(),
        ...(saved.selection || {}),
        characterSlots:
          saved.selection?.characterSlots &&
          typeof saved.selection.characterSlots === "object"
            ? { ...saved.selection.characterSlots }
            : {},
      },
      manualStep: saved.manualStep || null,
      dayExecutions: Array.isArray(saved.dayExecutions)
        ? saved.dayExecutions
        : [],
      dayNominations: Array.isArray(saved.dayNominations)
        ? saved.dayNominations
        : [],
      nominationMode: false,
      nominationDrag: null,
      undoStack: Array.isArray(saved.undoStack) ? saved.undoStack : [],
      roleStates:
        saved.roleStates && typeof saved.roleStates === "object"
          ? saved.roleStates
          : {},
      pendingEvilTwinTask: normalizeEvilTwinTask(
        saved.pendingEvilTwinTask,
        saved.pendingEvilTwinConfiguration,
      ),
      arbitraryDeathScenario:
        typeof saved.arbitraryDeathScenario === "string"
          ? saved.arbitraryDeathScenario
          : "",
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      arbitraryDeathPanelKilledKeys: Array.isArray(
        saved.arbitraryDeathPanelKilledKeys,
      )
        ? saved.arbitraryDeathPanelKilledKeys
        : [],
      arbitraryDeathNoDeathConfirmed: Boolean(
        saved.arbitraryDeathNoDeathConfirmed,
      ),
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      sweetheartHandledRecords:
        saved.sweetheartHandledRecords &&
        typeof saved.sweetheartHandledRecords === "object"
          ? saved.sweetheartHandledRecords
          : {},
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      roleChangeAnimationKeys: [],
      statusChangeAnimations: {},
      demonKillAnimations: {},
      amnesiacNote:
        typeof saved.amnesiacNote === "string" ? saved.amnesiacNote : "",
    });
  },
  setAmnesiacNote(state, note) {
    state.amnesiacNote = typeof note === "string" ? note : "";
  },
  setCopyOverrides(state, overrides) {
    state.copyOverrides = normalizeCopyOverrides(overrides);
  },
  toggle(state, value) {
    state.enabled = typeof value === "boolean" ? value : !state.enabled;
    if (state.enabled) {
      state.collapsed = false;
    }
  },
  setCollapsed(state, value) {
    state.collapsed = typeof value === "boolean" ? value : !state.collapsed;
  },
  setRoleEditLocked(state, value) {
    state.roleEditLocked =
      typeof value === "boolean" ? value : !state.roleEditLocked;
  },
  setEvilTwinPlayer(state, playerIndex) {
    state.setup.evilTwinPlayerIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setEvilTwinTask(state, payload) {
    state.pendingEvilTwinTask = normalizeEvilTwinTask(payload);
    state.selection = emptySelection();
  },
  finishEvilTwinTask(state) {
    state.pendingEvilTwinTask = null;
    state.selection = emptySelection();
  },
  setSelectingRedHerring(state, value) {
    state.selectingRedHerring = Boolean(value);
  },
  setTbIntroDraft(state, draft) {
    state.tbIntroDraft = draft ? cloneState(draft) : null;
  },
  setTbIntroConfig(state, { playerKey, config }) {
    if (!playerKey) return;
    if (!state.setup.tbIntroConfigs) {
      state.setup.tbIntroConfigs = {};
    }
    state.setup.tbIntroConfigs = {
      ...state.setup.tbIntroConfigs,
      [playerKey]: cloneState(config),
    };
  },
  removeTbIntroConfig(state, playerKey) {
    if (!playerKey || !state.setup?.tbIntroConfigs) return;
    const next = { ...state.setup.tbIntroConfigs };
    delete next[playerKey];
    state.setup.tbIntroConfigs = next;
  },
  setScarletWomanNotifyPending(state, { playerKey, pending }) {
    if (!playerKey) return;
    const current = state.roleStates[playerKey] || {};
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        scarletWomanNotifyPending: Boolean(pending),
      },
    };
  },
  addSpecialWinCandidate(state, candidate) {
    if (!candidate || !candidate.team) return;
    state.specialWinCandidates.push(candidate);
  },
  clearSpecialWinCandidates(state) {
    state.specialWinCandidates = [];
  },
  restoreSpecialWinCandidates(state, candidates) {
    state.specialWinCandidates = Array.isArray(candidates) ? candidates : [];
  },
  setEndUndo(state, payload) {
    state.endUndo = payload || null;
  },
  setApplyingTransaction(state, value) {
    state.isApplyingTransaction = Boolean(value);
  },
  startRoleChangeAnimation(state, playerKeys) {
    state.roleChangeAnimationKeys = [
      ...new Set([...state.roleChangeAnimationKeys, ...(playerKeys || [])]),
    ];
  },
  finishRoleChangeAnimation(state, playerKeys) {
    const finished = new Set(playerKeys || []);
    state.roleChangeAnimationKeys = state.roleChangeAnimationKeys.filter(
      (playerKey) => !finished.has(playerKey),
    );
  },
  setStatusChangeAnimations(state, entries = {}) {
    state.statusChangeAnimations = {
      ...state.statusChangeAnimations,
      ...entries,
    };
  },
  clearStatusChangeAnimations(state, entries) {
    if (!entries) {
      state.statusChangeAnimations = {};
      return;
    }
    const next = { ...state.statusChangeAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.statusChangeAnimations = next;
    }
  },
  setDemonKillAnimations(state, entries = {}) {
    state.demonKillAnimations = {
      ...state.demonKillAnimations,
      ...entries,
    };
  },
  advanceDemonKillAnimations(state, { entries = {}, stage = "shroud" } = {}) {
    const next = { ...state.demonKillAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (next[playerKey] && next[playerKey].seq === seq) {
        next[playerKey] = { ...next[playerKey], stage };
        changed = true;
      }
    });
    if (changed) {
      state.demonKillAnimations = next;
    }
  },
  clearDemonKillAnimations(state, entries) {
    if (!entries) {
      clearPendingDemonKillTimers();
      state.demonKillAnimations = {};
      return;
    }
    const next = { ...state.demonKillAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.demonKillAnimations = next;
    }
  },
  saveStepTransaction(
    state,
    { step, before, after, beforeStepState, afterStepState, selection, result },
  ) {
    state.stepTransactions = {
      ...state.stepTransactions,
      [step.id]: {
        step,
        before,
        after,
        beforeStepState,
        afterStepState,
        selection,
        result,
      },
    };
  },
  restoreStepTransaction(state, { snapshot, step }) {
    if (!snapshot || !step) return;
    clearPendingDemonKillTimers();
    const transactions = state.stepTransactions;
    const undoStack = state.undoStack;
    Object.assign(state, cloneState(snapshot), {
      stepTransactions: transactions,
      undoStack,
      reviewStep: step,
      isApplyingTransaction: false,
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      roleChangeAnimationKeys: [],
      statusChangeAnimations: {},
      demonKillAnimations: {},
    });
  },
  pushUndoEntry(state, entry) {
    if (!entry || !entry.before) return;
    state.undoStack = [...(state.undoStack || []), entry];
  },
  popUndoEntry(state) {
    if (!Array.isArray(state.undoStack) || !state.undoStack.length) return;
    state.undoStack = state.undoStack.slice(0, -1);
  },
  clearUndoStack(state) {
    state.undoStack = [];
  },
  restoreUndoSnapshot(state, { snapshot, reviewStep = null }) {
    if (!snapshot) return;
    clearPendingDemonKillTimers();
    const undoStack = state.undoStack;
    const transactions = state.stepTransactions;
    const nextRoleEditLocked =
      snapshot.phase === "setup" ? false : state.roleEditLocked;
    Object.assign(state, cloneState(snapshot), {
      undoStack,
      stepTransactions: transactions,
      roleEditLocked: nextRoleEditLocked,
      reviewStep: reviewStep || snapshot.reviewStep || null,
      isApplyingTransaction: true,
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      roleChangeAnimationKeys: [],
      statusChangeAnimations: {},
      demonKillAnimations: {},
    });
  },
  restoreRoleStates(state, roleStates) {
    state.roleStates = roleStates ? JSON.parse(JSON.stringify(roleStates)) : {};
  },
  setSuspendedContinuousEffects(state, effects) {
    const next = { ...state.roleStates };
    if (effects && Object.keys(effects).length) {
      next[SUSPENDED_EFFECTS_KEY] = effects;
    } else {
      delete next[SUSPENDED_EFFECTS_KEY];
    }
    state.roleStates = next;
  },
  expireSuspendedContinuousEffects(state, { timing, night }) {
    const suspended = state.roleStates[SUSPENDED_EFFECTS_KEY];
    if (!suspended) return;
    const next = {};
    Object.entries(suspended).forEach(([roleId, entries]) => {
      const current = entries.filter(({ reminder }) => {
        if (!reminder.storytellerNight) return true;
        if (
          timing === "dawn" &&
          reminder.expires === "nextDawn" &&
          reminder.storytellerNight <= night
        )
          return false;
        if (
          timing === "dawn" &&
          reminder.expires === "secondDawn" &&
          reminder.storytellerNight < night
        )
          return false;
        if (
          timing === "night" &&
          reminder.expires === "nextDusk" &&
          reminder.storytellerNight < night
        )
          return false;
        return true;
      });
      if (current.length) next[roleId] = current;
    });
    const roleStates = { ...state.roleStates };
    if (Object.keys(next).length) roleStates[SUSPENDED_EFFECTS_KEY] = next;
    else delete roleStates[SUSPENDED_EFFECTS_KEY];
    state.roleStates = roleStates;
  },
  clearPlayerRoleState(state, playerKey) {
    if (!playerKey || !state.roleStates[playerKey]) return;
    const next = { ...state.roleStates };
    delete next[playerKey];
    state.roleStates = next;
  },
  markDeathHandled(state, { playerKey, roleId }) {
    const current = state.roleStates[playerKey] || {};
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        deathHandled: true,
        deathHandledRoleId: roleId,
      },
    };
  },
  clearDeathHandled(state, playerKey) {
    const current = state.roleStates[playerKey];
    if (!current?.deathHandled) return;
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        deathHandled: false,
        deathHandledRoleId: "",
      },
    };
  },
  setArbitraryDeathsTonight(
    state,
    { active, scenario = "", recommendation = "" },
  ) {
    state.arbitraryDeathsTonight = Boolean(active);
    state.arbitraryDeathScenario = active ? scenario : "";
    state.arbitraryDeathRecommendation = active ? recommendation : "";
    if (!active) {
      state.arbitraryDeathPanelOpen = false;
      state.arbitraryDeathSelection = [];
      state.arbitraryDeathPanelKilledKeys = [];
      state.arbitraryDeathNoDeathConfirmed = false;
    }
  },
  setArbitraryDeathPanelOpen(state, open) {
    const nextOpen = Boolean(
      open && state.phase === "otherNight" && state.arbitraryDeathsTonight,
    );
    state.arbitraryDeathPanelOpen = nextOpen;
    if (nextOpen) {
      state.sweetheartPanelOpen = false;
      state.sweetheartSelection = -1;
      state.madnessPanelOpen = false;
      state.madnessSelectionKey = "";
    } else {
      state.arbitraryDeathSelection = [];
    }
  },
  setSweetheartPanelOpen(state, open) {
    const nextOpen = Boolean(open);
    state.sweetheartPanelOpen = nextOpen;
    if (nextOpen) {
      state.arbitraryDeathPanelOpen = false;
      state.arbitraryDeathSelection = [];
      state.madnessPanelOpen = false;
      state.madnessSelectionKey = "";
    } else {
      state.sweetheartSelection = -1;
    }
  },
  setSweetheartSelection(state, playerIndex) {
    state.sweetheartSelection =
      Number.isInteger(playerIndex) && playerIndex >= 0 ? playerIndex : -1;
  },
  setSweetheartHandledRecord(state, { playerKey, record }) {
    if (!playerKey || !record) return;
    state.sweetheartHandledRecords = {
      ...(state.sweetheartHandledRecords || {}),
      [playerKey]: record,
    };
  },
  clearSweetheartHandledRecord(state, playerKey) {
    if (!playerKey || !state.sweetheartHandledRecords) return;
    const next = { ...state.sweetheartHandledRecords };
    delete next[playerKey];
    state.sweetheartHandledRecords = next;
  },
  setMadnessPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    state.madnessPanelOpen = nextOpen;
    if (nextOpen) {
      state.arbitraryDeathPanelOpen = false;
      state.arbitraryDeathSelection = [];
      state.sweetheartPanelOpen = false;
      state.sweetheartSelection = -1;
    } else {
      state.madnessSelectionKey = "";
    }
  },
  setMadnessSelectionKey(state, key) {
    state.madnessSelectionKey = typeof key === "string" ? key : "";
  },
  setArbitraryDeathSelection(state, playerIndexes) {
    state.arbitraryDeathSelection = Array.isArray(playerIndexes)
      ? [...playerIndexes]
      : [];
  },
  addArbitraryDeathPanelKilledKey(state, playerKey) {
    if (
      playerKey &&
      !(state.arbitraryDeathPanelKilledKeys || []).includes(playerKey)
    ) {
      state.arbitraryDeathPanelKilledKeys = [
        ...(state.arbitraryDeathPanelKilledKeys || []),
        playerKey,
      ];
    }
  },
  removeArbitraryDeathPanelKilledKey(state, playerKey) {
    state.arbitraryDeathPanelKilledKeys = (
      state.arbitraryDeathPanelKilledKeys || []
    ).filter((key) => key !== playerKey);
  },
  clearArbitraryDeathPanelKilledKeys(state) {
    state.arbitraryDeathPanelKilledKeys = [];
  },
  setArbitraryDeathNoDeathConfirmed(state, confirmed) {
    state.arbitraryDeathNoDeathConfirmed = Boolean(confirmed);
  },
  resumeFromEnd(state, { phase }) {
    if (state.phase !== "ended") return;
    state.phase = phase || "day";
    state.winner = "";
    state.resultReason = "";
    state.endUndo = null;
    const lastResultIndex = state.events
      .map((event) => event.type)
      .lastIndexOf("result");
    if (lastResultIndex >= 0) state.events.splice(lastResultIndex, 1);
  },
  setSelectionPlayers(state, { stepId, playerIndexes }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.playerIndexes = playerIndexes;
  },
  setSelectionCharacter(state, { stepId, characterId }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterId = characterId;
  },
  setSelectionCharacterSlot(state, { stepId, slotKey, characterId }) {
    if (!slotKey) return;
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterSlots = {
      ...(state.selection.characterSlots || {}),
      [slotKey]: characterId || "",
    };
  },
  setSelectionCharacterSlots(state, { stepId, characterSlots }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterSlots =
      characterSlots && typeof characterSlots === "object"
        ? { ...characterSlots }
        : {};
  },
  setSelectionDemonKillDecision(state, { stepId, decision }) {
    const normalized = decision === "allow" ? "allow" : "block";
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.demonKillDecision = normalized;
    if (normalized === "block" && state.selection.playerIndexes.length > 1) {
      state.selection.playerIndexes = state.selection.playerIndexes.slice(0, 1);
    }
  },
  setSelectionImpDecision(state, { stepId, decision }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.impDecision = decision || "";
  },
  setSelectionImpSecondaryIndex(state, { stepId, playerIndex }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.impSecondaryIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setSelectionLibrarianZeroOutsiders(state, { stepId, enabled }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.librarianZeroOutsiders = Boolean(enabled);
    if (enabled) {
      state.selection.playerIndexes = [];
      state.selection.characterId = "";
    }
  },
  confirmSelectionAbility(state, stepId) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.abilityConfirmed = true;
  },
  cancelSelectionAbility(state, stepId) {
    state.selection = { ...emptySelection(), stepId };
  },
  clearSelection(state) {
    state.selection = emptySelection();
  },
  useRoleAbility(
    state,
    {
      playerIndex,
      playerKey = "",
      roleId,
      characterId = "",
      night = 0,
      scope = "base",
    },
  ) {
    const key = playerKey || String(playerIndex);
    const current = state.roleStates[key] || {};
    state.roleStates = {
      ...state.roleStates,
      [key]:
        scope === "gained"
          ? {
              ...current,
              gainedAbilityUsed: true,
              gainedAbilityUsedNight: night,
            }
          : {
              ...current,
              roleId,
              used: true,
              usedNight: night,
              selectedCharacterId:
                characterId || current.selectedCharacterId || "",
            },
    };
  },
  triggerManualRole(state, { role, playerIndex }) {
    const action = getRoleBehavior(role.id).action;
    if (!action) return;
    state.manualStep = {
      id: `manual-${role.id}-${playerIndex}`,
      kind: "role",
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes: [playerIndex],
      actorIndexes: [playerIndex],
      reminder: role.ability,
      action,
    };
    state.selection = { ...emptySelection(), stepId: state.manualStep.id };
  },
  beginDayExecutionStep(state, preselectedPlayerIndex = -1) {
    const stepId = `day-execution-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "execution",
      roleId: "execution",
      roleName: "执行处决",
      team: "demon",
      playerIndexes: [],
      actorIndexes: [],
      reminder: "",
      action: { players: 1, excludeTravelers: true },
    };
    state.selection = {
      ...emptySelection(),
      stepId,
      playerIndexes:
        Number.isInteger(preselectedPlayerIndex) && preselectedPlayerIndex >= 0
          ? [preselectedPlayerIndex]
          : [],
    };
  },
  beginDayVirginStep(state, payload) {
    const virginIndex =
      typeof payload === "number" ? payload : payload?.virginIndex;
    const preselectedNominatorIndex =
      typeof payload === "object" && payload !== null
        ? payload.preselectedNominatorIndex
        : -1;
    const stepId = `day-virgin-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "virgin",
      roleId: "virgin",
      roleName: "贞洁者能力",
      team: "townsfolk",
      playerIndexes: [virginIndex],
      actorIndexes: [virginIndex],
      reminder: "选择提名贞洁者的玩家",
      action: { players: 1 },
    };
    state.selection = {
      ...emptySelection(),
      stepId,
      playerIndexes:
        Number.isInteger(preselectedNominatorIndex) &&
        preselectedNominatorIndex >= 0
          ? [preselectedNominatorIndex]
          : [],
    };
  },
  beginDaySlayerStep(state, slayerIndex) {
    const stepId = `day-slayer-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "slayer",
      roleId: "slayer",
      roleName: "猎手开枪",
      team: "townsfolk",
      playerIndexes: [slayerIndex],
      actorIndexes: [slayerIndex],
      reminder: "选择猎手公开射杀的目标玩家",
      action: { players: 1, aliveOnly: true },
    };
    state.selection = { ...emptySelection(), stepId };
  },
  setNominationMode(state, active) {
    state.nominationMode = Boolean(active);
    if (!state.nominationMode) {
      state.nominationDrag = null;
    }
  },
  setNominationDrag(state, payload) {
    state.nominationDrag = payload ? { ...payload } : null;
  },
  addDayNomination(state, entry) {
    if (!entry) return;
    state.dayNominations = [...(state.dayNominations || []), entry];
  },
  removeDayNominationById(state, entryId) {
    if (!entryId) return;
    state.dayNominations = (state.dayNominations || []).filter(
      (entry) => entry.id !== entryId,
    );
  },
  restoreDayNominations(state, nominations) {
    state.dayNominations = Array.isArray(nominations)
      ? cloneState(nominations)
      : [];
  },
  addDayExecution(state, entry) {
    if (!entry) return;
    state.dayExecutions = [...(state.dayExecutions || []), entry];
  },
  popDayExecution(state) {
    if (!state.dayExecutions?.length) return;
    state.dayExecutions = state.dayExecutions.slice(0, -1);
  },
  restoreDayExecutions(state, executions) {
    state.dayExecutions = Array.isArray(executions)
      ? cloneState(executions)
      : [];
  },
  finishManualRole(state) {
    state.manualStep = null;
    state.selection = emptySelection();
  },
  start(state, initialSetup = []) {
    const initialRoleIds = Array.isArray(initialSetup)
      ? initialSetup
      : initialSetup.roleIds || [];
    const initialAlignments = Array.isArray(initialSetup)
      ? []
      : initialSetup.alignments || [];
    state.enabled = true;
    state.collapsed = false;
    state.roleEditLocked = true;
    state.phase = "firstNight";
    state.day = 0;
    state.night = 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.selectingRedHerring = false;
    state.tbIntroDraft = null;
    state.nightDeadPlayerIndexes = [];
    state.lastNightDeathIndexes = [];
    state.dayExecutions = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.roleStates = {};
    state.stepTransactions = {};
    state.stepHistoryIds = [];
    state.undoStack = [];
    state.nightCursorOrder = 0;
    state.reviewStep = null;
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.sweetheartHandledRecords = {};
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    state.setup.initialRoleIds = Array.isArray(initialRoleIds)
      ? initialRoleIds
      : [];
    state.setup.initialAlignments = Array.isArray(initialAlignments)
      ? initialAlignments
      : [];
    state.events = [makeEvent("game", "对局开始")];
    state.startedAt = new Date().toISOString();
    state.winner = "";
    state.resultReason = "";
  },
  setPhase(state, phase) {
    state.phase = phase;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.selectingRedHerring = false;
    state.tbIntroDraft = null;
    state.dayExecutions = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
  },
  beginDay(state, newDeathIndexes = []) {
    state.phase = "day";
    state.day += 1;
    state.stepIndex = 0;
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.selectingRedHerring = false;
    state.tbIntroDraft = null;
    state.dayExecutions = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.lastNightDeathIndexes = Array.isArray(newDeathIndexes)
      ? [...newDeathIndexes]
      : [];
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    state.events.push(makeEvent("phase", `进入第 ${state.day} 天白天`));
  },
  beginNight(state, deadPlayerIndexes = []) {
    state.phase = "otherNight";
    state.night += 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.selectingRedHerring = false;
    state.tbIntroDraft = null;
    state.nightDeadPlayerIndexes = deadPlayerIndexes;
    state.lastNightDeathIndexes = [];
    state.dayExecutions = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    state.events.push(makeEvent("phase", `进入第 ${state.night} 个夜晚`));
  },
  completeStep(state, step) {
    const stepId = typeof step === "string" ? step : step?.id;
    if (stepId && !state.completedStepIds.includes(stepId)) {
      state.completedStepIds.push(stepId);
    }
    if (stepId && !state.stepHistoryIds.includes(stepId)) {
      state.stepHistoryIds.push(stepId);
    }
    if (step?.order !== undefined) {
      state.nightCursorOrder = Math.max(
        state.nightCursorOrder,
        step.order + 0.0001,
      );
    }
    state.stepIndex = state.stepHistoryIds.length;
    state.reviewStep = null;
    state.selection = emptySelection();
  },
  skipStep(state, step) {
    const stepId = typeof step === "string" ? step : step?.id;
    if (stepId && !state.skippedStepIds.includes(stepId)) {
      state.skippedStepIds.push(stepId);
    }
    if (stepId && !state.stepHistoryIds.includes(stepId)) {
      state.stepHistoryIds.push(stepId);
    }
    if (step?.order !== undefined) {
      state.nightCursorOrder = Math.max(
        state.nightCursorOrder,
        step.order + 0.0001,
      );
    }
    state.stepIndex = state.stepHistoryIds.length;
    state.reviewStep = null;
    state.selection = emptySelection();
  },
  addEvent(state, { type = "note", text, details = {} }) {
    if (text) state.events.push(makeEvent(type, text, details));
  },
  removeEvent(state, eventId) {
    state.events = state.events.filter((event) => event.id !== eventId);
  },
  finish(state, { winner, reason, players, edition }) {
    state.phase = "ended";
    state.winner = winner;
    state.resultReason = reason;
    state.pendingEvilTwinTask = null;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.events = [
      ...state.events,
      makeEvent("result", `${winner}阵营获胜：${reason}`, {
        edition,
        players,
      }),
    ];
  },
  restart(state) {
    const enabled = state.enabled;
    const copyOverrides = state.copyOverrides || loadCopyOverrides();
    clearPendingDemonKillTimers();
    Object.assign(state, initialState(), { enabled, copyOverrides });
  },
};

const actions = {
  animateDemonKills({ rootState, commit }, playerIndexes = []) {
    const playerKeys = [...new Set(playerIndexes)]
      .map((playerIndex) => {
        const player = rootState.players.players[playerIndex];
        return player ? getPlayerKey(player, playerIndex) : "";
      })
      .filter(Boolean);
    if (!playerKeys.length) return;
    const entries = {};
    const seqMap = {};
    playerKeys.forEach((playerKey) => {
      demonKillAnimationSeq += 1;
      entries[playerKey] = {
        seq: demonKillAnimationSeq,
        stage: "slash",
      };
      seqMap[playerKey] = demonKillAnimationSeq;
    });
    commit("setDemonKillAnimations", entries);
    const shroudTimer = setTimeout(() => {
      pendingDemonKillTimers.delete(shroudTimer);
      commit("advanceDemonKillAnimations", {
        entries: seqMap,
        stage: "shroud",
      });
    }, DEMON_KILL_SHROUD_DELAY_MS);
    const cleanupTimer = setTimeout(() => {
      pendingDemonKillTimers.delete(cleanupTimer);
      commit("clearDemonKillAnimations", seqMap);
    }, DEMON_KILL_ANIMATION_DURATION_MS);
    pendingDemonKillTimers.add(shroudTimer);
    pendingDemonKillTimers.add(cleanupTimer);
  },
  animateRoleChanges({ state, rootState, commit }, playerIndexes = []) {
    const playerKeys = [...new Set(playerIndexes)]
      .map((playerIndex) => {
        const player = rootState.players.players[playerIndex];
        return player?.storytellerId || player?.id || String(playerIndex);
      })
      .filter(Boolean);
    if (!playerKeys.length) return;
    const hasActiveDemonKill =
      Object.keys(state.demonKillAnimations || {}).length > 0;
    const durationMs = hasActiveDemonKill
      ? DEMON_KILL_SHROUD_DELAY_MS + 450
      : 450;
    commit("startRoleChangeAnimation", playerKeys);
    setTimeout(
      () => commit("finishRoleChangeAnimation", playerKeys),
      durationMs,
    );
  },
  beginEvilTwinConfiguration(
    { state, rootState, commit },
    { sourcePlayerIndex = -1, reason = "setup", triggerStepId = "" } = {},
  ) {
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    if (reason === "setup" || state.phase === "setup") {
      commit("players/initializeAlignments", null, { root: true });
    }
    const players = rootState.players.players;
    const resolvedSourceIndex = resolveEvilTwinSourceIndex(
      players,
      sourcePlayerIndex,
    );
    if (resolvedSourceIndex < 0) {
      commit("setApplyingTransaction", wasApplying);
      return;
    }
    const source = players[resolvedSourceIndex];
    const role = rootState.roles.get("eviltwin") || source?.role;
    if (role?.reminders?.[0]) {
      clearRoleReminder(commit, { role: "eviltwin", name: role.reminders[0] });
    }
    commit("setEvilTwinPlayer", -1);
    commit("setEvilTwinTask", {
      stage: "reconfigure",
      reason,
      sourcePlayerIndex: resolvedSourceIndex,
      sourcePlayerKey: getPlayerKey(source, resolvedSourceIndex),
      twinPlayerIndex: -1,
      twinPlayerKey: "",
      triggerStepId,
    });
    commit("setApplyingTransaction", wasApplying);
  },
  configureEvilTwinPlayer({ state, rootState, commit }, playerIndex) {
    const pending = state.pendingEvilTwinTask;
    if (!pending || pending.stage !== "reconfigure") return;
    const players = rootState.players.players;
    const sourceIndex = resolveEvilTwinSourceIndex(
      players,
      pending.sourcePlayerIndex,
      pending.sourcePlayerKey,
    );
    const source = players[sourceIndex];
    const target = players[playerIndex];
    const role = rootState.roles.get("eviltwin") || source?.role;
    const candidates = getEvilTwinCandidateIndexes(
      players,
      sourceIndex,
      state.phase,
    );
    if (
      !source ||
      !target ||
      !role ||
      !role.reminders?.[0] ||
      !candidates.includes(playerIndex)
    ) {
      return;
    }
    const beforeUndo =
      state.phase !== "setup" && !state.isApplyingTransaction
        ? captureUndoSnapshot(state, rootState)
        : null;
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    clearRoleReminder(commit, { role: "eviltwin", name: role.reminders[0] });
    commit(
      "players/setManagedReminder",
      {
        playerIndex,
        reminder: {
          role: "eviltwin",
          imageAlt: "eviltwin",
          name: role.reminders[0],
          storytellerKey: `evil-twin-${source.storytellerId || sourceIndex}`,
        },
      },
      { root: true },
    );
    commit("setEvilTwinPlayer", playerIndex);
    commit("addEvent", {
      type:
        pending.reason === "setup" || state.phase === "setup"
          ? "setup"
          : state.phase === "day"
          ? "day"
          : "night",
      text: `镜像双子的对立双子：${formatPlayerLabel(target, playerIndex)}（${
        target.role?.name || "未分配角色"
      }）`,
    });

    const skipIntroduction =
      pending.reason === "setup" ||
      state.phase === "setup" ||
      isFirstNightEvilTwinStepPending(state, rootState, sourceIndex);

    if (skipIntroduction) {
      commit("finishEvilTwinTask");
    } else {
      commit("setEvilTwinTask", {
        ...pending,
        stage: "introduce",
        sourcePlayerIndex: sourceIndex,
        sourcePlayerKey: getPlayerKey(source, sourceIndex),
        twinPlayerIndex: playerIndex,
        twinPlayerKey: getPlayerKey(target, playerIndex),
        newRoleId: target.role?.id || "",
        newRoleName: target.role?.name || "",
      });
    }
    if (beforeUndo) {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "evil-twin",
          label: `指定对立双子：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    }
    commit("setApplyingTransaction", wasApplying);
  },
  reselectEvilTwinPlayer({ state, rootState, commit }) {
    const pending = state.pendingEvilTwinTask;
    if (!pending || pending.stage !== "introduce") return;
    const players = rootState.players.players;
    const sourceIndex = resolveEvilTwinSourceIndex(
      players,
      pending.sourcePlayerIndex,
      pending.sourcePlayerKey,
    );
    if (sourceIndex < 0) {
      commit("finishEvilTwinTask");
      return;
    }
    const source = players[sourceIndex];
    const role = rootState.roles.get("eviltwin") || source?.role;
    const beforeUndo =
      state.phase !== "setup" && !state.isApplyingTransaction
        ? captureUndoSnapshot(state, rootState)
        : null;
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    if (role?.reminders?.[0]) {
      clearRoleReminder(commit, { role: "eviltwin", name: role.reminders[0] });
    }
    commit("setEvilTwinPlayer", -1);
    commit("setEvilTwinTask", {
      ...pending,
      stage: "reconfigure",
      sourcePlayerIndex: sourceIndex,
      sourcePlayerKey: getPlayerKey(source, sourceIndex),
      twinPlayerIndex: -1,
      twinPlayerKey: "",
      newRoleId: "",
      newRoleName: "",
    });
    if (beforeUndo) {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "evil-twin",
          label: "重选对立双子",
          before: beforeUndo,
        }),
      );
    }
    commit("setApplyingTransaction", wasApplying);
  },
  completeEvilTwinTask({ state, rootState, getters, commit }) {
    const task = getters.activeEvilTwinTask;
    if (!task) return;
    if (task.stage === "reconfigure" && task.candidateIndexes.length > 0) {
      return;
    }
    const beforeUndo =
      state.phase !== "setup" && !state.isApplyingTransaction
        ? captureUndoSnapshot(state, rootState)
        : null;
    commit("finishEvilTwinTask");
    if (beforeUndo) {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "evil-twin",
          label: "完成镜像双子配置",
          before: beforeUndo,
        }),
      );
    }
  },
  undoEvilTwinTrigger({ getters, dispatch }) {
    if (!getters.activeEvilTwinTask?.canUndoTrigger) return;
    dispatch("undoLastAction");
  },
  configureDrunkPlayer(
    { state, rootState, commit },
    { playerIndex, disguiseRoleId },
  ) {
    const players = rootState.players.players;
    const player = players[playerIndex];
    const disguiseRole = rootState.roles.get(disguiseRoleId);
    if (!player || !disguiseRole || disguiseRole.team !== "townsfolk") return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    const playerKey = getPlayerKey(player, playerIndex);
    const previousDisguiseId = player.gainedRole?.id || "";
    commit("setApplyingTransaction", true);
    try {
      commit(
        "players/setGainedRole",
        {
          playerIndex,
          role: disguiseRole,
        },
        { root: true },
      );
      if (previousDisguiseId && previousDisguiseId !== disguiseRole.id) {
        if (state.setup?.tbIntroConfigs?.[playerKey]) {
          commit("removeTbIntroConfig", playerKey);
        }
        clearRemindersByKeyPrefix(commit, `tb-intro-${playerKey}-`);
        if (state.tbIntroDraft?.playerKey === playerKey) {
          commit("setTbIntroDraft", null);
        }
      }
      commit("addEvent", {
        type: "setup",
        text: `酒鬼认知覆盖配置：${formatPlayerLabel(
          player,
          playerIndex,
        )} 认为自己是「${disguiseRole.name}」`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-drunk",
          label: `配置酒鬼认知覆盖：${disguiseRole.name}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginTbIntroConfiguration({ state, rootState, commit }, { playerIndex }) {
    const players = rootState.players.players || [];
    const player = players[playerIndex];
    if (!player) return;
    const roleId = resolveTbIntroSeatRoleId(player);
    if (!roleId) return;
    const playerKey = getPlayerKey(player, playerIndex);
    const saved = state.setup?.tbIntroConfigs?.[playerKey];
    const resolved = resolveSavedTbIntroConfig(saved, {
      players,
      actorIndex: playerIndex,
      roleId,
    });
    commit("setSelectingRedHerring", false);
    commit("setTbIntroDraft", {
      playerIndex,
      playerKey,
      roleId,
      isDrunkDisguise: isPlayerTheDrunk(player, rootState.roles),
      playerIndexes: resolved ? [...resolved.playerIndexes] : [],
      characterId: resolved ? resolved.characterId : "",
      zeroOutsiders: Boolean(resolved?.zeroOutsiders),
    });
  },
  cancelTbIntroConfiguration({ commit }) {
    commit("setTbIntroDraft", null);
  },
  toggleTbIntroDraftPlayer({ state, rootState, commit }, playerIndex) {
    const draft = state.tbIntroDraft;
    if (!draft || draft.zeroOutsiders) return;
    const players = rootState.players.players || [];
    const candidate = players[playerIndex];
    if (!candidate || playerIndex === draft.playerIndex) return;
    const nextIndexes = [...(draft.playerIndexes || [])];
    const existing = nextIndexes.indexOf(playerIndex);
    if (existing >= 0) {
      nextIndexes.splice(existing, 1);
    } else if (nextIndexes.length < 2) {
      nextIndexes.push(playerIndex);
    } else {
      return;
    }
    const meta = TB_INTRO_META[draft.roleId];
    let nextCharacterId = draft.characterId || "";
    if (existing < 0 && meta) {
      const candidateRealTeam = getPlayerRealTeam(candidate, rootState.roles);
      const candidateRealRoleId = getPlayerRealRoleId(
        candidate,
        rootState.roles,
      );
      if (
        !nextCharacterId &&
        candidateRealTeam === meta.teamTarget &&
        candidateRealRoleId
      ) {
        nextCharacterId = candidateRealRoleId;
      }
    }
    commit("setTbIntroDraft", {
      ...draft,
      playerIndexes: nextIndexes,
      characterId: nextCharacterId,
    });
  },
  setTbIntroDraftCharacter({ state, commit }, characterId) {
    if (!state.tbIntroDraft) return;
    commit("setTbIntroDraft", {
      ...state.tbIntroDraft,
      characterId: characterId || "",
    });
  },
  toggleTbIntroDraftZeroOutsiders({ state, commit }) {
    const draft = state.tbIntroDraft;
    if (!draft || draft.roleId !== "librarian") return;
    const nextZero = !draft.zeroOutsiders;
    commit("setTbIntroDraft", {
      ...draft,
      zeroOutsiders: nextZero,
      playerIndexes: nextZero ? [] : draft.playerIndexes,
      characterId: nextZero ? "" : draft.characterId,
    });
  },
  confirmTbIntroConfiguration({ state, rootState, commit }) {
    const draft = state.tbIntroDraft;
    if (!draft) return;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const actor = players[draft.playerIndex];
    if (!actor) return;
    const isZero = draft.roleId === "librarian" && Boolean(draft.zeroOutsiders);
    if (!isZero && (draft.playerIndexes.length !== 2 || !draft.characterId)) {
      return;
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    const playerKey = draft.playerKey || getPlayerKey(actor, draft.playerIndex);
    const roleName = roles?.get(draft.roleId)?.name || draft.roleId;
    const actorPrefix = draft.isDrunkDisguise
      ? `酒鬼（伪装${roleName}）`
      : roleName;
    commit("setApplyingTransaction", true);
    try {
      clearRemindersByKeyPrefix(commit, `tb-intro-${playerKey}-`);
      if (!isZero) {
        const reminders = buildTbIntroReminders({
          roleId: draft.roleId,
          players,
          roles,
          characterId: draft.characterId,
          selectedPlayerIndexes: draft.playerIndexes,
          keyPrefix: `tb-intro-${playerKey}-${draft.roleId}`,
        });
        reminders.forEach(({ playerIndex: targetIdx, reminder }) => {
          commit(
            "players/setManagedReminder",
            { playerIndex: targetIdx, reminder },
            { root: true },
          );
        });
      }
      const config = {
        roleId: draft.roleId,
        playerIndexes: isZero ? [] : [...draft.playerIndexes],
        playerKeys: isZero
          ? []
          : draft.playerIndexes.map((idx) => getPlayerKey(players[idx], idx)),
        characterId: isZero ? "" : draft.characterId,
        zeroOutsiders: isZero,
      };
      commit("setTbIntroConfig", { playerKey, config });
      commit("setTbIntroDraft", null);
      const targetRoleName = roles?.get(draft.characterId)?.name || "";
      const labels = draft.playerIndexes
        .map((idx) => formatPlayerLabel(players, idx))
        .join("、");
      const eventText = isZero
        ? `准备配置 ${actorPrefix}：本局没有外来者在场（0）`
        : `准备配置 ${actorPrefix}：${labels} 之一是${targetRoleName}`;
      commit("addEvent", { type: "setup", text: eventText });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-tb-intro",
          label: `配置${actorPrefix}信息`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginRedHerringConfiguration({ commit }) {
    commit("setTbIntroDraft", null);
    commit("players/initializeAlignments", null, { root: true });
    commit("setSelectingRedHerring", true);
  },
  cancelRedHerringConfiguration({ commit }) {
    commit("setSelectingRedHerring", false);
  },
  configureRedHerringPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players;
    const target = players[playerIndex];
    if (
      !target ||
      target.role?.team === "traveler" ||
      getPlayerAlignment(target) !== "good"
    ) {
      return;
    }
    const ftRole = rootState.roles.get("fortuneteller");
    const reminderName = ftRole?.reminders?.[0] || "干扰项";
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, { role: "fortuneteller", name: reminderName });
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "fortuneteller",
            imageAlt: "fortuneteller",
            name: reminderName,
            lifecycle: "identity",
            effect: "redHerring",
            storytellerKey: "fortuneteller-red-herring",
          },
        },
        { root: true },
      );
      commit("setSelectingRedHerring", false);
      commit("addEvent", {
        type: "setup",
        text: `占卜师干扰项：${formatPlayerLabel(target, playerIndex)}`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-red-herring",
          label: `指定干扰项：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  startGame(
    { state, rootState, commit, dispatch },
    { evilTwinPlayerIndex = -1 } = {},
  ) {
    const beforeUndo = captureUndoSnapshot(state, rootState, {
      isNight: Boolean(rootState.grimoire?.isNight),
    });
    commit("setApplyingTransaction", true);
    try {
      commit("players/initializeAlignments", null, { root: true });
      const players = rootState.players.players;
      commit("start", {
        roleIds: players.map((player) => player.role?.id || ""),
        alignments: players.map((player) => player.alignment || ""),
      });
      dispatch("initializeGameEffects");
      const hasEvilTwin = players.some(
        (player) => player.role?.id === "eviltwin",
      );
      if (
        hasEvilTwin &&
        evilTwinPlayerIndex >= 0 &&
        players[evilTwinPlayerIndex]
      ) {
        const twin = players[evilTwinPlayerIndex];
        commit("setEvilTwinPlayer", evilTwinPlayerIndex);
        commit("addEvent", {
          type: "setup",
          text: `镜像双子的对立双子：${formatPlayerLabel(
            twin,
            evilTwinPlayerIndex,
          )}（${twin.role?.name || ""}）`,
        });
      }
      commit("toggleNight", true, { root: true });
      commit("toggleGrimoire", false, { root: true });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "start",
          label: "开始对局",
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }
  },
  finishGame({ state, rootState, commit }, { winner, reason }) {
    if (!winner || !reason) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    try {
      commit("finish", {
        winner,
        reason,
        edition: rootState.edition.name,
        players: rootState.players.players.map((player) => ({
          name: player.name,
          role: player.role?.name || "",
          roleId: player.role?.id || "",
          alignment: getPlayerAlignment(player),
          isDead: player.isDead,
        })),
      });
      commit("toggleNight", false, { root: true });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "game-end",
          label: `手动结束对局（${winner}阵营获胜）`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }
  },
  beginDayExecution({ state, getters, commit }) {
    if (state.phase !== "day") return;
    const preselected = getters.markedExecutionCandidate?.index ?? -1;
    commit("beginDayExecutionStep", preselected);
  },
  cancelDayExecution({ state, commit }) {
    if (state.manualStep?.kind !== "execution") return;
    commit("finishManualRole");
  },
  beginDayVirgin({ state, commit }, virginIndex) {
    if (
      state.phase !== "day" ||
      !Number.isInteger(virginIndex) ||
      virginIndex < 0
    )
      return;
    commit("beginDayVirginStep", virginIndex);
  },
  confirmDayVirgin(
    { state, rootState, getters, commit, dispatch },
    { registerSpyAsTownsfolk = false } = {},
  ) {
    if (state.phase !== "day" || state.manualStep?.kind !== "virgin") return;
    const virginIndex = state.manualStep.actorIndexes?.[0];
    const nominatorIndex = getters.currentSelection.playerIndexes[0];
    const players = rootState.players.players;
    const virgin = players[virginIndex];
    const nominator = players[nominatorIndex];
    if (!virgin || !nominator) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const evaluation = evaluateVirginNomination({
      virgin,
      nominator,
      roles: rootState.roles,
      registerSpyAsTownsfolk,
    });
    const virginRole = rootState.roles.get("virgin");
    const usedReminderName = virginRole?.reminders?.[0] || "失去能力";

    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: virginIndex,
      playerKey: getPlayerKey(virgin, virginIndex),
      roleId: "virgin",
      night: state.night,
      scope: "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: virginIndex,
        reminder: {
          role: "virgin",
          imageAlt: "virgin",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${virginIndex}-virgin`,
        },
      },
      { root: true },
    );

    if (evaluation.triggersExecution) {
      const wasAlreadyDead = Boolean(nominator.isDead);
      const saintLoss = checkSaintExecutionLoss({
        target: nominator,
        wasAlreadyDead,
        roles: rootState.roles,
      });
      commit("addDayExecution", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        playerIndex: nominatorIndex,
        playerKey: getPlayerKey(nominator, nominatorIndex),
        wasAlreadyDead,
      });
      if (!wasAlreadyDead) {
        commit(
          "players/update",
          { player: nominator, property: "isDead", value: true },
          { root: true },
        );
        applyUndertakerExecutedReminder(commit, {
          targetIndex: nominatorIndex,
          target: nominator,
          roles: rootState.roles,
        });
        applyCannibalExecutionEffect(commit, {
          players,
          targetIndex: nominatorIndex,
          target: nominator,
          roles: rootState.roles,
        });
      }
      if (saintLoss) {
        commit("addSpecialWinCandidate", saintLoss);
      }
      const virginLeviathanEval = evaluateLeviathanExecution({
        players,
        executee: nominator,
        goodExecutionsBefore: countLeviathanGoodExecutions(
          players,
          rootState.roles,
        ),
        roles: rootState.roles,
      });
      if (virginLeviathanEval.active && virginLeviathanEval.isGoodExecutee) {
        const leviathanRole = rootState.roles.get("leviathan");
        const execReminderName = leviathanRole?.reminders?.[5] || "善良被处决";
        commit(
          "players/setManagedReminder",
          {
            playerIndex: nominatorIndex,
            reminder: {
              role: "leviathan",
              imageAlt: "leviathan",
              name: execReminderName,
              lifecycle: "continuous",
              effect: "leviathanGoodExecuted",
              storytellerKey: `leviathan-good-exec-${nominatorIndex}-${state.day}`,
            },
          },
          { root: true },
        );
        if (virginLeviathanEval.evilWins) {
          commit("addSpecialWinCandidate", {
            roleId: "leviathan",
            team: "evil",
            condition: "twoGoodExecuted",
            reason: virginLeviathanEval.reason,
          });
        } else if (virginLeviathanEval.warning) {
          commit("addEvent", {
            type: "warning",
            text: virginLeviathanEval.warning,
          });
        }
      }
      commit("addEvent", {
        type: "execution",
        text: `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}提名贞洁者触发能力，立刻被处决`,
      });
    } else {
      commit("addEvent", {
        type: "day",
        text: `${formatPlayerLabel(nominator, nominatorIndex)}提名贞洁者：${
          evaluation.reason
        }（贞洁者失去能力）`,
      });
    }

    commit("finishManualRole");
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmDayVirgin",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "virgin",
        label: `贞洁者能力（提名者：${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}）`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  beginDaySlayer({ state, commit }, slayerIndex) {
    if (
      state.phase !== "day" ||
      !Number.isInteger(slayerIndex) ||
      slayerIndex < 0
    )
      return;
    commit("beginDaySlayerStep", slayerIndex);
  },
  confirmDaySlayer(
    { state, rootState, getters, commit, dispatch },
    { registerRecluseAsDemon = false } = {},
  ) {
    if (state.phase !== "day" || state.manualStep?.kind !== "slayer") return;
    const slayerIndex = state.manualStep.actorIndexes?.[0];
    const targetIndex = getters.currentSelection.playerIndexes[0];
    const players = rootState.players.players;
    const slayer = players[slayerIndex];
    const target = players[targetIndex];
    if (!slayer || !target) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const evaluation = evaluateSlayerShot({
      slayer,
      target,
      roles: rootState.roles,
      registerRecluseAsDemon,
    });
    const slayerRole = rootState.roles.get("slayer");
    const usedReminderName = slayerRole?.reminders?.[0] || "失去能力";

    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: slayerIndex,
      playerKey: getPlayerKey(slayer, slayerIndex),
      roleId: "slayer",
      night: state.night,
      scope: "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: slayerIndex,
        reminder: {
          role: "slayer",
          imageAlt: "slayer",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${slayerIndex}-slayer`,
        },
      },
      { root: true },
    );

    if (evaluation.killsTarget) {
      if (!target.isDead) {
        commit(
          "players/update",
          { player: target, property: "isDead", value: true },
          { root: true },
        );
      }
      commit("addEvent", {
        type: "death",
        text: `猎手开枪射杀 ${formatPlayerLabel(target, targetIndex)}（${
          evaluation.reason
        }）`,
      });
    } else {
      commit("addEvent", {
        type: "day",
        text: `猎手向 ${formatPlayerLabel(target, targetIndex)} 开枪：${
          evaluation.reason
        }`,
      });
    }

    commit("finishManualRole");
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmDaySlayer",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "slayer",
        label: `猎手开枪：${formatPlayerLabel(target, targetIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  executeDayTarget(
    { state, rootState, commit, dispatch },
    {
      targetIndex,
      source = "normal",
      sourceLabel = "",
      closeManualRole = false,
      closeMadnessPanel = false,
    },
  ) {
    if (state.phase !== "day") return false;
    const players = rootState.players.players;
    const target = players[targetIndex];
    if (!target) return false;
    if (source === "normal" && target.role?.team === "traveler") return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const wasAlreadyDead = Boolean(target.isDead);
    const executionEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerIndex: targetIndex,
      playerKey: getPlayerKey(target, targetIndex),
      wasAlreadyDead,
      ...(source !== "normal" ? { source, sourceLabel } : {}),
    };

    const saintLoss = checkSaintExecutionLoss({
      target,
      wasAlreadyDead,
      roles: rootState.roles,
    });
    const goblinEval = evaluateGoblinExecution({
      goblin: target,
      roles: rootState.roles,
    });

    commit("setApplyingTransaction", true);
    commit("addDayExecution", executionEntry);
    if (!wasAlreadyDead) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
      applyUndertakerExecutedReminder(commit, {
        targetIndex,
        target,
        roles: rootState.roles,
      });
      applyCannibalExecutionEffect(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
      });
    }
    if (saintLoss) {
      commit("addSpecialWinCandidate", saintLoss);
    }
    if (goblinEval.wins) {
      commit("addSpecialWinCandidate", {
        roleId: "goblin",
        team: "evil",
        condition: "goblinExecutedAfterClaim",
        reason: goblinEval.reason,
      });
    }
    const leviathanEval = evaluateLeviathanExecution({
      players,
      executee: target,
      goodExecutionsBefore: countLeviathanGoodExecutions(
        players,
        rootState.roles,
      ),
      roles: rootState.roles,
    });
    if (leviathanEval.active && leviathanEval.isGoodExecutee) {
      const leviathanRole = rootState.roles.get("leviathan");
      const execReminderName = leviathanRole?.reminders?.[5] || "善良被处决";
      commit(
        "players/setManagedReminder",
        {
          playerIndex: targetIndex,
          reminder: {
            role: "leviathan",
            imageAlt: "leviathan",
            name: execReminderName,
            lifecycle: "continuous",
            effect: "leviathanGoodExecuted",
            storytellerKey: `leviathan-good-exec-${targetIndex}-${state.day}`,
          },
        },
        { root: true },
      );
      if (leviathanEval.evilWins) {
        commit("addSpecialWinCandidate", {
          roleId: "leviathan",
          team: "evil",
          condition: "twoGoodExecuted",
          reason: leviathanEval.reason,
        });
      } else if (leviathanEval.warning) {
        commit("addEvent", {
          type: "warning",
          text: leviathanEval.warning,
        });
      }
    }
    if (rootState.session.markedPlayer === targetIndex) {
      commit("session/setMarkedPlayer", -1, { root: true });
    }
    const playerLabel = formatPlayerLabel(target, targetIndex);
    commit("addEvent", {
      type: "execution",
      text: sourceLabel
        ? wasAlreadyDead
          ? `${playerLabel} 因${sourceLabel}被处决（原本已死亡）`
          : `${playerLabel} 因${sourceLabel}被处决`
        : wasAlreadyDead
        ? `${playerLabel} 被处决（原本已死亡）`
        : `${playerLabel} 被处决`,
      details: {
        playerIndex: targetIndex,
        wasAlreadyDead,
        source,
        sourceLabel,
      },
    });

    const evilTwin = players.find(
      (candidate) =>
        candidate.role?.id === "eviltwin" &&
        isPlayerAbilityActive(candidate, rootState.roles),
    );
    const goodTwinIndex = getEvilTwinPlayerIndex(players);
    if (
      evilTwin &&
      targetIndex === goodTwinIndex &&
      getPlayerAlignment(target) !== getPlayerAlignment(evilTwin)
    ) {
      commit("addSpecialWinCandidate", {
        roleId: "eviltwin",
        team: getPlayerAlignment(evilTwin),
        condition: "goodTwinExecuted",
        reason: "镜像双子的对立阵营双子被处决",
      });
    }

    if (closeManualRole) {
      commit("finishManualRole");
    }
    if (closeMadnessPanel) {
      commit("setMadnessPanelOpen", false);
    }

    dispatch("reconcileGameState", {
      mutationType:
        source === "normal"
          ? "storyteller/confirmDayExecution"
          : "storyteller/confirmMadnessExecution",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "execution",
        label: sourceLabel
          ? `${sourceLabel}处决 ${playerLabel}`
          : `处决 ${playerLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  confirmDayExecution({ state, getters, dispatch }) {
    if (state.phase !== "day" || state.manualStep?.kind !== "execution") return;
    const targetIndex = getters.currentSelection.playerIndexes[0];
    return dispatch("executeDayTarget", {
      targetIndex,
      source: "normal",
      closeManualRole: true,
    });
  },
  undoLastDayExecution({ state, rootState, commit, dispatch }) {
    if (state.phase !== "day" || !state.dayExecutions?.length) return;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "execution" || topUndo?.kind === "virgin") {
      dispatch("undoLastAction");
      return;
    }
    const players = rootState.players.players;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const last = state.dayExecutions[state.dayExecutions.length - 1];
    const targetIndex = resolveExecutionPlayerIndex(players, last);
    const target = targetIndex >= 0 ? players[targetIndex] : null;

    commit("setApplyingTransaction", true);
    commit("popDayExecution");
    const stillExecutedEarlier = (state.dayExecutions || []).some(
      (entry) => resolveExecutionPlayerIndex(players, entry) === targetIndex,
    );
    if (!last.wasAlreadyDead && !stillExecutedEarlier && target) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: false },
        { root: true },
      );
      commit("clearDeathHandled", getPlayerKey(target, targetIndex));
    }
    commit("addEvent", {
      type: "execution",
      text: `撤销处决：${formatPlayerLabel(
        target,
        targetIndex >= 0 ? targetIndex : last.playerIndex,
      )}`,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoLastDayExecution",
      previousPlayers,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "execution",
        label: `撤销处决 ${formatPlayerLabel(
          target,
          targetIndex >= 0 ? targetIndex : last.playerIndex,
        )}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  completeManualRole({ state, rootState, commit, dispatch }) {
    const step = state.manualStep;
    if (!step) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const actorIndex = step.actorIndexes?.[0];
    const actor = rootState.players.players[actorIndex];
    const playerKey =
      actor?.storytellerId || actor?.id || String(actorIndex ?? "");
    commit("setApplyingTransaction", true);
    if (step.roleId === "klutz") {
      const target =
        rootState.players.players[state.selection.playerIndexes[0]];
      const abilityWorks = isPlayerSoberAndHealthy(actor, rootState.roles);
      if (abilityWorks && getPlayerAlignment(target) === "evil") {
        const actorAlignment = getPlayerAlignment(actor);
        commit("addSpecialWinCandidate", {
          roleId: "klutz",
          team: actorAlignment === "good" ? "evil" : "good",
          condition: "selectedEvilPlayer",
          reason: "呆瓜死亡后选择了邪恶玩家，其所属阵营落败",
        });
      }
      commit("markDeathHandled", { playerKey, roleId: "klutz" });
    }
    commit("finishManualRole");
    dispatch("reconcileGameState", {
      mutationType: "storyteller/completeManualRole",
      previousPlayers: snapshotPlayers(rootState.players.players),
      previousSpecialWinCandidates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "manual-role",
        label: `${step.roleName}选择`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  beginDay({ state, rootState, commit, dispatch }) {
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const previouslyDead = new Set(state.nightDeadPlayerIndexes || []);
    const newDeathIndexes = rootState.players.players
      .map((player, index) =>
        player.isDead && !previouslyDead.has(index) ? index : -1,
      )
      .filter((index) => index >= 0);
    commit("setApplyingTransaction", true);
    commit("beginDay", newDeathIndexes);
    commit("expireSuspendedContinuousEffects", {
      timing: "dawn",
      night: state.night,
    });
    expireRoleReminders(commit, {
      timing: "dawn",
      night: state.night,
      roles: rootState.roles,
    });
    const undertakerRole = rootState.roles.get("undertaker");
    if (undertakerRole?.reminders?.[0]) {
      clearRoleReminder(commit, {
        role: "undertaker",
        name: undertakerRole.reminders[0],
      });
    }
    dispatch("reconcileGameState", {
      mutationType: "storyteller/beginDay",
      previousPlayers: snapshotPlayers(rootState.players.players),
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "phase",
        label: `进入第 ${state.day} 天白天`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  beginNight({ state, rootState, commit, dispatch }, deadPlayerIndexes = []) {
    const beforeUndo = captureUndoSnapshot(state, rootState, {
      isNight: false,
    });
    const previousPlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const payload = Array.isArray(deadPlayerIndexes)
      ? { deadPlayerIndexes }
      : deadPlayerIndexes;
    const players = rootState.players.players;
    const hasExecutionToday = (state.dayExecutions || []).some((entry) => {
      const idx = resolveExecutionPlayerIndex(players, entry);
      return idx >= 0 && players[idx]?.role?.team !== "traveler";
    });
    const activeVortox = players.find(
      (player) =>
        player.role?.id === "vortox" &&
        isPlayerAbilityActive(player, rootState.roles),
    );
    commit("setApplyingTransaction", true);
    if (!hasExecutionToday && activeVortox) {
      commit("addSpecialWinCandidate", {
        roleId: "vortox",
        team: getPlayerAlignment(activeVortox),
        condition: "noExecution",
        reason: "涡流在场，今天没有玩家被处决",
      });
    }
    const mayorWin = checkMayorPeacefulDayWin({
      players,
      hasExecutionToday,
      roles: rootState.roles,
    });
    if (mayorWin) {
      commit("addSpecialWinCandidate", mayorWin);
    }
    const leviathanDayEnd = evaluateLeviathanDayEnd({
      players,
      currentDay: state.day,
      roles: rootState.roles,
    });
    if (leviathanDayEnd.evilWins) {
      commit("addSpecialWinCandidate", {
        roleId: "leviathan",
        team: "evil",
        condition: "dayFiveEnded",
        reason: leviathanDayEnd.reason,
      });
    }

    dispatch("reconcileGameState", {
      mutationType: "storyteller/checkDuskVictory",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    if (state.phase === "ended") {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "phase",
          label: "入夜触发终局",
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return true;
    }

    if (!hasExecutionToday) {
      commit("addEvent", {
        type: "day",
        text: "今日平安日，无人被处决",
      });
    }
    commit("beginNight", payload.deadPlayerIndexes || []);
    commit("session/setMarkedPlayer", -1, { root: true });
    commit("expireSuspendedContinuousEffects", {
      timing: "night",
      night: state.night,
    });
    expireRoleReminders(commit, {
      timing: "night",
      night: state.night,
      roles: rootState.roles,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/beginNight",
      previousPlayers,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "phase",
        label: `进入第 ${state.night} 个夜晚`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return state.phase === "ended";
  },
  syncNoDashiiPoison({ rootState, commit }) {
    const players = rootState.players.players;
    const demonIndex = players.findIndex(
      (player) =>
        player.role?.id === "nodashii" &&
        isPlayerAbilityActive(player, rootState.roles),
    );
    const role = rootState.roles.get("nodashii");
    const reminderName = role?.reminders?.[1];
    if (!reminderName) return;
    clearRoleReminder(commit, { role: "nodashii", name: reminderName });
    if (demonIndex < 0) return;
    getNoDashiiPoisonTargets(players, demonIndex).forEach((playerIndex) => {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "nodashii",
            imageAlt: "nodashii",
            name: reminderName,
            lifecycle: "continuous",
            effect: "poisoned",
            sourceBound: true,
            storytellerKey: `nodashii-poisoned-${playerIndex}`,
          },
        },
        { root: true },
      );
    });
  },
  syncPhilosopherDrunk({ rootState, commit }) {
    const players = rootState.players.players;
    const role = rootState.roles.get("philosopher");
    const reminderName = role?.reminders?.[0];
    if (!reminderName) return;
    const desiredTargets = getPhilosopherDrunkTargets(players, rootState.roles);
    const desiredKeys = desiredTargets
      .map(
        ({ playerIndex, storytellerKey }) => `${playerIndex}:${storytellerKey}`,
      )
      .sort();
    const currentKeys = [];
    players.forEach((player, playerIndex) => {
      (player.reminders || []).forEach((reminder) => {
        if (reminder.role === "philosopher" && reminder.name === reminderName) {
          currentKeys.push(`${playerIndex}:${reminder.storytellerKey || ""}`);
        }
      });
    });
    currentKeys.sort();
    if (
      desiredKeys.length === currentKeys.length &&
      desiredKeys.every((key, index) => key === currentKeys[index])
    ) {
      return;
    }
    clearRoleReminder(commit, { role: "philosopher", name: reminderName });
    desiredTargets.forEach(({ playerIndex, storytellerKey }) => {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "philosopher",
            imageAlt: "philosopher",
            name: reminderName,
            lifecycle: "continuous",
            effect: "drunk",
            sourceBound: true,
            storytellerKey,
          },
        },
        { root: true },
      );
    });
  },
  initializeGameEffects({ dispatch }) {
    dispatch("syncNoDashiiPoison");
    dispatch("syncPhilosopherDrunk");
  },
  completeNightStep({ state, rootState, getters, commit, dispatch }, step) {
    if (!step) return;
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const beforeStepState = snapshotStepState(state);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    const selection = {
      ...getters.currentSelection,
      playerIndexes: [...getters.currentSelection.playerIndexes],
      characterSlots: { ...(getters.currentSelection.characterSlots || {}) },
    };
    const isArbitraryDemon = isArbitraryDemonKillStep(
      state,
      step,
      rootState.roles,
    );
    const blockedByArbitrary =
      isArbitraryDemon && selection.demonKillDecision !== "allow";
    if (step.action) {
      const selectedPlayers = selection.playerIndexes
        .map((playerIndex) =>
          formatPlayerLabel(rootState.players.players, playerIndex),
        )
        .filter(Boolean)
        .join("、");
      const character =
        Array.isArray(step.action.characterSlots) &&
        step.action.characterSlots.length
          ? step.action.characterSlots
              .map((slot) => {
                const roleId = selection.characterSlots?.[slot.key];
                return roleId ? rootState.roles.get(roleId)?.name : "";
              })
              .filter(Boolean)
              .join(" / ")
          : selection.characterId
          ? rootState.roles.get(selection.characterId)?.name
          : "";
      const description = [selectedPlayers, character]
        .filter(Boolean)
        .join("；角色：");
      const suffix = isArbitraryDemon
        ? blockedByArbitrary
          ? "（生死无常夜：阻止死亡，目标存活）"
          : "（生死无常夜：放行击杀）"
        : "";
      commit("addEvent", {
        type: "night",
        text: `${step.roleName}确认选择：${description}${suffix}`,
        details: { stepId: step.id },
      });
    }
    if (step.actorIndexes?.length) {
      dispatch("completeRoleAction", {
        step,
        characterId: selection.characterId,
        characterSlots: selection.characterSlots,
        selectedPlayerIndexes: selection.playerIndexes,
        demonKillDecision: selection.demonKillDecision,
        impDecision: selection.impDecision,
        impSecondaryIndex: selection.impSecondaryIndex,
        librarianZeroOutsiders: selection.librarianZeroOutsiders,
      });
    }
    if (step.roleId === "leviathan" && step.abilityActive) {
      const dayNum = applyLeviathanNightDayReminder(commit, {
        players: rootState.players.players,
        night: state.night,
        roles: rootState.roles,
      });
      if (dayNum > 0) {
        commit("addEvent", {
          type: "night",
          text: `利维坦天数推进至第 ${dayNum} 天（天亮时向所有玩家宣布）`,
          details: { stepId: step.id, dayNum },
        });
      }
    }
    if (step.isScarletWomanNotify) {
      const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
      const actorPlayer = rootState.players.players[actorIdx];
      if (actorPlayer) {
        commit("setScarletWomanNotifyPending", {
          playerKey: getPlayerKey(actorPlayer, actorIdx),
          pending: false,
        });
      }
    }
    commit("completeStep", step);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/completeNightStep",
      previousPlayers: beforePlayers,
      previousRoleStates,
      triggerStepId: step.id,
    });
    commit("saveStepTransaction", {
      step,
      before: beforePlayers,
      after: snapshotPlayers(rootState.players.players),
      beforeStepState,
      afterStepState: snapshotStepState(state),
      selection,
      result: "completed",
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "night-step",
        label: step.action
          ? `${step.roleName}确认选择`
          : `完成 ${step.roleName}`,
        reviewStep: step,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  skipNightStep({ state, rootState, commit, dispatch }, payload) {
    const step = payload?.step || payload;
    const automatic = Boolean(payload?.automatic);
    if (!step) return;
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const beforeStepState = snapshotStepState(state);
    const previousRoleStates = cloneState(state.roleStates);
    const selection = cloneState(state.selection);
    commit("setApplyingTransaction", true);
    if (step.deathTrigger && step.actorIndexes?.length) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes[0];
      const actor = rootState.players.players[actorIndex];
      commit("markDeathHandled", {
        playerKey: actor?.storytellerId || actor?.id || String(actorIndex),
        roleId: step.sourceRoleId || step.roleId,
      });
    }
    if (step.roleId === "leviathan" && step.abilityActive) {
      const dayNum = applyLeviathanNightDayReminder(commit, {
        players: rootState.players.players,
        night: state.night,
        roles: rootState.roles,
      });
      if (dayNum > 0) {
        commit("addEvent", {
          type: "night",
          text: `利维坦天数推进至第 ${dayNum} 天（天亮时向所有玩家宣布）`,
          details: { stepId: step.id, dayNum },
        });
      }
    }
    if (step.isScarletWomanNotify) {
      const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
      const actorPlayer = rootState.players.players[actorIdx];
      if (actorPlayer) {
        commit("setScarletWomanNotifyPending", {
          playerKey: getPlayerKey(actorPlayer, actorIdx),
          pending: false,
        });
      }
    }
    commit("skipStep", step);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/skipNightStep",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit("saveStepTransaction", {
      step,
      before: beforePlayers,
      after: snapshotPlayers(rootState.players.players),
      beforeStepState,
      afterStepState: snapshotStepState(state),
      selection,
      result: automatic ? "automatic-skipped" : "skipped",
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "night-step",
        label: `跳过 ${step.roleName}`,
        automatic,
        reviewStep: step,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  undoLastAction({ state, rootState, commit }) {
    if (!Array.isArray(state.undoStack) || !state.undoStack.length) {
      return false;
    }
    let restored = false;
    let entry = null;

    commit("setApplyingTransaction", true);
    try {
      do {
        if (!state.undoStack.length) break;
        entry = state.undoStack[state.undoStack.length - 1];
        commit("popUndoEntry");
        const before = entry?.before;
        if (!before?.storyteller || !Array.isArray(before.players)) {
          continue;
        }

        commit(
          "players/restoreSnapshot",
          { snapshot: before.players, roles: rootState.roles },
          { root: true },
        );

        if (Array.isArray(before.bluffs)) {
          const currentBluffs = (rootState.players.bluffs || []).map(
            (role) => role?.id || "",
          );
          if (JSON.stringify(currentBluffs) !== JSON.stringify(before.bluffs)) {
            if (before.bluffs.length === 0) {
              commit("players/setBluff", {}, { root: true });
            } else {
              before.bluffs.forEach((roleId, index) => {
                commit(
                  "players/setBluff",
                  {
                    index,
                    role: roleId ? rootState.roles.get(roleId) || {} : {},
                  },
                  { root: true },
                );
              });
            }
          }
        }

        if (Array.isArray(before.fabled)) {
          const currentFabled = (rootState.players.fabled || []).map((item) =>
            item && typeof item === "object" ? item.id || item : item,
          );
          const targetFabled = before.fabled.map((item) =>
            item && typeof item === "object" ? item.id || item : item,
          );
          if (JSON.stringify(currentFabled) !== JSON.stringify(targetFabled)) {
            commit(
              "players/setFabled",
              {
                fabled: before.fabled.map((item) =>
                  item && typeof item === "object" && item.id
                    ? rootState.fabled?.get(item.id) || cloneState(item)
                    : item,
                ),
              },
              { root: true },
            );
          }
        }

        if (
          Number.isInteger(before.markedPlayer) &&
          rootState.session?.markedPlayer !== before.markedPlayer
        ) {
          commit("session/setMarkedPlayer", before.markedPlayer, {
            root: true,
          });
        }

        if (
          typeof before.isNight === "boolean" &&
          Boolean(rootState.grimoire?.isNight) !== before.isNight
        ) {
          commit("toggleNight", before.isNight, { root: true });
        }

        commit("restoreUndoSnapshot", {
          snapshot: before.storyteller,
          reviewStep: entry.reviewStep || null,
        });
        restored = true;
      } while (entry?.automatic && state.undoStack.length > 0);
    } finally {
      commit("setApplyingTransaction", false);
    }
    return restored;
  },
  undoPreviousNightStep({ state, dispatch }) {
    if (Array.isArray(state.undoStack) && state.undoStack.length > 0) {
      return dispatch("undoLastAction");
    }
    return false;
  },
  reconcileGameState(
    { state, rootState, commit, dispatch },
    {
      mutationType,
      mutationPayload,
      previousPlayers = [],
      previousRoleStates = state.roleStates,
      previousSpecialWinCandidates = state.specialWinCandidates,
      previousDayExecutions = state.dayExecutions,
      previousMarkedPlayer = rootState.session?.markedPlayer,
      triggerStepId = "",
    } = {},
  ) {
    if (["setup", "ended"].includes(state.phase)) return;
    const players = rootState.players.players;
    const undoSpecialWinCandidates = [...(previousSpecialWinCandidates || [])];
    if (
      mutationType === "players/setGainedRole" &&
      !mutationPayload?.role?.id
    ) {
      const targetIndex = mutationPayload?.playerIndex;
      const targetPlayer = players[targetIndex];
      const targetKey = targetPlayer
        ? getPlayerKey(targetPlayer, targetIndex)
        : "";
      if (targetKey && state.roleStates[targetKey]?.roleId === "philosopher") {
        commit("clearPlayerRoleState", targetKey);
      }
    }
    if (
      mutationType === "players/update" &&
      mutationPayload?.property === "isDead" &&
      mutationPayload.value === false
    ) {
      const revived = mutationPayload.player;
      commit(
        "clearDeathHandled",
        revived?.storytellerId ||
          revived?.id ||
          String(players.indexOf(revived)),
      );
    }
    normalizeReminderMetadata(commit, {
      roles: rootState.roles,
      night: state.night,
    });
    const sourceRoleIds = new Set();
    players.forEach((player) => {
      (player.reminders || []).forEach((reminder) => {
        if (reminder.sourceBound) sourceRoleIds.add(reminder.role);
        else {
          const behavior = getRoleBehavior(reminder.role);
          const role = rootState.roles.get(reminder.role);
          const index = role?.reminders?.indexOf(reminder.name) ?? -1;
          if (behavior.reminders?.[index]?.sourceBound) {
            sourceRoleIds.add(reminder.role);
          }
        }
      });
    });
    const suspended = {
      ...(state.roleStates[SUSPENDED_EFFECTS_KEY] || {}),
    };
    delete suspended.philosopher;
    Object.keys(suspended).forEach((roleId) => sourceRoleIds.add(roleId));

    const previous = hydratePlayerSnapshot(previousPlayers, rootState.roles);
    const sourcePlayersFor = (roleId, list = players) =>
      roleId === "philosopher"
        ? list.filter(
            (player) =>
              getPlayerSourceRoleId(player, rootState.roles) === "philosopher",
          )
        : list.filter((player) => player.role?.id === roleId);
    const sourcePlayerKeysFor = (roleId, list = players) =>
      list
        .map((player, index) => ({ player, key: getPlayerKey(player, index) }))
        .filter(({ player }) =>
          roleId === "philosopher"
            ? getPlayerSourceRoleId(player, rootState.roles) === "philosopher"
            : player.role?.id === roleId,
        )
        .map(({ key }) => key);
    const sourceIsActive = (roleId) =>
      sourcePlayersFor(roleId).some((source) =>
        isPlayerAbilityActive(source, rootState.roles),
      );

    if (previous.length) {
      Object.keys(suspended).forEach((roleId) => {
        const previousKeys = sourcePlayerKeysFor(roleId, previous);
        if (!previousKeys.length) return;
        const currentKeySet = new Set(sourcePlayerKeysFor(roleId, players));
        if (!previousKeys.some((key) => currentKeySet.has(key))) {
          delete suspended[roleId];
        }
      });
    }

    const inactiveRoleIds = [...sourceRoleIds].filter((roleId) => {
      return !sourceIsActive(roleId);
    });
    inactiveRoleIds.forEach((roleId) => {
      if (roleId === "philosopher") return;
      if (!sourcePlayersFor(roleId).length) {
        delete suspended[roleId];
        return;
      }
      const currentEntries = [];
      players.forEach((player, playerIndex) => {
        (player.reminders || []).forEach((reminder) => {
          if (
            reminder.role === roleId &&
            isSourceBoundReminder(reminder, rootState.roles)
          ) {
            currentEntries.push({
              playerKey: getPlayerKey(player, playerIndex),
              reminder: { ...reminder },
            });
          }
        });
      });
      if (currentEntries.length) suspended[roleId] = currentEntries;
    });
    if (inactiveRoleIds.length) {
      clearInactiveContinuousReminders(commit, {
        inactiveRoleIds,
        roles: rootState.roles,
      });
    }

    Object.entries(suspended).forEach(([roleId, entries]) => {
      if (!sourceIsActive(roleId)) return;
      entries.forEach(({ playerKey, reminder }) => {
        const playerIndex = players.findIndex(
          (player, index) => getPlayerKey(player, index) === playerKey,
        );
        if (playerIndex >= 0) {
          commit(
            "players/addReminderIfMissing",
            { playerIndex, reminder },
            { root: true },
          );
        }
      });
      delete suspended[roleId];
    });
    commit("setSuspendedContinuousEffects", suspended);

    const noDashiiBecameActive =
      !isRoleAbilityActive(previous, "nodashii", rootState.roles) &&
      isRoleAbilityActive(players, "nodashii", rootState.roles);
    const rolesOrSeatingDiffers =
      previous.length > 0 &&
      (previous.length !== players.length ||
        players.some((player, index) => {
          const prev = previous[index];
          if (!prev) return true;
          return (
            getPlayerKey(prev, index) !== getPlayerKey(player, index) ||
            prev.role?.id !== player.role?.id
          );
        }));
    const seatingOrRolesChanged =
      rolesOrSeatingDiffers ||
      [
        "players/changeRole",
        "players/bulkChangeRoles",
        "players/swapRoles",
        "players/move",
        "players/swap",
      ].includes(mutationType);
    if (noDashiiBecameActive || seatingOrRolesChanged) {
      dispatch("syncNoDashiiPoison");
    }
    dispatch("syncPhilosopherDrunk");

    syncEvilTwinTask({ state, rootState, commit }, { previous, triggerStepId });

    // Scarlet Woman automatic takeover check (must run BEFORE victory evaluation)
    const swTakeover = findScarletWomanTakeoverTarget({
      players,
      previous,
      roles: rootState.roles,
    });
    if (swTakeover) {
      const { scarletWomanIndex, demonRole } = swTakeover;
      const swPlayer = players[scarletWomanIndex];
      const swRole = rootState.roles.get("scarletwoman");
      dispatch("animateRoleChanges", [scarletWomanIndex]);
      commit(
        "players/changeRole",
        {
          playerIndex: scarletWomanIndex,
          role: demonRole,
          preserveAlignment: true,
          roles: rootState.roles,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
      commit(
        "players/setManagedReminder",
        {
          playerIndex: scarletWomanIndex,
          reminder: {
            role: "scarletwoman",
            imageAlt: "scarletwoman",
            name: swRole?.reminders?.[0] || "是恶魔",
            lifecycle: "identity",
            effect: "scarletWomanDemon",
            storytellerKey: `scarletwoman-demon-${getPlayerKey(
              swPlayer,
              scarletWomanIndex,
            )}`,
          },
        },
        { root: true },
      );
      commit("setScarletWomanNotifyPending", {
        playerKey: getPlayerKey(swPlayer, scarletWomanIndex),
        pending: true,
      });
      commit("addEvent", {
        type: state.phase === "day" ? "day" : "night",
        text: `红唇女郎（${formatPlayerLabel(
          swPlayer,
          scarletWomanIndex,
        )}）在 ≥5 人存活时接班成为${demonRole.name}`,
      });
    }

    if (
      mutationType === "players/update" &&
      mutationPayload?.property === "isDead" &&
      mutationPayload.value === true
    ) {
      const executedPlayerIndex = players.indexOf(mutationPayload.player);
      const evilTwin = players.find(
        (candidate) =>
          candidate.role?.id === "eviltwin" &&
          isPlayerAbilityActive(candidate, rootState.roles),
      );
      const goodTwinIndex = getEvilTwinPlayerIndex(players);
      if (
        evilTwin &&
        executedPlayerIndex === rootState.session.markedPlayer &&
        executedPlayerIndex === goodTwinIndex &&
        getPlayerAlignment(mutationPayload.player) !==
          getPlayerAlignment(evilTwin)
      ) {
        commit("addSpecialWinCandidate", {
          roleId: "eviltwin",
          team: getPlayerAlignment(evilTwin),
          condition: "goodTwinExecuted",
          reason: "镜像双子的对立阵营双子被处决",
        });
      }
    }

    const result = evaluateVictory({
      players,
      roles: rootState.roles,
      specialCandidates: state.specialWinCandidates,
    });
    if (!result) return;

    commit("setEndUndo", {
      players: previousPlayers,
      roleStates: previousRoleStates,
      specialWinCandidates: undoSpecialWinCandidates,
      dayExecutions: cloneState(previousDayExecutions || []),
      markedPlayer: previousMarkedPlayer,
      phase: state.phase,
      mutationType,
      mutationPayload:
        mutationPayload && mutationPayload.property
          ? { property: mutationPayload.property }
          : null,
    });
    commit("finish", {
      winner: result.team === "good" ? "善良" : "邪恶",
      reason: result.reason,
      edition: rootState.edition.name,
      players: players.map((player) => ({
        name: player.name,
        role: player.role.name,
        roleId: player.role.id,
        alignment: getPlayerAlignment(player),
        isDead: player.isDead,
      })),
    });
  },
  undoGameEnd({ state, rootState, commit, dispatch }) {
    if (Array.isArray(state.undoStack) && state.undoStack.length > 0) {
      return dispatch("undoLastAction");
    }
    if (state.phase !== "ended" || !state.endUndo?.players) return;
    const {
      players,
      phase,
      roleStates,
      specialWinCandidates,
      dayExecutions,
      markedPlayer,
    } = state.endUndo;
    commit("setApplyingTransaction", true);
    commit(
      "players/restoreSnapshot",
      { snapshot: players, roles: rootState.roles },
      { root: true },
    );
    commit("restoreRoleStates", roleStates || {});
    commit("restoreSpecialWinCandidates", specialWinCandidates || []);
    if (Array.isArray(dayExecutions)) {
      commit("restoreDayExecutions", dayExecutions);
    }
    if (Number.isInteger(markedPlayer)) {
      commit("session/setMarkedPlayer", markedPlayer, { root: true });
    }
    commit("resumeFromEnd", { phase });
    commit("setApplyingTransaction", false);
  },
  completeRoleAction(
    { state, rootState, commit, dispatch },
    {
      step,
      characterId,
      selectedPlayerIndexes = [],
      demonKillDecision = "block",
      impDecision = "",
      impSecondaryIndex = -1,
      librarianZeroOutsiders = false,
    },
  ) {
    if (!step || !step.actorIndexes.length) return;
    const isArbitraryDemon = isArbitraryDemonKillStep(
      state,
      step,
      rootState.roles,
    );
    const blockedByArbitraryDeaths =
      isArbitraryDemon && demonKillDecision !== "allow";
    if (blockedByArbitraryDeaths) return;

    const playerIndex = step.sourcePlayerIndex ?? step.actorIndexes[0];
    const player = rootState.players.players[playerIndex];
    const behavior = getRoleBehavior(
      step.abilityStateScope === "gained"
        ? step.roleId
        : step.sourceRoleId || step.roleId,
    );
    const effects = behavior.onUse
      ? behavior.onUse({
          players: rootState.players.players,
          roles: rootState.roles,
          step,
          night: state.night,
          characterId,
          selectedPlayerIndexes,
          impDecision,
          impSecondaryIndex,
          librarianZeroOutsiders,
        })
      : {};

    if (!step.abilityActive) {
      commit("addEvent", {
        type: "warning",
        text: `${step.roleName}当前醉酒、中毒或没有能力，本次操作不产生效果`,
      });
    }

    const action = step.action || {};
    if (
      step.abilityActive &&
      !effects.suppressGenericReminder &&
      action.reminderIndex !== undefined
    ) {
      const effectiveRole = rootState.roles.get(step.roleId);
      const reminderName = effectiveRole?.reminders?.[action.reminderIndex];
      const definition = getRoleBehavior(step.roleId).reminders?.[
        action.reminderIndex
      ];
      if (action.uniqueReminder && reminderName) {
        clearRoleReminder(commit, { role: step.roleId, name: reminderName });
      }
      if (reminderName) {
        const reminderTargets =
          action.reminderTargets === "first"
            ? selectedPlayerIndexes.slice(0, 1)
            : selectedPlayerIndexes;
        reminderTargets.forEach((selectedPlayerIndex) => {
          commit(
            "players/setManagedReminder",
            {
              playerIndex: selectedPlayerIndex,
              reminder: {
                role: step.roleId,
                imageAlt: step.roleId,
                name: reminderName,
                storytellerKey: step.id,
                storytellerNight: state.night,
                ...(characterId ? { storytellerCharacterId: characterId } : {}),
                ...(definition || {}),
              },
            },
            { root: true },
          );
        });
      }
    }

    const demonKillAnimatedIndexes = [];
    if (
      step.team === "demon" &&
      selectedPlayerIndexes.length &&
      !blockedByArbitraryDeaths &&
      !effects.suppressDemonKill &&
      step.abilityActive
    ) {
      const targetIndex = selectedPlayerIndexes[0];
      const target = rootState.players.players[targetIndex];
      if (target) {
        if (!target.isDead) {
          demonKillAnimatedIndexes.push(targetIndex);
        }
        commit(
          "players/update",
          { player: target, property: "isDead", value: true },
          { root: true },
        );
      }
    }
    if (step.team === "demon" && step.abilityActive) {
      (effects.deaths || []).forEach((deadPlayerIndex) => {
        const deadPlayer = rootState.players.players[deadPlayerIndex];
        if (deadPlayer && !deadPlayer.isDead) {
          demonKillAnimatedIndexes.push(deadPlayerIndex);
        }
      });
    }
    if (demonKillAnimatedIndexes.length) {
      dispatch("animateDemonKills", demonKillAnimatedIndexes);
    }

    if (step.oncePerGame) {
      clearStorytellerReminder(commit, { key: step.id });
    }
    (effects.clearReminders || []).forEach((payload) => {
      if (!step.abilityActive) return;
      clearStorytellerReminder(commit, payload);
    });
    (effects.roleSwaps || []).forEach((payload) => {
      if (!step.abilityActive) return;
      dispatch("animateRoleChanges", [
        payload.firstPlayerIndex,
        payload.secondPlayerIndex,
      ]);
      const swappedSourceRoleIds = [];
      [payload.firstPlayerIndex, payload.secondPlayerIndex].forEach(
        (swappedPlayerIndex) => {
          const swappedPlayer = rootState.players.players[swappedPlayerIndex];
          const sourceRoleId = getPlayerSourceRoleId(
            swappedPlayer,
            rootState.roles,
          );
          swappedSourceRoleIds.push(sourceRoleId);
          if (swappedPlayer) {
            commit(
              "clearPlayerRoleState",
              swappedPlayer.storytellerId ||
                swappedPlayer.id ||
                String(swappedPlayerIndex),
            );
          }
        },
      );
      commit(
        "players/swapRoles",
        {
          ...payload,
          roles: rootState.roles,
          sourceRoleIds: swappedSourceRoleIds,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
    });
    (effects.roleChanges || []).forEach((payload) => {
      if (!step.abilityActive) return;
      dispatch("animateRoleChanges", [payload.playerIndex]);
      const changedPlayer = rootState.players.players[payload.playerIndex];
      if (!payload.sourceRoleId && changedPlayer) {
        commit(
          "clearPlayerRoleState",
          changedPlayer.storytellerId ||
            changedPlayer.id ||
            String(payload.playerIndex),
        );
      }
      const currentSourceRoleId = getPlayerSourceRoleId(
        changedPlayer,
        rootState.roles,
      );
      commit(
        "players/changeRole",
        {
          ...payload,
          sourceRoleId:
            payload.sourceRoleId ||
            (currentSourceRoleId !== changedPlayer?.role?.id
              ? currentSourceRoleId
              : ""),
          roles: rootState.roles,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
    });
    (effects.abilityProjections || []).forEach((payload) => {
      if (!step.abilityActive) return;
      commit(
        "players/setGainedRole",
        {
          playerIndex: payload.playerIndex,
          role: payload.role,
        },
        { root: true },
      );
    });
    (effects.alignmentChanges || []).forEach(
      ({ playerIndex: changedPlayerIndex, alignment }) => {
        if (!step.abilityActive) return;
        const changedPlayer = rootState.players.players[changedPlayerIndex];
        if (changedPlayer) {
          commit(
            "players/update",
            { player: changedPlayer, property: "alignment", value: alignment },
            { root: true },
          );
        }
      },
    );
    (effects.deaths || []).forEach((deadPlayerIndex) => {
      if (!step.abilityActive) return;
      const deadPlayer = rootState.players.players[deadPlayerIndex];
      if (deadPlayer) {
        commit(
          "players/update",
          { player: deadPlayer, property: "isDead", value: true },
          { root: true },
        );
      }
    });
    if (effects.clearStorytellerKeyPrefix) {
      clearRemindersByKeyPrefix(commit, effects.clearStorytellerKeyPrefix);
    }
    (effects.reminders || []).forEach((reminder) => {
      if (!step.abilityActive && !reminder.applyWhenInactive) return;
      commit(
        "players/setManagedReminder",
        {
          playerIndex: reminder.playerIndex,
          reminder: reminder.reminder,
        },
        { root: true },
      );
    });
    if (step.abilityActive && effects.eventText) {
      commit("addEvent", { type: "night", text: effects.eventText });
    }
    if (step.abilityActive && effects.arbitraryDeathsTonight) {
      commit("setArbitraryDeathsTonight", {
        active: true,
        scenario: effects.arbitraryDeathScenario || "",
        recommendation: effects.arbitraryDeathRecommendation || "",
      });
    }
    if (step.deathTrigger) {
      commit("markDeathHandled", {
        playerKey: player?.storytellerId || player?.id || String(playerIndex),
        roleId: step.sourceRoleId || step.roleId,
      });
    }
    if (
      !step.oncePerGame ||
      (!step.abilityActive && !behavior.consumesWhenInactive)
    )
      return;

    commit("useRoleAbility", {
      playerIndex,
      playerKey: player?.storytellerId || player?.id || String(playerIndex),
      roleId: step.sourceRoleId || step.roleId,
      characterId: step.abilityActive ? characterId : "",
      night: state.night,
      scope: step.abilityStateScope,
    });
    if (step.usedReminderName) {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: step.sourceRoleId || step.roleId,
            imageAlt: step.sourceRoleId || step.roleId,
            name: step.usedReminderName,
            storytellerKey: `ability-used-${playerIndex}-${
              step.sourceRoleId || step.roleId
            }`,
          },
        },
        { root: true },
      );
    }
  },
  recordNomination({ state, rootState, commit }, nomination) {
    if (!Array.isArray(nomination) || nomination.length < 2) return;
    const [nominatorIndex, nomineeIndex] = nomination;
    const nominator = rootState.players.players[nominatorIndex];
    const nominee = rootState.players.players[nomineeIndex];
    if (!nominator || !nominee) return;
    commit("addEvent", {
      type: "nomination",
      text: `${formatPlayerLabel(
        nominator,
        nominatorIndex,
      )} 提名 ${formatPlayerLabel(nominee, nomineeIndex)}`,
      details: { nomination },
    });
    const witch = rootState.roles.get("witch");
    const cursedName = witch?.reminders?.[0];
    const isCursed = (nominator.reminders || []).some(
      (reminder) => reminder.role === "witch" && reminder.name === cursedName,
    );
    const living = rootState.players.players.filter(
      (player) => !player.isDead,
    ).length;
    if (
      state.phase === "day" &&
      !nominator.isDead &&
      living > 3 &&
      isCursed &&
      isRoleAbilityActive(rootState.players.players, "witch", rootState.roles)
    ) {
      commit("addEvent", {
        type: "death",
        text: `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}因女巫诅咒提名而死亡`,
      });
      commit(
        "players/update",
        { player: nominator, property: "isDead", value: true },
        { root: true },
      );
    }
  },
  toggleNominationMode({ state, commit }, value) {
    if (state.phase !== "day" || state.manualStep) {
      commit("setNominationMode", false);
      return false;
    }
    const next = typeof value === "boolean" ? value : !state.nominationMode;
    commit("setNominationMode", next);
    return next;
  },
  submitDayNomination(
    { state, rootState, getters, commit },
    { nominatorIndex, nomineeIndex } = {},
  ) {
    if (state.phase !== "day") return null;
    const players = rootState.players.players || [];
    const nominator = players[nominatorIndex];
    const nominee = players[nomineeIndex];
    if (!nominator || !nominee) return null;

    const warnings = [];
    const isTravelerNominee = nominee.role?.team === "traveler";
    if (nominator.isDead && !isTravelerNominee) {
      warnings.push("已死亡玩家发起提名");
    }
    if (getters.dayNominatorIndexes.includes(nominatorIndex)) {
      warnings.push("今日已发起过提名");
    }
    if (getters.dayNomineeIndexes.includes(nomineeIndex)) {
      warnings.push("今日已被提名过");
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const entryId = `day-nom-${state.day}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const nominatorLabel = formatPlayerLabel(nominator, nominatorIndex);
    const nomineeLabel = formatPlayerLabel(nominee, nomineeIndex);
    const isSelf = nominatorIndex === nomineeIndex;

    const witch = rootState.roles.get("witch");
    const cursedName = witch?.reminders?.[0];
    const isCursed = (nominator.reminders || []).some(
      (reminder) => reminder.role === "witch" && reminder.name === cursedName,
    );
    const living = players.filter((player) => !player.isDead).length;
    const witchKilled = Boolean(
      !nominator.isDead &&
        living > 3 &&
        isCursed &&
        isRoleAbilityActive(players, "witch", rootState.roles),
    );

    const entry = {
      id: entryId,
      day: state.day,
      nominatorIndex,
      nominatorKey: getPlayerKey(nominator, nominatorIndex),
      nomineeIndex,
      nomineeKey: getPlayerKey(nominee, nomineeIndex),
      isSelf,
      warnings,
      witchKilled,
      timestamp: new Date().toISOString(),
    };

    commit("setApplyingTransaction", true);
    try {
      commit("addDayNomination", entry);
      commit("addEvent", {
        type: "nomination",
        text: isSelf
          ? `${nominatorLabel} 自我提名`
          : `${nominatorLabel} 提名 ${nomineeLabel}`,
        details: {
          nomination: [nominatorIndex, nomineeIndex],
          entryId,
          warnings,
          source: "drag",
        },
      });

      if (witchKilled) {
        commit("addEvent", {
          type: "death",
          text: `${nominatorLabel}因女巫诅咒提名而死亡`,
        });
        commit(
          "players/update",
          { player: nominator, property: "isDead", value: true },
          { root: true },
        );
      }

      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "nomination",
          label: isSelf
            ? `提名：${nominatorLabel}（自提）`
            : `提名：${nominatorLabel} → ${nomineeLabel}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }

    const availableVirgin = findAvailableVirginSeat(
      players,
      rootState.roles,
      state.roleStates,
    );
    const triggeredVirgin = Boolean(
      availableVirgin && availableVirgin.index === nomineeIndex,
    );
    if (triggeredVirgin) {
      commit("beginDayVirginStep", {
        virginIndex: nomineeIndex,
        preselectedNominatorIndex: nominatorIndex,
      });
    }

    return {
      entry,
      warnings,
      witchKilled,
      triggeredVirgin,
    };
  },
  removeDayNomination(
    { state, rootState, getters, commit, dispatch },
    entryId,
  ) {
    if (state.phase !== "day" || !entryId) return false;
    const entries = getters.dayNominationEntries;
    const target = entries.find((item) => item.id === entryId);
    if (!target) return false;

    const isLatest =
      entries.length > 0 && entries[entries.length - 1].id === entryId;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (isLatest && topUndo?.kind === "nomination") {
      dispatch("undoLastAction");
      return true;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const nominatorLabel = formatPlayerLabel(
      target.nominator,
      target.resolvedNominatorIndex,
    );
    const nomineeLabel = formatPlayerLabel(
      target.nominee,
      target.resolvedNomineeIndex,
    );
    commit("setApplyingTransaction", true);
    try {
      commit("removeDayNominationById", entryId);
      commit("addEvent", {
        type: "status",
        text: target.isSelf
          ? `撤销提名：${nominatorLabel}（自提）`
          : `撤销提名：${nominatorLabel} → ${nomineeLabel}`,
        details: { entryId },
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "nomination-remove",
          label: target.isSelf
            ? `撤销提名：${nominatorLabel}（自提）`
            : `撤销提名：${nominatorLabel} → ${nomineeLabel}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }
    return true;
  },
  toggleMarkNomineeForExecution({ rootState, commit }, playerIndex) {
    if (!Number.isInteger(playerIndex) || playerIndex < 0) return;
    const player = rootState.players.players[playerIndex];
    if (!player || player.role?.team === "traveler") return;
    const next =
      rootState.session?.markedPlayer === playerIndex ? -1 : playerIndex;
    commit("session/setMarkedPlayer", next, { root: true });
  },
  openArbitraryDeathPanel({ state, commit }) {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) return;
    commit("setArbitraryDeathPanelOpen", true);
  },
  closeArbitraryDeathPanel({ commit }) {
    commit("setArbitraryDeathPanelOpen", false);
  },
  openSweetheartPanel({ getters, commit }) {
    if (!getters.sweetheartDeathWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setSweetheartPanelOpen", true);
  },
  closeSweetheartPanel({ commit }) {
    commit("setSweetheartPanelOpen", false);
  },
  clearSweetheartSelection({ commit }) {
    commit("setSweetheartSelection", -1);
  },
  confirmSweetheartDrunk({ state, rootState, getters, commit, dispatch }) {
    const info = getters.sweetheartDeathWindowInfo;
    if (!info.active || info.handled || info.pendingTargetIndex < 0) return;
    const players = rootState.players.players;
    const targetIndex = info.pendingTargetIndex;
    const target = players[targetIndex];
    if (!target) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const sweetheartRole = rootState.roles.get("sweetheart");
    const reminderName = sweetheartRole?.reminders?.[0] || "醉酒";
    const definition = getRoleBehavior("sweetheart").reminders?.[0] || {
      lifecycle: "continuous",
      effect: "drunk",
    };
    const reminderKey = `sweetheart-drunk-${info.sweetheartKey}`;
    const targetKey = getPlayerKey(target, targetIndex);
    const targetLabel = formatPlayerLabel(target, targetIndex);

    commit("setApplyingTransaction", true);
    commit(
      "players/setManagedReminder",
      {
        playerIndex: targetIndex,
        reminder: {
          role: "sweetheart",
          imageAlt: "sweetheart",
          name: reminderName,
          storytellerKey: reminderKey,
          storytellerNight: state.night,
          ...definition,
        },
      },
      { root: true },
    );
    commit("markDeathHandled", {
      playerKey: info.sweetheartKey,
      roleId: "sweetheart",
    });
    commit("setSweetheartHandledRecord", {
      playerKey: info.sweetheartKey,
      record: {
        phaseKey: getPhaseInstanceKey(state),
        mode: "drunk",
        targetPlayerKey: targetKey,
        targetPlayerIndex: targetIndex,
        reminderKey,
      },
    });
    commit("setSweetheartSelection", -1);
    commit("addEvent", {
      type: "status",
      text: `心上人死亡裁定：${targetLabel} 变为醉酒`,
      details: {
        sweetheartIndex: info.sweetheartIndex,
        targetIndex,
      },
    });
    commit("setSweetheartPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmSweetheartDrunk",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "sweetheart-death",
        label: `心上人醉酒：${targetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  confirmSweetheartNoDrunk({ state, rootState, getters, commit, dispatch }) {
    const info = getters.sweetheartDeathWindowInfo;
    if (!info.active || info.handled) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    commit("markDeathHandled", {
      playerKey: info.sweetheartKey,
      roleId: "sweetheart",
    });
    commit("setSweetheartHandledRecord", {
      playerKey: info.sweetheartKey,
      record: {
        phaseKey: getPhaseInstanceKey(state),
        mode: "skipped",
        targetPlayerKey: "",
        targetPlayerIndex: -1,
        reminderKey: "",
      },
    });
    commit("setSweetheartSelection", -1);
    commit("addEvent", {
      type: "status",
      text: "心上人死亡裁定：本局不触发醉酒",
      details: { sweetheartIndex: info.sweetheartIndex },
    });
    commit("setSweetheartPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmSweetheartNoDrunk",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "sweetheart-death",
        label: "心上人死亡：不触发醉酒",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  undoSweetheartHandling({ state, rootState, getters, commit, dispatch }) {
    const info = getters.sweetheartDeathWindowInfo;
    if (!info.active || !info.handled) return;

    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "sweetheart-death") {
      dispatch("undoLastAction");
      commit("setSweetheartPanelOpen", true);
      return;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    if (info.record?.mode === "drunk" && info.record?.reminderKey) {
      clearStorytellerReminder(commit, { key: info.record.reminderKey });
    }
    commit("clearDeathHandled", info.sweetheartKey);
    commit("clearSweetheartHandledRecord", info.sweetheartKey);
    commit("setSweetheartSelection", -1);
    commit("addEvent", {
      type: "status",
      text: "撤销心上人死亡裁定",
      details: { sweetheartIndex: info.sweetheartIndex },
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoSweetheartHandling",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "sweetheart-death-undo",
        label: "撤销心上人死亡裁定",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  openMadnessPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.madnessWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setMadnessPanelOpen", true);
  },
  closeMadnessPanel({ commit }) {
    commit("setMadnessPanelOpen", false);
  },
  selectMadnessCandidate({ commit }, key) {
    commit("setMadnessSelectionKey", key || "");
  },
  confirmMadnessExecution({ state, getters, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getters.madnessWindowInfo;
    if (!info.active || !info.selectedKey) return false;
    const candidate = info.candidates.find(
      (item) => item.key === info.selectedKey,
    );
    if (!candidate) return false;
    return dispatch("executeDayTarget", {
      targetIndex: candidate.playerIndex,
      source: candidate.source,
      sourceLabel: candidate.sourceLabel,
      closeMadnessPanel: true,
    });
  },
  clearArbitraryDeathSelection({ commit }) {
    commit("setArbitraryDeathSelection", []);
  },
  confirmArbitraryNoDeath({ state, rootState, commit }) {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) return;
    if (
      (state.arbitraryDeathPanelKilledKeys || []).length > 0 ||
      state.arbitraryDeathNoDeathConfirmed
    ) {
      commit("setArbitraryDeathPanelOpen", false);
      return;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setArbitraryDeathSelection", []);
    commit("setArbitraryDeathNoDeathConfirmed", true);
    commit("addEvent", {
      type: "status",
      text: "生死无常裁定：本夜不额外判死",
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "arbitrary-death",
        label: "生死无常裁定：本夜不额外判死",
        before: beforeUndo,
      }),
    );
    commit("setArbitraryDeathPanelOpen", false);
  },
  confirmArbitraryDeathPanel({ state, rootState, commit, dispatch }) {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) return;
    const players = rootState.players.players;
    const targetIndexes = (state.arbitraryDeathSelection || []).filter(
      (idx) => {
        const target = players[idx];
        return Boolean(target && !target.isDead);
      },
    );
    if (!targetIndexes.length) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const deadNames = [];

    commit("setApplyingTransaction", true);
    targetIndexes.forEach((targetIndex) => {
      const target = rootState.players.players[targetIndex];
      if (!target || target.isDead) return;
      deadNames.push(formatPlayerLabel(target, targetIndex));
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
      commit(
        "addArbitraryDeathPanelKilledKey",
        getPlayerKey(target, targetIndex),
      );
    });
    commit("setArbitraryDeathSelection", []);
    commit("setArbitraryDeathNoDeathConfirmed", false);
    if (deadNames.length) {
      commit("addEvent", {
        type: "death",
        text: `生死无常裁定：${deadNames.join("、")}死亡`,
        details: { playerIndexes: targetIndexes },
      });
    }
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmArbitraryDeathPanel",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    if (state.pendingEvilTwinTask) {
      commit("setArbitraryDeathPanelOpen", false);
    }
    if (deadNames.length) {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "arbitrary-death",
          label: `生死无常裁定：${deadNames.join("、")}死亡`,
          before: beforeUndo,
        }),
      );
    }
    commit("setApplyingTransaction", false);
  },
  undoArbitraryDeathPlayer({ state, rootState, commit, dispatch }, playerKey) {
    if (!playerKey) return;
    const players = rootState.players.players;
    const playerIndex = findPlayerIndexByKey(players, playerKey);
    const target = playerIndex >= 0 ? players[playerIndex] : null;
    if (!target || !target.isDead) {
      commit("removeArbitraryDeathPanelKilledKey", playerKey);
      return;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    commit("setApplyingTransaction", true);
    commit("removeArbitraryDeathPanelKilledKey", playerKey);
    commit(
      "players/update",
      { player: target, property: "isDead", value: false },
      { root: true },
    );
    commit("addEvent", {
      type: "status",
      text: `生死无常裁定撤销：${formatPlayerLabel(
        target,
        playerIndex,
      )}恢复存活`,
      details: { playerIndex, playerKey },
    });
    dispatch("reconcileGameState", {
      mutationType: "players/update",
      mutationPayload: { player: target, property: "isDead", value: false },
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "arbitrary-death",
        label: `撤销生死无常死亡：${formatPlayerLabel(target, playerIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  undoAllArbitraryDeaths({ state, rootState, commit, dispatch }) {
    const killedKeys = [...(state.arbitraryDeathPanelKilledKeys || [])];
    if (!killedKeys.length) return;
    const players = rootState.players.players;
    const targets = [];
    killedKeys.forEach((playerKey) => {
      const playerIndex = findPlayerIndexByKey(players, playerKey);
      const target = playerIndex >= 0 ? players[playerIndex] : null;
      if (target && target.isDead) {
        targets.push({ playerKey, playerIndex, target });
      }
    });
    if (!targets.length) {
      commit("clearArbitraryDeathPanelKilledKeys");
      commit("setArbitraryDeathSelection", []);
      return;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const revivedNames = [];
    const revivedIndexes = [];

    commit("setApplyingTransaction", true);
    commit("clearArbitraryDeathPanelKilledKeys");
    commit("setArbitraryDeathSelection", []);
    targets.forEach(({ playerIndex, target }) => {
      revivedNames.push(formatPlayerLabel(target, playerIndex));
      revivedIndexes.push(playerIndex);
      commit(
        "players/update",
        { player: target, property: "isDead", value: false },
        { root: true },
      );
      commit(
        "clearDeathHandled",
        target?.storytellerId || target?.id || String(playerIndex),
      );
    });
    commit("addEvent", {
      type: "status",
      text: `生死无常裁定撤销：${revivedNames.join("、")}恢复存活`,
      details: { playerIndexes: revivedIndexes, playerKeys: killedKeys },
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoAllArbitraryDeaths",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "arbitrary-death",
        label: `撤销生死无常死亡：${revivedNames.join("、")}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  selectPlayer({ state, rootState, getters, commit, dispatch }, playerIndex) {
    if (state.phase === "setup" && state.tbIntroDraft) {
      return dispatch("toggleTbIntroDraftPlayer", playerIndex);
    }
    if (state.phase === "setup" && state.selectingRedHerring) {
      return dispatch("configureRedHerringPlayer", playerIndex);
    }
    if (state.pendingEvilTwinTask) {
      if (state.pendingEvilTwinTask.stage === "reconfigure") {
        return dispatch("configureEvilTwinPlayer", playerIndex);
      }
      return;
    }
    if (getters.isArbitraryDeathPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      const selected = [...(state.arbitraryDeathSelection || [])];
      const existing = selected.indexOf(playerIndex);
      if (existing >= 0) selected.splice(existing, 1);
      else selected.push(playerIndex);
      commit("setArbitraryDeathSelection", selected);
      return;
    }
    if (getters.isSweetheartPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setSweetheartSelection",
        state.sweetheartSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isMadnessPanelActive) {
      return;
    }
    const step = getters.activeActionStep;
    if (!step || !getters.canSelectPlayer(playerIndex)) return;
    const action = step.action;
    if (
      state.selection.stepId !== step.id &&
      action.selectionMode === "tbIntro"
    ) {
      const prefilledSelection = getters.currentSelection;
      if (prefilledSelection.stepId === step.id) {
        commit("setSelectionPlayers", {
          stepId: step.id,
          playerIndexes: [...prefilledSelection.playerIndexes],
        });
        if (prefilledSelection.characterId) {
          commit("setSelectionCharacter", {
            stepId: step.id,
            characterId: prefilledSelection.characterId,
          });
        }
        if (prefilledSelection.librarianZeroOutsiders) {
          commit("setSelectionLibrarianZeroOutsiders", {
            stepId: step.id,
            enabled: true,
          });
        }
      }
    }
    const selected =
      state.selection.stepId === step.id
        ? [...state.selection.playerIndexes]
        : [];
    const existing = selected.indexOf(playerIndex);
    if (action.multiSelect) {
      if (existing >= 0) selected.splice(existing, 1);
      else selected.push(playerIndex);
      commit("setSelectionPlayers", {
        stepId: step.id,
        playerIndexes: selected,
      });
      return;
    }
    const previousSelected =
      state.selection.stepId === step.id
        ? [...state.selection.playerIndexes]
        : [];
    if (action.selectionMode === "sage") {
      const sageSelected = [...getters.currentSelection.playerIndexes];
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (lockedKiller >= 0) {
        if (playerIndex === lockedKiller) return;
        const decoyIndex = sageSelected.find((idx) => idx !== lockedKiller);
        const nextSelected =
          decoyIndex === playerIndex
            ? [lockedKiller]
            : [lockedKiller, playerIndex];
        commit("setSelectionPlayers", {
          stepId: step.id,
          playerIndexes: nextSelected,
        });
        return;
      }
      const sageExisting = sageSelected.indexOf(playerIndex);
      if (sageExisting >= 0) sageSelected.splice(sageExisting, 1);
      else if (sageSelected.length < action.players)
        sageSelected.push(playerIndex);
      else return;
      commit("setSelectionPlayers", {
        stepId: step.id,
        playerIndexes: sageSelected,
      });
      return;
    }
    if (action.selectionMode === "vigormortis") {
      const needsPoison = needsVigormortisPoisonSelection(
        state,
        step,
        rootState.players.players,
        rootState.roles,
        getters.currentSelection,
      );
      if (selected.length > 0 && selected[0] === playerIndex) {
        selected.splice(0, selected.length);
      } else if (needsPoison) {
        if (selected[1] === playerIndex) {
          selected.splice(1, 1);
        } else {
          selected.splice(1, selected.length - 1, playerIndex);
        }
      } else {
        selected.splice(0, selected.length, playerIndex);
      }
    } else {
      const maxPlayers = action.players;
      if (existing >= 0) selected.splice(existing, 1);
      else if (selected.length < maxPlayers) selected.push(playerIndex);
      else if (maxPlayers === 1) selected.splice(0, 1, playerIndex);
      else return;
    }

    commit("setSelectionPlayers", { stepId: step.id, playerIndexes: selected });

    if (action.selectionMode === "imp") {
      if (!selected.length) {
        commit("setSelectionImpDecision", { stepId: step.id, decision: "" });
        commit("setSelectionImpSecondaryIndex", {
          stepId: step.id,
          playerIndex: -1,
        });
      } else {
        const targetIndex = selected[0];
        const target = rootState.players.players[targetIndex];
        if (isImpSelfTarget(step, targetIndex)) {
          const candidates = getImpStarpassCandidates(
            rootState.players.players,
            step.sourcePlayerIndex ?? step.actorIndexes?.[0],
            rootState.roles,
          );
          commit("setSelectionImpDecision", {
            stepId: step.id,
            decision: "starpass",
          });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: candidates[0] ?? -1,
          });
        } else if (isImpTargetActiveMayor(target, rootState.roles)) {
          commit("setSelectionImpDecision", {
            stepId: step.id,
            decision: "bounce",
          });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: -1,
          });
        } else {
          commit("setSelectionImpDecision", { stepId: step.id, decision: "" });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: -1,
          });
        }
      }
    }

    if (
      step.roleId === "dreamer" &&
      Array.isArray(action.characterSlots) &&
      action.characterSlots.length
    ) {
      const hadPreviousTarget = previousSelected.length > 0;
      const currentSlots =
        state.selection.stepId === step.id
          ? { ...(state.selection.characterSlots || {}) }
          : {};
      if (!selected.length) {
        commit("setSelectionCharacterSlots", {
          stepId: step.id,
          characterSlots: {},
        });
      } else {
        const targetRole = rootState.players.players[selected[0]]?.role;
        const realRoleId = targetRole?.id || "";
        const realRoleTeam = targetRole?.team || "";
        const matchedSlot = action.characterSlots.find((slot) =>
          (slot.teams || []).includes(realRoleTeam),
        );
        let nextSlots = hadPreviousTarget ? {} : { ...currentSlots };
        if (step.informationPolicy === "true") {
          if (matchedSlot && realRoleId) {
            nextSlots[matchedSlot.key] = realRoleId;
          }
        } else if (step.informationPolicy === "false" && realRoleId) {
          Object.keys(nextSlots).forEach((key) => {
            if (nextSlots[key] === realRoleId) {
              delete nextSlots[key];
            }
          });
        }
        commit("setSelectionCharacterSlots", {
          stepId: step.id,
          characterSlots: nextSlots,
        });
      }
    }
  },
  setWidowKnowsPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players || [];
    const target = players[playerIndex];
    if (!target) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const widowRole = rootState.roles.get("widow");
    const reminderName = widowRole?.remindersGlobal?.[0] || "被知晓";
    commit("setApplyingTransaction", true);
    clearRoleReminder(commit, { role: "widow", name: reminderName });
    commit(
      "players/setManagedReminder",
      {
        playerIndex,
        reminder: {
          role: "widow",
          imageAlt: "widow",
          name: reminderName,
          lifecycle: "event",
          effect: "widowKnows",
          storytellerKey: `widow-knows-${getPlayerKey(target, playerIndex)}`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "night",
      text: `寡妇知情：已通知 ${formatPlayerLabel(
        target,
        playerIndex,
      )} 寡妇在场`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "widow-knows",
        label: `寡妇知情：${formatPlayerLabel(target, playerIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  toggleGoblinClaim({ state, rootState, commit }, goblinIndex) {
    const players = rootState.players.players || [];
    const goblin = players[goblinIndex];
    if (!goblin || goblin.role?.id !== "goblin") return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const goblinRole = rootState.roles.get("goblin");
    const reminderName = goblinRole?.reminders?.[0] || "已公开声明";
    const alreadyClaimed = hasGoblinClaimed(goblin, rootState.roles);
    commit("setApplyingTransaction", true);
    clearRoleReminder(commit, { role: "goblin", name: reminderName });
    if (!alreadyClaimed) {
      commit(
        "players/setManagedReminder",
        {
          playerIndex: goblinIndex,
          reminder: {
            role: "goblin",
            imageAlt: "goblin",
            name: reminderName,
            lifecycle: "duration",
            effect: "goblinClaimed",
            expires: "nextDusk",
            storytellerNight: state.night,
            storytellerKey: `goblin-claimed-${getPlayerKey(
              goblin,
              goblinIndex,
            )}`,
          },
        },
        { root: true },
      );
      commit("addEvent", {
        type: "day",
        text: `哥布林（${formatPlayerLabel(
          goblin,
          goblinIndex,
        )}）被提名后公开宣称自己是哥布林`,
      });
    } else {
      commit("addEvent", {
        type: "status",
        text: `已取消哥布林（${formatPlayerLabel(
          goblin,
          goblinIndex,
        )}）的宣称标记`,
      });
    }
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "goblin-claim",
        label: alreadyClaimed ? "取消哥布林宣称" : "标记哥布林已宣称",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  useFishermanAbility({ state, rootState, commit }, fishermanIndex) {
    const players = rootState.players.players || [];
    const player = players[fishermanIndex];
    if (!player) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const role = rootState.roles.get("fisherman");
    const usedReminderName = role?.reminders?.[0] || "失去能力";
    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: fishermanIndex,
      playerKey: getPlayerKey(player, fishermanIndex),
      roleId: "fisherman",
      night: state.night,
      scope: "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: fishermanIndex,
        reminder: {
          role: "fisherman",
          imageAlt: "fisherman",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${fishermanIndex}-fisherman`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "day",
      text: `渔夫（${formatPlayerLabel(
        player,
        fishermanIndex,
      )}）使用了每局一次的建议能力`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "fisherman",
        label: `渔夫使用能力：${formatPlayerLabel(player, fishermanIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  useArtistAbility({ state, rootState, commit }, artistIndex) {
    const players = rootState.players.players || [];
    const player = players[artistIndex];
    if (!player) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const role = rootState.roles.get("artist");
    const usedReminderName = role?.reminders?.[0] || "失去能力";
    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: artistIndex,
      playerKey: getPlayerKey(player, artistIndex),
      roleId: "artist",
      night: state.night,
      scope: "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: artistIndex,
        reminder: {
          role: "artist",
          imageAlt: "artist",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${artistIndex}-artist`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "day",
      text: `艺术家（${formatPlayerLabel(
        player,
        artistIndex,
      )}）使用了每局一次的是非提问能力`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "artist",
        label: `艺术家使用能力：${formatPlayerLabel(player, artistIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  recordAmnesiacGuess(
    { state, rootState, commit },
    { playerIndex, ratingLabel },
  ) {
    const players = rootState.players.players || [];
    const player = players[playerIndex];
    if (!player || !ratingLabel) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    commit("addEvent", {
      type: "day",
      text: `失忆者（${formatPlayerLabel(
        player,
        playerIndex,
      )}）猜测能力：${ratingLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "amnesiac-guess",
        label: `失忆者猜测：${ratingLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  updateAmnesiacNote({ commit }, note) {
    commit("setAmnesiacNote", note);
  },
};

export default { namespaced: true, state, getters, mutations, actions };
