<template>
  <div
    class="cue-fullscreen"
    :class="[`theme-${theme}`, { 'hud-hidden': hudHidden }]"
    role="dialog"
    aria-modal="true"
    aria-label="夜间亮牌全屏展示"
  >
    <!-- Top floating HUD (subtle, never leaks grimoire behind) -->
    <div class="cue-hud" :class="{ hidden: hudHidden }" @click.stop>
      <div class="hud-group hud-group-left">
        <button
          class="hud-btn hud-icon-btn"
          type="button"
          :class="{ active: flipped }"
          @click="$emit('toggle-flip')"
          :aria-label="flipped ? '已翻转 180°' : '翻转 180°'"
          title="将展示画面旋转 180°，适合平板平放桌面展示给对面玩家"
        >
          <font-awesome-icon icon="redo-alt" />
        </button>
        <button
          class="hud-btn hud-icon-btn"
          type="button"
          @click="$emit('toggle-theme')"
          :aria-label="
            theme === 'dark' ? '切换经典羊皮纸浅色' : '切换暗夜护眼深色'
          "
          :title="theme === 'dark' ? '切换经典羊皮纸浅色' : '切换暗夜护眼深色'"
        >
          <font-awesome-icon :icon="theme === 'dark' ? 'sun' : 'cloud-moon'" />
        </button>
        <button
          class="hud-btn hud-icon-btn"
          type="button"
          @click="hudHidden = true"
          aria-label="隐藏顶栏进入纯净展示"
          title="隐藏顶栏进入纯净展示（点击屏幕可唤回）"
        >
          <font-awesome-icon icon="lock" />
        </button>
      </div>

      <div
        v-if="cards.length > 1 || isNumericCard"
        class="hud-group hud-group-center"
      >
        <button
          v-if="cards.length > 1"
          class="hud-btn hud-icon-btn"
          type="button"
          :disabled="activeIndex <= 0"
          @click="prevCard"
          aria-label="上一张卡片"
          title="上一张卡片"
        >
          <font-awesome-icon icon="forward" flip="horizontal" />
        </button>
        <span v-if="cards.length > 1" class="hud-counter">
          {{ activeIndex + 1 }} / {{ cards.length }}
        </span>
        <button
          v-if="cards.length > 1"
          class="hud-btn hud-icon-btn"
          type="button"
          :disabled="activeIndex >= cards.length - 1"
          @click="nextCard"
          aria-label="下一张卡片"
          title="下一张卡片"
        >
          <font-awesome-icon icon="forward" />
        </button>
        <div v-if="isNumericCard" class="hud-number-stepper">
          <button
            class="hud-btn hud-step-btn"
            type="button"
            :disabled="currentNumericValue <= 0"
            @click="adjustNumber(-1)"
            title="数字减 1"
            aria-label="数字减 1"
          >
            −
          </button>
          <span class="hud-counter hud-number-value">
            {{ currentNumericValue }}
          </span>
          <button
            class="hud-btn hud-step-btn"
            type="button"
            @click="adjustNumber(1)"
            title="数字加 1"
            aria-label="数字加 1"
          >
            +
          </button>
        </div>
      </div>

      <div class="hud-group hud-group-right">
        <button
          class="hud-btn hud-icon-btn"
          type="button"
          :disabled="!canOpenCopy"
          @click="$emit('open-copy', activeCard)"
          aria-label="跳转至后台角色指引文案"
          :title="
            canOpenCopy
              ? '跳转至后台对应角色指引文案'
              : '当前卡片未关联角色指引文案'
          "
        >
          <font-awesome-icon icon="book-open" />
        </button>
        <button
          class="hud-btn hud-icon-btn"
          type="button"
          @click="$emit('open-admin', activeCard)"
          aria-label="打开卡片编辑界面"
          title="打开亮牌卡片配置后台（定位当前卡片）"
        >
          <font-awesome-icon icon="pen" />
        </button>
        <button
          class="hud-btn hud-icon-btn exit"
          type="button"
          @click="$emit('close')"
          aria-label="关闭全屏并返回魔典"
          title="关闭全屏并返回魔典"
        >
          <font-awesome-icon icon="times" />
        </button>
      </div>
    </div>

    <!-- Main display stage: tapping outside card frame returns to grimoire (clean-screen restores HUD first) -->
    <div
      class="cue-stage"
      :class="{
        flipped,
        'can-swipe': cards.length > 1,
        'is-dragging': isDragging,
      }"
      @click="handleStageTap"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @wheel="onWheel"
    >
      <div v-if="cards.length" ref="trackViewport" class="cue-track-viewport">
        <div class="cue-track" :style="trackStyle">
          <div
            v-for="item in slideItems"
            :key="item.key"
            class="cue-slide"
            @click="handleStageTap"
          >
            <div class="cue-card-frame">
              <div
                class="cue-card-text"
                :class="{ 'has-roles': item.roles.length > 0 }"
                :style="item.textStyle"
              >
                <div
                  v-for="(line, lineIdx) in item.parsedLines"
                  :key="lineIdx"
                  class="cue-line"
                >
                  <template v-if="line.length">
                    <SeatText
                      v-for="(seg, segIdx) in line"
                      :key="segIdx"
                      :style="
                        seg.color
                          ? { color: seg.color, '--sa-seat-bg': seg.color }
                          : null
                      "
                      :text="seg.text"
                    />
                  </template>
                  <br v-else />
                </div>
              </div>

              <div v-if="item.roles.length" class="cue-roles-row">
                <div
                  v-for="role in item.roles"
                  :key="role.id"
                  class="cue-role-item"
                >
                  <div class="cue-role-token" :class="[role.team]">
                    <Token :role="role" />
                  </div>
                  <span class="cue-role-name">{{ role.name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="cards.length > 1 && !hudHidden" class="cue-dots" @click.stop>
        <button
          v-for="(card, idx) in cards"
          :key="card.id || idx"
          type="button"
          class="cue-dot"
          :class="{ active: idx === activeIndex }"
          :aria-label="`切换到第 ${idx + 1} 张卡片`"
          @click="$emit('change-index', idx)"
        ></button>
      </div>
    </div>

    <!-- Subtle restore hint when in clean-screen mode -->
    <button
      v-if="hudHidden"
      class="restore-hud-pill"
      type="button"
      @click.stop="hudHidden = false"
      title="显示控制栏"
    >
      <font-awesome-icon icon="lock" />
      <span>点击唤出控制栏</span>
    </button>
  </div>
</template>

<script>
import Token from "@/components/Token";
import SeatText from "./SeatText";
import { getCuePlainPreview, parseCueRichLines } from "../cue/storage";

export default {
  name: "CueFullscreen",
  components: { SeatText, Token },
  props: {
    cards: {
      type: Array,
      default: () => [],
    },
    activeIndex: {
      type: Number,
      default: 0,
    },
    theme: {
      type: String,
      default: "dark",
    },
    flipped: {
      type: Boolean,
      default: false,
    },
    canOpenCopy: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      hudHidden: false,
      pointerId: null,
      pointerStartX: 0,
      pointerStartY: 0,
      pointerStartAt: 0,
      pointerLockedAxis: "",
      isDragging: false,
      dragOffsetPx: 0,
      lastSwipeAt: 0,
      lastWheelAt: 0,
      numberOverrides: {},
    };
  },
  watch: {
    cards() {
      this.numberOverrides = {};
      this.resetDragState();
    },
  },
  computed: {
    activeCard() {
      return this.cards[this.activeIndex] || this.cards[0] || null;
    },
    activeCardKey() {
      if (!this.activeCard) return "";
      return this.activeCard.id || String(this.activeIndex);
    },
    cardRoles() {
      return (this.activeCard?.roles || []).filter((role) => role && role.id);
    },
    baseNumericValue() {
      if (!this.activeCard || this.cardRoles.length) return null;
      const plain = getCuePlainPreview(this.activeCard.content);
      return /^\d+$/.test(plain) ? Number(plain) : null;
    },
    isNumericCard() {
      return this.baseNumericValue !== null;
    },
    currentNumericValue() {
      if (!this.isNumericCard) return null;
      if (
        Object.prototype.hasOwnProperty.call(
          this.numberOverrides,
          this.activeCardKey,
        )
      ) {
        return this.numberOverrides[this.activeCardKey];
      }
      return this.baseNumericValue;
    },
    trackStyle() {
      return {
        transform: `translate3d(calc(${-this.activeIndex * 100}% + ${
          this.dragOffsetPx
        }px), 0, 0)`,
        transition: this.isDragging
          ? "none"
          : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
      };
    },
    slideItems() {
      return this.cards.map((card, idx) => {
        const key = card?.id || String(idx);
        const roles = (card?.roles || []).filter((role) => role && role.id);
        const plain = getCuePlainPreview(card?.content);
        const isNumeric = !roles.length && /^\d+$/.test(plain);
        const hasOverride =
          isNumeric &&
          Object.prototype.hasOwnProperty.call(this.numberOverrides, key);
        const effectiveContent = hasOverride
          ? String(card?.content || "")
              .split(/(<[^>]+>)/g)
              .map((part) =>
                part.startsWith("<") && part.endsWith(">")
                  ? part
                  : part.replace(/\d+/, String(this.numberOverrides[key])),
              )
              .join("")
          : card?.content || "";
        const parsedLines = parseCueRichLines(effectiveContent, this.theme);
        let textStyle;
        if (isNumeric) {
          textStyle = {
            fontSize: "clamp(120px, 34vmin, 300px)",
            lineHeight: "1.05",
            letterSpacing: "0",
          };
        } else {
          const base = Number(card?.fontSize) || 52;
          const scale = roles.length ? 1.55 : 2.15;
          const targetPx = Math.min(Math.round(base * scale), 148);
          const minPx = Math.max(28, Math.round(targetPx * 0.42));
          textStyle = {
            fontSize: `clamp(${minPx}px, ${Math.round(
              base * 0.19,
            )}vmin, ${targetPx}px)`,
          };
        }
        return {
          key,
          roles,
          parsedLines,
          textStyle,
        };
      });
    },
  },
  methods: {
    prevCard() {
      if (this.activeIndex > 0) {
        this.$emit("change-index", this.activeIndex - 1);
      }
    },
    nextCard() {
      if (this.activeIndex < this.cards.length - 1) {
        this.$emit("change-index", this.activeIndex + 1);
      }
    },
    adjustNumber(delta) {
      if (!this.isNumericCard || !this.activeCardKey) return;
      const next = Math.max(0, (this.currentNumericValue ?? 0) + delta);
      this.$set(this.numberOverrides, this.activeCardKey, next);
    },
    handleStageTap(event) {
      if (Date.now() - this.lastSwipeAt < 350) {
        return;
      }
      if (this.hudHidden) {
        this.hudHidden = false;
        return;
      }
      if (event.target === event.currentTarget) {
        this.$emit("close");
      }
    },
    resetDragState() {
      this.pointerId = null;
      this.pointerLockedAxis = "";
      this.isDragging = false;
      this.dragOffsetPx = 0;
    },
    onPointerDown(event) {
      if (this.cards.length <= 1) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target.closest(".cue-dots, .cue-hud, .restore-hud-pill")) {
        return;
      }
      this.pointerId = event.pointerId;
      this.pointerStartX = event.clientX;
      this.pointerStartY = event.clientY;
      this.pointerStartAt = Date.now();
      this.pointerLockedAxis = "";
      this.isDragging = false;
      this.dragOffsetPx = 0;
    },
    onPointerMove(event) {
      if (this.pointerId === null || event.pointerId !== this.pointerId) return;
      const dx = event.clientX - this.pointerStartX;
      const dy = event.clientY - this.pointerStartY;
      if (!this.pointerLockedAxis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          this.pointerLockedAxis = "x";
          this.isDragging = true;
          if (event.currentTarget.setPointerCapture) {
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch (e) {
              // ignore capture error on synthetic/unsupported events
            }
          }
        } else {
          this.pointerLockedAxis = "y";
          return;
        }
      }
      if (this.pointerLockedAxis !== "x") return;
      const effectiveDx = this.flipped ? -dx : dx;
      const atStart = this.activeIndex <= 0 && effectiveDx > 0;
      const atEnd =
        this.activeIndex >= this.cards.length - 1 && effectiveDx < 0;
      this.dragOffsetPx = atStart || atEnd ? effectiveDx * 0.28 : effectiveDx;
    },
    onPointerUp(event) {
      if (this.pointerId === null || event.pointerId !== this.pointerId) return;
      const wasDragging = this.isDragging;
      const dx = event.clientX - this.pointerStartX;
      const effectiveDx = this.flipped ? -dx : dx;
      const elapsed = Math.max(1, Date.now() - this.pointerStartAt);
      const velocity = Math.abs(effectiveDx) / elapsed;
      const viewportWidth = this.$refs.trackViewport?.clientWidth || 640;
      const threshold = Math.min(120, Math.max(48, viewportWidth * 0.16));

      this.resetDragState();

      if (!wasDragging) return;
      this.lastSwipeAt = Date.now();
      const shouldSwitch =
        Math.abs(effectiveDx) >= threshold ||
        (velocity > 0.38 && Math.abs(effectiveDx) > 24);
      if (!shouldSwitch) return;
      if (effectiveDx < 0) {
        this.nextCard();
      } else {
        this.prevCard();
      }
    },
    onPointerCancel(event) {
      if (this.pointerId !== null && event.pointerId === this.pointerId) {
        this.resetDragState();
      }
    },
    onWheel(event) {
      if (this.cards.length <= 1) return;
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      const useHorizontal = absX >= 24 && absX > absY * 1.2;
      const useVertical = !useHorizontal && absY >= 24 && absY > absX * 1.2;
      if (!useHorizontal && !useVertical) return;

      if (useVertical) {
        const cardFrame = event.target?.closest?.(".cue-card-frame");
        if (cardFrame && cardFrame.scrollHeight > cardFrame.clientHeight + 2) {
          const atTop = cardFrame.scrollTop <= 1;
          const atBottom =
            cardFrame.scrollTop + cardFrame.clientHeight >=
            cardFrame.scrollHeight - 1;
          if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
            return;
          }
        }
      }

      const now = Date.now();
      if (now - this.lastWheelAt < 450) return;
      event.preventDefault();
      this.lastWheelAt = now;
      const rawDelta = useHorizontal ? event.deltaX : event.deltaY;
      const effectiveDelta =
        useHorizontal && this.flipped ? -rawDelta : rawDelta;
      if (effectiveDelta > 0) {
        this.nextCard();
      } else {
        this.prevCard();
      }
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f3dca8;

.cue-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y;

  &.theme-dark {
    background: radial-gradient(
      80% 70% at 50% 48%,
      #18131d 0%,
      #0b090f 65%,
      #060508 100%
    );
    color: #fff6e5;
  }

  &.theme-parchment {
    background: radial-gradient(
      85% 75% at 50% 48%,
      #fbf6ec 0%,
      #efe5cf 68%,
      #e2d3b5 100%
    );
    color: #543419;
  }
}

