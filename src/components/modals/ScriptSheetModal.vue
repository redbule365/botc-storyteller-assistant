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
        v-if="canFlip"
        type="button"
        class="script-sheet-flip"
        :title="isFlipped ? '翻转至正面' : '翻转至反面'"
        :aria-label="isFlipped ? '翻转至正面' : '翻转至反面'"
        @click.stop="toggleFlip"
      >
        <font-awesome-icon icon="exchange-alt" />
      </button>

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
        :class="{ 'is-zoomed': isZoomed, 'is-dragging': isDragging && dragMoved }"
        @wheel.prevent="handleWheel"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
      >
        <div
          class="script-zoom-layer"
          :class="{ 'is-interacting': isDragging && dragMoved }"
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
              <!-- Front Face (Role Sheet / Default initial side) -->
              <div
                v-if="frontUrl"
                v-show="isFlipping || !isFlipped"
                class="script-face script-face-front"
                :class="{ 'is-3d': isFlipping }"
                :aria-hidden="isFlipped ? 'true' : undefined"
              >
                <div v-if="!frontLoaded && !frontError" class="script-loading">
                  <span class="script-spinner" aria-hidden="true"></span>
                  <span>加载剧本图...</span>
                </div>
                <div v-else-if="frontError" class="script-error">
                  <font-awesome-icon icon="exclamation-triangle" />
                  <span>剧本正面图加载失败</span>
                </div>
                <img
                  ref="frontImage"
                  v-show="frontLoaded && !frontError"
                  class="script-image"
                  :src="frontUrl"
                  :alt="`${editionName} 剧本正面`"
                  draggable="false"
                  decoding="async"
                  @click.stop="handleImageClick"
                  @load="onFrontLoad"
                  @error="onFrontError"
                />
              </div>

              <!-- Back Face (Cover / Lazy-loaded after front loads or on flip) -->
              <div
                v-if="backUrl"
                v-show="isFlipping || isFlipped || !frontUrl"
                class="script-face"
                :class="[
                  frontUrl ? 'script-face-back' : 'script-face-single',
                  { 'is-3d': isFlipping },
                ]"
                :aria-hidden="frontUrl && !isFlipped ? 'true' : undefined"
              >
                <div
                  v-if="shouldLoadBack && !backLoaded && !backError"
                  class="script-loading"
                >
                  <span class="script-spinner" aria-hidden="true"></span>
                  <span>加载剧本图...</span>
                </div>
                <div v-else-if="backError" class="script-error">
                  <font-awesome-icon icon="exclamation-triangle" />
                  <span>剧本反面图加载失败</span>
                </div>
                <img
                  ref="backImage"
                  v-if="shouldLoadBack"
                  v-show="backLoaded && !backError"
                  class="script-image"
                  :src="backUrl"
                  :alt="`${editionName} 剧本反面`"
                  draggable="false"
                  decoding="async"
                  @click.stop="handleImageClick"
                  @load="onBackLoad"
                  @error="onBackError"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  </transition>
</template>

