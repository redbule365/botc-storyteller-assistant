import Vue from "vue";

export const pwaState = Vue.observable({
  updateAvailable: false,
  isUpdating: false,
});

let swRegistration = null;
let waitingWorker = null;
let refreshing = false;
let lastUpdateCheckAt = 0;

const UPDATE_CHECK_COOLDOWN_MS = 60 * 1000;

const markUpdateAvailable = (worker) => {
  if (!worker) return;
  waitingWorker = worker;
  pwaState.updateAvailable = true;
};

const watchInstallingWorker = (worker) => {
  if (!worker) return;
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed" && navigator.serviceWorker.controller) {
      markUpdateAvailable(worker);
    }
  });
};

const triggerUpdateCheck = () => {
  if (!swRegistration) return;
  const now = Date.now();
  if (now - lastUpdateCheckAt < UPDATE_CHECK_COOLDOWN_MS) return;
  lastUpdateCheckAt = now;
  swRegistration.update().catch(() => {
    // Ignore transient offline errors
  });
};

export const applyPwaUpdate = () => {
  if (pwaState.isUpdating) return;
  const target = waitingWorker || swRegistration?.waiting;
  if (!target) {
    pwaState.updateAvailable = false;
    return;
  }
  pwaState.isUpdating = true;
  target.postMessage({ type: "SKIP_WAITING" });
};

export const dismissPwaUpdate = () => {
  pwaState.updateAvailable = false;
};

export const registerPwa = () => {
  if (
    process.env.NODE_ENV !== "production" ||
    typeof window === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((registration) => {
        swRegistration = registration;
        lastUpdateCheckAt = Date.now();

        if (registration.waiting) {
          markUpdateAvailable(registration.waiting);
        }
        if (registration.installing) {
          watchInstallingWorker(registration.installing);
        }

        registration.addEventListener("updatefound", () => {
          watchInstallingWorker(registration.installing);
        });

        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            triggerUpdateCheck();
          }
        });
        window.addEventListener("online", triggerUpdateCheck);
      })
      .catch(() => {
        // Ignore registration errors in restricted contexts
      });
  });
};
