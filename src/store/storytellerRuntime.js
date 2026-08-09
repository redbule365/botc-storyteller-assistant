import { snapshotPlayers } from "../storyteller/rules";

const RELEVANT_MUTATIONS = [
  "players/update",
  "players/set",
  "players/changeRole",
  "players/bulkChangeRoles",
  "players/swapRoles",
  "players/move",
  "players/setStorytellerReminder",
  "players/clearStorytellerReminder",
  "players/clearRoleReminder",
  "players/clearInactiveContinuousReminders",
  "players/normalizeReminderMetadata",
  "players/expireRoleReminders",
];

export default (store) => {
  let previousPlayers = snapshotPlayers(store.state.players.players);
  let reconciling = false;

  store.subscribe(({ type, payload }, state) => {
    const currentPlayers = snapshotPlayers(state.players.players);
    const beforeMutation = previousPlayers;
    previousPlayers = currentPlayers;

    if (
      ["session/vote", "session/voteSync"].includes(type) &&
      state.storyteller.enabled
    ) {
      store.dispatch("storyteller/recordVote", payload?.[0]);
    }

    if (reconciling || !RELEVANT_MUTATIONS.includes(type)) return;
    if (state.storyteller.isApplyingTransaction) return;
    if (!state.storyteller.enabled || state.storyteller.phase === "setup") return;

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
