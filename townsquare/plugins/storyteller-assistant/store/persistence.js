const STORAGE_KEY = "storyteller";

export default (store) => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      store.commit("storyteller/restore", JSON.parse(saved));
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  store.subscribe(({ type }, state) => {
    if (type.startsWith("storyteller/") && state.storyteller) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.storyteller));
    }
  });
};
