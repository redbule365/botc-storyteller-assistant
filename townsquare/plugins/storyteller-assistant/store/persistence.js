import { COPY_STORAGE_KEY, loadCopyOverrides } from "../copy/storage";

const STORAGE_KEY = "storyteller";

export default (store) => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      store.commit("storyteller/restore", JSON.parse(saved));
      if (
        store.state.storyteller?.enabled &&
        ["firstNight", "otherNight"].includes(store.state.storyteller.phase)
      ) {
        store.commit("toggleNight", true);
      }
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
    }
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

  store.subscribe(({ type }, state) => {
    if (
      type.startsWith("storyteller/") &&
      type !== "storyteller/setCopyOverrides" &&
      state.storyteller
    ) {
      const persisted = { ...state.storyteller };
      delete persisted.copyOverrides;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    }
  });
};
