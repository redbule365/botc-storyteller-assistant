<template>
  <div class="nomination-overlay-root">
    <transition name="toast-vignette-fade">
      <div
        v-if="hasTopToast"
        class="nomination-toast-vignette"
        aria-hidden="true"
      />
    </transition>
    <transition name="nomination-hint-fade" mode="out-in">
      <div
        v-if="dawnAnnouncement"
        key="dawn"
        class="nomination-mode-toast is-dawn"
        :class="dawnToastTone"
        role="status"
        aria-live="polite"
      >
        <span class="dawn-toast-ornament" aria-hidden="true" />
        <span class="dawn-toast-text">
          <template v-if="dawnAnnouncement.kind === 'execution'">
            <SeatText class="dawn-toast-names" :text="dawnAnnouncement.name" />
            <span class="dawn-toast-word is-death">被处决了</span>
            <template v-if="dawnAnnouncement.survived">
              <span class="dawn-toast-sep">，</span>
              <span>但不知为何没有死亡</span>
            </template>
          </template>
          <template v-else-if="dawnAnnouncement.kind === 'peacefulDay'">
            <span class="dawn-toast-label">
              {{ copyText("dayPeacefulDayToast") }}
            </span>
          </template>
          <template v-else-if="dawnAnnouncement.kind === 'death'">
            <SeatText
              class="dawn-toast-names"
              :text="dawnAnnouncement.names.join('、')"
            />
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
              <SeatText
                class="dawn-toast-names"
                :text="dawnAnnouncement.deaths.join('、')"
              />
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
              <SeatText
                class="dawn-toast-names"
                :text="dawnAnnouncement.revivals.join('、')"
              />
              <span class="dawn-toast-word is-revival"> 复活</span>
            </template>
          </template>
          <span v-else class="dawn-toast-label">
            {{ copyText("dayPeacefulNightBanner") }}
          </span>
        </span>
        <span class="dawn-toast-ornament" aria-hidden="true" />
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
        <SeatText
          :text="nominationNotice || copyText('dayNominationDragHint')"
        />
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
      :class="{ 'is-settled': nominationDragOverlay.isSettled }"
      aria-hidden="true"
    >
      <svg class="nomination-arrow-svg">
        <defs>
          <marker
            id="nom-arrow-head-aim"
            viewBox="0 0 12 12"
            refX="8.8"
            refY="6"
            markerWidth="9.5"
            markerHeight="9.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.2 L 10.8 6 L 1 10.8 z" fill="#f5cf74" />
          </marker>
          <marker
            id="nom-arrow-head-ready"
            viewBox="0 0 12 12"
            refX="8.8"
            refY="6"
            markerWidth="9.5"
            markerHeight="9.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.2 L 10.8 6 L 1 10.8 z" fill="#6ee7b7" />
          </marker>
        </defs>
        <path
          class="nomination-arrow-glow"
          :class="{
            'is-ready': nominationDragOverlay.hasTarget,
            'is-settled': nominationDragOverlay.isSettled,
          }"
          :d="nominationDragOverlay.pathD"
        />
        <path
          class="nomination-arrow-line"
          :class="{
            'is-ready': nominationDragOverlay.hasTarget,
            'is-settled': nominationDragOverlay.isSettled,
          }"
          :d="nominationDragOverlay.pathD"
          :marker-end="
            nominationDragOverlay.hasTarget
              ? 'url(#nom-arrow-head-ready)'
              : 'url(#nom-arrow-head-aim)'
          "
        />
        <path
          v-if="nominationDragOverlay.isSettled"
          class="nomination-arrow-surge"
          :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
          :d="nominationDragOverlay.pathD"
          pathLength="100"
        />
        <circle
          class="nomination-arrow-origin"
          :class="{ 'is-settled': nominationDragOverlay.isSettled }"
          :cx="nominationDragOverlay.startX"
          :cy="nominationDragOverlay.startY"
          r="7.5"
        />
        <template v-if="nominationDragOverlay.isSettled">
          <circle
            class="nomination-settle-ring"
            :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
            :cx="nominationDragOverlay.endX"
            :cy="nominationDragOverlay.endY"
            r="34"
          />
          <circle
            class="nomination-settle-ring is-inner"
            :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
            :cx="nominationDragOverlay.endX"
            :cy="nominationDragOverlay.endY"
            r="28"
          />
        </template>
      </svg>
      <div
        class="nomination-drag-badge"
        :class="{
          'is-ready': nominationDragOverlay.hasTarget,
          'is-settled': nominationDragOverlay.isSettled,
        }"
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

    <transition name="active-vote-arrow-fade">
      <div
        v-if="activeVoteArrow && !nominationDragSession.active"
        class="nomination-active-vote-overlay"
        aria-hidden="true"
      >
        <svg class="nomination-arrow-svg">
          <defs>
            <filter
              id="vote-clock-hand-shadow"
              x="-30%"
              y="-30%"
              width="160%"
              height="160%"
            >
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="2.5"
                flood-color="#000000"
                flood-opacity="0.78"
              />
            </filter>
            <linearGradient
              id="vote-clock-gold-bright"
              x1="0"
              y1="1"
              x2="0"
              y2="0"
            >
              <stop offset="0%" stop-color="#6b4e1e" />
              <stop offset="32%" stop-color="#c99e52" />
              <stop offset="72%" stop-color="#f3d692" />
              <stop offset="100%" stop-color="#fff4cf" />
            </linearGradient>
            <linearGradient
              id="vote-clock-gold-muted"
              x1="0"
              y1="1"
              x2="0"
              y2="0"
            >
              <stop offset="0%" stop-color="#4d3a1a" />
              <stop offset="40%" stop-color="#9e7b3f" />
              <stop offset="85%" stop-color="#d6b472" />
              <stop offset="100%" stop-color="#ebd29e" />
            </linearGradient>
          </defs>
          <g filter="url(#vote-clock-hand-shadow)">
            <!-- 时针：指向提名者（哥特鸢尾短针） -->
            <g :transform="activeVoteArrow.hourTransform">
              <g :transform="activeVoteArrow.hourScale">
                <path
                  class="vote-clock-hour-body"
                  d="M 0 15 C -3.8 15 -5.5 11 -3 6 L -3.6 0 C -5.5 -14 -5.5 -28 -3.2 -42 C -9.5 -40 -14.5 -46 -12.5 -53 C -10.8 -58 -6 -57 -4.8 -53 C -7.2 -62 -8 -72 -4.8 -80 C -2.6 -86 -1.2 -91 -0.8 -100 L 0.8 -100 C 1.2 -91 2.6 -86 4.8 -80 C 8 -72 7.2 -62 4.8 -53 C 6 -57 10.8 -58 12.5 -53 C 14.5 -46 9.5 -40 3.2 -42 C 5.5 -28 5.5 -14 3.6 0 L 3 6 C 5.5 11 3.8 15 0 15 Z M 0 -55 C -3.6 -61 -4.4 -70 -2.2 -77 C -1 -80 -0.4 -82 0 -84 C 0.4 -82 1 -80 2.2 -77 C 4.4 -70 3.6 -61 0 -55 Z M 0 -13 C -2.2 -20 -2.2 -29 0 -36 C 2.2 -29 2.2 -20 0 -13 Z"
                />
              </g>
            </g>
            <!-- 分针：指向被提名者（哥特尖顶长针） -->
            <g :transform="activeVoteArrow.hubTransform">
              <g
                :key="activeVoteArrow.sweepKey"
                class="vote-clock-minute-rotor"
                :class="{ 'is-sweeping': activeVoteArrow.shouldSweep }"
                :style="activeVoteArrow.minuteRotorStyle"
              >
                <g :transform="activeVoteArrow.minuteScale">
                  <path
                    class="vote-clock-minute-body"
                    d="M 0 18 C -4 18 -6 14 -3.2 8 L -3.5 0 C -5 -12 -5.5 -26 -3.5 -44 C -6.5 -52 -9.5 -62 -6.5 -74 C -3.8 -82 -1.6 -88 -0.9 -100 L 0.9 -100 C 1.6 -88 3.8 -82 6.5 -74 C 9.5 -62 6.5 -52 3.5 -44 C 5.5 -26 5 -12 3.5 0 L 3.2 8 C 6 14 4 18 0 18 Z M 0 -53 C -3.2 -58 -4.4 -66 -2.6 -74 C -1.4 -78 -0.6 -80 0 -82 C 0.6 -80 1.4 -78 2.6 -74 C 4.4 -66 3.2 -58 0 -53 Z M 0 -14 C -2 -22 -2.2 -32 0 -41 C 2.2 -32 2 -22 0 -14 Z"
                  />
                  <path
                    class="vote-clock-minute-barbs"
                    d="M -4.2 -51 Q -9 -48 -10.5 -44 Q -6.5 -46 -3.8 -46 Z M 4.2 -51 Q 9 -48 10.5 -44 Q 6.5 -46 3.8 -46 Z"
                  />
                </g>
              </g>
            </g>
            <!-- 中心表轴 -->
            <g :transform="activeVoteArrow.hubTransform">
              <circle class="vote-clock-hub-ring" r="6.5" />
              <circle class="vote-clock-hub-core" r="2.2" />
            </g>
          </g>
        </svg>
      </div>
    </transition>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import { resolveUiCopy } from "../../copy/storage";