<script>
import { mapState } from "vuex";
import { resolveScriptImageUrl } from "../../editionsStorage";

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
      shouldLoadBack: false,
      backLoaded: false,
      backError: false,
      frontLoaded: false,
      frontError: false,
      scale: 1,
      translateX: 0,
      translateY: 0,
      keepZoomAfterFlip: false,
      isDragging: false,
      activePointerId: null,
      dragStartX: 0,
      dragStartY: 0,
      dragOriginX: 0,
      dragOriginY: 0,
      dragMoved: false,
      suppressImageClickUntil: 0,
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
        window.addEventListener("resize", this.handleResize);
      } else {
        window.removeEventListener("keydown", this.handleKeydown);
        window.removeEventListener("resize", this.handleResize);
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
    window.removeEventListener("resize", this.handleResize);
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
      this.shouldLoadBack = Boolean(!this.frontUrl && this.backUrl);
      this.resetZoom();
      this.clearPointerState();
    },
    clearPointerState() {
      this.activePointerId = null;
      this.isDragging = false;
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
      const shouldKeepZoom = this.isZoomed || this.keepZoomAfterFlip;
      this.keepZoomAfterFlip = shouldKeepZoom;
      if (!this.shouldLoadBack) {
        this.shouldLoadBack = true;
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

      if (shouldKeepZoom) {
        this.$nextTick(() => {
          if (this.keepZoomAfterFlip && this.isSideLoaded(nextTarget)) {
            this.syncZoomForSide(nextTarget);
          }
        });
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
      if (this.keepZoomAfterFlip && this.isSideLoaded(this.isFlipped)) {
        this.$nextTick(() => {
          if (this.keepZoomAfterFlip && this.isSideLoaded(this.isFlipped)) {
            this.syncZoomForSide(this.isFlipped);
            this.keepZoomAfterFlip = false;
          }
        });
      }
    },
    isSideLoaded(flipped) {
      if (!this.frontUrl) return this.backLoaded && !this.backError;
      if (!this.backUrl) return this.frontLoaded && !this.frontError;
      return flipped
        ? this.backLoaded && !this.backError
        : this.frontLoaded && !this.frontError;
    },
    onFrontLoad() {
      this.frontLoaded = true;
      this.frontError = false;
      if (this.backUrl && !this.shouldLoadBack) {
        this.shouldLoadBack = true;
      }
      if (this.keepZoomAfterFlip && !this.flipTarget) {
        this.$nextTick(() => {
          if (this.keepZoomAfterFlip && !this.flipTarget) {
            this.syncZoomForSide(false);
            if (!this.isFlipping) {
              this.keepZoomAfterFlip = false;
            }
          }
        });
      }
    },
    onFrontError() {
      this.frontError = true;
      this.frontLoaded = false;
      if (this.backUrl && !this.shouldLoadBack) {
        this.shouldLoadBack = true;
      }
    },
    onBackLoad() {
      this.backLoaded = true;
      this.backError = false;
      if (this.keepZoomAfterFlip && this.flipTarget) {
        this.$nextTick(() => {
          if (this.keepZoomAfterFlip && this.flipTarget) {
            this.syncZoomForSide(true);
            if (!this.isFlipping) {
              this.keepZoomAfterFlip = false;
            }
          }
        });
      }
    },
    onBackError() {
      this.backError = true;
      this.backLoaded = false;
    },
    resetZoom() {
      this.scale = 1;
      this.translateX = 0;
      this.translateY = 0;
      this.keepZoomAfterFlip = false;
    },
    getImageElForSide(flipped = this.isFlipped) {
      if (!this.frontUrl) return this.$refs.backImage || null;
      if (!this.backUrl) return this.$refs.frontImage || null;
      return flipped
        ? this.$refs.backImage || null
        : this.$refs.frontImage || null;
    },
    getActiveImageEl() {
      return this.getImageElForSide(this.isFlipped);
    },
    getFitWidthScale(flipped = this.isFlipped) {
      const img = this.getImageElForSide(flipped);
      if (!img) return 1;
      const baseWidth = img.offsetWidth;
      if (!baseWidth) return 1;
      const viewport = this.$refs.viewport;
      const vw = viewport ? viewport.clientWidth : window.innerWidth;
      if (!vw) return 1;
      const fitScale = vw / baseWidth;
      return fitScale > 1.02 ? Number(fitScale.toFixed(4)) : 1;
    },
    clampTranslation(tx, ty, scale, flipped = this.isFlipped) {
      if (scale <= 1.01) {
        return { x: 0, y: 0 };
      }
      const viewport = this.$refs.viewport;
      const vw = viewport ? viewport.clientWidth : window.innerWidth;
      const vh = viewport ? viewport.clientHeight : window.innerHeight;
      const img = this.getImageElForSide(flipped);
      const baseW = img && img.offsetWidth ? img.offsetWidth : vw;
      const baseH = img && img.offsetHeight ? img.offsetHeight : vh;
      const maxX = Math.max(0, (baseW * scale - vw) / 2);
      const maxY = Math.max(0, (baseH * scale - vh) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, tx)),
        y: Math.min(maxY, Math.max(-maxY, ty)),
      };
    },
    syncZoomForSide(flipped = this.isFlipped) {
      const fitScale = this.getFitWidthScale(flipped);
      if (fitScale <= 1.02) {
        this.resetZoom();
        return;
      }
      const clamped = this.clampTranslation(
        0,
        this.translateY,
        fitScale,
        flipped,
      );
      this.scale = fitScale;
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handleResize() {
      if (!this.isZoomed) return;
      const fitScale = this.getFitWidthScale();
      if (fitScale <= 1.02) {
        this.resetZoom();
        return;
      }
      const clamped = this.clampTranslation(
        this.translateX,
        this.translateY,
        fitScale,
      );
      this.scale = fitScale;
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handleImageClick(event) {
      if (this.isFlipping) return;
      if (Date.now() < this.suppressImageClickUntil) return;
      if (this.isZoomed) {
        this.resetZoom();
        return;
      }
      const fitScale = this.getFitWidthScale();
      if (fitScale <= 1.02) return;

      let nextY = 0;
      if (this.$refs.viewport && event) {
        const rect = this.$refs.viewport.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const dy = event.clientY - centerY;
        nextY = dy * (1 - fitScale);
      }

      const clamped = this.clampTranslation(0, nextY, fitScale);
      this.scale = fitScale;
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handleWheel(event) {
      if (!this.isZoomed) return;
      const clamped = this.clampTranslation(
        this.translateX - event.deltaX,
        this.translateY - event.deltaY,
        this.scale,
      );
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handlePointerDown(event) {
      if (event.button && event.button !== 0) return;
      if (!this.isZoomed || this.activePointerId !== null) return;
      this.activePointerId = event.pointerId;
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = event.clientX;
      this.dragStartY = event.clientY;
      this.dragOriginX = this.translateX;
      this.dragOriginY = this.translateY;
    },
    handlePointerMove(event) {
      if (!this.isDragging || event.pointerId !== this.activePointerId) return;
      const dx = event.clientX - this.dragStartX;
      const dy = event.clientY - this.dragStartY;
      if (!this.dragMoved && Math.hypot(dx, dy) > 4) {
        this.dragMoved = true;
        if (event.currentTarget && event.currentTarget.setPointerCapture) {
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch (e) {
            // ignore pointer capture failure
          }
        }
      }
      if (!this.dragMoved) return;
      const clamped = this.clampTranslation(
        this.dragOriginX + dx,
        this.dragOriginY + dy,
        this.scale,
      );
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    handlePointerUp(event) {
      if (event.pointerId !== this.activePointerId) return;
      if (this.dragMoved) {
        const until = Date.now() + 260;
        this.suppressImageClickUntil = until;
        this.suppressBackdropCloseUntil = until;
      }
      this.activePointerId = null;
      this.isDragging = false;
      this.dragMoved = false;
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
  padding: clamp(10px, 2vmin, 22px) 0 clamp(12px, 2.2vmin, 24px);
  box-sizing: border-box;
  background: rgba(5, 7, 12, 0.84);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.script-sheet-flip,
.script-sheet-close {
  position: fixed;
  top: clamp(10px, 2vmin, 22px);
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
    box-shadow 180ms ease,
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

.script-sheet-flip {
  left: clamp(10px, 2vmin, 22px);
  border-color: rgba(235, 198, 126, 0.62);
  background: linear-gradient(
    180deg,
    rgba(176, 134, 62, 0.34),
    rgba(116, 84, 34, 0.44)
  );
  color: #fae6bc;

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
}

.script-sheet-close {
  right: clamp(10px, 2vmin, 22px);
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
  height: 100%;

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

.script-face-front.is-3d,
.script-face-single.is-3d {
  transform: rotateY(0deg);
}

.script-face-back.is-3d {
  transform: rotateY(180deg);
}

.script-image {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  cursor: zoom-in;
  border-radius: 10px;
  border: 1px solid rgba(224, 190, 124, 0.32);
  box-shadow:
    0 20px 56px rgba(0, 0, 0, 0.68),
    0 0 24px rgba(212, 172, 98, 0.12);
  background: rgba(12, 14, 20, 0.6);
}

.script-sheet-viewport.is-zoomed .script-image {
  cursor: zoom-out;
}

.script-sheet-viewport.is-dragging .script-image {
  cursor: grabbing;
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
