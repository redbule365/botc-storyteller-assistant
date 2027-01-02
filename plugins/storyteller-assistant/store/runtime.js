import {
  formatPlayerLabel,
  getPlayerHealthSnapshot,
  snapshotPlayers,
} from "../engine/rules";
import { captureUndoSnapshot, createUndoEntry } from "./module";
import {
  SHROUD_DROP_SETTLE_MS,
  DEMON_KILL_SETTLE_MS,
  ROLE_CHANGE_FLIP_DURATION_MS,
  clearPendingRoleChangeTimers,
} from "./helpers/state";

const RELEVANT_MUTATIONS = [
  "players/update",
  "players/set",
  "players/changeRole",
  "players/setGainedRole",
  "players/bulkChangeRoles",
  "players/swapRoles",
  "players/move",
  "players/setManagedReminder",
  "players/addReminderIfMissing",
  "players/filterAllReminders",
  "players/mapAllReminders",
];

const SETUP_NODASHII_MUTATIONS = new Set([
  "players/set",
  "players/changeRole",
  "players/setGainedRole",
  "players/bulkChangeRoles",
  "players/swapRoles",
  "players/swap",
  "players/move",
  "players/add",
  "players/remove",
  "players/setManagedReminder",
  "players/addReminderIfMissing",
  "players/filterAllReminders",
  "players/mapAllReminders",
  "players/update",
  "storyteller/toggle",
  "storyteller/restart",
]);

const SETUP_NODASHII_PLAYER_PROPS = new Set([
  "role",
  "isDead",
  "reminders",
  "alignment",
]);

const SILENT_STATUS_MUTATIONS = new Set([
  "players/restoreSnapshot",
  "players/restoreRoles",
  "players/resetGameState",
  "players/clear",
  "players/set",
  "storyteller/restore",
  "storyteller/restart",
  "storyteller/restoreStepTransaction",
  "storyteller/restoreUndoSnapshot",
  "storyteller/setPreStartSnapshot",
  "storyteller/toggle",
]);

const UNDOABLE_PLAYER_UPDATE_PROPERTIES = new Set([
  "isDead",
  "isVoteless",
  "role",
  "alignment",
  "reminders",
]);

const UNDOABLE_TABLETOP_MUTATIONS = new Set([
  "players/update",
  "players/changeRole",
  "players/setGainedRole",
  "players/bulkChangeRoles",
  "players/swapRoles",
  "players/setManagedReminder",
  "players/addReminderIfMissing",
  "players/filterAllReminders",
  "players/mapAllReminders",
  "players/setBluff",
  "players/setFabled",
  "players/add",
  "players/remove",
  "players/swap",
  "players/move",
  "session/setMarkedPlayer",
]);

const SNAPSHOT_SKIP_STORYTELLER_MUTATIONS = new Set([
  "storyteller/setCopyOverrides",
  "storyteller/setStatusChangeAnimations",
  "storyteller/clearStatusChangeAnimations",
  "storyteller/setDemonKillAnimations",
  "storyteller/advanceDemonKillAnimations",
  "storyteller/clearDemonKillAnimations",
  "storyteller/setFakeDeathAnimations",
  "storyteller/advanceFakeDeathAnimations",
  "storyteller/clearFakeDeathAnimations",
  "storyteller/setRevivalAnimations",
  "storyteller/clearRevivalAnimations",
  "storyteller/setTokenEffectAnimations",
  "storyteller/clearTokenEffectAnimations",
  "storyteller/startRoleChangeAnimation",
  "storyteller/finishRoleChangeAnimation",
  "storyteller/setCollapsed",
  "storyteller/setArbitraryDeathPanelOpen",
  "storyteller/setArbitraryDeathSelection",
  "storyteller/pushUndoEntry",
  "storyteller/popUndoEntry",
]);

const isUndoableTabletopMutation = (type, payload) => {
  if (!UNDOABLE_TABLETOP_MUTATIONS.has(type)) return false;
  if (type === "players/update") {
    return UNDOABLE_PLAYER_UPDATE_PROPERTIES.has(payload?.property);
  }
  return true;
};

