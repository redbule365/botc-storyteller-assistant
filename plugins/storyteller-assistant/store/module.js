import {
  getRoleBehavior,
  isRoleAbilitySpent,
  resolveNightRole,
} from "../engine/roles";
import {
  getEvilTwinPlayerIndex,
  getPlayerSourceRoleId,
  hasRoleReminder,
} from "../engine/grimoire";
import {
  defaultAlignmentForRole,
  evaluateVictory,
  getInformationPolicy,
  getPlayerAlignment,
  getPlayerHealthStatus,
  getReminderDefinition,
  hydratePlayerSnapshot,
  hasRetainedAbility,
  isRoleAbilityActive,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  isSourceBoundReminder,
  reminderHasEffect,
  snapshotPlayers,
} from "../engine/rules";
import { getNoDashiiPoisonTargets } from "../engine/roles/nodashii";
import { getVigormortisPoisonCandidates } from "../engine/roles/vigormortis";
import {
  loadCopyOverrides,
  normalizeCopyOverrides,
  resolveRoleReminder,
  resolveSystemStepCopy,
  resolveUiCopy,
} from "../copy/storage";

const NON_NIGHT_KILLING_DEMONS = new Set(["leviathan", "riot"]);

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
      step.roleId !== "arbitrary-deaths" &&
      !step.skipDead &&
      isNightKillingDemonRole(
        roles?.get(step.roleId) || {
          id: step.roleId,
          team: step.team,
          otherNight: step.order,
        },
      ),
  );

const getScriptKillingDemonWindow = (roles) => {
  if (!roles || typeof roles.values !== "function") return null;
  const orders = Array.from(roles.values())
    .filter((role) => isNightKillingDemonRole(role))
    .map((role) => Number(role.otherNight))
    .filter((order) => Number.isFinite(order) && order > 0);
  if (!orders.length) return null;
  return {
    firstOrder: Math.min(...orders),
    lastOrder: Math.max(...orders),
  };
};

const isArbitraryDemonKillStep = (state, step, roles) =>
  Boolean(
    state.phase === "otherNight" &&
      state.arbitraryDeathsTonight &&
      step &&
      step.abilityActive &&
      isKillingDemonStep(step, roles),
  );

const formatSeatName = (players = [], index = -1) => {
  const player = players[index];
  if (!player) return index >= 0 ? `${index + 1}号` : "";
  const seat = `${index + 1}号`;
  const trimmed = (player.name || "").trim();
  if (!trimmed || trimmed === seat) return seat;
  return `${seat}·${trimmed}`;
};

const buildArbitraryDeathCheckpointStep = ({
  players = [],
  order,
  id,
  position,
  upcomingDemons = [],
  lastCompletedDemon = null,
}) => {
  const formatDemonBrief = (demonStep) => {
    const actorIndex =
      demonStep.sourcePlayerIndex ?? demonStep.actorIndexes?.[0] ?? -1;
    const seat = formatSeatName(players, actorIndex);
    return seat ? `${demonStep.roleName}（${seat}）` : demonStep.roleName;
  };
  const nextDemon = upcomingDemons[0] || null;
  const upcomingSummary = upcomingDemons.map(formatDemonBrief).join("、");
  let reminder = "";
  if (position === "beforeFirst" && nextDemon) {
    reminder = `即将唤醒：${upcomingSummary}。可点选任意存活玩家造成死亡；若此时杀死未唤醒的恶魔，该恶魔当晚不再唤醒。`;
  } else if (position === "between" && nextDemon) {
    const prevName = lastCompletedDemon?.roleName || "上一恶魔";
    reminder = `${prevName}行动已结束，即将唤醒：${upcomingSummary}。可点选任意存活玩家造成死亡；若此时杀死未唤醒的恶魔，该恶魔当晚不再唤醒。`;
  } else if (position === "afterLast") {
    reminder =
      "所有可致死恶魔行动已结束。可点选任意存活玩家补充造成死亡，或直接进入后续夜晚步骤。";
  } else {
    reminder =
      "当前场上无存活可致死恶魔。可点选任意存活玩家造成死亡，或直接跳过继续。";
  }
  return {
    id,
    order,
    roleId: "arbitrary-deaths",
    sourceRoleId: "pithag",
    roleName: "生死无常·死亡裁定",
    team: "demon",
    playerIndexes: [],
    actorIndexes: [],
    reminder,
    action: {
      players: 1,
      multiSelect: true,
      minPlayers: 0,
      aliveOnly: true,
    },
    checkpointPosition: position,
    upcomingDemons: upcomingDemons.map((demonStep) => ({
      stepId: demonStep.id,
      roleId: demonStep.roleId,
      roleName: demonStep.roleName,
      playerIndex:
        demonStep.sourcePlayerIndex ?? demonStep.actorIndexes?.[0] ?? -1,
    })),
  };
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
  abilityConfirmed: false,
  demonKillDecision: "block",
});

