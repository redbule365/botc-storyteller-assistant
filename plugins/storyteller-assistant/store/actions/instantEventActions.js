import alsaahir from "../../engine/roles/alsaahir";
import boomdandy from "../../engine/roles/boomdandy";
import pixie from "../../engine/roles/pixie";
import { makeRoleWinCandidate } from "../../engine/rules/victory";
import { getRoleBehavior } from "../../engine/roles";
import { daoshiProtects, evaluateNightKillProtection, isLleechProtected } from "../../engine/roles/bmrProtection";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  snapshotPlayers,
} from "../../engine/rules";
import {
  getPlayerKey,
  findPlayerIndexByKey,
  clearStorytellerReminder,
  markDayDeathReminders,
  applyFoolUsedReminder,
} from "../helpers/reminders";
import { cloneState, getPhaseInstanceKey } from "../helpers/state";
import { captureUndoSnapshot, createUndoEntry } from "../helpers/undo";
import {
  getActiveWindowInfo,
  isGainedAbilitySeat,
  isPhilosopherSeat,
} from "../helpers/philosopherInstant";

const PHILOSOPHER_PANEL_MUTATIONS = {
  artist: ["setArtistPanelOpen", true],
  savant: ["setDayInfoPanel", "savant"],
  fisherman: ["setFishermanPanelOpen", true],
  juggler: ["setDayInfoPanel", "juggler"],
  amnesiac: ["setAmnesiacPanelOpen", true],
  alsaahir: ["setAlsaahirPanelOpen", true],
  slayer: ["setSlayerPanelOpen", true],
  gossip: ["setGossipPanelOpen", true],
  sweetheart: ["setSweetheartPanelOpen", true],
  klutz: ["setKlutzPanelOpen", true],
  madness: ["setMadnessPanelOpen", true],
  damsel: ["setDamselPanelOpen", true],
  tinker: ["setTinkerPanelOpen", true],
  moonchild: ["setMoonchildPanelOpen", true],
};

const PHILOSOPHER_CLOSE_MUTATIONS = {
  artist: ["setArtistPanelOpen", false],
  savant: ["setDayInfoPanel", ""],
  fisherman: ["setFishermanPanelOpen", false],
  juggler: ["setDayInfoPanel", ""],
  amnesiac: ["setAmnesiacPanelOpen", false],
  alsaahir: ["setAlsaahirPanelOpen", false],
  slayer: ["setSlayerPanelOpen", false],
  gossip: ["setGossipPanelOpen", false],
  sweetheart: ["setSweetheartPanelOpen", false],
  klutz: ["setKlutzPanelOpen", false],
  madness: ["setMadnessPanelOpen", false],
  damsel: ["setDamselPanelOpen", false],
  tinker: ["setTinkerPanelOpen", false],
  moonchild: ["setMoonchildPanelOpen", false],
};

