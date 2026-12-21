<template>
  <div class="nomination-overlay-root">
    <transition name="nomination-hint-fade" mode="out-in">
      <div
        v-if="dawnAnnouncement"
        key="dawn"
        class="nomination-mode-toast is-dawn"
        role="status"
        aria-live="polite"
      >
        <span class="dawn-toast-text">
          <template v-if="dawnAnnouncement.kind === 'execution'">
            <span>今天 </span>
            <span class="dawn-toast-names">{{ dawnAnnouncement.name }}</span>
            <span> 被</span>
            <span class="dawn-toast-word is-death">处决</span>
            <span>了</span>
            <template v-if="dawnAnnouncement.survived">
              <span class="dawn-toast-sep">，</span>
              <span>但没有死亡</span>
            </template>
          </template>
          <template v-else-if="dawnAnnouncement.kind === 'death'">
            <span class="dawn-toast-names">{{
              dawnAnnouncement.names.join("、")
            }}</span>
            <span> </span>
            <span class="dawn-toast-word is-death">死亡</span>
            <span>了</span>
          </template>
          <template
            v-else-if="
              dawnAnnouncement.deaths.length || dawnAnnouncement.revivals.length
            "
          >
            <span>昨夜 </span>
            <template v-if="dawnAnnouncement.deaths.length">
              <span class="dawn-toast-names">{{
                dawnAnnouncement.deaths.join("、")
              }}</span>
              <span class="dawn-toast-word is-death"> 死亡</span>
            </template>
            <span
              v-if="
                dawnAnnouncement.deaths.length &&
                dawnAnnouncement.revivals.length
              "
              class="dawn-toast-sep"
              >，</span
            >
            <template v-if="dawnAnnouncement.revivals.length">
              <span class="dawn-toast-names">{{
                dawnAnnouncement.revivals.join("、")
              }}</span>
              <span class="dawn-toast-word is-revival"> 复活</span>
            </template>
          </template>
          <span v-else class="dawn-toast-label">昨夜平安夜，无人死亡</span>
        </span>
      </div>
      <div
        v-else-if="nominationNotice || (isNominatingDay && showNominationHint)"
        key="nomination"
        class="nomination-mode-toast"
        :class="{ 'is-warn': Boolean(nominationNotice) }"
        role="status"
        aria-live="polite"
      >
        <font-awesome-icon
          :icon="nominationNotice ? 'exclamation-triangle' : 'hand-point-right'"
        />
        <span>{{ nominationNotice || "按住圆牌拖向目标提名 · 单击自提" }}</span>
      </div>
    </transition>

    <transition name="nomination-guide-fade">
      <div
        v-if="ghostGuide && isNominatingDay && !nominationDragSession.active"
        :key="ghostGuide.key"
        class="nomination-ghost-guide"
        aria-hidden="true"
      >
        <svg class="nomination-arrow-svg">
          <defs>
            <marker
              id="nom-guide-arrow"
              viewBox="0 0 12 12"
              refX="8.5"
              refY="6"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill="#f5cf74" />
            </marker>
          </defs>
          <circle
            class="nomination-guide-origin-ring"
            :cx="ghostGuide.startX"
            :cy="ghostGuide.startY"
            r="16"
          />
          <circle
            class="nomination-guide-origin-dot"
            :cx="ghostGuide.startX"
            :cy="ghostGuide.startY"
            r="5"
          />
          <circle
            class="nomination-guide-target-ring"
            :cx="ghostGuide.endX"
            :cy="ghostGuide.endY"
            r="18"
          />
          <path
            class="nomination-guide-glow"
            :d="ghostGuide.pathD"
            pathLength="100"
          />
          <path
            class="nomination-guide-line"
            :d="ghostGuide.pathD"
            pathLength="100"
            marker-end="url(#nom-guide-arrow)"
          />
          <g class="nomination-guide-cursor">
            <circle class="nomination-guide-cursor-halo" r="13" />
            <circle class="nomination-guide-cursor-core" r="5.5" />
            <animateMotion
              dur="1.65s"
              repeatCount="2"
              fill="freeze"
              keyPoints="0;0;1;1"
              keyTimes="0;0.14;0.78;1"
              calcMode="spline"
              keySplines="0 0 1 1;0.22 1 0.36 1;0 0 1 1"
              :path="ghostGuide.pathD"
            />
          </g>
        </svg>
      </div>
    </transition>

    <div
      v-if="nominationDragOverlay"
      class="nomination-drag-overlay"
      aria-hidden="true"
    >
      <svg class="nomination-arrow-svg">
        <defs>
          <marker
            id="nom-arrow-head-aim"
            viewBox="0 0 12 12"
            refX="9"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill="#f5cf74" />
          </marker>
          <marker
            id="nom-arrow-head-ready"
            viewBox="0 0 12 12"
            refX="9"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill="#6ee7b7" />
          </marker>
        </defs>
        <path
          class="nomination-arrow-glow"
          :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
          :d="nominationDragOverlay.pathD"
        />
        <path
          class="nomination-arrow-line"
          :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
          :d="nominationDragOverlay.pathD"
          :marker-end="
            nominationDragOverlay.hasTarget
              ? 'url(#nom-arrow-head-ready)'
              : 'url(#nom-arrow-head-aim)'
          "
        />
        <circle
          class="nomination-arrow-origin"
          :cx="nominationDragOverlay.startX"
          :cy="nominationDragOverlay.startY"
          r="6"
        />
      </svg>
      <div
        class="nomination-drag-badge"
        :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
        :style="{
          left: `${nominationDragOverlay.badgeX}px`,
          top: `${nominationDragOverlay.badgeY}px`,
        }"
      >
        <span class="nomination-drag-badge-main">{{
          nominationDragOverlay.label
        }}</span>
        <span
          v-if="nominationDragOverlay.warningText"
          class="nomination-drag-badge-warn"
        >
          {{ nominationDragOverlay.warningText }}
        </span>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";

