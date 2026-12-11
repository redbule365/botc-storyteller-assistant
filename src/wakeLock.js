import Vue from "vue";

const STORAGE_KEY = "keepAwake";

const isWakeLockSupported = () =>
  typeof navigator !== "undefined" &&
  "wakeLock" in navigator &&
  typeof navigator.wakeLock?.request === "function";

const readInitialEnabled = () => {
  if (typeof localStorage === "undefined") return true;
  try {
    return localStorage.getItem(STORAGE_KEY) !== "0";
  } catch (e) {
    return true;
  }
};

export const wakeLockState = Vue.observable({
  supported: isWakeLockSupported(),
  enabled: readInitialEnabled(),
  active: false,
});

let sentinel = null;
let requesting = false;
let initialized = false;

const acquireWakeLock = async () => {
  if (
    !wakeLockState.supported ||
    !wakeLockState.enabled ||
    sentinel ||
    requesting ||
    typeof document === "undefined" ||
    document.visibilityState !== "visible"
  ) {
    return;
  }

  requesting = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (!wakeLockState.enabled) {
      await lock.release().catch(() => {});
      return;
    }
    sentinel = lock;
    wakeLockState.active = true;
    lock.addEventListener("release", () => {
      if (sentinel === lock) {
        sentinel = null;
        wakeLockState.active = false;
      }
    });
  } catch (e) {
    wakeLockState.active = false;
  } finally {
    requesting = false;
  }
};

const releaseWakeLock = async () => {
  if (!sentinel) {
    wakeLockState.active = false;
    return;
  }
  const current = sentinel;
  sentinel = null;
  wakeLockState.active = false;
  try {
    await current.release();
  } catch (e) {
    // Ignore release errors when browser already dropped the lock
  }
};

export const setWakeLockEnabled = (enabled) => {
  const next = Boolean(enabled);
  wakeLockState.enabled = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch (e) {
    // Ignore storage quota / privacy-mode errors
  }
  if (next) {
    acquireWakeLock();
  } else {
    releaseWakeLock();
  }
};

export const toggleWakeLock = () => {
  setWakeLockEnabled(!wakeLockState.enabled);
};

export const initWakeLock = () => {
  if (
    initialized ||
    !wakeLockState.supported ||
    typeof document === "undefined"
  ) {
    return;
  }
  initialized = true;

  if (wakeLockState.enabled) {
    acquireWakeLock();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && wakeLockState.enabled) {
      acquireWakeLock();
    }
  });

  window.addEventListener(
    "pointerdown",
    () => {
      if (wakeLockState.enabled && !sentinel) {
        acquireWakeLock();
      }
    },
    { passive: true },
  );
};
