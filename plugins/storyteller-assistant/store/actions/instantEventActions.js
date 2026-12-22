import { getRoleBehavior } from "../../engine/roles";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  snapshotPlayers,
} from "../../engine/rules";
import {
  getPlayerKey,
  findPlayerIndexByKey,
  clearStorytellerReminder,
  markDayDeathReminders,
} from "../helpers/reminders";
import { cloneState, getPhaseInstanceKey } from "../helpers/state";
import { captureUndoSnapshot, createUndoEntry } from "../helpers/undo";

export default {
  setBianlianshiPendingRole(
    { state, rootState, getters, commit },
    { playerIndex, roleId = "" },
  ) {
    const info = getters.bianlianshiWindowInfo;
    const actor = info.actors.find((item) => item.playerIndex === playerIndex);
    if (!info.available || !actor) return false;
    const choice = actor.availableRoles.find((role) => role.id === roleId);
    if (roleId !== "" && (!choice || choice.used)) return false;
    const before = captureUndoSnapshot(state, rootState);
    const label = `变脸师（${actor.playerName}）${
      choice ? "预选" + choice.name : "取消预选"
    }`;
    commit("patchRoleState", {
      playerKey: actor.playerKey,
      patch: { bianlianshiPendingRoleId: roleId },
    });
    commit("addEvent", { type: "day", text: label });
    commit(
      "pushUndoEntry",
      createUndoEntry({ kind: "bianlianshi", label, before }),
    );
    return true;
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
  openKlutzPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.klutzDeathWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setKlutzPanelOpen", true);
  },
  closeKlutzPanel({ commit }) {
    commit("setKlutzPanelOpen", false);
  },
  clearKlutzSelection({ commit }) {
    commit("setKlutzSelection", -1);
  },
  confirmKlutzSelection({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day") return;
    const info = getters.klutzDeathWindowInfo;
    if (!info.active || info.handled || info.pendingTargetIndex < 0) return;
    const players = rootState.players.players;
    const actor = players[info.klutzIndex];
    const targetIndex = info.pendingTargetIndex;
    const target = players[targetIndex];
    if (!actor || !target || target.isDead) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const abilityWorks = isPlayerSoberAndHealthy(actor, rootState.roles);
    const targetAlignment = getPlayerAlignment(target);
    const triggeredLoss = Boolean(abilityWorks && targetAlignment === "evil");
    const targetKey = getPlayerKey(target, targetIndex);
    const targetLabel = formatPlayerLabel(target, targetIndex);

    commit("setApplyingTransaction", true);
    if (triggeredLoss) {
      const actorAlignment = getPlayerAlignment(actor);
      commit("addSpecialWinCandidate", {
        roleId: "klutz",
        team: actorAlignment === "good" ? "evil" : "good",
        condition: "selectedEvilPlayer",
        reason: "呆瓜死亡后选择了邪恶玩家，其所属阵营落败",
      });
    }
    commit("markDeathHandled", {
      playerKey: info.klutzKey,
      roleId: "klutz",
    });
    commit("setKlutzHandledRecord", {
      playerKey: info.klutzKey,
      record: {
        phaseKey: getPhaseInstanceKey(state),
        mode: "selected",
        targetPlayerKey: targetKey,
        targetPlayerIndex: targetIndex,
        targetAlignment,
        triggeredLoss,
      },
    });
    commit("setKlutzSelection", -1);
    commit("addEvent", {
      type: "day",
      text: triggeredLoss
        ? `呆瓜公开选择：${targetLabel}（邪恶），呆瓜所属阵营落败`
        : `呆瓜公开选择：${targetLabel}，未触发落败`,
      details: {
        klutzIndex: info.klutzIndex,
        targetIndex,
        triggeredLoss,
      },
    });
    commit("setKlutzPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmKlutzSelection",
      previousPlayers: beforePlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "klutz-death",
        label: `呆瓜公开选择：${targetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  confirmKlutzSkip({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day") return;
    const info = getters.klutzDeathWindowInfo;
    if (!info.active || info.handled) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    commit("markDeathHandled", {
      playerKey: info.klutzKey,
      roleId: "klutz",
    });
    commit("setKlutzHandledRecord", {
      playerKey: info.klutzKey,
      record: {
        phaseKey: getPhaseInstanceKey(state),
        mode: "skipped",
        targetPlayerKey: "",
        targetPlayerIndex: -1,
        targetAlignment: "",
        triggeredLoss: false,
      },
    });
    commit("setKlutzSelection", -1);
    commit("addEvent", {
      type: "day",
      text: "呆瓜死亡裁定：跳过公开选择",
      details: { klutzIndex: info.klutzIndex },
    });
    commit("setKlutzPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmKlutzSkip",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "klutz-death",
        label: "呆瓜死亡：跳过公开选择",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  undoKlutzHandling({ state, rootState, getters, commit, dispatch }) {
    const info = getters.klutzDeathWindowInfo;
    if (!info.active || !info.handled) return;

    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "klutz-death") {
      dispatch("undoLastAction");
      commit("setKlutzPanelOpen", true);
      return;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    commit("clearDeathHandled", info.klutzKey);
    commit("clearKlutzHandledRecord", info.klutzKey);
    commit("setKlutzSelection", -1);
    commit("addEvent", {
      type: "day",
      text: "撤销呆瓜死亡裁定",
      details: { klutzIndex: info.klutzIndex },
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoKlutzHandling",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "klutz-death-undo",
        label: "撤销呆瓜死亡裁定",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  openMadnessPanel({ state, getters, commit }) {
    if (
      !["firstNight", "otherNight", "day"].includes(state.phase) ||
      !getters.madnessWindowInfo.active
    ) {
      return;
    }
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
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return false;
    }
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
  openArtistPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.artistWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setArtistPanelOpen", true);
  },
  closeArtistPanel({ commit }) {
    commit("setArtistPanelOpen", false);
  },
  confirmArtistQuestion({ state, getters, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getters.artistWindowInfo;
    if (!info.active || info.handled || info.artistIndex < 0) return false;
    dispatch("useArtistAbility", info.artistIndex);
    commit("setArtistPanelOpen", false);
    return true;
  },
  undoArtistAbility({ state, rootState, getters, commit, dispatch }) {
    const info = getters.artistWindowInfo;
    if (!info.active || !info.handled) return;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "artist") {
      dispatch("undoLastAction");
      commit("setArtistPanelOpen", true);
      return;
    }
    const players = rootState.players.players || [];
    const artist = players[info.artistIndex];
    if (!artist) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    clearStorytellerReminder(commit, {
      key: `ability-used-${info.artistIndex}-artist`,
    });
    commit("clearRoleAbilityUsed", {
      playerIndex: info.artistIndex,
      playerKey: info.artistKey,
    });
    commit("addEvent", {
      type: "day",
      text: `撤销艺术家提问记录：${info.artistLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "artist-undo",
        label: `撤销艺术家提问：${info.artistLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  openAmnesiacPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.amnesiacWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setAmnesiacPanelOpen", true);
  },
  closeAmnesiacPanel({ commit }) {
    commit("setAmnesiacPanelOpen", false);
  },
  confirmAmnesiacGuess({ state, getters, commit, dispatch }, ratingLabel) {
    if (state.phase !== "day" || !ratingLabel) return false;
    const info = getters.amnesiacWindowInfo;
    if (!info.active || info.handled || info.amnesiacIndex < 0) return false;
    dispatch("recordAmnesiacGuess", {
      playerIndex: info.amnesiacIndex,
      ratingLabel,
    });
    commit("setAmnesiacPanelOpen", false);
    return true;
  },
  undoAmnesiacGuess({ state, rootState, getters, commit, dispatch }) {
    const info = getters.amnesiacWindowInfo;
    if (!info.active || !info.handled) return;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "amnesiac-guess") {
      dispatch("undoLastAction");
      commit("setAmnesiacPanelOpen", true);
      return;
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    commit("clearAmnesiacGuessRecord", info.amnesiacKey);
    commit("addEvent", {
      type: "day",
      text: `撤销失忆者今日猜测记录：${info.amnesiacLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "amnesiac-guess-undo",
        label: `撤销失忆者猜测：${info.amnesiacLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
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
  openDamselPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.damselGuessWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setDamselPanelOpen", true);
  },
  closeDamselPanel({ commit }) {
    commit("setDamselPanelOpen", false);
  },
  confirmDamselGuess({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getters.damselGuessWindowInfo;
    if (!info.active || info.handled) return false;
    const targetIndex = state.damselSelection;
    const players = rootState.players.players || [];
    const target = players[targetIndex];
    if (!target) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const damselRole = rootState.roles.get("damsel");
    const usedReminderName = damselRole?.reminders?.[0] || "已被猜测";
    const matched = Boolean(
      target.role?.id === "damsel" &&
        isPlayerAbilityActive(target, rootState.roles),
    );
    const damselSeatIndex =
      info.damselIndex >= 0 ? info.damselIndex : targetIndex;

    commit("setApplyingTransaction", true);
    if (damselSeatIndex >= 0 && players[damselSeatIndex]) {
      commit(
        "players/setManagedReminder",
        {
          playerIndex: damselSeatIndex,
          reminder: {
            role: "damsel",
            imageAlt: "damsel",
            name: usedReminderName,
            lifecycle: "usage",
            effect: "guessUsed",
            storytellerKey: `damsel-guess-used`,
          },
        },
        { root: true },
      );
    }
    if (matched) {
      commit("addSpecialWinCandidate", {
        roleId: "damsel",
        team: "evil",
        condition: "damselGuessed",
        reason: `爪牙公开猜中落难少女（${formatPlayerLabel(
          target,
          targetIndex,
        )}），邪恶阵营获胜`,
      });
      commit("addEvent", {
        type: "day",
        text: `爪牙公开猜中落难少女（${formatPlayerLabel(
          target,
          targetIndex,
        )}），邪恶阵营获胜`,
      });
    } else {
      commit("addEvent", {
        type: "day",
        text: `爪牙公开猜测 ${formatPlayerLabel(
          target,
          targetIndex,
        )} 为落难少女失败，本局无法再次猜测`,
      });
    }
    commit("setDamselPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmDamselGuess",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "damsel-guess",
        label: `落难少女公开猜测：${formatPlayerLabel(target, targetIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  openSlayerPanel({ getters, commit }) {
    if (!getters.slayerWindowInfo.active || getters.activeEvilTwinTask) return;
    commit("setNominationMode", false);
    commit("setSlayerPanelOpen", true);
  },
  closeSlayerPanel({ commit }) {
    commit("setSlayerPanelOpen", false);
  },
  clearSlayerSelection({ commit }) {
    commit("setSlayerSelection", -1);
  },
  confirmSlayerShot({ state, rootState, getters, commit, dispatch }) {
    const {
      slayerIndex,
      selectedIndex: targetIndex,
      evaluation,
    } = getters.slayerWindowInfo;
    if (!getters.isSlayerPanelActive || !evaluation) return false;
    const players = rootState.players.players;
    const slayer = players[slayerIndex];
    const target = players[targetIndex];
    if (!slayer || !target || target.isDead) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const playerKey = getPlayerKey(slayer, slayerIndex);
    const targetKey = getPlayerKey(target, targetIndex);
    const slayerRole = rootState.roles.get("slayer");
    const usedReminderName = slayerRole?.reminders?.[0] || "失去能力";

    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: slayerIndex,
      playerKey,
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

    commit("patchRoleState", {
      playerKey,
      patch: { slayerKillKey: evaluation.killsTarget ? targetKey : "" },
    });
    if (evaluation.killsTarget) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
      markDayDeathReminders(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
        night: state.night,
      });
      dispatch("animateDemonKills", {
        playerIndexes: [targetIndex],
        variant: "shot",
      });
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

    commit("setSlayerPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmSlayerShot",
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
    return true;
  },
  undoSlayerShot({ state, rootState, getters, commit, dispatch }) {
    const { handled, slayerIndex } = getters.slayerWindowInfo;
    if (!handled) return false;
    if (state.undoStack[state.undoStack.length - 1]?.kind === "slayer") {
      return dispatch("undoLastAction");
    }

    // Preserve intervening actions when the shot is no longer the latest entry.
    const players = rootState.players.players;
    const playerKey = getPlayerKey(players[slayerIndex], slayerIndex);
    const targetKey = state.roleStates[playerKey]?.slayerKillKey;
    const before = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    clearStorytellerReminder(commit, {
      key: "ability-used-" + slayerIndex + "-slayer",
    });
    commit("clearRoleAbilityUsed", { playerKey, playerIndex: slayerIndex });
    commit("patchRoleState", { playerKey, patch: { slayerKillKey: "" } });
    if (targetKey) {
      const target = players[findPlayerIndexByKey(players, targetKey)];
      commit("clearDemonKillAnimations", { [targetKey]: undefined });
      if (target?.isDead) {
        commit(
          "players/update",
          { player: target, property: "isDead", value: false },
          { root: true },
        );
        clearStorytellerReminder(commit, {
          key: "godfather-outsider-died-" + targetKey,
        });
      }
    }
    commit("setSlayerPanelOpen", false);
    commit("addEvent", { type: "day", text: "撤销猎手开枪" });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoSlayerShot",
      previousPlayers: before.players,
      previousRoleStates: before.storyteller.roleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({ kind: "slayer-undo", label: "撤销猎手开枪", before }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  openPsychopathPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.psychopathKillWindowInfo.active)
      return;
    commit("setNominationMode", false);
    commit("setPsychopathPanelOpen", true);
  },
  closePsychopathPanel({ commit }) {
    commit("setPsychopathPanelOpen", false);
  },
  confirmPsychopathKill({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getters.psychopathKillWindowInfo;
    if (!info.active || info.psychopathIndex < 0) return false;
    const targetIndex = state.psychopathSelection;
    const players = rootState.players.players || [];
    const psychopath = players[info.psychopathIndex];
    const target = players[targetIndex];
    if (!psychopath || !target) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const active = isPlayerAbilityActive(psychopath, rootState.roles);

    commit("setApplyingTransaction", true);
    if (active) {
      if (!target.isDead) {
        commit(
          "players/update",
          { player: target, property: "isDead", value: true },
          { root: true },
        );
        markDayDeathReminders(commit, {
          players,
          targetIndex,
          target,
          roles: rootState.roles,
          night: state.night,
        });
      }
      commit("addEvent", {
        type: "death",
        text: `精神病患者公开选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )}，该玩家死亡`,
      });
    } else {
      commit("addEvent", {
        type: "warning",
        text: `精神病患者当前醉酒或中毒，公开选择 ${formatPlayerLabel(
          target,
          targetIndex,
        )} 无效`,
      });
    }
    commit("setPsychopathPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmPsychopathKill",
      previousPlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "psychopath-kill",
        label: `精神病患者公开杀人：${formatPlayerLabel(target, targetIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
};
