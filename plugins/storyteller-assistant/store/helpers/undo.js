import { snapshotPlayers } from "../../engine/rules";
import { initialState, cloneState } from "./state";

export const snapshotStepState = (state) => {
  const snapshot = {};
  Object.keys(initialState()).forEach((key) => {
    if (
      [
        "collapsed",
        "roleEditLocked",
        "stepTransactions",
        "undoStack",
        "isApplyingTransaction",
        "roleChangeAnimationKeys",
        "roleChangeAnimationDelays",
        "statusChangeAnimations",
        "demonKillAnimations",
        "fakeDeathAnimations",
        "revivalAnimations",
        "tokenEffectAnimations",
        "copyOverrides",
        "arbitraryDeathPanelOpen",
        "arbitraryDeathSelection",
        "sweetheartPanelOpen",
        "sweetheartSelection",
        "klutzPanelOpen",
        "klutzSelection",
        "madnessPanelOpen",
        "madnessSelectionKey",
        "alsaahirPanelOpen",
        "artistPanelOpen",
        "dayInfoPanel",
        "jugglerDraftGuesses",
        "jugglerPickRequest",
        "amnesiacPanelOpen",
        "damselPanelOpen",
        "damselSelection",
        "slayerPanelOpen",
        "slayerSelection",
        "slayerRegisterRecluse",
        "psychopathPanelOpen",
        "psychopathSelection",
        "nominationMode",
        "nominationDrag",
        "tbIntroDraft",
        "preStartSnapshot",
      ].includes(key)
    )
      return;
    snapshot[key] = cloneState(state[key]);
  });
  return snapshot;
};

export const captureUndoSnapshot = (state, rootState, overrides = {}) => ({
  players: snapshotPlayers(rootState.players.players),
  bluffs: (rootState.players.bluffs || []).map((role) => role?.id || ""),
  fabled: (rootState.players.fabled || []).map((item) =>
    item && typeof item === "object" ? cloneState(item) : item,
  ),
  markedPlayer: Number.isInteger(rootState.session?.markedPlayer)
    ? rootState.session.markedPlayer
    : -1,
  isNight:
    typeof overrides.isNight === "boolean"
      ? overrides.isNight
      : Boolean(rootState.grimoire?.isNight),
  storyteller: snapshotStepState(state),
});

export const createUndoEntry = ({
  kind = "action",
  label = "上一步",
  before,
  automatic = false,
  reviewStep = null,
}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  kind,
  label,
  automatic: Boolean(automatic),
  reviewStep: reviewStep ? cloneState(reviewStep) : null,
  before,
});
