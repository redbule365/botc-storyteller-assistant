import { COPY_STORAGE_KEY, loadCopyOverrides } from "../copy/storage";

const STORAGE_KEY = "storyteller";

export default (store) => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      store.commit("storyteller/restore", JSON.parse(saved));
      if (store.state.storyteller?.phase === "setup") {
        store.commit("players/initializeAlignments");
      }
      if (
        store.state.storyteller?.enabled &&
        ["firstNight", "otherNight"].includes(store.state.storyteller.phase)
      ) {
        store.commit("toggleNight", true);
      }
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
    }
  } else if (
    store.state.storyteller?.enabled &&
    !store.state.session?.isSpectator &&
    store.state.grimoire?.isPublic
  ) {
    store.commit("toggleGrimoire", false);
  }

  store.commit("storyteller/setCopyOverrides", loadCopyOverrides());

  if (typeof window !== "undefined") {
    const syncCopyFromStorage = () => {
      store.commit("storyteller/setCopyOverrides", loadCopyOverrides());
      if (store._mutations && store._mutations.refreshRoleLocalizations) {
        store.commit("refreshRoleLocalizations");
      }
    };
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === COPY_STORAGE_KEY) {
        syncCopyFromStorage();
      }
    });
    window.addEventListener("focus", syncCopyFromStorage);
  }

  const TRANSIENT_MUTATIONS = new Set([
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
    "storyteller/setPhaseTransitioning",
    "storyteller/setArbitraryDeathPanelOpen",
    "storyteller/setArbitraryDeathSelection",
    "storyteller/setSweetheartPanelOpen",
    "storyteller/setSweetheartSelection",
    "storyteller/setMadnessPanelOpen",
    "storyteller/setMadnessSelectionKey",
    "storyteller/setAlsaahirPanelOpen",
    "storyteller/setArtistPanelOpen",
    "storyteller/setDayInfoPanel",
    "storyteller/setJugglerDraftGuesses",
    "storyteller/setJugglerPickRequest",
    "storyteller/setAmnesiacPanelOpen",
    "storyteller/setTinkerPanelOpen",
    "storyteller/setMoonchildPanelOpen",
    "storyteller/setMoonchildSelection",
    "storyteller/setFishermanPanelOpen",
    "storyteller/setGossipPanelOpen",
    "storyteller/setGoblinPanelOpen",
    "storyteller/setMezephelesPanelOpen",
    "storyteller/setMezephelesSelection",
    "storyteller/setNominationMode",
    "storyteller/setNominationDrag",
    "storyteller/setTbIntroDraft",
  ]);

  const persistStorytellerState = (persisted) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      return;
    } catch (e) {
      // Fall through to progressive trimming on quota errors
    }

    const trimmed = { ...persisted, stepTransactions: {} };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return;
    } catch (e) {
      // Continue trimming oldest undo entries
    }

    if (!Array.isArray(trimmed.undoStack) || !trimmed.undoStack.length) return;
    let remaining = trimmed.undoStack;
    while (remaining.length > 0) {
      const nextLength =
        remaining.length > 10
          ? Math.floor(remaining.length / 2)
          : remaining.length - 1;
      remaining = nextLength > 0 ? remaining.slice(-nextLength) : [];
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...trimmed, undoStack: remaining }),
        );
        return;
      } catch (e) {
        // Keep trimming until it fits or undoStack is empty
      }
    }
  };

  store.subscribe(({ type }, state) => {
    if (
      type.startsWith("storyteller/") &&
      !TRANSIENT_MUTATIONS.has(type) &&
      state.storyteller
    ) {
      const persisted = { ...state.storyteller };
      delete persisted.copyOverrides;
      delete persisted.statusChangeAnimations;
      delete persisted.demonKillAnimations;
      delete persisted.fakeDeathAnimations;
      delete persisted.revivalAnimations;
      delete persisted.tokenEffectAnimations;
      delete persisted.roleChangeAnimationKeys;
      delete persisted.roleChangeAnimationDelays;
      delete persisted.phaseTransitioning;
      delete persisted.arbitraryDeathPanelOpen;
      delete persisted.arbitraryDeathSelection;
      delete persisted.sweetheartPanelOpen;
      delete persisted.sweetheartSelection;
      delete persisted.madnessPanelOpen;
      delete persisted.madnessSelectionKey;
      delete persisted.slayerPanelOpen;
      delete persisted.slayerRegisterRecluse;
      delete persisted.slayerSelection;
      delete persisted.alsaahirPanelOpen;
      delete persisted.artistPanelOpen;
      delete persisted.dayInfoPanel;
      delete persisted.jugglerDraftGuesses;
      delete persisted.jugglerPickRequest;
      delete persisted.amnesiacPanelOpen;
      delete persisted.tinkerPanelOpen;
      delete persisted.moonchildPanelOpen;
      delete persisted.moonchildSelection;
      delete persisted.fishermanPanelOpen;
      delete persisted.gossipPanelOpen;
      delete persisted.goblinPanelOpen;
      delete persisted.mezephelesPanelOpen;
      delete persisted.mezephelesSelection;
      delete persisted.nominationMode;
      delete persisted.nominationDrag;
      delete persisted.tbIntroDraft;
      delete persisted.selectingGrandchild;
      delete persisted.selectingBountyEvil;
      delete persisted.selectingBountyKnown;
      delete persisted.selectingLunaticMinions;
      persistStorytellerState(persisted);
    }
  });
};