import SeatText from "../SeatText";

export default {
  name: "NominationOverlay",
  components: { SeatText },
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
      activeVoteArrow: null,
      voteArrowRaf: null,
      voteArrowSweepSeq: 0,
    };
  },
  computed: {
    ...mapState(["storyteller"]),
    ...mapState("players", ["players"]),
    ...mapGetters("storyteller", [
      "activeVote",
      "isNominatingDay",
      "dayNominatorIndexes",
      "dayNomineeIndexes",
    ]),
    activeVoteTargetKey() {
      const vote = this.storyteller?.enabled ? this.activeVote : null;
      if (!vote) return "";
      return `${vote.id}:${vote.resolvedNominatorIndex}:${vote.resolvedNomineeIndex}:${this.players.length}`;
    },
    hasTopToast() {
      return Boolean(
        this.dawnAnnouncement ||
          this.nominationNotice ||
          (this.isNominatingDay && this.showNominationHint),
      );
    },
    dawnToastTone() {
      const a = this.dawnAnnouncement;
      if (!a) return "";
      if (
        a.kind === "execution" ||
        a.kind === "death" ||
        (Array.isArray(a.deaths) && a.deaths.length > 0)
      ) {
        return "tone-death";
      }
      if (Array.isArray(a.revivals) && a.revivals.length > 0) {
        return "tone-revival";
      }
      return "tone-peace";
    },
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
        isSettled: Boolean(drag.settled),
        label,
        warningText: warnings.join(" · "),
        badgeX,
        badgeY,
      };
    },
  },
  watch: {
    activeVoteTargetKey: {
      immediate: true,
      handler(key) {
        if (!key) {
          this.cancelActiveVoteArrowRaf();
          this.activeVoteArrow = null;
          return;
        }
        if (this.nominationDragSession?.active) {
          this.cancelActiveVoteArrowRaf();
          this.activeVoteArrow = null;
          return;
        }
        this.voteArrowSweepSeq += 1;
        this.scheduleActiveVoteArrowUpdate(true);
      },
    },
    "nominationDragSession.active"(active, prevActive) {
      if (!active && prevActive && this.activeVoteTargetKey) {
        this.voteArrowSweepSeq += 1;
        this.scheduleActiveVoteArrowUpdate(true);
      }
    },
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
  mounted() {
    if (typeof window !== "undefined") {
      window.addEventListener("resize", this.handleWindowResize);
    }
  },
  beforeDestroy() {
    this.cancelActiveVoteArrowRaf();
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this.handleWindowResize);
    }
  },
  methods: {
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller?.copyOverrides, key, vars);
    },
    handleWindowResize() {
      this.scheduleActiveVoteArrowUpdate(false);
    },
    cancelActiveVoteArrowRaf() {
      if (this.voteArrowRaf !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(this.voteArrowRaf);
        this.voteArrowRaf = null;
      }
    },
    scheduleActiveVoteArrowUpdate(shouldSweep = false) {
      if (!this.activeVoteTargetKey) {
        this.activeVoteArrow = null;
        return;
      }
      if (typeof window === "undefined") return;
      this.cancelActiveVoteArrowRaf();
      this.$nextTick(() => {
        this.voteArrowRaf = window.requestAnimationFrame(() => {
          this.voteArrowRaf = null;
          this.activeVoteArrow = this.computeActiveVoteArrow(shouldSweep);
        });
      });
    },
    getPlayerTokenGeometry(index) {
      if (typeof document === "undefined" || !Number.isInteger(index) || index < 0)
        return null;
      const tokenEl = document.querySelector(
        `#townsquare .circle:not(.status-fx-layer) .player[data-player-index="${index}"] .token`,
      );
      if (!tokenEl) return null;
      const rect = tokenEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        r: Math.min(rect.width, rect.height) / 2,
      };
    },
    getClockCenter() {
      if (typeof document === "undefined") return null;
      const circleEl = document.querySelector(
        "#townsquare .circle:not(.status-fx-layer)",
      );
      if (circleEl) {
        const rect = circleEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          return {
            cx: rect.left + rect.width / 2,
            cy: rect.top + rect.height / 2,
          };
        }
      }
      const tokens = document.querySelectorAll(
        "#townsquare .circle:not(.status-fx-layer) .player[data-player-index] .token",
      );
      if (tokens.length > 0) {
        let sumX = 0;
        let sumY = 0;
        let count = 0;
        tokens.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          sumX += r.left + r.width / 2;
          sumY += r.top + r.height / 2;
          count += 1;
        });
        if (count > 0) {
          return { cx: sumX / count, cy: sumY / count };
        }
      }
      if (typeof window !== "undefined") {
        return { cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
      }
      return null;
    },
    computeActiveVoteArrow(shouldSweep = false) {
      const vote = this.storyteller?.enabled ? this.activeVote : null;
      if (!vote) return null;
      const center = this.getClockCenter();
      if (!center) return null;

      const from = this.getPlayerTokenGeometry(vote.resolvedNominatorIndex);
      const isSelfNomination =
        vote.resolvedNominatorIndex === vote.resolvedNomineeIndex;
      const to = isSelfNomination
        ? from
        : this.getPlayerTokenGeometry(vote.resolvedNomineeIndex);
      if (!from || !to) return null;

      const buildHandVector = (target) => {
        const dx = target.cx - center.cx;
        const dy = target.cy - center.cy;
        const dist = Math.hypot(dx, dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        const edgeLen = Math.max(52, dist - target.r - 6);
        return { angle, edgeLen };
      };

      const hourVec = buildHandVector(from);
      const minVec = buildHandVector(to);

      const clockwiseDelta = isSelfNomination
        ? 0
        : (((minVec.angle - hourVec.angle) % 360) + 360) % 360;
      const startAngle = hourVec.angle;
      const endAngle = startAngle + clockwiseDelta;
      const sweepDuration = Math.round(420 + (clockwiseDelta / 360) * 460);
      const canSweep = Boolean(shouldSweep && clockwiseDelta > 0.5);

      const hourSy = (hourVec.edgeLen * 0.85) / 100;
      const hourSx = Math.min(1.22, Math.max(0.76, hourSy * 0.72));
      const minSy = minVec.edgeLen / 100;
      const minSx = Math.min(1.18, Math.max(0.72, minSy * 0.64));

      const cx = center.cx.toFixed(1);
      const cy = center.cy.toFixed(1);

      return {
        sweepKey: `${this.activeVoteTargetKey}:${this.voteArrowSweepSeq}`,
        shouldSweep: canSweep,
        hubTransform: `translate(${cx}, ${cy})`,
        hourTransform: `translate(${cx}, ${cy}) rotate(${hourVec.angle.toFixed(2)})`,
        hourScale: `scale(${hourSx.toFixed(3)}, ${hourSy.toFixed(3)})`,
        minuteScale: `scale(${minSx.toFixed(3)}, ${minSy.toFixed(3)})`,
        minuteRotorStyle: {
          "--vote-hand-start-angle": `${startAngle.toFixed(2)}deg`,
          "--vote-hand-end-angle": `${endAngle.toFixed(2)}deg`,
          "--vote-hand-sweep-duration": `${sweepDuration}ms`,
        },
      };
    },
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

.nomination-toast-vignette {
  position: fixed;
  inset: 0 0 auto 0;
  height: 112px;
  z-index: 94;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(5, 6, 11, 0.7) 0%,
    rgba(5, 6, 11, 0.3) 55%,
    rgba(5, 6, 11, 0) 100%
  );
}

