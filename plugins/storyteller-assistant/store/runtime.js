import { getPlayerHealthSnapshot, snapshotPlayers } from "../engine/rules";

const RELEVANT_MUTATIONS = [
  "players/update",
  "players/set",
  "players/changeRole",
  "players/bulkChangeRoles",
  "players/swapRoles",
  "players/move",
  "players/setManagedReminder",
  "players/addReminderIfMissing",
  "players/filterAllReminders",
  "players/mapAllReminders",
];

const SILENT_STATUS_MUTATIONS = new Set([
  "players/restoreSnapshot",
  "players/restoreRoles",
  "players/resetGameState",
  "players/clear",
  "players/set",
  "storyteller/restore",
  "storyteller/restart",
  "storyteller/restoreStepTransaction",
  "storyteller/toggle",
]);

const STATUS_WATCH_MUTATIONS = new Set([
  ...RELEVANT_MUTATIONS,
  ...SILENT_STATUS_MUTATIONS,
]);

const STATUS_ANIMATION_DURATION_MS = 1480;
const ROLE_CHANGE_FOLLOWUP_DELAY_MS = 850;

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
  if (prev.status !== next.status) return next.status;
  const drunkAdded = next.drunkCount > prev.drunkCount;
  const poisonedAdded = next.poisonedCount > prev.poisonedCount;
  if (drunkAdded && poisonedAdded) return "both";
  if (drunkAdded) return "drunk";
  if (poisonedAdded) return "poisoned";
  return "";
};

export default (store) => {
  let previousPlayers = snapshotPlayers(store.state.players.players);
  let previousHealthMap = captureHealthMap(
    store.state.players.players,
    store.state.roles,
  );
  let reconciling = false;
  let statusCheckScheduled = false;
  let silentStatusBatch = false;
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

      const state = store.state;
      const nextHealthMap = captureHealthMap(
        state.players.players,
        state.roles,
      );
      const baseline = previousHealthMap;
      previousHealthMap = nextHealthMap;

      if (shouldBeSilent) {
        clearPendingStatusTimers();
        if (
          state.storyteller &&
          Object.keys(state.storyteller.statusChangeAnimations || {}).length
        ) {
          store.commit("storyteller/clearStatusChangeAnimations");
        }
        return;
      }

      if (!state.storyteller?.enabled) return;

      const changedEntries = {};
      const cleanupEntries = {};
      let hasChanges = false;

      nextHealthMap.forEach((nextSnapshot, playerKey) => {
        if (!baseline.has(playerKey)) return;
        const prevSnapshot = baseline.get(playerKey);
        const animStatus = resolveStatusChangeAnimation(
          prevSnapshot,
          nextSnapshot,
        );
        if (animStatus) {
          animationSeq += 1;
          changedEntries[playerKey] = {
            status: animStatus,
            seq: animationSeq,
          };
          cleanupEntries[playerKey] = animationSeq;
          hasChanges = true;
        }
      });

      if (!hasChanges) return;

      const hasActiveRoleChange =
        (state.storyteller.roleChangeAnimationKeys || []).length > 0;
      if (hasActiveRoleChange) {
        const pendingEntries = {};
        Object.entries(changedEntries).forEach(([playerKey, entry]) => {
          pendingEntries[playerKey] = { ...entry, pending: true };
        });
        store.commit("storyteller/setStatusChangeAnimations", pendingEntries);
        const delayTimer = setTimeout(() => {
          pendingStatusTimers.delete(delayTimer);
          commitStatusAnimations(changedEntries, cleanupEntries);
        }, ROLE_CHANGE_FOLLOWUP_DELAY_MS);
        pendingStatusTimers.add(delayTimer);
      } else {
        commitStatusAnimations(changedEntries, cleanupEntries);
      }
    });
  };

  store.subscribe(({ type, payload }, state) => {
    const currentPlayers = snapshotPlayers(state.players.players);
    const beforeMutation = previousPlayers;
    previousPlayers = currentPlayers;

    if (STATUS_WATCH_MUTATIONS.has(type)) {
      scheduleHealthStatusCheck(SILENT_STATUS_MUTATIONS.has(type));
    }

    if (
      ["session/vote", "session/voteSync"].includes(type) &&
      state.storyteller?.enabled
    ) {
      store.dispatch("storyteller/recordVote", payload?.[0]);
    }

    if (reconciling || !RELEVANT_MUTATIONS.includes(type)) return;
    if (!state.storyteller || state.storyteller.isApplyingTransaction) return;
    if (!state.storyteller.enabled || state.storyteller.phase === "setup")
      return;

    reconciling = true;
    Promise.resolve(
      store.dispatch("storyteller/reconcileGameState", {
        mutationType: type,
        mutationPayload: payload,
        previousPlayers: beforeMutation,
      }),
    ).finally(() => {
      previousPlayers = snapshotPlayers(store.state.players.players);
      reconciling = false;
    });
  });
};
