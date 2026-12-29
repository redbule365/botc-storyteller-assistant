import { cloneState } from "./state";
import { captureUndoSnapshot } from "./undo";

export const handleBeforeRestartGame = ({ state, commit }) => {
  const storyteller = state.storyteller;
  if (
    storyteller?.enabled &&
    !storyteller.preStartSnapshot &&
    storyteller.phase === "setup"
  ) {
    commit(
      "storyteller/setPreStartSnapshot",
      captureUndoSnapshot(storyteller, state, { isNight: false }),
    );
    return;
  }
  if (storyteller?.preStartSnapshot) {
    return;
  }
  const initialRoleIds = storyteller?.setup?.initialRoleIds || [];
  const initialAlignments = storyteller?.setup?.initialAlignments || [];
  if (initialRoleIds.length) {
    commit("players/restoreRoles", {
      roleIds: initialRoleIds,
      alignments: initialAlignments,
      roles: state.roles,
    });
  }
};

export const handleAfterRestartGame = ({ state, commit }) => {
  const preStartSnapshot =
    state.storyteller?.enabled && state.storyteller?.preStartSnapshot
      ? cloneState(state.storyteller.preStartSnapshot)
      : null;
  commit("storyteller/restart");
  if (!preStartSnapshot) {
    return;
  }
  commit("storyteller/setApplyingTransaction", true);
  try {
    if (Array.isArray(preStartSnapshot.players)) {
      commit("players/restoreSnapshot", {
        snapshot: preStartSnapshot.players.map((player) => ({
          ...player,
          isDead: false,
          isVoteless: false,
          isMarked: false,
        })),
        roles: state.roles,
        preserveNames: true,
      });
    }
    if (Array.isArray(preStartSnapshot.bluffs)) {
      preStartSnapshot.bluffs.forEach((roleId, index) => {
        commit("players/setBluff", {
          index,
          role: roleId ? state.roles.get(roleId) || {} : {},
        });
      });
    }
    if (Array.isArray(preStartSnapshot.fabled)) {
      commit("players/setFabled", {
        fabled: preStartSnapshot.fabled.map((item) =>
          item && typeof item === "object" && item.id
            ? state.fabled?.get(item.id) || cloneState(item)
            : item,
        ),
      });
    }
    if (preStartSnapshot.storyteller) {
      commit("storyteller/restoreUndoSnapshot", {
        snapshot: preStartSnapshot.storyteller,
        reviewStep: null,
      });
    }
    // Other setup choices are restored, but noble targets belong to the previous game.
    const configs = state.storyteller.setup?.tbIntroConfigs || {};
    for (const [key, config] of Object.entries(configs)) {
      if (config.roleId === "noble")
        commit("storyteller/removeTbIntroConfig", key);
    }
    commit(
      "players/filterAllReminders",
      (r) => !(r.role === "noble" && r.storytellerKey?.startsWith("tb-intro-")),
    );
    commit("storyteller/clearUndoStack");
    commit("storyteller/setPreStartSnapshot", null);
  } finally {
    commit("storyteller/setApplyingTransaction", false);
  }
};