.cue-hud {
  position: relative;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: max(12px, env(safe-area-inset-top)) 16px 10px;
  background: rgba(8, 7, 11, 0.72);
  border-bottom: 1px solid rgba($gold, 0.22);
  transition:
    opacity 200ms ease,
    transform 200ms ease;

  .theme-parchment & {
    background: rgba(235, 223, 200, 0.88);
    border-bottom-color: rgba(122, 107, 142, 0.35);
  }

  &.hidden {
    opacity: 0;
    pointer-events: none;
    transform: translateY(-100%);
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
  }
}

.hud-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hud-group-center {
  justify-content: center;
}

.hud-counter {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: $gold-bright;
  padding: 0 6px;

  .theme-parchment & {
    color: #5a4a7a;
  }
}

.hud-number-stepper {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.hud-step-btn {
  min-width: 40px;
  padding: 6px 12px;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
}

.hud-number-value {
  min-width: 24px;
  text-align: center;
}

.hud-btn {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.32);
  background: rgba(28, 23, 32, 0.85);
  color: #efe4cc;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background 150ms ease,
    color 150ms ease;

  .theme-parchment & {
    border-color: rgba(122, 107, 142, 0.5);
    background: rgba(250, 246, 240, 0.92);
    color: #5a3a1e;
  }

  &:hover:not(:disabled) {
    border-color: $gold-bright;
    color: #fff;
  }

  .theme-parchment &:hover:not(:disabled) {
    border-color: #5a4a7a;
    color: #3d2410;
  }

  &.active {
    border-color: $gold-bright;
    background: rgba($gold, 0.24);
    color: #fff8e8;
  }

  .theme-parchment &.active {
    background: #6f5d87;
    border-color: #5a4a7a;
    color: #fff8ea;
  }

  &.exit {
    border-color: rgba($demon, 0.68);
    background: rgba($demon, 0.22);
    color: #ffd5d5;
  }

  .theme-parchment &.exit {
    border-color: rgba(176, 46, 46, 0.65);
    background: rgba(192, 57, 43, 0.14);
    color: #8f1d14;
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  &.hud-icon-btn {
    min-width: 40px;
    padding: 6px;
    justify-content: center;
  }
}

.cue-stage {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
  overflow: hidden;
  transition: transform 280ms ease;

  &.can-swipe {
    cursor: grab;
  }

  &.is-dragging {
    cursor: grabbing;
  }

  &.flipped {
    transform: rotate(180deg);
  }
}

.cue-track-viewport {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
}

.cue-track {
  display: flex;
  width: 100%;
  height: 100%;
  will-change: transform;
}

.cue-slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  padding: 0 clamp(20px, 5vw, 64px);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
}