const shouldRefreshBaselineSnapshot = (type) => {
  if (type.startsWith("players/")) return true;
  if (type === "session/setMarkedPlayer" || type === "toggleNight") return true;
  if (
    type.startsWith("storyteller/") &&
    !SNAPSHOT_SKIP_STORYTELLER_MUTATIONS.has(type)
  ) {
    return true;
  }
  return false;
};

const hasTabletopSnapshotChanged = (before, after) => {
  if (!before || !after) return false;
  if (before.markedPlayer !== after.markedPlayer) return true;
  if (JSON.stringify(before.bluffs) !== JSON.stringify(after.bluffs)) {
    return true;
  }
  if (JSON.stringify(before.fabled) !== JSON.stringify(after.fabled)) {
    return true;
  }
  return JSON.stringify(before.players) !== JSON.stringify(after.players);
};

const describeTabletopMutation = (type, payload, state) => {
  const players = state.players?.players || [];
  if (type === "players/update") {
    const idx = players.indexOf(payload?.player);
    const label = idx >= 0 ? formatPlayerLabel(players, idx) : "玩家";
    switch (payload?.property) {
      case "isDead":
        return `手动修改 ${label} 生死状态`;
      case "isVoteless":
        return `手动修改 ${label} 投票权`;
      case "role":
        return `手动修改 ${label} 角色`;
      case "alignment":
        return `手动修改 ${label} 阵营`;
      case "reminders":
        return `手动修改 ${label} 提示标记`;
      default:
        return `手动修改 ${label} 状态`;
    }
  }
  if (type === "players/changeRole" || type === "players/setGainedRole") {
    const idx = payload?.playerIndex;
    const label =
      Number.isInteger(idx) && idx >= 0
        ? formatPlayerLabel(players, idx)
        : "玩家";
    return `手动修改 ${label} 角色`;
  }
  if (type === "players/bulkChangeRoles") return "批量修改玩家角色";
  if (type === "players/swapRoles") return "交换玩家角色";
  if (
    [
      "players/setManagedReminder",
      "players/addReminderIfMissing",
      "players/filterAllReminders",
      "players/mapAllReminders",
    ].includes(type)
  ) {
    return "手动修改提示标记";
  }
  if (type === "players/setBluff") return "修改恶魔伪装";
  if (type === "players/setFabled") return "修改传奇角色";
  if (
    ["players/add", "players/remove", "players/swap", "players/move"].includes(
      type,
    )
  ) {
    return "调整玩家座位";
  }
  if (type === "session/setMarkedPlayer") return "修改待处决标记";
  return "手动修改魔典";
};

const STATUS_WATCH_MUTATIONS = new Set([
  ...RELEVANT_MUTATIONS,
  ...SILENT_STATUS_MUTATIONS,
]);

const STATUS_ANIMATION_DURATION_MS = 3100;

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

const captureHealthMap = (players = [], roles) => {
  const map = new Map();
  players.forEach((player, index) => {
    map.set(
      getPlayerKey(player, index),
      getPlayerHealthSnapshot(player, roles),
    );
  });
  return map;
};

const resolveStatusChangeAnimation = (prev, next) => {
  if (!prev || !next) return "";
  if (prev.status !== next.status) {
    if (prev.status === "both" && next.status !== "healthy") return "";
    return next.status;
  }
  const drunkAdded = next.drunkCount > prev.drunkCount;
  const poisonedAdded = next.poisonedCount > prev.poisonedCount;
  if (drunkAdded && poisonedAdded) return "both";
  if (drunkAdded) return "drunk";
  if (poisonedAdded) return "poisoned";
  return "";
};