export default {
  name: "NominationOverlay",
  props: {
    showNominationHint: {
      type: Boolean,
      default: false,
    },
    showNominationGuide: {
      type: Boolean,
      default: false,
    },
    nominationNotice: {
      type: String,
      default: "",
    },
    nominationDragSession: {
      type: Object,
      required: true,
    },
    dawnAnnouncement: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      ghostGuide: null,
    };
  },
  computed: {
    ...mapState("players", ["players"]),
    ...mapGetters("storyteller", [
      "isNominatingDay",
      "dayNominatorIndexes",
      "dayNomineeIndexes",
    ]),
    nominationDragOverlay() {
      const drag = this.nominationDragSession;
      if (!this.isNominatingDay || !drag.active || !drag.hasMoved) return null;
      const fromIndex = drag.fromIndex;
      if (fromIndex < 0 || !this.players[fromIndex]) return null;
      const hasTarget =
        drag.overIndex >= 0 &&
        (drag.overIndex !== fromIndex || drag.leftOrigin);
      const endX =
        hasTarget && typeof drag.targetX === "number"
          ? drag.targetX
          : drag.pointerX;
      const endY =
        hasTarget && typeof drag.targetY === "number"
          ? drag.targetY
          : drag.pointerY;
      const pathD = `M ${drag.startX} ${drag.startY} L ${endX} ${endY}`;

      const fromShort = `${fromIndex + 1}号`;
      let label = `${fromShort} → 拖向目标玩家`;
      const warnings = [];
      const fromPlayer = this.players[fromIndex];
      const toPlayer = hasTarget ? this.players[drag.overIndex] : null;
      if (hasTarget) {
        if (drag.overIndex === fromIndex) {
          label = `${fromShort} · 自我提名`;
        } else {
          label = `${fromShort} → ${drag.overIndex + 1}号`;
        }
        if (!drag.settled) {
          if (fromPlayer?.isDead && toPlayer?.role?.team !== "traveler") {
            warnings.push("已死亡无法提名");
          }
          if (this.dayNominatorIndexes.includes(fromIndex)) {
            warnings.push("今日已提名");
          }
          if (this.dayNomineeIndexes.includes(drag.overIndex)) {
            warnings.push("今日已被提");
          }
        }
      }

      const badgeX = hasTarget ? (drag.startX + endX) / 2 : drag.pointerX;
      const badgeY = hasTarget
        ? (drag.startY + endY) / 2 - 22
        : drag.pointerY - 34;

      return {
        startX: drag.startX,
        startY: drag.startY,
        endX,
        endY,
        pathD,
        hasTarget,
        label,
        warningText: warnings.join(" · "),
        badgeX,
        badgeY,
      };
    },
  },
  watch: {
    showNominationGuide(active) {
      if (!active) {
        this.ghostGuide = null;
        return;
      }
      this.$nextTick(() => {
        if (!this.showNominationGuide || !this.isNominatingDay) {
          this.ghostGuide = null;
          return;
        }
        this.ghostGuide = this.computeGhostGuide();
      });
    },
  },
  methods: {
    computeGhostGuide() {
      if (typeof document === "undefined") return null;
      const nodes = document.querySelectorAll(
        "#townsquare .circle:not(.status-fx-layer) .player[data-player-index] .token",
      );
      const items = [];
      nodes.forEach((tokenEl) => {
        const playerEl = tokenEl.closest(".player[data-player-index]");
        const idx = Number(playerEl?.dataset?.playerIndex);
        if (!Number.isInteger(idx) || idx < 0) return;
        const rect = tokenEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        items.push({
          index: idx,
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
        });
      });
      if (items.length < 2) return null;

      const originPos = items.findIndex(
        (item) =>
          this.players[item.index] &&
          !this.players[item.index].isDead &&
          !this.dayNominatorIndexes.includes(item.index),
      );
      const startPos = originPos >= 0 ? originPos : 0;
      const origin = items[startPos];

      const preferredOffsets = items.length >= 4 ? [2, 1, 3] : [1];
      let target = null;
      for (const offset of preferredOffsets) {
        const candidate = items[(startPos + offset) % items.length];
        if (
          candidate &&
          candidate.index !== origin.index &&
          !this.dayNomineeIndexes.includes(candidate.index)
        ) {
          target = candidate;
          break;
        }
      }
      if (!target) {
        target = items[(startPos + 1) % items.length];
      }
      if (!target || target.index === origin.index) return null;

      const endX = target.cx;
      const endY = target.cy;

      return {
        key: Date.now(),
        startX: origin.cx,
        startY: origin.cy,
        endX,
        endY,
        pathD: `M ${origin.cx.toFixed(1)} ${origin.cy.toFixed(
          1,
        )} L ${endX.toFixed(1)} ${endY.toFixed(1)}`,
      };
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f5dfb0;

.nomination-overlay-root {
  position: static;
}

.nomination-mode-toast {
  position: fixed;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 95;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: min(92vw, 440px);
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid rgba($gold-bright, 0.58);
  background: rgba(14, 15, 24, 0.92);
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.52),
    0 0 18px rgba($gold, 0.2);
  color: #ffecc0;
  font-size: 74%;
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  backdrop-filter: blur(8px);

  &.is-warn {
    border-color: rgba(#fbbf24, 0.72);
    box-shadow:
      0 10px 28px rgba(0, 0, 0, 0.56),
      0 0 18px rgba(#f59e0b, 0.28);
    color: #fde68a;
  }
}

.dawn-toast-text {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0;
  white-space: pre-wrap;
  color: rgba(#f2ede6, 0.92);
}

.dawn-toast-label {
  font-weight: 700;
}

.dawn-toast-names {
  font-weight: 700;
  color: $gold-bright;
}

.dawn-toast-word {
  font-weight: 700;

  &.is-death {
    color: #f87171;
  }

  &.is-revival {
    color: #6ee7b7;
  }
}

.dawn-toast-sep {
  opacity: 0.78;
}

.nomination-hint-fade-enter-active,
.nomination-hint-fade-leave-active {
  transition:
    opacity 260ms ease,
    transform 260ms ease;
}

.nomination-hint-fade-enter,
.nomination-hint-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

.nomination-ghost-guide {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 88;
}

.nomination-guide-fade-enter-active,
.nomination-guide-fade-leave-active {
  transition: opacity 240ms ease;
}

.nomination-guide-fade-enter,
.nomination-guide-fade-leave-to {
  opacity: 0;
}

.nomination-guide-origin-ring {
  fill: rgba(245, 207, 116, 0.14);
  stroke: rgba(245, 207, 116, 0.85);
  stroke-width: 2;
  transform-box: fill-box;
  transform-origin: center;
  animation: nomination-guide-origin 1.65s ease-out 2 both;
}

.nomination-guide-origin-dot {
  fill: #ffe8ad;
  stroke: rgba(0, 0, 0, 0.65);
  stroke-width: 1.5;
  animation: nomination-guide-cursor-fade 1.65s ease-in-out 2 both;
}

.nomination-guide-target-ring {
  fill: rgba(110, 231, 183, 0.14);
  stroke: rgba(110, 231, 183, 0.88);
  stroke-width: 2;
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: nomination-guide-target 1.65s ease-out 2 both;
}

.nomination-guide-glow {
  fill: none;
  stroke: rgba(245, 207, 116, 0.28);
  stroke-width: 9;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: nomination-guide-draw 1.65s ease-in-out 2 both;
}

.nomination-guide-line {
  fill: none;
  stroke: #f5cf74;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: nomination-guide-draw 1.65s ease-in-out 2 both;
}

.nomination-guide-cursor {
  animation: nomination-guide-cursor-fade 1.65s ease-in-out 2 both;
}

.nomination-guide-cursor-halo {
  fill: rgba(245, 207, 116, 0.28);
  stroke: rgba(245, 207, 116, 0.72);
  stroke-width: 1.5;
}

.nomination-guide-cursor-core {
  fill: #fff3d1;
  stroke: rgba(20, 16, 12, 0.75);
  stroke-width: 1.5;
}

@keyframes nomination-guide-origin {
  0% {
    opacity: 0;
    transform: scale(0.55);
  }
  16% {
    opacity: 0.92;
    transform: scale(1.06);
  }
  42% {
    opacity: 0;
    transform: scale(1.65);
  }
  100% {
    opacity: 0;
    transform: scale(1.65);
  }
}

@keyframes nomination-guide-target {
  0%,
  66% {
    opacity: 0;
    transform: scale(0.7);
  }
  80% {
    opacity: 0.95;
    transform: scale(1.08);
  }
  100% {
    opacity: 0;
    transform: scale(1.55);
  }
}

@keyframes nomination-guide-draw {
  0%,
  12% {
    stroke-dashoffset: 100;
    opacity: 0;
  }
  20% {
    opacity: 0.92;
  }
  76% {
    stroke-dashoffset: 0;
    opacity: 0.92;
  }
  92%,
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}

@keyframes nomination-guide-cursor-fade {
  0% {
    opacity: 0;
  }
  14%,
  78% {
    opacity: 0.96;
  }
  94%,
  100% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nomination-ghost-guide {
    display: none;
  }
}

.nomination-drag-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 90;
}

.nomination-arrow-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.nomination-arrow-glow {
  fill: none;
  stroke: rgba(245, 207, 116, 0.34);
  stroke-width: 10;
  stroke-linecap: round;

  &.is-ready {
    stroke: rgba(110, 231, 183, 0.38);
  }
}

.nomination-arrow-line {
  fill: none;
  stroke: #f5cf74;
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 8 5;

  &.is-ready {
    stroke: #6ee7b7;
    stroke-dasharray: none;
  }
}

.nomination-arrow-origin {
  fill: #f5cf74;
  stroke: rgba(0, 0, 0, 0.7);
  stroke-width: 2;
}

.nomination-drag-badge {
  position: fixed;
  transform: translate(-50%, -50%);
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(245, 207, 116, 0.75);
  background: rgba(14, 15, 24, 0.92);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
  color: #fff3d1;
  font-size: 72%;
  font-weight: 700;
  white-space: nowrap;

  &.is-ready {
    border-color: rgba(110, 231, 183, 0.88);
    color: #d7ffef;
  }
}

.nomination-drag-badge-warn {
  font-size: 80%;
  font-weight: 600;
  color: #fcd34d;
}
</style>