export default {
  resolveDeathEvent({ state, rootState, getters, commit, dispatch }, confirm) {
    const event = getters.pendingDeathEvent;
    if (!event) return false;
    const players = rootState.players.players;
    const roles = rootState.roles;
    const before = captureUndoSnapshot(state, rootState);
    const stage = state.boomStage;
    const actor = pixie.actor(players, roles);
    const deaths = stage && boomdandy.deaths(players, stage, state.boomSelection, !confirm);
    if (stage ? !deaths : actor < 0) return false;
    commit("setApplyingTransaction", true);
    let label;
    if (stage) {
      for (const targetIndex of deaths) {
        const target = players[targetIndex];
        commit("players/update", { player: target, property: "isDead", value: true }, { root: true });
        markDayDeathReminders(commit, { players, targetIndex, target, roles, night: state.night });
      }
      label = deaths.length
        ? "炸弹人：" + deaths.map((idx) => formatPlayerLabel(players[idx], idx)).join("、") + "死亡"
        : "炸弹人：平票";
      commit("setBoomStage", stage === "keep" ? "point" : "");
    } else {
      const role = roles.get(state.pixiePending);
      if (confirm) {
        if (role.id === "alchemist") {
          commit("patchRoleState", {
            playerKey: getPlayerKey(players[actor], actor),
            patch: { pixieAlchemistNight: state.night + 1 },
          });
        }
        commit("players/setGainedRole", { playerIndex: actor, role }, { root: true });
        commit("players/setManagedReminder", {
          playerIndex: actor,
          reminder: {
            role: "pixie", imageAlt: "pixie", name: roles.get("pixie").reminders[1],
            storytellerKey: "pixie-ability", ...pixie.reminders[1],
          },
        }, { root: true });
      }
      label = confirm ? "小精灵获得" + role.name + "能力" : "小精灵未疯狂";
      commit("setPixiePending", "");
    }
    commit("addEvent", { type: stage ? "death" : "ability", text: label });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/resolveDeathEvent",
      previousPlayers: before.players,
      previousRoleStates: before.storyteller.roleStates,
    });
    commit("pushUndoEntry", createUndoEntry({ kind: stage ? "boomdandy" : "pixie", label, before }));
    commit("setApplyingTransaction", false);
    return true;
  },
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
  openPhilosopherInstantPanel({ getters, commit }) {
    const info = getters.philosopherInstantWindowInfo;
    if (!info.active || getters.activeEvilTwinTask || getters.activeRedHerringTask) {
      return;
    }
    const entry = PHILOSOPHER_PANEL_MUTATIONS[info.eventKey];
    if (!entry) return;
    commit("setNominationMode", false);
    commit(entry[0], entry[1]);
    commit("setPhilosopherInstantMode", true);
  },
  closePhilosopherInstantPanel({ getters, commit }) {
    const info = getters.philosopherInstantWindowInfo;
    const entry = PHILOSOPHER_CLOSE_MUTATIONS[info.eventKey];
    if (entry) {
      commit(entry[0], entry[1]);
    }
    commit("setPhilosopherInstantMode", false);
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "sweetheart",
      "sweetheartDeathWindowInfo",
    );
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "sweetheart",
      "sweetheartDeathWindowInfo",
    );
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "sweetheart",
      "sweetheartDeathWindowInfo",
    );
    if (!info.active || !info.handled) return;

    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "sweetheart-death") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setSweetheartPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "klutz",
      "klutzDeathWindowInfo",
    );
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "klutz",
      "klutzDeathWindowInfo",
    );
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "klutz",
      "klutzDeathWindowInfo",
    );
    if (!info.active || !info.handled) return;

    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "klutz-death") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setKlutzPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "madness",
      "madnessWindowInfo",
    );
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
  openAlsaahirPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.alsaahirWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setAlsaahirPanelOpen", true);
  },
  closeAlsaahirPanel({ commit }) {
    commit("setAlsaahirPanelOpen", false);
  },
  confirmAlsaahirGuess(
    { state, rootState, getters, commit, dispatch },
    { demonIndex, minionIndexes = [] } = {},
  ) {
    const info = getActiveWindowInfo(
      state,
      getters,
      "alsaahir",
      "alsaahirWindowInfo",
    );
    const players = rootState.players.players;
    if (!Array.isArray(minionIndexes)) return false;
    const guesses = [demonIndex, ...minionIndexes];
    if (
      !info.active ||
      getters.activeEvilTwinTask ||
      getters.activeRedHerringTask ||
      guesses.some((i) => !Number.isInteger(i) || !players[i]) ||
      new Set(guesses).size !== guesses.length
    )
      return false;

    const before = captureUndoSnapshot(state, rootState);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const actor = players[info.index];
    const correct = alsaahir.matches(
      players,
      rootState.roles,
      demonIndex,
      minionIndexes,
    );
    const label = (i) => formatPlayerLabel(players[i], i);
    const result = !info.enabled ? "能力无效" : correct ? "猜中" : "猜错";
    const text = `戏法师（${info.label}）猜测恶魔：${label(
      demonIndex,
    )}，爪牙：${minionIndexes.map(label).join("、") || "无"} · ${result}`;
    commit("patchRoleState", {
      playerKey: getPlayerKey(actor, info.index),
      patch: { alsaahirDay: state.day },
    });
    if (correct && info.enabled) {
      commit(
        "addSpecialWinCandidate",
        makeRoleWinCandidate({
          roleId: "alsaahir",
          player: actor,
          // 戏法师即便转为邪恶，猜中时仍由善良阵营获胜。
          loses: getPlayerAlignment(actor, rootState.roles) === "evil",
          condition: "alsaahirGuessed",
          reason: "戏法师猜中所有爪牙与恶魔，善良阵营获胜",
        }),
      );
    }
    commit("addEvent", { type: "day", text });
    commit("setAlsaahirPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmAlsaahirGuess",
      previousPlayers: snapshotPlayers(players),
      previousRoleStates,
      previousSpecialWinCandidates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({ kind: "alsaahir", label: text, before }),
    );
    return true;
  },
  openDayInfoPanel({ getters, commit }, roleId) {
    if (!["juggler", "savant"].includes(roleId) || !getters[roleId + "WindowInfo"].active)
      return;
    commit("setNominationMode", false);
    commit("setDayInfoPanel", roleId);
  },
  saveDayInfo({ state, rootState, getters, commit }, payload) {
    const info = getters.activeDayInfo;
    if (!info || info.playerKey !== payload?.playerKey || info.roleId !== payload.roleId)
      return false;
    const { roleId, playerKey, history, handled } = info;
    const undo = payload.undo === true;
    if (undo !== handled) return false;
    const record = { day: state.night };
    if (!undo && roleId === "juggler") {
      const guesses = payload.guesses;
      if (!Array.isArray(guesses) || !guesses.length || guesses.length > 5) return false;
      const seen = new Set();
      record.guesses = [];
      for (const guess of guesses) {
        const index = guess?.index;
        const player = rootState.players.players[index];
        const role = rootState.roles.get(guess?.roleId);
        const pair = index + "-" + guess?.roleId;
        if (!Number.isInteger(index) || !player || !role || seen.has(pair)) return false;
        seen.add(pair);
        record.guesses.push({
          index, roleId: role.id, label: formatPlayerLabel(player, index),
          correct: getPlayerRealRoleId(player, rootState.roles) === role.id,
        });
      }
      record.count = record.guesses.filter((guess) => guess.correct).length;
    } else if (!undo) {
      const { statements, trueIndex } = payload;
      if (!Array.isArray(statements) || statements.length !== 2 ||
          !statements.every((s) => typeof s === "string" && s.trim()) ||
          ![0, 1].includes(trueIndex)) return false;
      record.statements = statements.map((s) => s.trim());
      record.trueIndex = trueIndex;
    }
    const before = captureUndoSnapshot(state, rootState);
    const label = (undo ? "撤销" : "") + (roleId === "juggler" ? "杂耍艺人猜测" : "博学者信息") + "：" + info.label;
    const restoredJugglerDraft =
      undo && roleId === "juggler" && Array.isArray(info.record?.guesses)
        ? info.record.guesses.map((g) => ({
            index: g.index,
            roleId: g.roleId,
          }))
        : null;
    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey,
      patch: {
        [roleId + "Records"]: undo
          ? history.filter((item) => item.day !== state.night)
          : [...history, record],
      },
    });
    commit("addEvent", { type: "day", text: label });
    commit("pushUndoEntry", createUndoEntry({ kind: roleId, label, before }));
    if (roleId === "juggler") {
      commit("setJugglerPickRequest", null);
      commit(
        "setJugglerDraftGuesses",
        undo ? restoredJugglerDraft || [] : [],
      );
    }
    if (!undo) commit("setDayInfoPanel", "");
    commit("setApplyingTransaction", false);
    return true;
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
    const info = getActiveWindowInfo(state, getters, "artist", "artistWindowInfo");
    if (!info.active || info.handled || info.artistIndex < 0) return false;
    dispatch("useArtistAbility", info.artistIndex);
    commit("setArtistPanelOpen", false);
    return true;
  },
  undoArtistAbility({ state, rootState, getters, commit, dispatch }) {
    const info = getActiveWindowInfo(state, getters, "artist", "artistWindowInfo");
    if (!info.active || !info.handled) return;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "artist") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setArtistPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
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
      scope: isGainedAbilitySeat(artist, "artist") ? "gained" : "base",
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "amnesiac",
      "amnesiacWindowInfo",
    );
    if (!info.active || info.handled || info.amnesiacIndex < 0) return false;
    dispatch("recordAmnesiacGuess", {
      playerIndex: info.amnesiacIndex,
      ratingLabel,
    });
    commit("setAmnesiacPanelOpen", false);
    return true;
  },
  undoAmnesiacGuess({ state, rootState, getters, commit, dispatch }) {
    const info = getActiveWindowInfo(
      state,
      getters,
      "amnesiac",
      "amnesiacWindowInfo",
    );
    if (!info.active || !info.handled) return;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "amnesiac-guess") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setAmnesiacPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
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
  confirmArbitraryNoDeath({ state, rootState, getters, commit }) {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) return;
    if (getters.arbitraryDeathWindowInfo.windowExpired) return;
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
  confirmArbitraryDeathPanel({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) return;
    if (getters.arbitraryDeathWindowInfo.windowExpired) return;
    const players = rootState.players.players;
    if (daoshiProtects(state.roleStates, state.night)) return;
    const targetIndexes = (state.arbitraryDeathSelection || []).filter(
      (idx) => {
        const target = players[idx];
        return Boolean(target && !target.isDead && !isLleechProtected(target, players, rootState.roles));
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
    const info = getActiveWindowInfo(
      state,
      getters,
      "damsel",
      "damselGuessWindowInfo",
    );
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
      targetIndex === info.damselIndex &&
        (target.role?.id === "damsel" ||
          (isPhilosopherSeat(target, rootState.roles) &&
            target.gainedRole?.id === "damsel")) &&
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
    if (
      !getters.slayerWindowInfo.active ||
      getters.activeEvilTwinTask ||
      getters.activeRedHerringTask
    )
      return;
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
    } = getActiveWindowInfo(state, getters, "slayer", "slayerWindowInfo");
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
      scope: isGainedAbilitySeat(slayer, "slayer") ? "gained" : "base",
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
    const { handled, slayerIndex } = getActiveWindowInfo(
      state,
      getters,
      "slayer",
      "slayerWindowInfo",
    );
    if (!handled) return false;
    if (state.undoStack[state.undoStack.length - 1]?.kind === "slayer") {
      return dispatch("undoLastAction");
    }

    // Preserve intervening actions when the shot is no longer the latest entry.
    const players = rootState.players.players;
    const slayer = players[slayerIndex];
    const playerKey = getPlayerKey(slayer, slayerIndex);
    const targetKey = state.roleStates[playerKey]?.slayerKillKey;
    const before = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    clearStorytellerReminder(commit, {
      key: "ability-used-" + slayerIndex + "-slayer",
    });
    commit("clearRoleAbilityUsed", {
      playerKey,
      playerIndex: slayerIndex,
      scope: isGainedAbilitySeat(slayer, "slayer") ? "gained" : "base",
    });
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
    let killedTarget = false;
    if (active) {
      if (!target.isDead) {
        killedTarget = true;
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
    if (killedTarget) {
      dispatch("animateDemonKills", {
        playerIndexes: [targetIndex],
        variant: "axe",
      });
    }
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
  openTinkerPanel({ state, getters, commit }) {
    if (
      !["firstNight", "otherNight", "day"].includes(state.phase) ||
      !getters.tinkerWindowInfo.active
    ) {
      return;
    }
    commit("setNominationMode", false);
    commit("setTinkerPanelOpen", true);
  },
  closeTinkerPanel({ commit }) {
    commit("setTinkerPanelOpen", false);
  },
  confirmTinkerDeath({ state, rootState, getters, commit, dispatch }) {
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return false;
    }
    const info = getActiveWindowInfo(
      state,
      getters,
      "tinker",
      "tinkerWindowInfo",
    );
    if (!info.active || info.handled || info.tinkerIndex < 0) return false;
    const players = rootState.players.players || [];
    const tinkerIndex = info.tinkerIndex;
    const tinker = players[tinkerIndex];
    if (
      !tinker ||
      (tinker.role?.id !== "tinker" && tinker.gainedRole?.id !== "tinker") ||
      tinker.isDead
    )
      return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const label = formatPlayerLabel(tinker, tinkerIndex);
    const isDay = state.phase === "day";

    const protection = evaluateNightKillProtection({
      night: state.phase === "otherNight" ? state.night : undefined,
      target: tinker,
      targetIndex: tinkerIndex,
      roles: rootState.roles,
      roleStates: state.roleStates,
      isDemonKill: false,
    });

    commit("setApplyingTransaction", true);
    if (!protection.dies) {
      if (protection.consumesFool) {
        applyFoolUsedReminder(commit, {
          playerIndex: tinkerIndex,
          player: tinker,
          roles: rootState.roles,
          night: state.night,
        });
      }
      commit("addEvent", {
        type: "status",
        text: `说书人尝试令修补匠（${label}）死亡，但因${protection.reason}未死亡`,
      });
      commit("setTinkerPanelOpen", false);
      dispatch("reconcileGameState", {
        mutationType: "storyteller/confirmTinkerDeath",
        previousPlayers,
        previousRoleStates,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "tinker-death",
          label: `修补匠免死：${label}`,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return true;
    }

    const tinkerRole = rootState.roles.get("tinker");
    const deadName = tinkerRole?.reminders?.[0] || "死亡";
    commit(
      "players/update",
      { player: tinker, property: "isDead", value: true },
      { root: true },
    );
    commit(
      "players/setManagedReminder",
      {
        playerIndex: tinkerIndex,
        reminder: {
          role: "tinker",
          imageAlt: "tinker",
          name: deadName,
          lifecycle: "event",
          effect: "tinkerDead",
          storytellerNight: state.night,
          storytellerKey: `tinker-dead-${getPlayerKey(tinker, tinkerIndex)}`,
        },
      },
      { root: true },
    );
    if (isDay) {
      markDayDeathReminders(commit, {
        players,
        targetIndex: tinkerIndex,
        target: tinker,
        roles: rootState.roles,
        night: state.night,
      });
    }
    commit("addEvent", {
      type: "death",
      text: `修补匠（${label}）于${isDay ? "白天" : "夜晚"}突然死亡`,
    });
    commit("setTinkerPanelOpen", false);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmTinkerDeath",
      previousPlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "tinker-death",
        label: `修补匠${isDay ? "白天" : "夜晚"}死亡：${label}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  undoTinkerDeath({ state, rootState, getters, commit, dispatch }) {
    const info = getActiveWindowInfo(
      state,
      getters,
      "tinker",
      "tinkerWindowInfo",
    );
    if (!info.active || !info.handled || info.tinkerIndex < 0) return false;

    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "tinker-death") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setTinkerPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
      return true;
    }

    const players = rootState.players.players || [];
    const tinker = players[info.tinkerIndex];
    if (!tinker || !tinker.isDead) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const tinkerKey = getPlayerKey(tinker, info.tinkerIndex);
    const label = formatPlayerLabel(tinker, info.tinkerIndex);

    commit("setApplyingTransaction", true);
    commit(
      "players/update",
      { player: tinker, property: "isDead", value: false },
      { root: true },
    );
    clearStorytellerReminder(commit, {
      key: `tinker-dead-${tinkerKey}`,
    });
    clearStorytellerReminder(commit, {
      key: `godfather-outsider-died-${tinkerKey}`,
    });
    commit("addEvent", {
      type: "status",
      text: `撤销修补匠死亡：${label}`,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoTinkerDeath",
      previousPlayers,
      previousRoleStates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "tinker-death-undo",
        label: `撤销修补匠死亡：${label}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  openMoonchildPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.moonchildWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setMoonchildPanelOpen", true);
  },
  closeMoonchildPanel({ commit }) {
    commit("setMoonchildPanelOpen", false);
  },
  clearMoonchildSelection({ commit }) {
    commit("setMoonchildSelection", -1);
  },
  confirmMoonchildChoice({ state, rootState, getters, commit }) {
    if (state.phase !== "day") return false;
    const info = getActiveWindowInfo(
      state,
      getters,
      "moonchild",
      "moonchildWindowInfo",
    );
    if (!info.active || info.handled || info.pendingTargetIndex < 0) {
      return false;
    }
    const players = rootState.players.players || [];
    const moonchild = players[info.moonchildIndex];
    const targetIndex = info.pendingTargetIndex;
    const target = players[targetIndex];
    if (!moonchild || !target || target.isDead) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const targetKey = getPlayerKey(target, targetIndex);
    const targetLabel = formatPlayerLabel(target, targetIndex);
    const isGood = getPlayerAlignment(target) === "good";

    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey: info.moonchildKey,
      patch: {
        moonchildChosen: true,
        moonchildTargetKey: targetKey,
        moonchildTargetIndex: targetIndex,
      },
    });
    commit("setMoonchildSelection", -1);
    commit("addEvent", {
      type: "day",
      text: `月之子公开选择了 ${targetLabel}（${
        isGood ? "善良：今晚结算死亡" : "邪恶：今晚无人死亡"
      }）`,
    });
    commit("setMoonchildPanelOpen", false);
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "moonchild-choice",
        label: `月之子公开选择：${targetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  undoMoonchildChoice({ state, rootState, getters, commit, dispatch }) {
    const info = getActiveWindowInfo(
      state,
      getters,
      "moonchild",
      "moonchildWindowInfo",
    );
    if (!info.active || !info.handled) return false;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "moonchild-choice") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setMoonchildPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
      return true;
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey: info.moonchildKey,
      patch: {
        moonchildChosen: false,
        moonchildTargetKey: "",
        moonchildTargetIndex: -1,
      },
    });
    commit("setMoonchildSelection", -1);
    commit("addEvent", {
      type: "day",
      text: `撤销月之子公开选择：${info.moonchildLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "moonchild-choice-undo",
        label: `撤销月之子选择：${info.moonchildLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  openFishermanPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.fishermanWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setFishermanPanelOpen", true);
  },
  closeFishermanPanel({ commit }) {
    commit("setFishermanPanelOpen", false);
  },
  confirmFishermanAdvice({ state, getters, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getActiveWindowInfo(
      state,
      getters,
      "fisherman",
      "fishermanWindowInfo",
    );
    if (!info.active || info.handled || info.fishermanIndex < 0) return false;
    dispatch("useFishermanAbility", info.fishermanIndex);
    commit("setFishermanPanelOpen", false);
    return true;
  },
  undoFishermanAbility({ state, rootState, getters, commit, dispatch }) {
    const info = getActiveWindowInfo(
      state,
      getters,
      "fisherman",
      "fishermanWindowInfo",
    );
    if (!info.active || !info.handled) return false;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "fisherman") {
      const wasPhilosopher = state.philosopherInstantMode;
      dispatch("undoLastAction");
      commit("setFishermanPanelOpen", true);
      if (wasPhilosopher) commit("setPhilosopherInstantMode", true);
      return true;
    }
    const players = rootState.players.players || [];
    const fisherman = players[info.fishermanIndex];
    if (!fisherman) return false;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    clearStorytellerReminder(commit, {
      key: `ability-used-${info.fishermanIndex}-fisherman`,
    });
    commit("clearRoleAbilityUsed", {
      playerIndex: info.fishermanIndex,
      playerKey: info.fishermanKey,
      scope: isGainedAbilitySeat(fisherman, "fisherman") ? "gained" : "base",
    });
    commit("addEvent", {
      type: "day",
      text: `撤销渔夫建议记录：${info.fishermanLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "fisherman-undo",
        label: `撤销渔夫建议：${info.fishermanLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  openGossipPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.gossipWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setGossipPanelOpen", true);
  },
  closeGossipPanel({ commit }) {
    commit("setGossipPanelOpen", false);
  },
  openGoblinPanel({ state, getters, commit }) {
    if (state.phase !== "day" || !getters.goblinWindowInfo.active) return;
    commit("setNominationMode", false);
    commit("setGoblinPanelOpen", true);
  },
  closeGoblinPanel({ commit }) {
    commit("setGoblinPanelOpen", false);
  },
  confirmGoblinClaimToggle({ state, getters, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const info = getters.goblinWindowInfo;
    if (!info.active || info.goblinIndex < 0) return false;
    dispatch("toggleGoblinClaim", info.goblinIndex);
    commit("setGoblinPanelOpen", false);
    return true;
  },
  openMezephelesPanel({ state, getters, commit }) {
    if (
      !["day", "otherNight"].includes(state.phase) ||
      !getters.mezephelesWindowInfo.active
    ) {
      return;
    }
    commit("setNominationMode", false);
    commit("setMezephelesPanelOpen", true);
  },
  closeMezephelesPanel({ commit }) {
    commit("setMezephelesPanelOpen", false);
  },
  clearMezephelesSelection({ commit }) {
    commit("setMezephelesSelection", -1);
  },
  confirmMezephelesSpoken({ state, rootState, getters, commit }) {
    if (!["day", "otherNight"].includes(state.phase)) return false;
    const info = getters.mezephelesWindowInfo;
    if (!info.active || info.handled || info.selectedIndex < 0) return false;
    const players = rootState.players.players || [];
    const targetIndex = info.selectedIndex;
    const target = players[targetIndex];
    if (!target || getPlayerAlignment(target) !== "good") return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const targetKey = getPlayerKey(target, targetIndex);
    const targetLabel = formatPlayerLabel(target, targetIndex);
    const wordText = info.secretWord ? `「${info.secretWord}」` : "秘密词";

    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey: info.mezephelesKey,
      patch: {
        mezephelesSpokenTargetKey: targetKey,
        mezephelesSpokenTargetIndex: targetIndex,
      },
    });
    commit("setMezephelesSelection", -1);
    commit("addEvent", {
      type: "day",
      text: `${targetLabel} 说出了灵言师${wordText}，今晚将变为邪恶阵营`,
    });
    commit("setMezephelesPanelOpen", false);
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "mezepheles-spoken",
        label: `灵言师秘密词：${targetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  undoMezephelesSpoken({ state, rootState, getters, commit, dispatch }) {
    const info = getters.mezephelesWindowInfo;
    if (!info.active || info.used || info.pendingTargetIndex < 0) return false;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "mezepheles-spoken") {
      dispatch("undoLastAction");
      commit("setMezephelesPanelOpen", true);
      return true;
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey: info.mezephelesKey,
      patch: {
        mezephelesSpokenTargetKey: "",
        mezephelesSpokenTargetIndex: -1,
      },
    });
    commit("setMezephelesSelection", -1);
    commit("addEvent", {
      type: "day",
      text: `撤销灵言师秘密词记录：${info.pendingTargetLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "mezepheles-spoken-undo",
        label: `撤销灵言师秘密词：${info.pendingTargetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
};
