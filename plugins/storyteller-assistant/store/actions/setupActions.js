import { canChooseMarionetteRole } from "@/bluffs";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  hasFalseGoodRole,
  isPlayerSoberAndHealthy,
} from "../../engine/rules";
import {
  TB_INTRO_META,
  buildTbIntroReminders,
} from "../../engine/roles/tbInfo";
import {
  getEvilTwinPlayerIndex,
  getRedHerringPlayerIndex,
} from "../../engine/grimoire";
import { findGrandchildIndex } from "../../engine/roles/bmrTownsfolk";
import {
  findBountyEvilIndex,
  findBountyHunterSeat,
  findBountyHunterSetupSeat,
  getBountyEvilCandidateIndexes,
  getBountyKnownCandidateIndexes,
  knownIndex as findBountyKnownIndex,
} from "../../engine/roles/bountyhunter";
import {
  clearRoleReminder,
  clearRemindersByKeyPrefix,
  getPlayerKey,
} from "../helpers/reminders";
import {
  resolveTbIntroSeatRoleId,
  resolveSavedTbIntroConfig,
} from "../helpers/tbIntro";
import {
  resolveEvilTwinSourceIndex,
  getEvilTwinCandidateIndexes,
  isFirstNightEvilTwinStepPending,
} from "../helpers/evilTwin";
import {
  cloneState,
  DEMON_KILL_SHROUD_DELAY_MS,
  DEMON_KILL_ANIMATION_DURATION_MS,
  DEMON_KILL_SETTLE_MS,
  ROLE_CHANGE_FLIP_DURATION_MS,
  REVIVAL_ANIMATION_DURATION_MS,
  PITHAG_TRANSFORM_DURATION_MS,
  WITCH_CURSE_DURATION_MS,
  pendingDemonKillTimers,
  pendingFakeDeathTimers,
  pendingRevivalTimers,
  pendingRoleChangeTimers,
  pendingTokenEffectTimers,
} from "../helpers/state";
import { captureUndoSnapshot, createUndoEntry } from "../helpers/undo";
import {
  findFortuneTellerSetupSeat,
  findGrandmotherSetupSeat,
  EXCLUDED_AUTO_BLUFF_ROLE_IDS,
  getSetupAutoStatus,
  pickBluffRoles,
  hasFixableLunaticBluffOverlap,
  hasMarionetteBluffConflict,
  pickMarionetteDisguiseRole,
  pickDrunkDisguiseRole,
  pickEvilTwinIndex,
  pickGrandchildIndex,
  pickBountyEvilIndex,
  pickBountyKnownIndex,
  pickLunaticDemonRole,
  pickLunaticMinionIndexes,
  pickRedHerringIndex,
  pickTbIntroConfig,
  rollRandomRoleAssignments,
  shouldShowDemonBluffs,
} from "../helpers/autoSetup";

const FAKE_DEATH_SOLID_PAUSE_MS = 460;
const FAKE_DEATH_ENTER_DURATION_MS = 1220;
const FAKE_DEATH_DIRECT_DURATION_MS = 1320;
const FAKE_DEATH_SNAP_DURATION_MS = 560;
let demonKillAnimationSeq = 0;
let fakeDeathAnimationSeq = 0;
let revivalAnimationSeq = 0;
let tokenEffectAnimationSeq = 0;