.cue-card-frame {
  width: min(1100px, 100%);
  max-height: 100%;
  padding: clamp(24px, 4.5vmin, 64px);
  border-radius: 24px;
  border: 2px solid rgba($gold, 0.32);
  background: linear-gradient(
    180deg,
    rgba(255, 244, 218, 0.045),
    rgba(255, 244, 218, 0.015)
  );
  box-shadow:
    inset 0 0 0 1px rgba($gold, 0.14),
    0 24px 64px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(18px, 3.6vmin, 42px);
  text-align: center;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba($gold-bright, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
    margin: 8px 0;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba($gold-bright, 0.28);
    border-radius: 999px;

    &:hover {
      background: rgba($gold-bright, 0.5);
    }
  }

  .theme-parchment & {
    border: 4px solid #7a6b8e;
    background: linear-gradient(135deg, #f3ead8 0%, #fcf8f2 100%);
    box-shadow:
      inset 0 0 24px rgba(122, 107, 142, 0.12),
      0 20px 60px rgba(68, 48, 24, 0.22);
    scrollbar-color: rgba(122, 107, 142, 0.42) transparent;

    &::-webkit-scrollbar-thumb {
      background: rgba(122, 107, 142, 0.36);

      &:hover {
        background: rgba(122, 107, 142, 0.58);
      }
    }
  }
}

.cue-card-text {
  font-weight: 800;
  line-height: 1.32;
  letter-spacing: 0.03em;
  word-break: break-word;
  max-width: 100%;
  text-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);

  .theme-parchment & {
    text-shadow: 0 2px 6px rgba(90, 58, 30, 0.12);
  }

  .cue-line {
    min-height: 0.6em;
  }

  ::v-deep .sa-seat-sup {
    font-size: 0.36em;
    min-width: 1.34em;
    height: 1.34em;
    padding: 0 0.22em;
    transform: translateY(-1.25em);
    margin-right: 0.12em;
    background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.22) 0%,
        rgba(0, 0, 0, 0.14) 100%
      ),
      var(--sa-seat-bg, #fff6e5);
    color: #1a130b;
  }

  .theme-parchment & ::v-deep .sa-seat-sup {
    background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.16) 0%,
        rgba(0, 0, 0, 0.18) 100%
      ),
      var(--sa-seat-bg, #543419);
    color: #fbf6ec;
  }
}

