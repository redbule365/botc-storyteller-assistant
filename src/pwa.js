import Vue from "vue";

export const pwaState = Vue.observable({
  updateAvailable: false,
  isUpdating: false,
  isChecking: false,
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

const waitForInstallingWorker = (worker, timeoutMs = 15000) =>
  new Promise((resolve) => {
    if (!worker) {
      resolve("up-to-date");
      return;
    }
    if (worker.state === "installed") {
      if (navigator.serviceWorker.controller) {
        markUpdateAvailable(worker);
        resolve("available");
      } else {
        resolve("up-to-date");
      }
      return;
    }
    if (worker.state === "redundant") {
      resolve("error");
      return;
    }

    let settled = false;
    const finish = (status) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.removeEventListener("statechange", onStateChange);
      resolve(status);
    };
    const onStateChange = () => {
      if (worker.state === "installed") {
        if (navigator.serviceWorker.controller) {
          markUpdateAvailable(worker);
          finish("available");
        } else {
          finish("up-to-date");
        }
      } else if (worker.state === "redundant") {
        finish("error");
      }
    };
    const timer = setTimeout(() => finish("checking"), timeoutMs);
    worker.addEventListener("statechange", onStateChange);
  });

export const checkForPwaUpdate = async () => {
  if (pwaState.isUpdating) return { status: "updating" };
  if (pwaState.isChecking) return { status: "checking" };
  if (
    process.env.NODE_ENV !== "production" ||
    typeof window === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return { status: "unsupported" };
  }

  if (!swRegistration) {
    try {
      swRegistration =
        (await navigator.serviceWorker.getRegistration()) || null;
    } catch (e) {
      return { status: "unsupported" };
    }
  }
  if (!swRegistration) {
    return { status: "unsupported" };
  }

  const existingWaiting = waitingWorker || swRegistration.waiting;
  if (existingWaiting) {
    markUpdateAvailable(existingWaiting);
    return { status: "available" };
  }

  if (navigator.onLine === false) {
    return { status: "offline" };
  }

  pwaState.isChecking = true;
  lastUpdateCheckAt = Date.now();
  try {
    await swRegistration.update();
    if (swRegistration.waiting) {
      markUpdateAvailable(swRegistration.waiting);
      return { status: "available" };
    }
    if (swRegistration.installing) {
      watchInstallingWorker(swRegistration.installing);
      const status = await waitForInstallingWorker(swRegistration.installing);
      return { status };
    }
    return { status: "up-to-date" };
  } catch (e) {
    return { status: navigator.onLine === false ? "offline" : "error" };
  } finally {
    pwaState.isChecking = false;
  }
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

  const startRegistration = () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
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
  };

  if (document.readyState === "complete") {
    startRegistration();
  } else {
    window.addEventListener("load", startRegistration);
  }
};
