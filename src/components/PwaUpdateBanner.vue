<template>
  <transition name="pwa-banner-fade">
    <div
      v-if="pwaState.updateAvailable"
      class="pwa-update-banner"
      role="status"
      aria-live="polite"
    >
      <span class="pwa-update-text">发现新版本，刷新后即可生效</span>
      <div class="pwa-update-actions">
        <button
          type="button"
          class="pwa-btn primary"
          :disabled="pwaState.isUpdating"
          @click="applyUpdate"
        >
          {{ pwaState.isUpdating ? "更新中..." : "立即更新" }}
        </button>
        <button
          type="button"
          class="pwa-btn ghost"
          :disabled="pwaState.isUpdating"
          @click="dismiss"
        >
          稍后
        </button>
      </div>
    </div>
  </transition>
</template>

<script>
import { applyPwaUpdate, dismissPwaUpdate, pwaState } from "../pwa";

export default {
  name: "PwaUpdateBanner",
  data() {
    return {
      pwaState,
    };
  },
  methods: {
    applyUpdate() {
      applyPwaUpdate();
    },
    dismiss() {
      dismissPwaUpdate();
    },
  },
};
</script>

<style lang="scss" scoped>
.pwa-update-banner {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 1200;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: calc(100vw - 24px);
  padding: 10px 14px;
  border-radius: 999px;
  background: rgba(15, 13, 20, 0.94);
  border: 1px solid rgba(212, 175, 55, 0.55);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
  color: #f4ead6;
  font-size: 0.78rem;
  backdrop-filter: blur(8px);
}

.pwa-update-text {
  white-space: nowrap;
}

.pwa-update-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.pwa-btn {
  border: none;
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;

  &:disabled {
    opacity: 0.65;
    cursor: default;
  }

  &.primary {
    background: linear-gradient(135deg, #d4af37, #b58922);
    color: #15110a;
  }

  &.ghost {
    background: rgba(255, 255, 255, 0.1);
    color: #d9d0c0;
  }
}

.pwa-banner-fade-enter-active,
.pwa-banner-fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.pwa-banner-fade-enter,
.pwa-banner-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
