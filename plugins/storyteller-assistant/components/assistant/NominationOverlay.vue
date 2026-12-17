<template>
  <div class="nomination-overlay-root">
    <transition name="nomination-hint-fade">
      <div
        v-if="nominationNotice || (isNominatingDay && showNominationHint)"
        class="nomination-mode-toast"
        :class="{ 'is-warn': Boolean(nominationNotice) }"
        role="status"
        aria-live="polite"
      >
        <font-awesome-icon
          :icon="nominationNotice ? 'exclamation-triangle' : 'hand-point-right'"
        />
        <span>{{
          nominationNotice ||
          "按住玩家圆牌拖向目标发起提名（单击或拖回自身可自提）"
        }}</span>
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
    nominationNotice: {
      type: String,
      default: "",
    },
    nominationDragSession: {
      type: Object,
      required: true,
    },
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
        if (fromPlayer?.isDead && toPlayer?.role?.team !== "traveler") {
          warnings.push("已死亡发起");
        }
        if (this.dayNominatorIndexes.includes(fromIndex)) {
          warnings.push("今日已提名");
        }
        if (this.dayNomineeIndexes.includes(drag.overIndex)) {
          warnings.push("今日已被提");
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
