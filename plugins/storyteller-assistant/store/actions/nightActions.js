import { getRoleBehavior } from "../../engine/roles";
import {
  getEvilTwinPlayerIndex,
  getPlayerSourceRoleId,
} from "../../engine/grimoire";
import {
  evaluateVictory,
  formatPlayerLabel,
  getPlayerAlignment,
  hydratePlayerSnapshot,
  isRoleAbilityActive,
  isPlayerAbilityActive,
  isSourceBoundReminder,
  snapshotPlayers,
} from "../../engine/rules";
import { getNoDashiiPoisonTargets } from "../../engine/roles/nodashii";
import { getPhilosopherDrunkTargets } from "../../engine/roles/philosopher";
import {
  getImpStarpassCandidates,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../../engine/roles/imp";
import { findScarletWomanTakeoverTarget } from "../../engine/roles/scarletwoman";
import { checkMayorPeacefulDayWin } from "../../engine/roles/tbDay";
import { evaluateLeviathanDayEnd } from "../../engine/roles/leviathan";
import {
  SUSPENDED_EFFECTS_KEY,
  keepDemonKillReminder,
  clearRoleReminder,
  clearRemindersByKeyPrefix,
  getPlayerKey,
  resolveExecutionPlayerIndex,
  applyLeviathanNightDayReminder,
  clearStorytellerReminder,
  clearInactiveContinuousReminders,
  normalizeReminderMetadata,
  expireRoleReminders,
} from "../helpers/reminders";
import { syncEvilTwinTask } from "../helpers/evilTwin";
import {
  getSageLockedKillerIndex,
  isArbitraryDemonKillStep,
  needsVigormortisPoisonSelection,
} from "../helpers/nightSteps";
import { cloneState } from "../helpers/state";
import {
  snapshotStepState,
  captureUndoSnapshot,
  createUndoEntry,
} from "../helpers/undo";

export default {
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
    if (getters.isMadnessPanelActive || getters.isArtistPanelActive) {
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
};