.cue-roles-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: clamp(16px, 4vw, 48px);
  width: 100%;
}

.cue-role-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.cue-role-token {
  width: clamp(92px, 18vmin, 168px);
  height: clamp(92px, 18vmin, 168px);
  border-radius: 50%;
  padding: 4px;
  pointer-events: none;

  &.townsfolk {
    box-shadow: 0 0 24px rgba($townsfolk, 0.62);
  }
  &.outsider {
    box-shadow: 0 0 24px rgba($outsider, 0.62);
  }
  &.minion {
    box-shadow: 0 0 24px rgba($minion, 0.62);
  }
  &.demon {
    box-shadow: 0 0 24px rgba($demon, 0.68);
  }

  ::v-deep .token {
    width: 100%;
    height: 100%;
    position: relative;
    cursor: default;

    .ability {
      display: none;
    }
  }
}

.cue-role-name {
  font-size: clamp(20px, 3.2vmin, 32px);
  font-weight: 700;
  letter-spacing: 0.05em;
  color: $gold-bright;

  .theme-parchment & {
    color: #543419;
  }
}

.cue-dots {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
}

.cue-dot {
  width: 11px;
  height: 11px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba($gold, 0.55);
  background: transparent;
  cursor: pointer;
  transition:
    transform 150ms ease,
    background 150ms ease;

  &.active {
    background: $gold-bright;
    transform: scale(1.25);
  }

  .theme-parchment & {
    border-color: rgba(122, 107, 142, 0.7);
    &.active {
      background: #6f5d87;
    }
  }
}

.restore-hud-pill {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  right: 14px;
  z-index: 6;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.2);
  background: rgba(16, 13, 20, 0.55);
  color: rgba(239, 228, 204, 0.52);
  font: inherit;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;

  .theme-parchment & {
    border-color: rgba(122, 107, 142, 0.3);
    background: rgba(242, 232, 212, 0.65);
    color: rgba(90, 58, 30, 0.55);
  }
}

@media (max-width: 640px) {
  .cue-hud {
    padding: max(8px, env(safe-area-inset-top)) 10px 8px;
  }
  .hud-group-center {
    order: 3;
    flex-basis: 100%;
    justify-content: center;
  }
  .hud-btn {
    min-height: 36px;
    padding: 5px 10px;
    font-size: 13px;

    &.hud-icon-btn {
      min-width: 36px;
      padding: 5px;
    }
  }
}
</style>
