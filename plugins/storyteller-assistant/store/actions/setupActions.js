import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerTheDrunk,
} from "../../engine/rules";
import {
  TB_INTRO_META,
  buildTbIntroReminders,
} from "../../engine/roles/tbInfo";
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
import { pendingDemonKillTimers } from "../helpers/state";
import { captureUndoSnapshot, createUndoEntry } from "../helpers/undo";

const DEMON_KILL_SHROUD_DELAY_MS = 550;
const DEMON_KILL_ANIMATION_DURATION_MS = 1000;
let demonKillAnimationSeq = 0;

export default {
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
        text: `疯子认知恶魔配置：${formatPlayerLabel(
          player,
          playerIndex,
        )} 认为自己是「${demonRole.name}」`,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "setup-lunatic",
          label: `配置疯子认知恶魔：${demonRole.name}`,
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
      ? `${roleName}（酒鬼）`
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
    const reminderName = ftRole?.reminders?.[0] || "宿敌";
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
        text: `占卜师宿敌：${formatPlayerLabel(target, playerIndex)}`,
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
};
