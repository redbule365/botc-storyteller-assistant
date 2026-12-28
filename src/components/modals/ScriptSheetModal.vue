<template>
  <transition name="script-sheet-fade">
    <div
      v-if="isOpen"
      class="script-sheet-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="modalTitle"
      @click="handleBackdropClick"
    >
      <button
        type="button"
        class="script-sheet-close"
        title="关闭（ESC）"
        aria-label="关闭剧本图"
        @click.stop="closeModal"
      >
        <font-awesome-icon icon="times" />
      </button>

      <div
        ref="viewport"
        class="script-sheet-viewport"
        :class="{ 'is-zoomed': isZoomed, 'is-dragging': isDragging }"
        @wheel.prevent="handleWheel"
        @dblclick.stop="handleDoubleClick"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
      >
        <div
          class="script-zoom-layer"
          :class="{ 'is-interacting': isDragging || isPinching }"
          :style="zoomLayerStyle"
        >
          <div class="script-card-stage" :class="{ 'is-3d': isFlipping }">
            <div
              class="script-card-inner"
              :class="{
                'is-3d': isFlipping,
                'is-flipped': isFlipping && visualFlipped,
              }"
              @transitionend="onFlipTransitionEnd"
            >
              <!-- Back Face (Cover / Default initial side) -->
              <div
                v-if="backUrl"
                v-show="isFlipping || !isFlipped"
                class="script-face script-face-back"
                :class="{ 'is-3d': isFlipping }"
                :aria-hidden="isFlipped ? 'true' : undefined"
              >
                <div v-if="!backLoaded && !backError" class="script-loading">
                  <span class="script-spinner" aria-hidden="true"></span>
                  <span>加载剧本图...</span>
                </div>
                <div v-else-if="backError" class="script-error">
                  <font-awesome-icon icon="exclamation-triangle" />
                  <span>剧本反面图加载失败</span>
                </div>
                <img
                  v-show="backLoaded && !backError"
                  class="script-image"
                  :src="backUrl"
                  :alt="`${editionName} 剧本反面`"
                  draggable="false"
                  decoding="async"
                  @load="onBackLoad"
                  @error="onBackError"
                />
              </div>

              <!-- Front Face (Role Sheet / Lazy-loaded after back loads or on flip) -->
              <div
                v-if="frontUrl"
                v-show="isFlipping || isFlipped || !backUrl"
                class="script-face"
                :class="[
                  backUrl ? 'script-face-front' : 'script-face-single',
                  { 'is-3d': isFlipping },
                ]"
                :aria-hidden="backUrl && !isFlipped ? 'true' : undefined"
              >
                <div
                  v-if="shouldLoadFront && !frontLoaded && !frontError"
                  class="script-loading"
                >
                  <span class="script-spinner" aria-hidden="true"></span>
                  <span>加载剧本图...</span>
                </div>
                <div v-else-if="frontError" class="script-error">
                  <font-awesome-icon icon="exclamation-triangle" />
                  <span>剧本正面图加载失败</span>
                </div>
                <img
                  v-if="shouldLoadFront"
                  v-show="frontLoaded && !frontError"
                  class="script-image"
                  :src="frontUrl"
                  :alt="`${editionName} 剧本正面`"
                  draggable="false"
                  decoding="async"
                  @load="onFrontLoad"
                  @error="onFrontError"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="canFlip || isZoomed" class="script-sheet-actions" @click.stop>
        <button
          v-if="canFlip"
          type="button"
          class="script-action-btn is-primary"
          :title="isFlipped ? '翻转至反面' : '翻转至正面'"
          :aria-label="isFlipped ? '翻转至反面' : '翻转至正面'"
          @click="toggleFlip"
        >
          <font-awesome-icon icon="exchange-alt" />
        </button>
        <button
          v-if="isZoomed"
          type="button"
          class="script-action-btn"
          title="重置缩放"
          aria-label="重置缩放"
          @click="resetZoom"
        >
          <font-awesome-icon icon="undo" />
        </button>
      </div>
    </div>
  </transition>