export default {
  animateDemonKills({ rootState, commit }, payload = []) {
    const isArrayPayload = Array.isArray(payload);
    const playerIndexes = isArrayPayload
      ? payload
      : payload?.playerIndexes || [];
    const variant = isArrayPayload ? "claw" : payload?.variant || "claw";
    const delayMs = isArrayPayload
      ? 0
      : Math.max(0, Number(payload?.delayMs) || 0);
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
        stage: delayMs > 0 ? "waiting" : "slash",
        variant,
      };
      seqMap[playerKey] = demonKillAnimationSeq;
    });
    commit("setDemonKillAnimations", entries);
    if (delayMs > 0) {
      const slashTimer = setTimeout(() => {
        pendingDemonKillTimers.delete(slashTimer);
        commit("advanceDemonKillAnimations", {
          entries: seqMap,
          stage: "slash",
        });
      }, delayMs);
      pendingDemonKillTimers.add(slashTimer);
    }
    const shroudTimer = setTimeout(() => {
      pendingDemonKillTimers.delete(shroudTimer);
      commit("advanceDemonKillAnimations", {
        entries: seqMap,
        stage: "shroud",
      });
    }, delayMs + DEMON_KILL_SHROUD_DELAY_MS);
    const cleanupTimer = setTimeout(() => {
      pendingDemonKillTimers.delete(cleanupTimer);
      commit("clearDemonKillAnimations", seqMap);
    }, delayMs + DEMON_KILL_ANIMATION_DURATION_MS);
    pendingDemonKillTimers.add(shroudTimer);
    pendingDemonKillTimers.add(cleanupTimer);
  },
  animateFakeDeathTransitions(
    { rootState, commit },
    { playerIndexes = [], mode = "enter", afterDemonKill = false } = {},
  ) {
    const resolvedTargets = [...new Set(playerIndexes)]
      .map((playerIndex) => {
        const player = rootState.players.players[playerIndex];
        if (!player) return null;
        const playerKey = getPlayerKey(player, playerIndex);
        if (!playerKey) return null;
        const alignment =
          getPlayerAlignment(player, rootState.roles) === "good"
            ? "good"
            : "evil";
        return { playerKey, alignment };
      })
      .filter(Boolean);
    if (!resolvedTargets.length) return;

    const initialStage =
      mode === "true-dead"
        ? afterDemonKill
          ? "wait-slash-true"
          : "snap-true"
        : afterDemonKill
        ? "wait-slash"
        : "drop-solid";

    const entries = {};
    const seqMap = {};
    resolvedTargets.forEach(({ playerKey, alignment }) => {
      fakeDeathAnimationSeq += 1;
      entries[playerKey] = {
        seq: fakeDeathAnimationSeq,
        mode,
        stage: initialStage,
        alignment,
      };
      seqMap[playerKey] = fakeDeathAnimationSeq;
    });
    commit("setFakeDeathAnimations", entries);

    if (mode === "enter" && !afterDemonKill) {
      const revealTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(revealTimer);
        commit("advanceFakeDeathAnimations", {
          entries: seqMap,
          stage: "reveal-fake",
        });
      }, FAKE_DEATH_SOLID_PAUSE_MS);
      const cleanupTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(cleanupTimer);
        commit("clearFakeDeathAnimations", seqMap);
      }, FAKE_DEATH_ENTER_DURATION_MS);
      pendingFakeDeathTimers.add(revealTimer);
      pendingFakeDeathTimers.add(cleanupTimer);
      return;
    }

    if (mode === "enter" && afterDemonKill) {
      const directTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(directTimer);
        commit("advanceFakeDeathAnimations", {
          entries: seqMap,
          stage: "direct-fake",
        });
      }, DEMON_KILL_SHROUD_DELAY_MS);
      const cleanupTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(cleanupTimer);
        commit("clearFakeDeathAnimations", seqMap);
      }, FAKE_DEATH_DIRECT_DURATION_MS);
      pendingFakeDeathTimers.add(directTimer);
      pendingFakeDeathTimers.add(cleanupTimer);
      return;
    }

    if (mode === "true-dead" && afterDemonKill) {
      const snapTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(snapTimer);
        commit("advanceFakeDeathAnimations", {
          entries: seqMap,
          stage: "snap-true",
        });
      }, DEMON_KILL_SHROUD_DELAY_MS);
      const cleanupTimer = setTimeout(() => {
        pendingFakeDeathTimers.delete(cleanupTimer);
        commit("clearFakeDeathAnimations", seqMap);
      }, DEMON_KILL_SHROUD_DELAY_MS + FAKE_DEATH_SNAP_DURATION_MS);
      pendingFakeDeathTimers.add(snapTimer);
      pendingFakeDeathTimers.add(cleanupTimer);
      return;
    }

    const cleanupTimer = setTimeout(() => {
      pendingFakeDeathTimers.delete(cleanupTimer);
      commit("clearFakeDeathAnimations", seqMap);
    }, FAKE_DEATH_SNAP_DURATION_MS);
    pendingFakeDeathTimers.add(cleanupTimer);
  },
  animateRevivals({ rootState, commit }, payload = []) {
    const isArrayPayload = Array.isArray(payload);
    const playerIndexes = isArrayPayload
      ? payload
      : payload?.playerIndexes || [];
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
      revivalAnimationSeq += 1;
      entries[playerKey] = {
        seq: revivalAnimationSeq,
      };
      seqMap[playerKey] = revivalAnimationSeq;
    });
    commit("setRevivalAnimations", entries);
    const cleanupTimer = setTimeout(() => {
      pendingRevivalTimers.delete(cleanupTimer);
      commit("clearRevivalAnimations", seqMap);
    }, REVIVAL_ANIMATION_DURATION_MS);
    pendingRevivalTimers.add(cleanupTimer);
  },
  animateTokenEffects(
    { rootState, commit },
    { playerIndexes = [], type = "" } = {},
  ) {
    if (!type) return;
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
      tokenEffectAnimationSeq += 1;
      entries[playerKey] = {
        seq: tokenEffectAnimationSeq,
        type,
      };
      seqMap[playerKey] = tokenEffectAnimationSeq;
    });
    commit("setTokenEffectAnimations", entries);
    const durationMs =
      type === "pithag-transform"
        ? PITHAG_TRANSFORM_DURATION_MS
        : WITCH_CURSE_DURATION_MS;
    const cleanupTimer = setTimeout(() => {
      pendingTokenEffectTimers.delete(cleanupTimer);
      commit("clearTokenEffectAnimations", seqMap);
    }, durationMs);
    pendingTokenEffectTimers.add(cleanupTimer);
  },
  animateRoleChanges({ state, rootState, commit }, payload = []) {
    const isArrayPayload = Array.isArray(payload);
    const playerIndexes = isArrayPayload
      ? payload
      : payload?.playerIndexes || [];
    const playerKeys = [...new Set(playerIndexes)]
      .map((playerIndex) => {
        const player = rootState.players.players[playerIndex];
        return player?.storytellerId || player?.id || String(playerIndex);
      })
      .filter(Boolean);
    if (!playerKeys.length) return;
    const hasActiveDemonKill =
      Object.keys(state.demonKillAnimations || {}).length > 0;
    const delayMs =
      !isArrayPayload && Number.isFinite(payload?.delayMs)
        ? Math.max(0, payload.delayMs)
        : hasActiveDemonKill
        ? DEMON_KILL_SETTLE_MS
        : 0;
    const durationMs = delayMs + ROLE_CHANGE_FLIP_DURATION_MS;
    commit("startRoleChangeAnimation", { playerKeys, delayMs });
    const cleanupTimer = setTimeout(() => {
      pendingRoleChangeTimers.delete(cleanupTimer);
      commit("finishRoleChangeAnimation", playerKeys);
    }, durationMs);
    pendingRoleChangeTimers.add(cleanupTimer);
  },
  beginEvilTwinConfiguration(
    { state, rootState, commit },
    { sourcePlayerIndex = -1, reason = "setup", triggerStepId = "" } = {},
  ) {
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    if (reason === "setup" || state.phase === "setup") {
      commit("players/initializeAlignments", null, { root: true });
      commit("setSelectingRedHerring", false);
      commit("setSelectingGrandchild", false);
      commit("setSelectingBountyEvil", false);
      commit("setSelectingBountyKnown", false);
      commit("setSelectingLunaticMinions", false);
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
  toggleEvilTwinTaskTarget({ state, rootState, getters, commit }, playerIndex) {
    const task = getters.activeEvilTwinTask;
    if (!task || task.stage !== "reconfigure") return;
    if (!task.candidateIndexes.includes(playerIndex)) return;
    const target = rootState.players.players[playerIndex];
    if (!target) return;
    const isDeselect = task.pendingTargetIndex === playerIndex;
    commit("setEvilTwinTask", {
      ...state.pendingEvilTwinTask,
      pendingTargetIndex: isDeselect ? -1 : playerIndex,
      pendingTargetKey: isDeselect ? "" : getPlayerKey(target, playerIndex),
    });
  },
  configureEvilTwinPlayer({ state, rootState, commit, dispatch }, playerIndex) {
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
        pendingTargetIndex: -1,
        pendingTargetKey: "",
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
    if (beforeUndo && pending.reason === "created") {
      return dispatch("reconcileGameState", {
        mutationType: "storyteller/configureEvilTwinPlayer",
        previousPlayers: beforeUndo.players,
      });
    }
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
      pendingTargetIndex: -1,
      pendingTargetKey: "",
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
  completeEvilTwinTask({ state, rootState, getters, commit, dispatch }) {
    const task = getters.activeEvilTwinTask;
    if (!task) return;
    if (task.stage === "reconfigure" && task.candidateIndexes.length > 0) {
      if (task.pendingTargetIndex < 0) return;
      return dispatch("configureEvilTwinPlayer", task.pendingTargetIndex);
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
  configureMarionettePlayer({ dispatch, rootState }, payload) {
    if (
      rootState.players.players[payload.playerIndex]?.role?.id !== "marionette"
    )
      return;
    return dispatch("configureDrunkPlayer", payload);
  },
  configureDrunkPlayer(
    { state, rootState, commit },
    { playerIndex, disguiseRoleId },
  ) {
    const players = rootState.players.players;
    const player = players[playerIndex];
    const disguiseRole = rootState.roles.get(disguiseRoleId);
    const puppet = player?.role?.id === "marionette";
    const sage = player?.role?.id === "wudaozhe";
    const name = sage ? "悟道者" : puppet ? "提线木偶" : "酒鬼";
    if (!player || !disguiseRole) return;
    if (
      puppet
        ? !canChooseMarionetteRole(disguiseRole, players, playerIndex)
        : disguiseRole.team !== (sage ? "outsider" : "townsfolk")
    )
      return;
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
      if (sage) markWudaozhe(commit, playerIndex, player.role);
      if (puppet) {
        (rootState.players.bluffs || []).forEach((role, index) => {
          if (role?.id === disguiseRole.id)
            commit("players/setBluff", { index, role: {} }, { root: true });
        });
      }
      if (previousDisguiseId && previousDisguiseId !== disguiseRole.id) {
        if (state.setup?.tbIntroConfigs?.[playerKey]) {
          commit("removeTbIntroConfig", playerKey);
        }
        clearRemindersByKeyPrefix(commit, `tb-intro-${playerKey}-`);
        if (state.tbIntroDraft?.playerKey === playerKey) {
          commit("setTbIntroDraft", null);
        }
        if (previousDisguiseId === "fortuneteller") {
          const hasRealFt = players.some(
            (p) =>
              p.role?.id === "fortuneteller" &&
              !hasFalseGoodRole(p, rootState.roles),
          );
          if (!hasRealFt) {
            const ftRole = rootState.roles.get("fortuneteller");
            const reminderName = ftRole?.reminders?.[0] || "宿敌";
            clearRoleReminder(commit, {
              role: "fortuneteller",
              name: reminderName,
            });
            commit("setSelectingRedHerring", false);
          }
        }
        if (previousDisguiseId === "grandmother") {
          const hasRealGm = players.some(
            (p) =>
              p.role?.id === "grandmother" &&
              !hasFalseGoodRole(p, rootState.roles),
          );
          if (!hasRealGm) {
            const gmRole = rootState.roles.get("grandmother");
            const reminderName = gmRole?.reminders?.[0] || "孙子";
            clearRoleReminder(commit, {
              role: "grandmother",
              name: reminderName,
            });
            commit("setSelectingGrandchild", false);
          }
        }
        if (previousDisguiseId === "bountyhunter") {
          if (findBountyHunterSeat(players, rootState.roles) < 0) {
            const bhRole = rootState.roles.get("bountyhunter");
            const reminderName = bhRole?.reminders?.[0] || "得知";
            clearRoleReminder(commit, {
              role: "bountyhunter",
              name: reminderName,
            });
            commit("setSelectingBountyKnown", false);
          }
        }
      }
      commit("addEvent", {
        type: "setup",
        text: `${name}认知覆盖配置：${formatPlayerLabel(
          player,
          playerIndex,
        )} 认为自己是「${disguiseRole.name}」`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: puppet ? "setup-marionette" : "setup-drunk",
          label: `配置${name}认知覆盖：${disguiseRole.name}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  configureLunaticDemon(
    { state, rootState, commit },
    { playerIndex, demonRoleId },
  ) {
    const players = rootState.players.players;
    const player = players[playerIndex];
    const demonRole = rootState.roles.get(demonRoleId);
    if (!player || !demonRole || demonRole.team !== "demon") return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      commit(
        "players/setGainedRole",
        {
          playerIndex,
          role: demonRole,
        },
        { root: true },
      );
      commit("addEvent", {
        type: "setup",
        text: `疯子认知覆盖配置：${formatPlayerLabel(
          player,
          playerIndex,
        )} 认为自己是「${demonRole.name}」`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-lunatic",
          label: `配置疯子认知覆盖：${demonRole.name}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginLunaticMinionsConfiguration({ commit, getters }, mode) {
    const pickingPuppet = mode === "marionette";
    const { neighbors, limit } = getters.lunaticTeam;
    if (pickingPuppet ? !neighbors.length : !limit) return;
    commit("setTbIntroDraft", null);
    commit("setSelectingRedHerring", false);
    commit("setSelectingGrandchild", false);
    commit("setSelectingBountyEvil", false);
    commit("setSelectingBountyKnown", false);
    commit("setSelectingLunaticMinions", pickingPuppet ? mode : true);
  },
  cancelLunaticMinionsConfiguration({ commit }) {
    commit("setSelectingLunaticMinions", false);
  },
  toggleLunaticMinionPlayer({ state, rootState, getters, commit }, playerIndex) {
    const players = rootState.players.players;
    const { neighbors, puppet, limit, candidates, minions } = getters.lunaticTeam;
    const pickingPuppet = state.selectingLunaticMinions === "marionette";
    if (!(pickingPuppet ? neighbors : candidates).includes(playerIndex)) return;

    let nextPuppet = puppet;
    const next = minions.filter((i) => i !== playerIndex);
    if (pickingPuppet) {
      nextPuppet = puppet === playerIndex ? -1 : playerIndex;
      if (puppet < 0 && next.length === limit) next.shift();
    } else if (!minions.includes(playerIndex)) {
      if (next.length === limit) next.shift();
      next.push(playerIndex);
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      commit("setLunaticMarionetteIndex", nextPuppet);
      commit("setLunaticMinionIndexes", next);
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-lunatic-minions",
          label: pickingPuppet
            ? nextPuppet >= 0
              ? `疯子假提线木偶：${formatPlayerLabel(players[nextPuppet], nextPuppet)}`
              : "清除疯子假提线木偶"
            : next.length
            ? `疯子假爪牙：${next
                .map((idx) => formatPlayerLabel(players[idx], idx))
                .join("、")}`
            : "清除疯子假爪牙",
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  configureLunaticBluffs({ state, rootState, commit }, roleIds = []) {
    const validIds = (Array.isArray(roleIds) ? roleIds : [])
      .filter((id) => {
        const role = rootState.roles.get(id);
        return Boolean(
          role && (role.team === "townsfolk" || role.team === "outsider"),
        );
      })
      .slice(0, 3);
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      commit("setLunaticBluffIds", validIds);
      const names = validIds
        .map((id) => rootState.roles.get(id)?.name || id)
        .join(" / ");
      commit("addEvent", {
        type: "setup",
        text: validIds.length
          ? `疯子假伪装配置：${names}`
          : "已清除疯子假伪装配置",
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-lunatic-bluffs",
          label: validIds.length ? `疯子假伪装：${names}` : "清除疯子假伪装",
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
    commit("setSelectingGrandchild", false);
    commit("setSelectingBountyEvil", false);
    commit("setSelectingBountyKnown", false);
    commit("setSelectingLunaticMinions", false);
    commit("setTbIntroDraft", {
      playerIndex,
      playerKey,
      roleId,
      isDrunkDisguise: hasFalseGoodRole(player, rootState.roles),
      playerIndexes: resolved ? [...resolved.playerIndexes] : [],
      characterId: resolved ? resolved.characterId : "",
      drunkPlayerIndex: resolved ? (resolved.drunkPlayerIndex ?? -1) : -1,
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
    } else if (
      nextIndexes.length < (TB_INTRO_META[draft.roleId]?.targetCount || 2)
    ) {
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
    let nextDrunkPlayerIndex = draft.drunkPlayerIndex ?? -1;
    if (draft.roleId === "dianxiaoer") {
      if (!nextIndexes.includes(nextDrunkPlayerIndex)) {
        nextDrunkPlayerIndex = nextIndexes.length === 2 ? nextIndexes[0] : -1;
      }
    }
    commit("setTbIntroDraft", {
      ...draft,
      playerIndexes: nextIndexes,
      characterId: nextCharacterId,
      drunkPlayerIndex: nextDrunkPlayerIndex,
    });
  },
  setTbIntroDraftDrunkPlayer({ state, commit }, playerIndex) {
    const draft = state.tbIntroDraft;
    if (!draft || draft.roleId !== "dianxiaoer") return;
    if (!Array.isArray(draft.playerIndexes) || !draft.playerIndexes.includes(playerIndex)) {
      return;
    }
    commit("setTbIntroDraft", {
      ...draft,
      drunkPlayerIndex: playerIndex,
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
    if (
      draft.roleId === "noble"
        ? draft.playerIndexes.length !== 3
        : draft.roleId === "steward"
        ? draft.playerIndexes.length !== 1
        : draft.roleId === "dianxiaoer"
        ? draft.playerIndexes.length !== 2
        : !isZero && (draft.playerIndexes.length !== 2 || !draft.characterId)
    ) {
      return;
    }
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    const playerKey = draft.playerKey || getPlayerKey(actor, draft.playerIndex);
    const roleName = roles?.get(draft.roleId)?.name || draft.roleId;
    const actorPrefix = draft.isDrunkDisguise
      ? `${roleName}（认知覆盖）`
      : roleName;
    const drunkPlayerIndex =
      draft.roleId === "dianxiaoer"
        ? draft.playerIndexes.includes(draft.drunkPlayerIndex)
          ? draft.drunkPlayerIndex
          : draft.playerIndexes[0]
        : -1;
    const abilityActive =
      draft.roleId === "dianxiaoer"
        ? !draft.isDrunkDisguise && isPlayerSoberAndHealthy(actor, roles)
        : true;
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
          drunkPlayerIndex,
          abilityActive,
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
        drunkPlayerIndex,
        drunkPlayerKey:
          drunkPlayerIndex >= 0
            ? getPlayerKey(players[drunkPlayerIndex], drunkPlayerIndex)
            : "",
        zeroOutsiders: isZero,
      };
      commit("setTbIntroConfig", { playerKey, config });
      commit("setTbIntroDraft", null);
      const targetRoleName = roles?.get(draft.characterId)?.name || "";
      const labels = draft.playerIndexes
        .map((idx) => formatPlayerLabel(players, idx))
        .join("、");
      const guestIndex =
        draft.roleId === "dianxiaoer"
          ? draft.playerIndexes.find((idx) => idx !== drunkPlayerIndex)
          : -1;
      const eventText = isZero
        ? `准备配置 ${actorPrefix}：本局没有外来者在场（0）`
        : draft.roleId === "noble"
        ? `${actorPrefix}得知：${labels}`
        : draft.roleId === "steward"
        ? `${actorPrefix}得知善良玩家：${labels}`
        : draft.roleId === "dianxiaoer"
        ? `准备配置 ${actorPrefix}：${formatPlayerLabel(players, guestIndex)}（熟客）、${formatPlayerLabel(players, drunkPlayerIndex)}（醉酒）`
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
  clearTbIntroConfiguration({ state, rootState, commit }, payload = null) {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const targetIndex = Number.isInteger(payload?.playerIndex)
      ? payload.playerIndex
      : state.tbIntroDraft?.playerIndex ?? -1;
    const actor = targetIndex >= 0 ? players[targetIndex] : null;
    if (!actor) return;
    const playerKey =
      state.tbIntroDraft?.playerIndex === targetIndex &&
      state.tbIntroDraft?.playerKey
        ? state.tbIntroDraft.playerKey
        : getPlayerKey(actor, targetIndex);
    const roleId =
      state.tbIntroDraft?.playerIndex === targetIndex
        ? state.tbIntroDraft.roleId
        : resolveTbIntroSeatRoleId(actor);
    const isDrunk = hasFalseGoodRole(actor, roles);
    const roleName = roles?.get(roleId)?.name || roleId || "首夜信息";
    const actorPrefix = isDrunk ? `${roleName}（认知覆盖）` : roleName;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRemindersByKeyPrefix(commit, `tb-intro-${playerKey}-`);
      commit("removeTbIntroConfig", playerKey);
      if (state.tbIntroDraft?.playerKey === playerKey) {
        commit("setTbIntroDraft", null);
      }
      commit("addEvent", {
        type: "setup",
        text: `清除准备配置 ${actorPrefix}`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-tb-intro-clear",
          label: `清除${actorPrefix}信息`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginRedHerringConfiguration({ state, commit }) {
    commit("setTbIntroDraft", null);
    commit("setSelectingGrandchild", false);
    commit("setSelectingBountyEvil", false);
    commit("setSelectingBountyKnown", false);
    commit("setSelectingLunaticMinions", false);
    if (state.phase === "setup") {
      commit("players/initializeAlignments", null, { root: true });
    }
    commit("setSelectingRedHerring", true);
  },
  cancelRedHerringConfiguration({ commit }) {
    commit("setSelectingRedHerring", false);
  },
  configureRedHerringPlayer(
    { state, rootState, getters, commit },
    playerIndex,
  ) {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const sourceIndex = getters.redHerringSourceIndex;
    const source = players[sourceIndex];
    if (!source) return;
    const sourceKey = getPlayerKey(source, sourceIndex);
    const gained = source.role?.id === "bianlianshi";
    const isDrunkFt =
      source.role?.id === "drunk" || hasFalseGoodRole(source, roles);
    const target = players[playerIndex];
    if (
      !target ||
      target.role?.team === "traveler" ||
      (!isDrunkFt && getPlayerAlignment(target, roles) !== "good")
    ) {
      return;
    }
    const ftRole = roles.get("fortuneteller");
    const reminderName = ftRole?.reminders?.[0] || "宿敌";
    const currentIdx = getRedHerringPlayerIndex(players, roles, sourceKey);
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, {
        role: "fortuneteller",
        name: reminderName,
        sourceKey,
        includeLegacy: !gained,
      });
      if (isDrunkFt && currentIdx === playerIndex) {
        commit("setSelectingRedHerring", false);
        commit("addEvent", {
          type: "setup",
          text: "清除占卜师（认知覆盖）宿敌标记",
        });
        commit(
          "pushUndoEntry",
          createUndoEntry({
            kind: "setup-red-herring-clear",
            label: "清除宿敌标记",
            before: beforeUndo,
          }),
        );
        return;
      }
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
            storytellerSourceKey: sourceKey,
            storytellerKey: gained
              ? `fortuneteller-red-herring-${sourceKey}`
              : "fortuneteller-red-herring",
          },
        },
        { root: true },
      );
      commit("setSelectingRedHerring", false);
      commit("addEvent", {
        type: "setup",
        text: `${
          isDrunkFt ? "占卜师（认知覆盖）宿敌" : "占卜师宿敌"
        }：${formatPlayerLabel(target, playerIndex)}`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-red-herring",
          label: `指定宿敌：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  resolveRedHerringTaskPlayer(
    { state, rootState, getters, commit, dispatch },
    playerIndex,
  ) {
    const task = getters.activeRedHerringTask;
    if (!task) return;
    if (!task.candidateIndexes.includes(playerIndex)) return;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const target = players[playerIndex];
    if (!target) return;
    const ftRole = roles.get("fortuneteller");
    const reminderName = ftRole?.reminders?.[0] || "宿敌";
    const sourceKey = task.sourcePlayerKey;
    const beforeUndo = !state.isApplyingTransaction
      ? captureUndoSnapshot(state, rootState)
      : null;
    const beforePlayers = beforeUndo ? beforeUndo.players : [];
    const previousRoleStates = cloneState(state.roleStates);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, {
        role: "fortuneteller",
        name: reminderName,
        sourceKey,
        includeLegacy: !task.gained,
      });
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
            storytellerSourceKey: sourceKey,
            storytellerKey: task.gained
              ? `fortuneteller-red-herring-${sourceKey}`
              : "fortuneteller-red-herring",
          },
        },
        { root: true },
      );
      commit("finishRedHerringTask");
      commit("addEvent", {
        type: state.phase === "day" ? "day" : "night",
        text: `占卜师重配宿敌：${formatPlayerLabel(target, playerIndex)}`,
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/resolveRedHerringTaskPlayer",
        previousPlayers: beforePlayers,
        previousRoleStates,
      });
      if (beforeUndo) {
        commit(
          "pushUndoEntry",
          createUndoEntry({
            kind: "red-herring-reconfigure",
            label: `重配宿敌：${formatPlayerLabel(target, playerIndex)}`,
            before: beforeUndo,
          }),
        );
      }
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  completeRedHerringTask({ state, rootState, getters, commit }) {
    const task = getters.activeRedHerringTask;
    if (!task) return;
    if (task.candidateIndexes.length > 0) return;
    const beforeUndo = !state.isApplyingTransaction
      ? captureUndoSnapshot(state, rootState)
      : null;
    commit("finishRedHerringTask");
    if (beforeUndo) {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "red-herring-reconfigure",
          label: "完成占卜师宿敌重配",
          before: beforeUndo,
        }),
      );
    }
  },
  undoRedHerringTrigger({ getters, dispatch }) {
    if (!getters.activeRedHerringTask?.canUndoTrigger) return;
    dispatch("undoLastAction");
  },
  beginGrandchildConfiguration({ commit }) {
    commit("setTbIntroDraft", null);
    commit("setSelectingRedHerring", false);
    commit("setSelectingBountyEvil", false);
    commit("setSelectingBountyKnown", false);
    commit("setSelectingLunaticMinions", false);
    commit("players/initializeAlignments", null, { root: true });
    commit("setSelectingGrandchild", true);
  },
  cancelGrandchildConfiguration({ commit }) {
    commit("setSelectingGrandchild", false);
  },
  configureGrandchildPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const realGmIdx = players.findIndex(
      (p) => p.role?.id === "grandmother" && !hasFalseGoodRole(p, roles),
    );
    const drunkGmIdx =
      realGmIdx >= 0
        ? -1
        : players.findIndex(
            (p) =>
              (p.role?.id === "grandmother" && hasFalseGoodRole(p, roles)) ||
              (["drunk", "marionette"].includes(p?.role?.id) &&
                p.gainedRole?.id === "grandmother"),
          );
    const gmIndex = realGmIdx >= 0 ? realGmIdx : drunkGmIdx;
    if (gmIndex < 0) return;
    const isDrunkGm = realGmIdx < 0 && drunkGmIdx >= 0;
    const gmPlayer = players[gmIndex];
    const target = players[playerIndex];
    if (
      !target ||
      playerIndex === gmIndex ||
      target.role?.team === "traveler" ||
      (!isDrunkGm && getPlayerAlignment(target, roles) !== "good")
    ) {
      return;
    }
    const gmRole = roles.get("grandmother");
    const reminderName = gmRole?.reminders?.[0] || "孙子";
    const sourceKey = getPlayerKey(gmPlayer, gmIndex);
    const currentIdx = findGrandchildIndex(players, roles, sourceKey);
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, {
        role: "grandmother",
        name: reminderName,
        sourceKey,
      });
      if (isDrunkGm && currentIdx === playerIndex) {
        commit("setSelectingGrandchild", false);
        commit("addEvent", {
          type: "setup",
          text: "清除祖母（认知覆盖）孙子标记",
        });
        commit(
          "pushUndoEntry",
          createUndoEntry({
            kind: "setup-grandchild-clear",
            label: "清除孙子标记",
            before: beforeUndo,
          }),
        );
        return;
      }
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "grandmother",
            imageAlt: "grandmother",
            name: reminderName,
            lifecycle: "continuous",
            effect: "grandchild",
            sourceBound: false,
            storytellerSourceKey: sourceKey,
            storytellerKey: `grandmother-grandchild-${sourceKey}`,
          },
        },
        { root: true },
      );
      commit("setSelectingGrandchild", false);
      commit("addEvent", {
        type: "setup",
        text: `${
          isDrunkGm ? "祖母（认知覆盖）孙子" : "祖母孙子"
        }：${formatPlayerLabel(target, playerIndex)}（${
          target.role?.name || "未知角色"
        }）`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-grandchild",
          label: `指定孙子：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginBountyEvilConfiguration({ commit }) {
    commit("setTbIntroDraft", null);
    commit("setSelectingRedHerring", false);
    commit("setSelectingGrandchild", false);
    commit("setSelectingBountyKnown", false);
    commit("setSelectingLunaticMinions", false);
    commit("players/initializeAlignments", null, { root: true });
    commit("setSelectingBountyEvil", true);
  },
  cancelBountyEvilConfiguration({ commit }) {
    commit("setSelectingBountyEvil", false);
  },
  configureBountyEvilPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const fabled = rootState.players.fabled || [];
    const candidates = getBountyEvilCandidateIndexes({
      players,
      roles,
      fabled,
    });
    if (!candidates.includes(playerIndex)) return;
    const target = players[playerIndex];
    const bountyRole = roles.get("bountyhunter");
    const reminderName = bountyRole?.reminders?.[1] || "邪恶";
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, {
        role: "bountyhunter",
        name: reminderName,
      });
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "bountyhunter",
            imageAlt: "bountyhunter",
            name: reminderName,
            lifecycle: "identity",
            effect: "bountyEvil",
            storytellerNight: state.night,
            storytellerKey: "bountyhunter-1",
          },
        },
        { root: true },
      );
      commit("setSelectingBountyEvil", false);
      commit("addEvent", {
        type: "setup",
        text: `赏金猎人邪恶镇民：${formatPlayerLabel(target, playerIndex)}（${
          target.role?.name || "未知角色"
        }）`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-bounty-evil",
          label: `指定邪恶镇民：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  beginBountyKnownConfiguration({ commit }) {
    commit("setTbIntroDraft", null);
    commit("setSelectingRedHerring", false);
    commit("setSelectingGrandchild", false);
    commit("setSelectingBountyEvil", false);
    commit("setSelectingLunaticMinions", false);
    commit("players/initializeAlignments", null, { root: true });
    commit("setSelectingBountyKnown", true);
  },
  cancelBountyKnownConfiguration({ commit }) {
    commit("setSelectingBountyKnown", false);
  },
  configureBountyKnownPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const { seatIndex, isDrunkDisguise } = findBountyHunterSetupSeat(
      players,
      roles,
    );
    if (seatIndex < 0) return;
    const candidates = getBountyKnownCandidateIndexes({ players, roles });
    if (!candidates.includes(playerIndex)) return;
    const target = players[playerIndex];
    const bountyRole = roles.get("bountyhunter");
    const reminderName = bountyRole?.reminders?.[0] || "得知";
    const currentIdx = findBountyKnownIndex(players, roles);
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      clearRoleReminder(commit, {
        role: "bountyhunter",
        name: reminderName,
      });
      if (isDrunkDisguise && currentIdx === playerIndex) {
        commit("setSelectingBountyKnown", false);
        commit("addEvent", {
          type: "setup",
          text: "清除赏金猎人（认知覆盖）得知标记",
        });
        commit(
          "pushUndoEntry",
          createUndoEntry({
            kind: "setup-bounty-known-clear",
            label: "清除赏金猎人得知标记",
            before: beforeUndo,
          }),
        );
        return;
      }
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "bountyhunter",
            imageAlt: "bountyhunter",
            name: reminderName,
            lifecycle: "continuous",
            effect: "bountyKnown",
            storytellerNight: state.night,
            storytellerKey: "bountyhunter-0",
          },
        },
        { root: true },
      );
      commit("setSelectingBountyKnown", false);
      commit("addEvent", {
        type: "setup",
        text: `${
          isDrunkDisguise ? "赏金猎人（认知覆盖）得知" : "赏金猎人得知"
        }：${formatPlayerLabel(target, playerIndex)}（${
          target.role?.name || "未知角色"
        }）`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-bounty-known",
          label: `指定得知邪恶：${formatPlayerLabel(target, playerIndex)}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  autoConfigureSetup({ state, rootState, getters, commit, dispatch }, options = {}) {
    const random =
      typeof options?.random === "function" ? options.random : Math.random;
    const status = getSetupAutoStatus({ state, getters, rootState });
    if (!status.canAutoSetup) return false;

    const isReroll =
      typeof options?.reroll === "boolean"
        ? options.reroll
        : status.isFullyConfigured;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const wasApplying = state.isApplyingTransaction;
    commit("setApplyingTransaction", true);
    try {
      commit("setTbIntroDraft", null);
      commit("setSelectingRedHerring", false);
      commit("setSelectingGrandchild", false);
      commit("setSelectingBountyEvil", false);
      commit("setSelectingBountyKnown", false);
      commit("setSelectingLunaticMinions", false);
      if (state.pendingEvilTwinTask) {
        commit("finishEvilTwinTask");
      }

      const roles = rootState.roles;
      const edition = rootState.edition;
      const fabled = rootState.players.fabled || [];
      let players = rootState.players.players || [];

      const hasUnassignedRole = players.some((p) => !p?.role?.id);
      const shouldRollRoles =
        isReroll || hasUnassignedRole || Boolean(options.demonId);

      if (shouldRollRoles) {
        commit("setEvilTwinPlayer", -1);
        commit("clearTbIntroConfigs");
        commit("setLunaticMarionetteIndex", -1);
        commit("setLunaticMinionIndexes", []);
        commit("setLunaticBluffIds", []);
        commit("players/setBluff", undefined, { root: true });
        commit("players/resetGameState", null, { root: true });

        const assignments = rollRandomRoleAssignments({
          players,
          roles,
          fabled,
          random,
          demonId: options.demonId,
        });
        if (!assignments.length) return false;
        commit(
          "setLilMonstaInPlay",
          roles.has("lilmonsta") &&
            !assignments.some((a) => roles.get(a.roleId)?.team === "demon") &&
            !assignments.some((a) => a.roleId === "atheist"),
        );
        const resolvedAssignments = assignments
          .map(({ playerIndex, roleId }) => ({
            playerIndex,
            role: roles.get(roleId),
          }))
          .filter(({ role }) => Boolean(role));
        commit(
          "players/bulkChangeRoles",
          {
            assignments: resolvedAssignments,
            preserveAlignment: false,
            roles,
            shouldKeepReminder: () => false,
          },
          { root: true },
        );
        for (const { playerIndex, disguise } of assignments)
          if (disguise)
            commit(
              "players/setGainedRole",
              { playerIndex, role: roles.get(disguise) },
              { root: true },
            );
      }

      commit("players/initializeAlignments", null, { root: true });
      players = rootState.players.players || [];

      // 1. Perceived good roles
      players.forEach((player, playerIndex) => {
        if (
          ["drunk", "marionette", "wudaozhe"].includes(player?.role?.id) &&
          !player.gainedRole?.id
        ) {
          const pick =
            player.role.id === "marionette"
              ? pickMarionetteDisguiseRole
              : pickDrunkDisguiseRole;
          const sage = player.role.id === "wudaozhe";
          const disguiseRole = pick({
            team: sage ? "outsider" : "townsfolk",
            bluffs: rootState.players.bluffs,
            players,
            roles,
            random,
          });
          if (disguiseRole) {
            if (sage) markWudaozhe(commit, playerIndex, player.role);
            commit(
              "players/setGainedRole",
              { playerIndex, role: disguiseRole },
              { root: true },
            );
          }
        }
      });

      // 2. Lunatic demon disguise
      players.forEach((player, playerIndex) => {
        if (
          getPlayerRealRoleId(player, rootState.roles) === "lunatic" &&
          player.gainedRole?.team !== "demon"
        ) {
          const demonRole = pickLunaticDemonRole({ players, roles, random });
          if (demonRole) {
            commit(
              "players/setGainedRole",
              { playerIndex, role: demonRole },
              { root: true },
            );
          }
        }
      });

      // 3. Demon bluffs
      players = rootState.players.players || [];
      const showBluffs =
        !state.lilMonstaInPlay && shouldShowDemonBluffs(players, edition);
      if (state.lilMonstaInPlay)
        commit("players/setBluff", undefined, { root: true });
      if (showBluffs) {
        const existingBluffs = (rootState.players.bluffs || []).filter(
          (role) => role && role.id,
        );
        if (
          existingBluffs.length < 3 ||
          hasMarionetteBluffConflict(players, existingBluffs, roles)
        ) {
          const nextBluffs = pickBluffRoles({
            players,
            roles,
            existingBluffs,
            excludedRoleIds: EXCLUDED_AUTO_BLUFF_ROLE_IDS,
            count: 3,
            random,
          });
          commit("players/setBluff", undefined, { root: true });
          nextBluffs.forEach((role, index) => {
            commit("players/setBluff", { index, role }, { root: true });
          });
        }
      }

      // 3.5 Bounty Hunter Evil Townsfolk (convert before alignment-dependent setup)
      if (findBountyHunterSeat(players, roles) >= 0) {
        const currentEvilIdx = findBountyEvilIndex(players, roles);
        if (currentEvilIdx < 0) {
          const evilIdx = pickBountyEvilIndex({
            players,
            roles,
            fabled,
            random,
          });
          if (evilIdx >= 0) {
            const bountyRole = roles.get("bountyhunter");
            const reminderName = bountyRole?.reminders?.[1] || "邪恶";
            clearRoleReminder(commit, {
              role: "bountyhunter",
              name: reminderName,
            });
            commit(
              "players/setManagedReminder",
              {
                playerIndex: evilIdx,
                reminder: {
                  role: "bountyhunter",
                  imageAlt: "bountyhunter",
                  name: reminderName,
                  lifecycle: "identity",
                  effect: "bountyEvil",
                  storytellerNight: state.night,
                  storytellerKey: "bountyhunter-1",
                },
              },
              { root: true },
            );
          }
        }
      }

      // 4. Evil Twin
      const evilTwinSourceIdx = resolveEvilTwinSourceIndex(players);
      if (evilTwinSourceIdx >= 0) {
        const candidates = getEvilTwinCandidateIndexes(
          players,
          evilTwinSourceIdx,
          "setup",
        );
        const currentTwinIdx = getEvilTwinPlayerIndex(players);
        if (candidates.length > 0 && !candidates.includes(currentTwinIdx)) {
          const twinIdx = pickEvilTwinIndex({
            players,
            sourceIndex: evilTwinSourceIdx,
            random,
          });
          const source = players[evilTwinSourceIdx];
          const etRole = roles.get("eviltwin") || source?.role;
          if (twinIdx >= 0 && etRole?.reminders?.[0]) {
            clearRoleReminder(commit, {
              role: "eviltwin",
              name: etRole.reminders[0],
            });
            commit(
              "players/setManagedReminder",
              {
                playerIndex: twinIdx,
                reminder: {
                  role: "eviltwin",
                  imageAlt: "eviltwin",
                  name: etRole.reminders[0],
                  storytellerKey: `evil-twin-${
                    source.storytellerId || evilTwinSourceIdx
                  }`,
                },
              },
              { root: true },
            );
            commit("setEvilTwinPlayer", twinIdx);
          }
        }
      }

      // 5. TB Intro roles (real + perceived)
      players.forEach((player, playerIndex) => {
        const roleId = resolveTbIntroSeatRoleId(player);
        if (!roleId) return;
        const playerKey = getPlayerKey(player, playerIndex);
        const saved = state.setup?.tbIntroConfigs?.[playerKey];
        const resolved = resolveSavedTbIntroConfig(saved, {
          players,
          actorIndex: playerIndex,
          roleId,
        });
        if (resolved?.valid) return;

        const isDrunkDisguise = hasFalseGoodRole(player, roles);
        const picked = pickTbIntroConfig({
          roleId,
          actorIndex: playerIndex,
          isDrunkDisguise,
          players,
          roles,
          random,
        });
        if (!picked) return;

        clearRemindersByKeyPrefix(commit, `tb-intro-${playerKey}-`);
        if (!picked.zeroOutsiders) {
          const drunkPlayerIndex =
            roleId === "dianxiaoer"
              ? picked.drunkPlayerIndex ?? picked.playerIndexes[1]
              : -1;
          const abilityActive =
            roleId === "dianxiaoer"
              ? !isDrunkDisguise && isPlayerSoberAndHealthy(player, roles)
              : true;
          const reminders = buildTbIntroReminders({
            roleId,
            players,
            roles,
            characterId: picked.characterId,
            selectedPlayerIndexes: picked.playerIndexes,
            keyPrefix: `tb-intro-${playerKey}-${roleId}`,
            drunkPlayerIndex,
            abilityActive,
          });
          reminders.forEach(({ playerIndex: targetIdx, reminder }) => {
            commit(
              "players/setManagedReminder",
              { playerIndex: targetIdx, reminder },
              { root: true },
            );
          });
        }
        const drunkIdx =
          roleId === "dianxiaoer"
            ? picked.drunkPlayerIndex ?? picked.playerIndexes[1]
            : -1;
        commit("setTbIntroConfig", {
          playerKey,
          config: {
            roleId,
            playerIndexes: picked.zeroOutsiders
              ? []
              : [...picked.playerIndexes],
            playerKeys: picked.zeroOutsiders
              ? []
              : picked.playerIndexes.map((idx) =>
                  getPlayerKey(players[idx], idx),
                ),
            characterId: picked.zeroOutsiders ? "" : picked.characterId,
            drunkPlayerIndex: drunkIdx,
            drunkPlayerKey:
              drunkIdx >= 0 ? getPlayerKey(players[drunkIdx], drunkIdx) : "",
            zeroOutsiders: Boolean(picked.zeroOutsiders),
          },
        });
      });

      // 6. Fortune Teller Red Herring (real + perceived)
      const ftInfo = findFortuneTellerSetupSeat(players, roles);
      if (ftInfo.seatIndex >= 0) {
        const currentRhIdx = getRedHerringPlayerIndex(players, roles);
        const validRh =
          currentRhIdx >= 0 &&
          currentRhIdx < players.length &&
          players[currentRhIdx]?.role?.team !== "traveler" &&
          (ftInfo.isDrunkDisguise ||
            getPlayerAlignment(players[currentRhIdx], roles) === "good");
        if (!validRh) {
          const rhIdx = pickRedHerringIndex({
            players,
            roles,
            isDrunkDisguise: ftInfo.isDrunkDisguise,
            random,
          });
          if (rhIdx >= 0) {
            const ftSource = players[ftInfo.seatIndex];
            const sourceKey = getPlayerKey(ftSource, ftInfo.seatIndex);
            const ftRole = roles.get("fortuneteller");
            const reminderName = ftRole?.reminders?.[0] || "宿敌";
            clearRoleReminder(commit, {
              role: "fortuneteller",
              name: reminderName,
              sourceKey,
              includeLegacy: true,
            });
            commit(
              "players/setManagedReminder",
              {
                playerIndex: rhIdx,
                reminder: {
                  role: "fortuneteller",
                  imageAlt: "fortuneteller",
                  name: reminderName,
                  lifecycle: "identity",
                  effect: "redHerring",
                  storytellerSourceKey: sourceKey,
                  storytellerKey: "fortuneteller-red-herring",
                },
              },
              { root: true },
            );
          }
        }
      }

      // 7. Grandmother Grandchild (real + perceived)
      const gmInfo = findGrandmotherSetupSeat(players, roles);
      if (gmInfo.seatIndex >= 0) {
        const currentGcIdx = findGrandchildIndex(players, roles);
        const validGc =
          currentGcIdx >= 0 &&
          currentGcIdx < players.length &&
          currentGcIdx !== gmInfo.seatIndex &&
          players[currentGcIdx]?.role?.team !== "traveler" &&
          (gmInfo.isDrunkDisguise ||
            getPlayerAlignment(players[currentGcIdx], roles) === "good");
        if (!validGc) {
          const gcIdx = pickGrandchildIndex({
            players,
            roles,
            gmIndex: gmInfo.seatIndex,
            isDrunkDisguise: gmInfo.isDrunkDisguise,
            random,
          });
          if (gcIdx >= 0) {
            const gmSource = players[gmInfo.seatIndex];
            const sourceKey = getPlayerKey(gmSource, gmInfo.seatIndex);
            const gmRole = roles.get("grandmother");
            const reminderName = gmRole?.reminders?.[0] || "孙子";
            clearRoleReminder(commit, {
              role: "grandmother",
              name: reminderName,
              sourceKey,
            });
            commit(
              "players/setManagedReminder",
              {
                playerIndex: gcIdx,
                reminder: {
                  role: "grandmother",
                  imageAlt: "grandmother",
                  name: reminderName,
                  lifecycle: "continuous",
                  effect: "grandchild",
                  sourceBound: false,
                  storytellerSourceKey: sourceKey,
                  storytellerKey: `grandmother-grandchild-${sourceKey}`,
                },
              },
              { root: true },
            );
          }
        }
      }

      // 7.5 Bounty Hunter Known Evil (includes converted evil townsfolk)
      const bhSetupInfo = findBountyHunterSetupSeat(players, roles);
      if (bhSetupInfo.seatIndex >= 0) {
        const currentKnownIdx = findBountyKnownIndex(players, roles);
        const knownCandidates = getBountyKnownCandidateIndexes({
          players,
          roles,
        });
        if (
          knownCandidates.length > 0 &&
          !knownCandidates.includes(currentKnownIdx)
        ) {
          const knownIdx = pickBountyKnownIndex({
            players,
            roles,
            random,
          });
          if (knownIdx >= 0) {
            const bountyRole = roles.get("bountyhunter");
            const reminderName = bountyRole?.reminders?.[0] || "得知";
            clearRoleReminder(commit, {
              role: "bountyhunter",
              name: reminderName,
            });
            commit(
              "players/setManagedReminder",
              {
                playerIndex: knownIdx,
                reminder: {
                  role: "bountyhunter",
                  imageAlt: "bountyhunter",
                  name: reminderName,
                  lifecycle: "continuous",
                  effect: "bountyKnown",
                  storytellerNight: state.night,
                  storytellerKey: "bountyhunter-0",
                },
              },
              { root: true },
            );
          }
        }
      }

      // 8. Lunatic fake minions & fake bluffs
      const lunaticIdx = players.findIndex(
        (p) => getPlayerRealRoleId(p, rootState.roles) === "lunatic",
      );
      if (lunaticIdx >= 0 && showBluffs) {
        const { minions, candidates, limit } = getters.lunaticTeam;
        if (minions.length < limit) {
          const nextMinions = pickLunaticMinionIndexes({
            players,
            roles,
            lunaticIndex: lunaticIdx,
            eligible: candidates,
            expected: limit,
            existingIndexes: minions,
            random,
          });
          commit("setLunaticMinionIndexes", nextMinions);
        }

        const demonBluffIds = new Set(
          (rootState.players.bluffs || [])
            .map((role) => role?.id)
            .filter(Boolean),
        );
        const currentLunaticBluffs = (state.setup?.lunaticBluffIds || [])
          .map((id) => roles.get(id))
          .filter(
            (role) =>
              role && (role.team === "townsfolk" || role.team === "outsider"),
          );
        if (
          currentLunaticBluffs.length < 3 ||
          hasMarionetteBluffConflict(players, currentLunaticBluffs, roles) ||
          hasFixableLunaticBluffOverlap({
            players,
            roles,
            demonBluffs: rootState.players.bluffs,
            lunaticBluffs: currentLunaticBluffs,
          })
        ) {
          const nextLunaticBluffs = pickBluffRoles({
            players,
            roles,
            existingBluffs: currentLunaticBluffs,
            excludedRoleIds: EXCLUDED_AUTO_BLUFF_ROLE_IDS,
            preferredExcludedRoleIds: demonBluffIds,
            count: 3,
            allowInPlayFallback: true,
            random,
          });
          commit(
            "setLunaticBluffIds",
            nextLunaticBluffs.map((role) => role.id),
          );
        }
      }

      dispatch("syncNoDashiiPoison");

      const actionLabel = isReroll ? "重随配置" : "一键配置";
      commit("addEvent", {
        type: "setup",
        text: isReroll
          ? "已重新随机整局角色与准备配置"
          : "已自动补齐准备阶段配置",
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-auto",
          label: actionLabel,
          before: beforeUndo,
        }),
      );
      return true;
    } finally {
      commit("setApplyingTransaction", wasApplying);
    }
  },
  startGame(
    { state, rootState, commit, dispatch },
    { evilTwinPlayerIndex = -1, lilMonstaInPlay = state.lilMonstaInPlay } = {},
  ) {
    const beforeUndo = captureUndoSnapshot(state, rootState, {
      isNight: Boolean(rootState.grimoire?.isNight),
    });
    commit("setApplyingTransaction", true);
    try {
      commit("players/initializeAlignments", null, { root: true });
      const players = rootState.players.players;
      commit(
        "setLilMonstaInPlay",
        lilMonstaInPlay &&
          rootState.roles.has("lilmonsta") &&
          !players.some((p) => p.role.team === "demon"),
      );
      if (state.lilMonstaInPlay)
        commit("players/setBluff", undefined, { root: true });
      commit("start", {
        initialOutsiderCount: players.filter(
          (p) => getPlayerRealTeam(p, rootState.roles) === "outsider",
        ).length,
        roleIds: players.map((player) =>
          getPlayerRealRoleId(player, rootState.roles),
        ),
        alignments: players.map((player) =>
          getPlayerAlignment(player, rootState.roles),
        ),
      });
      players.forEach((player, i) => {
        if (player.role.id === "wudaozhe") markWudaozhe(commit, i, player.role);
      });
      dispatch("initializeGameEffects");
      const hasEvilTwin = players.some(
        (player) => player.role?.id === "eviltwin",
      );
      const preStartSnapshot = cloneState(beforeUndo);
      if (
        hasEvilTwin &&
        evilTwinPlayerIndex >= 0 &&
        players[evilTwinPlayerIndex]
      ) {
        const twin = players[evilTwinPlayerIndex];
        preStartSnapshot.storyteller.setup.evilTwinPlayerIndex =
          evilTwinPlayerIndex;
        commit("setEvilTwinPlayer", evilTwinPlayerIndex);
        commit("addEvent", {
          type: "setup",
          text: `镜像双子的对立双子：${formatPlayerLabel(
            twin,
            evilTwinPlayerIndex,
          )}（${twin.role?.name || ""}）`,
        });
      }
      commit("setPreStartSnapshot", preStartSnapshot);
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
};

function markWudaozhe(commit, playerIndex, role) {
  commit(
    "players/setManagedReminder",
    {
      playerIndex,
      reminder: {
        role: role.id,
        imageAlt: role.id,
        name: role.remindersGlobal[0],
        storytellerKey: "wudaozhe-identity",
        lifecycle: "identity",
        effect: "wudaozhe",
      },
    },
    { root: true },
  );
}