.toast-vignette-fade-enter-active,
.toast-vignette-fade-leave-active {
  transition: opacity 260ms ease;
}

.toast-vignette-fade-enter,
.toast-vignette-fade-leave-to {
  opacity: 0;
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
  max-width: min(92vw, 460px);
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid rgba($gold-bright, 0.56);
  background: linear-gradient(
    180deg,
    rgba(22, 21, 34, 0.94) 0%,
    rgba(12, 12, 20, 0.94) 100%
  );
  box-shadow:
    inset 0 1px 0 rgba($gold-bright, 0.22),
    0 10px 26px rgba(0, 0, 0, 0.6),
    0 0 18px rgba($gold, 0.18);
  color: #ffecc0;
  font-size: 74%;
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  backdrop-filter: blur(10px);

  &.is-warn {
    border-color: rgba(#fbbf24, 0.75);
    background: linear-gradient(
      180deg,
      rgba(36, 26, 16, 0.95) 0%,
      rgba(18, 14, 12, 0.95) 100%
    );
    box-shadow:
      inset 0 1px 0 rgba(#fde68a, 0.26),
      0 12px 28px rgba(0, 0, 0, 0.64),
      0 0 18px rgba(#f59e0b, 0.24);
    color: #fde68a;
  }

  &.is-dawn {
    gap: 10px;
    padding: 11px 22px;
    border-radius: 10px;
    border-color: rgba($gold-bright, 0.62);
    background:
      radial-gradient(
        ellipse at 50% 0%,
        rgba($gold, 0.16) 0%,
        transparent 72%
      ),
      linear-gradient(
        180deg,
        rgba(26, 22, 36, 0.96) 0%,
        rgba(13, 12, 20, 0.97) 100%
      );
    box-shadow:
      inset 0 1px 0 rgba($gold-bright, 0.34),
      inset 0 -1px 0 rgba($gold, 0.18),
      0 16px 36px rgba(0, 0, 0, 0.74),
      0 0 26px rgba($gold, 0.22);
    font-size: 80%;
    letter-spacing: 0.02em;

    &.tone-death {
      border-color: rgba(232, 168, 144, 0.62);
      background:
        radial-gradient(
          ellipse at 50% 0%,
          rgba(220, 68, 68, 0.18) 0%,
          transparent 70%
        ),
        linear-gradient(
          180deg,
          rgba(30, 18, 26, 0.96) 0%,
          rgba(14, 11, 18, 0.97) 100%
        );
      box-shadow:
        inset 0 1px 0 rgba(245, 214, 196, 0.28),
        inset 0 -1px 0 rgba(248, 113, 113, 0.2),
        0 16px 36px rgba(0, 0, 0, 0.76),
        0 0 26px rgba(220, 68, 68, 0.2);
    }

    &.tone-revival {
      border-color: rgba(154, 230, 196, 0.6);
      background:
        radial-gradient(
          ellipse at 50% 0%,
          rgba(52, 211, 153, 0.16) 0%,
          transparent 72%
        ),
        linear-gradient(
          180deg,
          rgba(18, 28, 28, 0.96) 0%,
          rgba(11, 16, 18, 0.97) 100%
        );
      box-shadow:
        inset 0 1px 0 rgba(167, 243, 208, 0.28),
        inset 0 -1px 0 rgba(110, 231, 183, 0.18),
        0 16px 36px rgba(0, 0, 0, 0.74),
        0 0 24px rgba(52, 211, 153, 0.18);
    }

    &.tone-peace {
      border-color: rgba($gold-bright, 0.72);
      background:
        radial-gradient(
          ellipse at 50% 0%,
          rgba(245, 215, 140, 0.2) 0%,
          transparent 72%
        ),
        linear-gradient(
          180deg,
          rgba(28, 24, 34, 0.96) 0%,
          rgba(14, 13, 20, 0.97) 100%
        );
    }
  }
}

.dawn-toast-ornament {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  transform: rotate(45deg);
  background: $gold-bright;
  opacity: 0.78;
  box-shadow: 0 0 8px rgba($gold-bright, 0.65);

  .tone-death & {
    background: #fca5a5;
    box-shadow: 0 0 8px rgba(248, 113, 113, 0.65);
  }

  .tone-revival & {
    background: #6ee7b7;
    box-shadow: 0 0 8px rgba(110, 231, 183, 0.65);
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
  margin: 0 0.25em;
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
    opacity 240ms ease,
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.nomination-hint-fade-enter,
.nomination-hint-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px) scale(0.96);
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

.nomination-active-vote-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.vote-clock-hour-body {
  fill: url(#vote-clock-gold-muted);
  fill-rule: evenodd;
  stroke: rgba(20, 14, 8, 0.75);
  stroke-width: 0.9;
  stroke-linejoin: round;
}

.vote-clock-minute-rotor {
  transform: rotate(var(--vote-hand-end-angle, 0deg));
  will-change: transform;

  &.is-sweeping {
    animation: vote-clock-minute-sweep var(--vote-hand-sweep-duration, 620ms)
      cubic-bezier(0.22, 1, 0.36, 1) 140ms both;
  }
}

@keyframes vote-clock-minute-sweep {
  0% {
    transform: rotate(var(--vote-hand-start-angle, 0deg));
  }
  100% {
    transform: rotate(var(--vote-hand-end-angle, 0deg));
  }
}

.vote-clock-minute-body {
  fill: url(#vote-clock-gold-bright);
  fill-rule: evenodd;
  stroke: rgba(20, 14, 8, 0.75);
  stroke-width: 0.9;
  stroke-linejoin: round;
}

.vote-clock-minute-barbs {
  fill: url(#vote-clock-gold-bright);
}

.vote-clock-hub-ring {
  fill: #181424;
  stroke: #e6c37a;
  stroke-width: 1.8;
}

.vote-clock-hub-core {
  fill: #fff3cf;
}

.active-vote-arrow-fade-enter-active {
  transition: opacity 180ms ease-out;
}

.active-vote-arrow-fade-leave-active {
  transition: opacity 200ms ease;
}

.active-vote-arrow-fade-enter,
.active-vote-arrow-fade-leave-to {
  opacity: 0;
}

.nomination-arrow-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.nomination-arrow-glow {
  fill: none;
  stroke: rgba(245, 207, 116, 0.4);
  stroke-width: 15;
  stroke-linecap: round;

  &.is-ready {
    stroke: rgba(110, 231, 183, 0.44);
  }

  &.is-settled {
    animation: nomination-settle-glow 680ms ease-out forwards;
  }
}

.nomination-arrow-line {
  fill: none;
  stroke: #f5cf74;
  stroke-width: 5.2;
  stroke-linecap: round;
  stroke-dasharray: 10 6;

  &.is-ready {
    stroke: #6ee7b7;
    stroke-dasharray: none;
  }

  &.is-settled {
    animation: nomination-settle-fade 680ms ease-out forwards;
  }
}

.nomination-arrow-surge {
  fill: none;
  stroke: #ffecc0;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: nomination-settle-surge 680ms cubic-bezier(0.22, 1, 0.36, 1)
    forwards;

  &.is-ready {
    stroke: #d1fae5;
  }
}

.nomination-arrow-origin {
  fill: #f5cf74;
  stroke: rgba(0, 0, 0, 0.72);
  stroke-width: 2.2;

  &.is-settled {
    animation: nomination-settle-fade 680ms ease-out forwards;
  }
}

.nomination-settle-ring {
  fill: none;
  stroke: #f5cf74;
  stroke-width: 4;
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: nomination-settle-ring 500ms cubic-bezier(0.14, 0.96, 0.28, 1)
    160ms both;

  &.is-ready {
    stroke: #6ee7b7;
  }

  &.is-inner {
    fill: none;
    stroke: #ffecc0;
    stroke-width: 2.4;
    animation-duration: 460ms;
    animation-delay: 230ms;

    &.is-ready {
      stroke: #a7f3d0;
    }
  }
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

  &.is-settled {
    animation: nomination-settle-badge 680ms cubic-bezier(0.22, 1, 0.36, 1)
      forwards;
  }
}

.nomination-drag-badge-warn {
  font-size: 80%;
  font-weight: 600;
  color: #fcd34d;
}

@keyframes nomination-settle-surge {
  0% {
    stroke-dashoffset: 100;
    opacity: 0.9;
  }
  30% {
    stroke-dashoffset: 0;
    opacity: 1;
  }
  68% {
    stroke-dashoffset: 0;
    opacity: 0.72;
  }
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}

@keyframes nomination-settle-glow {
  0% {
    opacity: 0.85;
    stroke-width: 15;
  }
  28% {
    opacity: 1;
    stroke-width: 22;
  }
  68% {
    opacity: 0.78;
    stroke-width: 15;
  }
  100% {
    opacity: 0;
    stroke-width: 12;
  }
}

@keyframes nomination-settle-fade {
  0%,
  68% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes nomination-settle-ring {
  0% {
    transform: scale(0.85);
    opacity: 0.98;
    stroke-width: 4.2;
  }
  62% {
    transform: scale(1.65);
    opacity: 0.45;
    stroke-width: 1.8;
  }
  100% {
    transform: scale(1.95);
    opacity: 0;
    stroke-width: 0.8;
  }
}

@keyframes nomination-settle-badge {
  0% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 1;
  }
  26% {
    transform: translate(-50%, -50%) scale(1.15);
    opacity: 1;
    box-shadow: 0 0 22px rgba(110, 231, 183, 0.55), 0 8px 22px rgba(0, 0, 0, 0.65);
  }
  44% {
    transform: translate(-50%, -50%) scale(1.03);
    opacity: 1;
  }
  72% {
    transform: translate(-50%, -50%) scale(1.02);
    opacity: 1;
  }
  100% {
    transform: translate(-50%, -50%) scale(0.94);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nomination-arrow-surge,
  .nomination-settle-ring {
    display: none;
  }

  .nomination-arrow-glow.is-settled,
  .nomination-arrow-line.is-settled,
  .nomination-arrow-origin.is-settled,
  .nomination-drag-badge.is-settled,
  .vote-clock-minute-rotor.is-sweeping {
    animation: none;
  }
}
</style>
