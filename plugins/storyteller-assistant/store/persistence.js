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
    "storyteller/startRoleChangeAnimation",
    "storyteller/finishRoleChangeAnimation",
  ]);

  store.subscribe(({ type }, state) => {
    if (
      type.startsWith("storyteller/") &&
      !TRANSIENT_MUTATIONS.has(type) &&
      state.storyteller
    ) {
      const persisted = { ...state.storyteller };
      delete persisted.copyOverrides;
      delete persisted.statusChangeAnimations;
      delete persisted.roleChangeAnimationKeys;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      } catch (e) {
        // Ignore storage quota / privacy-mode errors so mutations never abort
      }
    }
  });
};