const initialState = () => ({
  enabled: true,
  collapsed: false,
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
  },
  selection: emptySelection(),
  manualStep: null,
  nightDeadPlayerIndexes: [],
  lastNightDeathIndexes: [],
  dayExecutions: [],
  roleStates: {},
  specialWinCandidates: [],
  stepTransactions: {},
  stepHistoryIds: [],
  nightCursorOrder: 0,
  endUndo: null,
  arbitraryDeathsTonight: false,
  arbitraryDeathRecommendation: "",
  reviewStep: null,
  isApplyingTransaction: false,
  daySignals: {
    demonVoted: false,
    minionNominated: false,
  },
  roleChangeAnimationKeys: [],
  statusChangeAnimations: {},
  pendingEvilTwinTask: null,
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

const snapshotStepState = (state) => {
  const snapshot = {};
  Object.keys(initialState()).forEach((key) => {
    if (
      [
        "collapsed",
        "stepTransactions",
        "isApplyingTransaction",
        "roleChangeAnimationKeys",
        "statusChangeAnimations",
        "copyOverrides",
      ].includes(key)
    )
      return;
    snapshot[key] = cloneState(state[key]);
  });
  return snapshot;
};

const buildNightSteps = (state, rootState) => {
  if (!["firstNight", "otherNight"].includes(state.phase)) return [];
  const orderKey = state.phase === "firstNight" ? "firstNight" : "otherNight";
  const reminderKey =
    state.phase === "firstNight" ? "firstNightReminder" : "otherNightReminder";
  const steps = [];

  if (state.phase === "firstNight" && rootState.players.players.length > 6) {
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
    if (!role[orderKey]) return;
    const sourceBehavior = getRoleBehavior(sourceRoleId);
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
    if (sourceBehavior.deathTrigger === "demonKill" && !killedByDemonTonight)
      return;
    if (sourceBehavior.deathTrigger && runtime.deathHandled) return;
    if (sourceBehavior.deathTrigger && !player.isDead) return;
    if (
      player.isDead &&
      !sourceBehavior.deathTrigger &&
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
    const effectiveBehavior = getRoleBehavior(role.id);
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
    const signalKey =
      role.id === "flowergirl"
        ? "demonVoted"
        : role.id === "towncrier"
        ? "minionNominated"
        : "";
    const signalValue = signalKey ? Boolean(state.daySignals[signalKey]) : null;
    const informationHint = signalKey
      ? informationPolicy === "false"
        ? `事实：${signalValue ? "是" : "否"}；必须回答：${
            signalValue ? "否" : "是"
          }`
        : informationPolicy === "arbitrary"
        ? `事实：${signalValue ? "是" : "否"}；回答可真可假`
        : `回答：${signalValue ? "是" : "否"}`
      : "";
    steps.push({
      id: `${state.phase}-${state.night}-${sourceRoleId}-${role.id}-${playerKey}`,
      order: role[orderKey],
      roleId: role.id,
      sourceRoleId,
      roleName: isGainedAbility
        ? `${sourceRole.name}（${role.name}能力）`
        : role.name,
      team: role.team,
      playerIndexes,
      playerNames: [player.name],
      isDead: player.isDead,
      skipDead:
        player.isDead &&
        !sourceBehavior.deathTrigger &&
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
      informationHint,
      healthStatus: getPlayerHealthStatus(player, rootState.roles),
      abilityActive:
        sourceBehavior.worksWhenDead && player.isDead
          ? isPlayerSoberAndHealthy(player, rootState.roles)
          : isPlayerAbilityActive(player, rootState.roles),
      deathTrigger: sourceBehavior.deathTrigger || "",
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

  if (state.phase === "otherNight" && state.arbitraryDeathsTonight) {
    const players = rootState.players.players;
    const window = getScriptKillingDemonWindow(rootState.roles);
    const remainingBaseSteps = steps.filter(
      (step) =>
        step.order >= state.nightCursorOrder &&
        !state.completedStepIds.includes(step.id) &&
        !state.skippedStepIds.includes(step.id),
    );
    const upcomingKillingDemons = remainingBaseSteps.filter((step) =>
      isKillingDemonStep(step, rootState.roles),
    );
    const historyEntries = state.stepHistoryIds.map((id) => ({
      id,
      step: state.stepTransactions[id]?.step || null,
    }));
    const lastHistoryEntry = historyEntries[historyEntries.length - 1] || null;
    const lastWasArbitraryCheckpoint = Boolean(
      lastHistoryEntry &&
        (lastHistoryEntry.step?.roleId === "arbitrary-deaths" ||
          lastHistoryEntry.id.includes("-arbitrary-deaths-")),
    );
    const hasCompletedArbitraryCheckpoint = historyEntries.some(
      (entry) =>
        entry.step?.roleId === "arbitrary-deaths" ||
        entry.id.includes("-arbitrary-deaths-"),
    );
    const completedKillingDemons = historyEntries
      .map((entry) => entry.step)
      .filter((step) => isKillingDemonStep(step, rootState.roles));
    const lastCompletedDemon =
      completedKillingDemons[completedKillingDemons.length - 1] || null;

    if (upcomingKillingDemons.length > 0) {
      upcomingKillingDemons.forEach((demonStep, index) => {
        const hasIntermediateStep = remainingBaseSteps.some(
          (step) =>
            step.order >= state.nightCursorOrder &&
            step.order < demonStep.order,
        );
        const skipRedundantPre =
          index === 0 && lastWasArbitraryCheckpoint && !hasIntermediateStep;
        if (!skipRedundantPre) {
          const position =
            index === 0 && !completedKillingDemons.length
              ? "beforeFirst"
              : "between";
          steps.push(
            buildArbitraryDeathCheckpointStep({
              players,
              order: demonStep.order - 0.05,
              id: `${state.phase}-${state.night}-arbitrary-deaths-before-${demonStep.id}`,
              position,
              upcomingDemons: upcomingKillingDemons.slice(index),
              lastCompletedDemon:
                index === 0
                  ? lastCompletedDemon
                  : upcomingKillingDemons[index - 1],
            }),
          );
        }
      });
      const lastUpcomingDemon =
        upcomingKillingDemons[upcomingKillingDemons.length - 1];
      steps.push(
        buildArbitraryDeathCheckpointStep({
          players,
          order: lastUpcomingDemon.order + 0.05,
          id: `${state.phase}-${state.night}-arbitrary-deaths-after-${lastUpcomingDemon.id}`,
          position: "afterLast",
          upcomingDemons: [],
          lastCompletedDemon: lastUpcomingDemon,
        }),
      );
    } else if (lastCompletedDemon && !lastWasArbitraryCheckpoint) {
      steps.push(
        buildArbitraryDeathCheckpointStep({
          players,
          order: lastCompletedDemon.order + 0.05,
          id: `${state.phase}-${state.night}-arbitrary-deaths-after-${lastCompletedDemon.id}`,
          position: "afterLast",
          upcomingDemons: [],
          lastCompletedDemon,
        }),
      );
    } else if (
      !completedKillingDemons.length &&
      !hasCompletedArbitraryCheckpoint
    ) {
      const standaloneOrder = window
        ? Math.max(window.firstOrder - 0.05, state.nightCursorOrder)
        : Math.max(state.nightCursorOrder, 16.5);
      steps.push(
        buildArbitraryDeathCheckpointStep({
          players,
          order: standaloneOrder,
          id: `${state.phase}-${state.night}-arbitrary-deaths-standalone`,
          position: "standalone",
          upcomingDemons: [],
          lastCompletedDemon: null,
        }),
      );
    }

    steps.sort((a, b) => a.order - b.order);
  }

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
  currentSelection: (state, getters) => {
    const step = getters.activeActionStep;
    return step && state.selection.stepId === step.id
      ? state.selection
      : emptySelection();
  },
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
      ["firstNight", "otherNight"].includes(state.phase) &&
        task.triggerStepId &&
        lastStepId === task.triggerStepId &&
        state.stepTransactions[task.triggerStepId],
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
  selectedTargetPlayerIndexes: (state, getters) => {
    const task = getters.activeEvilTwinTask;
    if (task) {
      return task.stage !== "reconfigure" && task.twinPlayerIndex >= 0
        ? [task.twinPlayerIndex]
        : [];
    }
    return getters.currentSelection.playerIndexes;
  },
  canSelectPlayer: (state, getters, rootState) => (playerIndex) => {
    const task = getters.activeEvilTwinTask;
    if (task) {
      if (task.stage !== "reconfigure") return false;
      return task.candidateIndexes.includes(playerIndex);
    }
    const step = getters.activeActionStep;
    const action = step && step.action;
    const player = rootState.players.players[playerIndex];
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
    if (action.selectionMode === "vigormortis") {
      const selected = getters.currentSelection.playerIndexes;
      if (!selected.length || selected[0] === playerIndex) return true;
      if (
        isArbitraryDemonKillStep(state, step, rootState.roles) &&
        getters.currentSelection.demonKillDecision !== "allow"
      ) {
        return true;
      }
      const killed = rootState.players.players[selected[0]];
      if (killed?.role?.team !== "minion") return false;
      return getVigormortisPoisonCandidates(
        rootState.players.players,
        selected[0],
      ).includes(playerIndex);
    }
    return true;
  },
  isCurrentArbitraryDemonKillStep: (state, getters, rootState) =>
    isArbitraryDemonKillStep(state, getters.currentStep, rootState.roles),
  arbitraryDeathWindowInfo: (state, getters, rootState) => {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) {
      return { active: false, remainingDemons: [], recommendation: "" };
    }
    const remainingDemons = getters.remainingNightSteps
      .filter((step) => isKillingDemonStep(step, rootState.roles))
      .map((step) => ({
        stepId: step.id,
        roleId: step.roleId,
        roleName: step.roleName,
        playerIndex: step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1,
      }));
    const hasRemainingCheckpoint = getters.remainingNightSteps.some(
      (step) => step.roleId === "arbitrary-deaths",
    );
    const currentIsWindowStep = Boolean(
      getters.currentStep &&
        (getters.currentStep.roleId === "arbitrary-deaths" ||
          isKillingDemonStep(getters.currentStep, rootState.roles)),
    );
    return {
      active: Boolean(
        currentIsWindowStep ||
          hasRemainingCheckpoint ||
          remainingDemons.length > 0,
      ),
      remainingDemons,
      recommendation: state.arbitraryDeathRecommendation || "",
    };
  },
  isActionComplete: (state, getters, rootState) => {
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action) return true;
    const selection = getters.currentSelection;
    if (action.multiSelect) {
      const minPlayers = action.minPlayers ?? 0;
      return (
        (!action.confirmBeforeUse || selection.abilityConfirmed) &&
        selection.playerIndexes.length >= minPlayers
      );
    }
    const isBlockedArbitraryDemon =
      isArbitraryDemonKillStep(state, step, rootState.roles) &&
      selection.demonKillDecision !== "allow";
    const requiredPlayers =
      action.selectionMode === "vigormortis" &&
      (isBlockedArbitraryDemon ||
        rootState.players.players[selection.playerIndexes[0]]?.role?.team !==
          "minion")
        ? 1
        : action.players || 0;
    return (
      (!action.confirmBeforeUse || selection.abilityConfirmed) &&
      selection.playerIndexes.length === requiredPlayers &&
      (!action.characters || Boolean(selection.characterId))
    );
  },
  highlightedPlayerIndexes: (state, getters) => {
    const task = getters.activeEvilTwinTask;
    if (task) {
      return task.sourcePlayerIndex >= 0 ? [task.sourcePlayerIndex] : [];
    }
    return getters.activeActionStep && !getters.activeActionStep.skipDead
      ? getters.activeActionStep.playerIndexes
      : [];
  },
  referenceHighlight: (state, getters, rootState) => {
    if (state.pendingEvilTwinTask) {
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
    const demonDead = players.some(
      (player) => player.role.team === "demon" && player.isDead,
    );
    const hasEvilTwin = players.some((player) => player.role.id === "eviltwin");
    if (demonDead) {
      return hasEvilTwin
        ? resolveUiCopy(state.copyOverrides, "potentialEndDemonDeadTwin")
        : resolveUiCopy(state.copyOverrides, "potentialEndDemonDead");
    }
    if (alive.length <= 2) {
      return resolveUiCopy(state.copyOverrides, "potentialEndTwoAlive");
    }
    return "";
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
  markedExecutionCandidate: (state, getters, rootState) => {
    const idx = rootState.session?.markedPlayer;
    if (!Number.isInteger(idx) || idx < 0) return null;
    const player = rootState.players.players[idx];
    if (!player || player.role?.team === "traveler") return null;
    return { index: idx, player };
  },
};

const mutations = {
  restore(state, saved = {}) {
    const restored = { ...saved };
    delete restored.history;
    delete restored.copyOverrides;
    delete restored.pendingEvilTwinConfiguration;
    delete state.history;
    const copyOverrides = state.copyOverrides || loadCopyOverrides();
    Object.assign(state, initialState(), restored, {
      copyOverrides,
      events: Array.isArray(saved.events) ? saved.events : [],
      setup: {
        ...initialState().setup,
        ...(saved.setup || {}),
      },
      selection: {
        ...emptySelection(),
        ...(saved.selection || {}),
      },
      manualStep: saved.manualStep || null,
      dayExecutions: Array.isArray(saved.dayExecutions)
        ? saved.dayExecutions
        : [],
      roleStates:
        saved.roleStates && typeof saved.roleStates === "object"
          ? saved.roleStates
          : {},
      pendingEvilTwinTask: normalizeEvilTwinTask(
        saved.pendingEvilTwinTask,
        saved.pendingEvilTwinConfiguration,
      ),
      roleChangeAnimationKeys: [],
      statusChangeAnimations: {},
    });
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
  recordDaySignal(state, signal) {
    if (Object.prototype.hasOwnProperty.call(state.daySignals, signal)) {
      state.daySignals = { ...state.daySignals, [signal]: true };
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
    const transactions = state.stepTransactions;
    Object.assign(state, cloneState(snapshot), {
      stepTransactions: transactions,
      reviewStep: step,
      isApplyingTransaction: false,
      roleChangeAnimationKeys: [],
      statusChangeAnimations: {},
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
  setArbitraryDeathsTonight(state, { active, recommendation = "" }) {
    state.arbitraryDeathsTonight = Boolean(active);
    state.arbitraryDeathRecommendation = recommendation;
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
    state.phase = "firstNight";
    state.day = 0;
    state.night = 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.nightDeadPlayerIndexes = [];
    state.lastNightDeathIndexes = [];
    state.dayExecutions = [];
    state.roleStates = {};
    state.daySignals = { demonVoted: false, minionNominated: false };
    state.stepTransactions = {};
    state.stepHistoryIds = [];
    state.nightCursorOrder = 0;
    state.reviewStep = null;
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
    state.dayExecutions = [];
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
  },
  beginDay(state, newDeathIndexes = []) {
    state.phase = "day";
    state.day += 1;
    state.stepIndex = 0;
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.dayExecutions = [];
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.lastNightDeathIndexes = Array.isArray(newDeathIndexes)
      ? [...newDeathIndexes]
      : [];
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathRecommendation = "";
    state.daySignals = { demonVoted: false, minionNominated: false };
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
    state.nightDeadPlayerIndexes = deadPlayerIndexes;
    state.lastNightDeathIndexes = [];
    state.dayExecutions = [];
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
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
    Object.assign(state, initialState(), { enabled, copyOverrides });
  },
};

const actions = {
  animateRoleChanges({ rootState, commit }, playerIndexes = []) {
    const playerKeys = [...new Set(playerIndexes)]
      .map((playerIndex) => {
        const player = rootState.players.players[playerIndex];
        return player?.storytellerId || player?.id || String(playerIndex);
      })
      .filter(Boolean);
    if (!playerKeys.length) return;
    commit("startRoleChangeAnimation", playerKeys);
    setTimeout(() => commit("finishRoleChangeAnimation", playerKeys), 450);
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
      text: `镜像双子的对立双子：${target.name}（${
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
    commit("setApplyingTransaction", wasApplying);
  },
  completeEvilTwinTask({ getters, commit }) {
    const task = getters.activeEvilTwinTask;
    if (!task) return;
    if (task.stage === "reconfigure" && task.candidateIndexes.length > 0) {
      return;
    }
    commit("finishEvilTwinTask");
  },
  undoEvilTwinTrigger({ getters, dispatch }) {
    if (!getters.activeEvilTwinTask?.canUndoTrigger) return;
    dispatch("undoPreviousNightStep");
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
  confirmDayExecution({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day" || state.manualStep?.kind !== "execution") return;
    const targetIndex = getters.currentSelection.playerIndexes[0];
    const players = rootState.players.players;
    const target = players[targetIndex];
    if (!target || target.role?.team === "traveler") return;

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
    };

    commit("setApplyingTransaction", true);
    commit("addDayExecution", executionEntry);
    if (!wasAlreadyDead) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
    }
    if (rootState.session.markedPlayer === targetIndex) {
      commit("session/setMarkedPlayer", -1, { root: true });
    }
    commit("addEvent", {
      type: "execution",
      text: wasAlreadyDead
        ? `${target.name} 被处决（原本已死亡）`
        : `${target.name} 被处决`,
      details: { playerIndex: targetIndex, wasAlreadyDead },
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

    commit("finishManualRole");
    commit("setApplyingTransaction", false);

    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmDayExecution",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
  },
  undoLastDayExecution({ state, rootState, commit, dispatch }) {
    if (state.phase !== "day" || !state.dayExecutions?.length) return;
    const players = rootState.players.players;
    const previousPlayers = snapshotPlayers(players);
    const last = state.dayExecutions[state.dayExecutions.length - 1];
    const targetIndex = resolveExecutionPlayerIndex(players, last);
    const target = targetIndex >= 0 ? players[targetIndex] : null;

    commit("popDayExecution");
    const stillExecutedEarlier = (state.dayExecutions || []).some(
      (entry) => resolveExecutionPlayerIndex(players, entry) === targetIndex,
    );
    if (!last.wasAlreadyDead && !stillExecutedEarlier && target) {
      commit("setApplyingTransaction", true);
      commit(
        "players/update",
        { player: target, property: "isDead", value: false },
        { root: true },
      );
      commit("clearDeathHandled", getPlayerKey(target, targetIndex));
      commit("setApplyingTransaction", false);
    }
    commit("addEvent", {
      type: "execution",
      text: `撤销处决：${target ? target.name : `${last.playerIndex + 1}号`}`,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoLastDayExecution",
      previousPlayers,
    });
  },
  completeManualRole({ state, rootState, commit, dispatch }) {
    const step = state.manualStep;
    if (!step) return;
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const actorIndex = step.actorIndexes?.[0];
    const actor = rootState.players.players[actorIndex];
    const playerKey =
      actor?.storytellerId || actor?.id || String(actorIndex ?? "");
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
  },
  beginDay({ state, rootState, commit, dispatch }) {
    const previouslyDead = new Set(state.nightDeadPlayerIndexes || []);
    const newDeathIndexes = rootState.players.players
      .map((player, index) =>
        player.isDead && !previouslyDead.has(index) ? index : -1,
      )
      .filter((index) => index >= 0);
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
    dispatch("reconcileGameState", {
      mutationType: "storyteller/beginDay",
      previousPlayers: snapshotPlayers(rootState.players.players),
    });
  },
  beginNight({ state, rootState, commit, dispatch }, deadPlayerIndexes = []) {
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
    if (!hasExecutionToday && activeVortox) {
      commit("addSpecialWinCandidate", {
        roleId: "vortox",
        team: getPlayerAlignment(activeVortox),
        condition: "noExecution",
        reason: "涡流在场，今天没有玩家被处决",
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
    if (state.phase === "ended") return true;

    if (!hasExecutionToday) {
      commit("addEvent", {
        type: "day",
        text: "今日平安日，无人被处决",
      });
    }
    commit("beginNight", payload.deadPlayerIndexes || []);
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
  initializeGameEffects({ dispatch }) {
    dispatch("syncNoDashiiPoison");
  },
  completeNightStep({ state, rootState, getters, commit, dispatch }, step) {
    if (!step) return;
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const beforeStepState = snapshotStepState(state);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    const selection = {
      ...getters.currentSelection,
      playerIndexes: [...getters.currentSelection.playerIndexes],
    };
    if (step.roleId === "arbitrary-deaths") {
      const deadNames = [];
      selection.playerIndexes.forEach((targetIndex) => {
        const target = rootState.players.players[targetIndex];
        if (target && !target.isDead) {
          deadNames.push(target.name);
          commit(
            "players/update",
            { player: target, property: "isDead", value: true },
            { root: true },
          );
        }
      });
      commit("addEvent", {
        type: deadNames.length ? "death" : "night",
        text: deadNames.length
          ? `生死无常裁定：${deadNames.join("、")}死亡`
          : "生死无常裁定：本节点未造成死亡",
        details: {
          stepId: step.id,
          playerIndexes: selection.playerIndexes,
        },
      });
    } else {
      const isArbitraryDemon = isArbitraryDemonKillStep(
        state,
        step,
        rootState.roles,
      );
      const blockedByArbitrary =
        isArbitraryDemon && selection.demonKillDecision !== "allow";
      if (step.action) {
        const selectedPlayers = selection.playerIndexes
          .map((playerIndex) => rootState.players.players[playerIndex]?.name)
          .filter(Boolean)
          .join("、");
        const character = selection.characterId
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
          selectedPlayerIndexes: selection.playerIndexes,
          demonKillDecision: selection.demonKillDecision,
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
    commit("setApplyingTransaction", false);
  },
  skipNightStep({ state, rootState, commit, dispatch }, payload) {
    const step = payload?.step || payload;
    const automatic = Boolean(payload?.automatic);
    if (!step) return;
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
    commit("setApplyingTransaction", false);
  },
  undoPreviousNightStep({ state, rootState, commit }) {
    let restored = false;
    let transaction;
    do {
      const stepId = state.stepHistoryIds[state.stepHistoryIds.length - 1];
      transaction = stepId && state.stepTransactions[stepId];
      if (!transaction?.beforeStepState || !transaction?.before)
        return restored;

      commit("setApplyingTransaction", true);
      commit(
        "players/restoreSnapshot",
        { snapshot: transaction.before, roles: rootState.roles },
        { root: true },
      );
      commit("restoreStepTransaction", {
        snapshot: transaction.beforeStepState,
        step: transaction.step,
      });
      restored = true;
    } while (transaction.result === "automatic-skipped");
    return restored;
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

    syncEvilTwinTask({ state, rootState, commit }, { previous, triggerStepId });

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
  undoGameEnd({ state, rootState, commit }) {
    if (state.phase !== "ended" || !state.endUndo?.players) return;
    const {
      players,
      phase,
      roleStates,
      specialWinCandidates,
      dayExecutions,
      markedPlayer,
    } = state.endUndo;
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
  },
  completeRoleAction(
    { state, rootState, commit, dispatch },
    {
      step,
      characterId,
      selectedPlayerIndexes = [],
      demonKillDecision = "block",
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
                ...(definition || {}),
              },
            },
            { root: true },
          );
        });
      }
    }

    if (
      step.team === "demon" &&
      selectedPlayerIndexes.length &&
      !blockedByArbitraryDeaths &&
      !effects.suppressDemonKill &&
      step.abilityActive
    ) {
      const target = rootState.players.players[selectedPlayerIndexes[0]];
      if (target) {
        commit(
          "players/update",
          { player: target, property: "isDead", value: true },
          { root: true },
        );
      }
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
    (effects.reminders || []).forEach((reminder) => {
      if (!step.abilityActive) return;
      commit("players/setManagedReminder", reminder, { root: true });
    });
    if (step.abilityActive && effects.eventText) {
      commit("addEvent", { type: "night", text: effects.eventText });
    }
    if (step.abilityActive && effects.arbitraryDeathsTonight) {
      commit("setArbitraryDeathsTonight", {
        active: true,
        recommendation: effects.arbitraryDeathRecommendation,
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
      characterId,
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
      text: `${nominator.name} 提名 ${nominee.name}`,
      details: { nomination },
    });
    if (nominator.role?.team === "minion") {
      commit("recordDaySignal", "minionNominated");
    }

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
        text: `${nominator.name}因女巫诅咒提名而死亡`,
      });
      commit(
        "players/update",
        { player: nominator, property: "isDead", value: true },
        { root: true },
      );
    }
  },
  recordVote({ state, rootState, commit }, playerIndex) {
    if (state.phase !== "day" || !rootState.session.votes[playerIndex]) return;
    if (rootState.players.players[playerIndex]?.role?.team === "demon") {
      commit("recordDaySignal", "demonVoted");
    }
  },
  selectPlayer({ state, rootState, getters, commit, dispatch }, playerIndex) {
    if (state.pendingEvilTwinTask) {
      if (state.pendingEvilTwinTask.stage === "reconfigure") {
        return dispatch("configureEvilTwinPlayer", playerIndex);
      }
      return;
    }
    const step = getters.activeActionStep;
    if (!step || !getters.canSelectPlayer(playerIndex)) return;
    const action = step.action;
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
    const maxPlayers =
      action.selectionMode === "vigormortis" &&
      isArbitraryDemonKillStep(state, step, rootState.roles) &&
      getters.currentSelection.demonKillDecision !== "allow"
        ? 1
        : action.players;
    if (existing >= 0) selected.splice(existing, 1);
    else if (selected.length < maxPlayers) selected.push(playerIndex);
    else if (maxPlayers === 1) selected.splice(0, 1, playerIndex);
    else return;

    commit("setSelectionPlayers", { stepId: step.id, playerIndexes: selected });
  },
};

export default { namespaced: true, state, getters, mutations, actions };