</template>

<script>
import { mapState } from "vuex";
import { resolveScriptImageUrl } from "../../editionsStorage";

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;
const DOUBLE_CLICK_SCALE = 2.15;

export default {
  name: "ScriptSheetModal",
  data() {
    return {
      isFlipped: false,
      visualFlipped: false,
      isFlipping: false,
      flipTarget: false,
      flipTimer: null,
      flipRaf1: null,
      flipRaf2: null,
      shouldLoadFront: false,
      backLoaded: false,
      backError: false,
      frontLoaded: false,
      frontError: false,
      scale: 1,
      translateX: 0,
      translateY: 0,
      isDragging: false,
      isPinching: false,
      activePointers: new Map(),
      dragStartX: 0,
      dragStartY: 0,
      dragOriginX: 0,
      dragOriginY: 0,
      dragMoved: false,
      pinchStartDistance: 0,
      pinchStartScale: 1,
      pinchStartCenterX: 0,
      pinchStartCenterY: 0,
      pinchOriginX: 0,
      pinchOriginY: 0,
      suppressBackdropCloseUntil: 0,
    };
  },
  computed: {
    ...mapState(["modals", "edition"]),
    editionName() {
      return (this.edition && this.edition.name) || "当前剧本";
    },
    modalTitle() {
      return `${this.editionName} 剧本图`;
    },
    backUrl() {
      return resolveScriptImageUrl(
        this.edition &&
          this.edition.scriptImages &&
          this.edition.scriptImages.back,
      );
    },
    frontUrl() {
      return resolveScriptImageUrl(
        this.edition &&
          this.edition.scriptImages &&
          this.edition.scriptImages.front,
      );
    },
    hasAnyImage() {
      return Boolean(this.backUrl || this.frontUrl);
    },
    canFlip() {
      return Boolean(this.backUrl && this.frontUrl);
    },
    isOpen() {
      return Boolean(this.modals.scriptSheet && this.hasAnyImage);
    },
    isZoomed() {
      return this.scale > 1.02;
    },
    zoomLayerStyle() {
      if (!this.isZoomed && this.translateX === 0 && this.translateY === 0) {
        return {};
      }
      return {
        transform: `translate3d(${this.translateX}px, ${this.translateY}px, 0) scale(${this.scale})`,
      };
    },
  },
  watch: {
    isOpen(open) {
      if (open) {
        this.resetViewerState();
        window.addEventListener("keydown", this.handleKeydown);
      } else {
        window.removeEventListener("keydown", this.handleKeydown);
        this.clearPointerState();
      }
    },
    backUrl() {
      if (this.isOpen) {
        this.resetViewerState();
      }
    },
    frontUrl() {
      if (this.isOpen) {
        this.resetViewerState();
      }
    },
  },
  beforeDestroy() {
    this.clearFlipTimers();
    window.removeEventListener("keydown", this.handleKeydown);
  },
  methods: {
    clearFlipTimers() {
      if (this.flipTimer) {
        clearTimeout(this.flipTimer);
        this.flipTimer = null;
      }
      if (this.flipRaf1) {
        cancelAnimationFrame(this.flipRaf1);
        this.flipRaf1 = null;
      }
      if (this.flipRaf2) {
        cancelAnimationFrame(this.flipRaf2);
        this.flipRaf2 = null;
      }
    },
    resetViewerState() {
      this.clearFlipTimers();
      this.isFlipped = false;
      this.visualFlipped = false;
      this.isFlipping = false;
      this.flipTarget = false;
      this.backLoaded = false;
      this.backError = false;
      this.frontLoaded = false;
      this.frontError = false;
      this.shouldLoadFront = Boolean(!this.backUrl && this.frontUrl);
      this.resetZoom();
      this.clearPointerState();
    },
    clearPointerState() {
      this.activePointers.clear();
      this.isDragging = false;
      this.isPinching = false;
      this.dragMoved = false;
    },
    closeModal() {
      if (this.modals.scriptSheet) {
        this.$store.commit("toggleModal", "scriptSheet");
      }
    },
    handleKeydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        this.closeModal();
      }
    },
    handleBackdropClick(event) {
      if (Date.now() < this.suppressBackdropCloseUntil) return;
      if (
        event.target === event.currentTarget ||
        event.target.classList.contains("script-sheet-viewport") ||
        event.target.classList.contains("script-card-stage") ||
        event.target.classList.contains("script-face")
      ) {
        this.closeModal();
      }
    },
    toggleFlip() {
      if (!this.canFlip) return;
      this.resetZoom();
      if (!this.shouldLoadFront) {
        this.shouldLoadFront = true;
      }
      const nextTarget = this.isFlipping ? !this.flipTarget : !this.isFlipped;
      this.clearFlipTimers();
      this.flipTarget = nextTarget;

      if (!this.isFlipping) {
        this.visualFlipped = this.isFlipped;
        this.isFlipping = true;
        this.flipRaf1 = requestAnimationFrame(() => {
          this.flipRaf1 = null;
          this.flipRaf2 = requestAnimationFrame(() => {
            this.flipRaf2 = null;
            this.visualFlipped = nextTarget;
          });
        });
      } else {
        this.visualFlipped = nextTarget;
      }

      this.flipTimer = setTimeout(() => {
        this.finishFlip();
      }, 680);
    },
    onFlipTransitionEnd(event) {
      if (
        !this.isFlipping ||
        event.target !== event.currentTarget ||
        event.propertyName !== "transform"
      ) {
        return;
      }
      this.finishFlip();
    },
    finishFlip() {
      this.clearFlipTimers();
      this.isFlipped = this.flipTarget;
      this.visualFlipped = this.flipTarget;
      this.isFlipping = false;
    },
    onBackLoad() {
      this.backLoaded = true;
      this.backError = false;
      if (this.frontUrl && !this.shouldLoadFront) {
        this.shouldLoadFront = true;
      }
    },
    onBackError() {
      this.backError = true;
      this.backLoaded = false;
      if (this.frontUrl && !this.shouldLoadFront) {
        this.shouldLoadFront = true;
      }
    },
    onFrontLoad() {
      this.frontLoaded = true;
      this.frontError = false;
    },
    onFrontError() {
      this.frontError = true;
      this.frontLoaded = false;
    },
    resetZoom() {
      this.scale = 1;
      this.translateX = 0;
      this.translateY = 0;
    },
    clampTranslation(tx, ty, scale) {
      if (scale <= 1.01) {
        return { x: 0, y: 0 };
      }
      const viewport = this.$refs.viewport;
      const vw = viewport ? viewport.clientWidth : window.innerWidth;
      const vh = viewport ? viewport.clientHeight : window.innerHeight;
      const maxX = Math.max(0, ((scale - 1) * vw) / 2);
      const maxY = Math.max(0, ((scale - 1) * vh) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, tx)),
        y: Math.min(maxY, Math.max(-maxY, ty)),
      };
    },
    applyZoom(nextScale, focalClientX = null, focalClientY = null) {
      const clampedScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, Number(nextScale.toFixed(3))),
      );
      if (clampedScale <= 1.01) {
        this.resetZoom();
        return;
      }

      const prevScale = this.scale;
      let nextX = this.translateX;
      let nextY = this.translateY;

      if (
        focalClientX !== null &&
        focalClientY !== null &&
        this.$refs.viewport
      ) {
        const rect = this.$refs.viewport.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = focalClientX - centerX;
        const dy = focalClientY - centerY;
        const ratio = clampedScale / prevScale;
        nextX = dx - (dx - this.translateX) * ratio;
        nextY = dy - (dy - this.translateY) * ratio;
      }

      const clamped = this.clampTranslation(nextX, nextY, clampedScale);
      this.scale = clampedScale;
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handleWheel(event) {
      const factor = event.deltaY < 0 ? 1.18 : 1 / 1.18;
      this.applyZoom(this.scale * factor, event.clientX, event.clientY);
    },
    handleDoubleClick(event) {
      if (this.isZoomed) {
        this.resetZoom();
      } else {
        this.applyZoom(DOUBLE_CLICK_SCALE, event.clientX, event.clientY);
      }
      this.suppressBackdropCloseUntil = Date.now() + 260;
    },
    handlePointerDown(event) {
      if (event.button && event.button !== 0) return;
      this.activePointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      if (this.activePointers.size === 2) {
        const points = Array.from(this.activePointers.values());
        this.isPinching = true;
        this.isDragging = false;
        this.pinchStartDistance = Math.hypot(
          points[1].x - points[0].x,
          points[1].y - points[0].y,
        );
        this.pinchStartScale = this.scale;
        this.pinchStartCenterX = (points[0].x + points[1].x) / 2;
        this.pinchStartCenterY = (points[0].y + points[1].y) / 2;
        this.pinchOriginX = this.translateX;
        this.pinchOriginY = this.translateY;
        return;
      }

      if (this.activePointers.size === 1 && this.isZoomed) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStartX = event.clientX;
        this.dragStartY = event.clientY;
        this.dragOriginX = this.translateX;
        this.dragOriginY = this.translateY;
        if (event.currentTarget && event.currentTarget.setPointerCapture) {
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch (e) {
            // ignore pointer capture failure
          }
        }
      }
    },
    handlePointerMove(event) {
      if (!this.activePointers.has(event.pointerId)) return;
      this.activePointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      if (this.isPinching && this.activePointers.size >= 2) {
        const points = Array.from(this.activePointers.values()).slice(0, 2);
        const dist = Math.hypot(
          points[1].x - points[0].x,
          points[1].y - points[0].y,
        );
        if (this.pinchStartDistance > 8) {
          const nextScale = Math.min(
            MAX_SCALE,
            Math.max(
              MIN_SCALE,
              this.pinchStartScale * (dist / this.pinchStartDistance),
            ),
          );
          const centerX = (points[0].x + points[1].x) / 2;
          const centerY = (points[0].y + points[1].y) / 2;
          const nextX = this.pinchOriginX + (centerX - this.pinchStartCenterX);
          const nextY = this.pinchOriginY + (centerY - this.pinchStartCenterY);
          const clamped = this.clampTranslation(nextX, nextY, nextScale);
          this.scale = nextScale;
          this.translateX = clamped.x;
          this.translateY = clamped.y;
          this.suppressBackdropCloseUntil = Date.now() + 260;
        }
        return;
      }

      if (this.isDragging && this.activePointers.size === 1) {
        const dx = event.clientX - this.dragStartX;
        const dy = event.clientY - this.dragStartY;
        if (Math.hypot(dx, dy) > 4) {
          this.dragMoved = true;
        }
        const clamped = this.clampTranslation(
          this.dragOriginX + dx,
          this.dragOriginY + dy,
          this.scale,
        );
        this.translateX = clamped.x;
        this.translateY = clamped.y;
      }
    },
    handlePointerUp(event) {
      if (this.activePointers.has(event.pointerId)) {
        this.activePointers.delete(event.pointerId);
      }
      if (this.dragMoved || this.isPinching) {
        this.suppressBackdropCloseUntil = Date.now() + 260;
      }
      if (this.activePointers.size < 2) {
        this.isPinching = false;
      }
      if (this.activePointers.size === 0) {
        this.isDragging = false;
        this.dragMoved = false;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
.script-sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: 260;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: clamp(10px, 2vmin, 22px) clamp(10px, 2vmin, 20px)
    clamp(12px, 2.2vmin, 24px);
  box-sizing: border-box;
  background: rgba(5, 7, 12, 0.84);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.script-sheet-close {
  position: fixed;
  top: clamp(10px, 2vmin, 22px);
  right: clamp(10px, 2vmin, 22px);
  z-index: 270;
  width: clamp(32px, 4.8vmin, 48px);
  height: clamp(32px, 4.8vmin, 48px);
  border-radius: 999px;
  border: 1px solid rgba(224, 190, 124, 0.36);
  background: rgba(14, 16, 24, 0.78);
  color: rgba(245, 232, 200, 0.92);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: clamp(14px, 2vmin, 20px);
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    color 180ms ease,
    transform 160ms ease;

  &:hover {
    border-color: rgba(240, 205, 138, 0.78);
    background: rgba(34, 28, 18, 0.9);
    color: #f8e5b8;
  }

  &:active {
    transform: scale(0.94);
  }
}

.script-sheet-viewport {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
  cursor: zoom-in;

  &.is-zoomed {
    cursor: grab;
  }

  &.is-dragging {
    cursor: grabbing;
  }
}

.script-zoom-layer {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: center center;
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);

  &.is-interacting {
    transition: none;
  }
}

.script-card-stage {
  position: relative;
  width: min(94vw, 1100px);
  height: calc(100dvh - clamp(84px, 12vmin, 136px));

  &.is-3d {
    perspective: 1800px;
  }
}

.script-card-inner {
  position: relative;
  width: 100%;
  height: 100%;

  &.is-3d {
    transform-style: preserve-3d;
    transition: transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  &.is-3d.is-flipped {
    transform: rotateY(180deg);
  }
}

.script-face {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  &.is-3d {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
}

.script-face-back.is-3d,
.script-face-single.is-3d {
  transform: rotateY(0deg);
}

.script-face-front.is-3d {
  transform: rotateY(180deg);
}

.script-image {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 10px;
  border: 1px solid rgba(224, 190, 124, 0.32);
  box-shadow:
    0 20px 56px rgba(0, 0, 0, 0.68),
    0 0 24px rgba(212, 172, 98, 0.12);
  background: rgba(12, 14, 20, 0.6);
}

.script-loading,
.script-error {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px 26px;
  border-radius: 12px;
  border: 1px solid rgba(224, 190, 124, 0.24);
  background: rgba(12, 15, 22, 0.8);
  color: rgba(242, 226, 192, 0.88);
  font-size: 14px;
}

.script-spinner {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgba(224, 190, 124, 0.24);
  border-top-color: #e6c37a;
  animation: script-spin 0.8s linear infinite;
}

.script-sheet-actions {
  flex: 0 0 auto;
  margin-top: clamp(8px, 1.5vmin, 16px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: clamp(8px, 1.2vmin, 14px);
  padding: clamp(4px, 0.7vmin, 8px);
  border-radius: 999px;
  border: 1px solid rgba(224, 190, 124, 0.28);
  background: rgba(12, 15, 22, 0.82);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48);
  z-index: 270;
}

.script-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: clamp(36px, 5.4vmin, 52px);
  height: clamp(36px, 5.4vmin, 52px);
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(224, 190, 124, 0.34);
  background: rgba(24, 27, 36, 0.82);
  color: rgba(244, 232, 205, 0.94);
  font-size: clamp(14px, 2.1vmin, 21px);
  cursor: pointer;
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease,
    transform 150ms ease;

  &.is-primary {
    border-color: rgba(235, 198, 126, 0.62);
    background: linear-gradient(
      180deg,
      rgba(176, 134, 62, 0.34),
      rgba(116, 84, 34, 0.44)
    );
    color: #fae6bc;
  }

  &:hover {
    border-color: rgba(244, 210, 142, 0.84);
    background: linear-gradient(
      180deg,
      rgba(202, 156, 76, 0.44),
      rgba(136, 98, 40, 0.54)
    );
    color: #fff2d2;
    box-shadow: 0 0 14px rgba(226, 184, 102, 0.28);
  }

  &:active {
    transform: scale(0.94);
  }
}

.script-sheet-fade-enter-active,
.script-sheet-fade-leave-active {
  transition: opacity 220ms ease;
}

.script-sheet-fade-enter,
.script-sheet-fade-leave-to {
  opacity: 0;
}

@keyframes script-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .script-card-inner,
  .script-zoom-layer {
    transition: none;
  }
}
</style>