export default (store) => {
  let previousPlayers = snapshotPlayers(store.state.players.players);
  let previousGlobalSnapshot = store.state.storyteller
    ? captureUndoSnapshot(store.state.storyteller, store.state)
    : null;
  let previousHealthMap = captureHealthMap(
    store.state.players.players,
    store.state.roles,
  );
  let reconciling = false;
  let tabletopUndoRecordedInTick = false;
  let statusCheckScheduled = false;
  let silentStatusBatch = false;
  let newlyDeadInTick = false;
  let preRoleHealthMap = null;
  let animationSeq = 0;
  const pendingStatusTimers = new Set();

  const clearPendingStatusTimers = () => {
    pendingStatusTimers.forEach((timerId) => clearTimeout(timerId));
    pendingStatusTimers.clear();
  };

  const commitStatusAnimations = (changedEntries, cleanupEntries) => {
    if (!store.state.storyteller?.enabled) return;
    store.commit("storyteller/setStatusChangeAnimations", changedEntries);
    const cleanupTimer = setTimeout(() => {
      pendingStatusTimers.delete(cleanupTimer);
      store.commit("storyteller/clearStatusChangeAnimations", cleanupEntries);
    }, STATUS_ANIMATION_DURATION_MS);
    pendingStatusTimers.add(cleanupTimer);
  };

  const diffHealthMaps = (fromMap, toMap) => {
    const entries = {};
    const cleanup = {};
    let count = 0;
    toMap.forEach((nextSnapshot, playerKey) => {
      if (!fromMap.has(playerKey)) return;
      const prevSnapshot = fromMap.get(playerKey);
      const animStatus = resolveStatusChangeAnimation(
        prevSnapshot,
        nextSnapshot,
      );
      if (animStatus) {
        animationSeq += 1;
        entries[playerKey] = {
          status: animStatus,
          seq: animationSeq,
          prevStatus: prevSnapshot.status,
          nextStatus: nextSnapshot.status,
        };
        cleanup[playerKey] = animationSeq;
        count += 1;
      }
    });
    return { entries, cleanup, count };
  };

  const buildActiveEntries = (rawEntries, pinnedKeys = null) => {
    const active = {};
    Object.entries(rawEntries).forEach(([playerKey, entry]) => {
      active[playerKey] = {
        status: entry.status,
        seq: entry.seq,
        prevStatus: entry.prevStatus,
        ...(pinnedKeys && pinnedKeys.has(playerKey)
          ? { displayStatus: entry.nextStatus }
          : {}),
      };
    });
    return active;
  };

  const buildPendingEntries = (rawEntries, skipKeys = null) => {
    const pending = {};
    Object.entries(rawEntries).forEach(([playerKey, entry]) => {
      if (skipKeys && skipKeys.has(playerKey)) return;
      pending[playerKey] = {
        status: entry.status,
        seq: entry.seq,
        pending: true,
        holdStatus: entry.prevStatus,
      };
    });
    return pending;
  };

  const scheduleStatusWave = ({
    entries,
    cleanup,
    delayMs = 0,
    skipPendingKeys = null,
    pinnedKeys = null,
  }) => {
    const activeEntries = buildActiveEntries(entries, pinnedKeys);
    if (delayMs > 0) {
      const pendingEntries = buildPendingEntries(entries, skipPendingKeys);
      if (Object.keys(pendingEntries).length) {
        store.commit("storyteller/setStatusChangeAnimations", pendingEntries);
      }
      const delayTimer = setTimeout(() => {
        pendingStatusTimers.delete(delayTimer);
        commitStatusAnimations(activeEntries, cleanup);
      }, delayMs);
      pendingStatusTimers.add(delayTimer);
    } else {
      commitStatusAnimations(activeEntries, cleanup);
    }
  };

  const scheduleHealthStatusCheck = (isSilent) => {
    if (isSilent) {
      silentStatusBatch = true;
    }
    if (statusCheckScheduled) return;
    statusCheckScheduled = true;

    Promise.resolve().then(() => {
      statusCheckScheduled = false;
      const shouldBeSilent = silentStatusBatch;
      silentStatusBatch = false;
      const hadNewDeath = newlyDeadInTick;
      newlyDeadInTick = false;
      const midHealthMap = preRoleHealthMap;
      preRoleHealthMap = null;

      const state = store.state;
      const nextHealthMap = captureHealthMap(
        state.players.players,
        state.roles,
      );
      const baseline = previousHealthMap;
      previousHealthMap = nextHealthMap;

      if (shouldBeSilent) {
        clearPendingStatusTimers();
        clearPendingRoleChangeTimers();
        if (
          state.storyteller &&
          Object.keys(state.storyteller.statusChangeAnimations || {}).length
        ) {
          store.commit("storyteller/clearStatusChangeAnimations");
        }
        if (
          state.storyteller &&
          Object.keys(state.storyteller.demonKillAnimations || {}).length
        ) {
          store.commit("storyteller/clearDemonKillAnimations");
        }
        if (
          state.storyteller &&
          Object.keys(state.storyteller.revivalAnimations || {}).length
        ) {
          store.commit("storyteller/clearRevivalAnimations");
        }
        if (
          state.storyteller &&
          (state.storyteller.roleChangeAnimationKeys || []).length
        ) {
          store.commit(
            "storyteller/finishRoleChangeAnimation",
            state.storyteller.roleChangeAnimationKeys,
          );
        }
        return;
      }

      if (!state.storyteller?.enabled) return;

      const hasActiveRoleChange =
        (state.storyteller.roleChangeAnimationKeys || []).length > 0;
      const hasActiveDemonKill =
        Object.keys(state.storyteller.demonKillAnimations || {}).length > 0;
      const hasActiveFakeDeath =
        Object.keys(state.storyteller.fakeDeathAnimations || {}).length > 0;
      const roleDelays = Object.values(
        state.storyteller.roleChangeAnimationDelays || {},
      );
      const maxRoleDelayMs = roleDelays.length ? Math.max(...roleDelays) : 0;
      const shroudDelayMs = hasActiveDemonKill
        ? DEMON_KILL_SETTLE_MS
        : hadNewDeath && !hasActiveFakeDeath
        ? SHROUD_DROP_SETTLE_MS
        : 0;

      if (hasActiveRoleChange && midHealthMap) {
        const preWave = diffHealthMaps(baseline, midHealthMap);
        const postWave = diffHealthMaps(midHealthMap, nextHealthMap);
        if (!preWave.count && !postWave.count) return;
        const postKeys = new Set(Object.keys(postWave.entries));
        const preKeys = new Set(Object.keys(preWave.entries));
        if (preWave.count) {
          scheduleStatusWave({
            entries: preWave.entries,
            cleanup: preWave.cleanup,
            delayMs: shroudDelayMs,
            pinnedKeys: postKeys,
          });
        }
        if (postWave.count) {
          const postDelayMs = Math.max(
            shroudDelayMs,
            maxRoleDelayMs + ROLE_CHANGE_FLIP_DURATION_MS,
          );
          scheduleStatusWave({
            entries: postWave.entries,
            cleanup: postWave.cleanup,
            delayMs: postDelayMs,
            skipPendingKeys: preKeys,
          });
        }
        return;
      }

      const wave = diffHealthMaps(baseline, nextHealthMap);
      if (!wave.count) return;
      const delayMs = hasActiveRoleChange
        ? Math.max(shroudDelayMs, maxRoleDelayMs + ROLE_CHANGE_FLIP_DURATION_MS)
        : shroudDelayMs;
      scheduleStatusWave({
        entries: wave.entries,
        cleanup: wave.cleanup,
        delayMs,
      });
    });
  };

  const openNewSweetheartEvent = (players, prevDeadByKey) => {
    if (!store.state.storyteller?.enabled) return;
    const info = store.getters["storyteller/sweetheartDeathWindowInfo"];
    if (!info.active || info.handled) return;
    const index = info.sweetheartIndex;
    if (prevDeadByKey.get(getPlayerKey(players[index], index)) !== false) return;

    // Let the death action finish closing its own panel first.
    Promise.resolve().then(() => {
      const pending = store.getters["storyteller/sweetheartDeathWindowInfo"];
      if (
        !store.state.storyteller.enabled ||
        !pending.active ||
        pending.handled ||
        pending.sweetheartKey !== info.sweetheartKey
      ) {
        return;
      }
      store.commit("storyteller/setCollapsed", false);
      store.dispatch("storyteller/openSweetheartPanel");
    });
  };

  store.subscribe(({ type, payload }, state) => {
    const currentPlayers = snapshotPlayers(state.players.players);
    const beforeMutation = previousPlayers;
    previousPlayers = currentPlayers;

    const beforeGlobalSnapshot = previousGlobalSnapshot;
    const shouldRefreshGlobal =
      Boolean(state.storyteller) && shouldRefreshBaselineSnapshot(type);
    const currentGlobalSnapshot = shouldRefreshGlobal
      ? captureUndoSnapshot(state.storyteller, state)
      : previousGlobalSnapshot;

    if (
      !reconciling &&
      !tabletopUndoRecordedInTick &&
      state.storyteller?.enabled &&
      state.storyteller.phase !== "setup" &&
      !state.storyteller.isApplyingTransaction &&
      isUndoableTabletopMutation(type, payload) &&
      beforeGlobalSnapshot &&
      hasTabletopSnapshotChanged(beforeGlobalSnapshot, currentGlobalSnapshot)
    ) {
      tabletopUndoRecordedInTick = true;
      Promise.resolve().then(() => {
        tabletopUndoRecordedInTick = false;
      });
      store.commit(
        "storyteller/pushUndoEntry",
        createUndoEntry({
          kind: "tabletop",
          label: describeTabletopMutation(type, payload, state),
          before: beforeGlobalSnapshot,
        }),
      );
    }

    if (shouldRefreshGlobal) {
      previousGlobalSnapshot = currentGlobalSnapshot;
    }

    if (!SILENT_STATUS_MUTATIONS.has(type) && beforeMutation.length) {
      const prevDeadByKey = new Map(
        beforeMutation.map((player, index) => [
          getPlayerKey(player, index),
          Boolean(player?.isDead),
        ]),
      );
      const diedNow = currentPlayers.some((player, index) => {
        const key = getPlayerKey(player, index);
        return (
          prevDeadByKey.has(key) &&
          !prevDeadByKey.get(key) &&
          Boolean(player?.isDead)
        );
      });
      if (diedNow) {
        newlyDeadInTick = true;
        openNewSweetheartEvent(currentPlayers, prevDeadByKey);
      }
    }

    if (type === "storyteller/startRoleChangeAnimation") {
      if (!preRoleHealthMap) {
        preRoleHealthMap = captureHealthMap(state.players.players, state.roles);
      }
      scheduleHealthStatusCheck(false);
    }

    if (STATUS_WATCH_MUTATIONS.has(type)) {
      scheduleHealthStatusCheck(SILENT_STATUS_MUTATIONS.has(type));
    }

    if (reconciling || !state.storyteller || state.storyteller.isApplyingTransaction)
      return;
    if (!state.storyteller.enabled) return;
    if (state.storyteller.phase === "setup") {
      if (!SETUP_NODASHII_MUTATIONS.has(type)) return;
      if (
        type === "players/update" &&
        !SETUP_NODASHII_PLAYER_PROPS.has(payload?.property)
      ) {
        return;
      }
      reconciling = true;
      try {
        store.dispatch("storyteller/syncNoDashiiPoison");
      } finally {
        previousPlayers = snapshotPlayers(store.state.players.players);
        if (store.state.storyteller) {
          previousGlobalSnapshot = captureUndoSnapshot(
            store.state.storyteller,
            store.state,
          );
        }
        reconciling = false;
      }
      return;
    }
    if (!RELEVANT_MUTATIONS.includes(type)) return;
    if (
      type === "players/update" &&
      (payload?.property === "name" || payload?.property === "pronouns")
    ) {
      return;
    }

    reconciling = true;
    Promise.resolve(
      store.dispatch("storyteller/reconcileGameState", {
        mutationType: type,
        mutationPayload: payload,
        previousPlayers: beforeMutation,
      }),
    ).finally(() => {
      previousPlayers = snapshotPlayers(store.state.players.players);
      if (store.state.storyteller) {
        previousGlobalSnapshot = captureUndoSnapshot(
          store.state.storyteller,
          store.state,
        );
      }
      reconciling = false;
    });
  });

  let remindersHiddenBeforeVote = null;
  store.watch(
    (state, getters) =>
      Boolean(state.storyteller?.enabled && getters["storyteller/activeVote"]),
    (isVoting) => {
      const hasToggle = Boolean(store._mutations?.toggleRemindersHidden);
      if (isVoting) {
        if (remindersHiddenBeforeVote === null) {
          const prevHidden = Boolean(store.state.grimoire?.isRemindersHidden);
          remindersHiddenBeforeVote = prevHidden;
          if (!prevHidden && hasToggle) {
            store.commit("toggleRemindersHidden", true);
          }
        }
      } else if (remindersHiddenBeforeVote !== null) {
        const shouldRestoreVisible = !remindersHiddenBeforeVote;
        remindersHiddenBeforeVote = null;
        if (
          shouldRestoreVisible &&
          store.state.grimoire?.isRemindersHidden &&
          hasToggle
        ) {
          store.commit("toggleRemindersHidden", false);
        }
      }
    },
    { immediate: true },
  );
};
