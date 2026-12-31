<template>
  <div
    v-if="visible"
    class="blind-draw-overlay"
    role="dialog"
    aria-modal="true"
    aria-label="盲抽袋"
    @click.stop
  >
    <!-- 阶段 1：说书人设置酒鬼/疯子/提线木偶假牌面 -->
    <div
      v-if="phase === 'disguise'"
      class="blind-draw-stage disguise-stage"
      :style="disguiseLayoutStyle"
    >
      <header class="stage-header">
        <div class="stage-title-wrap">
          <h2 class="gothic-title">盲抽袋 · 假牌面设置</h2>
          <p class="stage-subtitle">为特殊角色指定放进盲抽袋的牌面</p>
        </div>
        <button type="button" class="ghost-exit-btn" @click="requestCancel">
          <font-awesome-icon icon="times" />
          <span>取消</span>
        </button>
      </header>

      <div class="disguise-list">
        <section
          v-for="req in disguiseRequirements"
          :key="req.slotKey"
          class="disguise-card"
        >
          <div class="disguise-card-head">
            <div class="disguise-role-badge">
              <Token class="disguise-source-token" :role="req.role" />
              <div>
                <div class="disguise-title">{{ req.title }}</div>
                <div class="disguise-hint">{{ req.hint }}</div>
              </div>
            </div>
            <span class="disguise-picked-name" v-if="disguiseMap[req.slotKey]">
              已选：{{ roleName(disguiseMap[req.slotKey]) }}
            </span>
          </div>

          <ul class="disguise-candidates">
            <li
              v-for="candidate in candidatesFor(req)"
              :key="candidate.id"
              role="button"
              tabindex="0"
              class="disguise-candidate"
              :class="[
                candidate.team,
                { selected: disguiseMap[req.slotKey] === candidate.id },
              ]"
              @click="selectDisguise(req.slotKey, candidate.id)"
              @keyup.enter="selectDisguise(req.slotKey, candidate.id)"
              @keyup.space.prevent="selectDisguise(req.slotKey, candidate.id)"
            >
              <Token :role="candidate" />
            </li>
          </ul>
        </section>
      </div>

      <footer class="stage-footer">
        <button
          type="button"
          class="bag-btn secondary"
          @click="randomizeDisguises"
        >
          <font-awesome-icon icon="random" />
          <span>随机选牌面</span>
        </button>
        <button
          type="button"
          class="bag-btn primary"
          :disabled="!allDisguisesSelected"
          @click="startDrawing"
        >
          <font-awesome-icon icon="play" />
          <span>开始盲抽</span>
        </button>
      </footer>
    </div>

    <!-- 阶段 2 & 3：桌面自然散落盲抽 + 原位起飞居中翻转 -->
    <div
      v-else-if="phase === 'draw'"
      class="blind-draw-stage draw-stage"
      :class="{ 'is-inspecting': isHeroCentered }"
    >
      <header class="stage-header">
        <div class="turn-banner">
          <h2 class="turn-prompt gothic-title">
            请将盲抽袋交给
            <button
              v-if="!activeCard && !draws.length && targetPlayerIndexes.length > 1"
              type="button"
              class="start-seat turn-player-highlight"
              aria-haspopup="dialog"
              :aria-label="'选择起始位，当前为' + playerLabel(currentPlayerIndex)"
              @click="$refs.seatPicker.showModal()"
            >
              {{ playerLabel(currentPlayerIndex) }}
            </button>
            <span v-else class="turn-player-highlight">{{ playerLabel(currentPlayerIndex) }}</span>
          </h2>
          <dialog
            ref="seatPicker"
            class="seat-picker"
            aria-label="选择起始位"
            @click.self="$refs.seatPicker.close()"
          >
            <div class="seat-options">
              <button
                v-for="index in targetPlayerIndexes"
                :key="index"
                type="button"
                :aria-label="playerLabel(index)"
                :aria-pressed="index === firstPlayerIndex"
                :title="playerLabel(index)"
                @click="firstPlayerIndex = index; $refs.seatPicker.close()"
              >
                {{ index + 1 }}
              </button>
            </div>
          </dialog>
        </div>
        <button
          type="button"
          class="ghost-exit-btn subtle"
          @click="requestAbort"
        >
          <font-awesome-icon icon="times" />
          <span>退出发牌</span>
        </button>
      </header>

      <section class="bag-grid-wrap" aria-label="盲抽袋牌池">
        <div class="bag-grid" :style="gridLayoutStyle">
          <div
            v-for="(card, index) in deck"
            :key="card.id"
            class="bag-slot"
          >
            <button
              :ref="`slot-btn-${card.id}`"
              type="button"
              class="table-token"
              :class="{
                drawn:
                  isCardDrawn(card.id) ||
                  (isReturningCard && activeCard && activeCard.id === card.id),
                lifted: activeCard && activeCard.id === card.id,
              }"
              :disabled="isCardDrawn(card.id) || Boolean(activeCard)"
              :aria-label="
                isCardDrawn(card.id)
                  ? `第 ${index + 1} 枚标记已抽取`
                  : `选择第 ${index + 1} 枚角色标记`
              "
              @click="pickCard(card, $event)"
            >
              <span class="table-token-surface"></span>
            </button>
          </div>
        </div>
      </section>

      <!-- 沉浸式暗化虚化背景层 -->
      <div
        v-if="activeCard"
        class="inspect-scrim"
        :class="{ active: isHeroCentered, returning: isReturningCard }"
      ></div>

      <!-- 顶部魔典风格玩家名牌（点击直接改名） -->
      <div
        v-if="activeCard"
        class="inspect-top-bar"
        :class="{ visible: isHeroDetailsVisible, returning: isReturningCard }"
      >
        <div
          class="grimoire-nameplate"
          :class="{ editing: isEditingName }"
          :role="isEditingName ? null : 'button'"
          :tabindex="isEditingName ? -1 : 0"
          title="点击修改玩家昵称"
          @click="!isEditingName && beginEditName()"
          @keyup.enter="!isEditingName && beginEditName()"
        >
          <span class="nameplate-seat">{{ currentSeatNumber }}.</span>
          <span v-if="!isEditingName" class="nameplate-text">
            {{ editableSeatName }}
          </span>
          <span v-else class="nameplate-input-sizer">
            <span class="nameplate-input-mirror" aria-hidden="true">{{
              draftName || "空座位"
            }}</span>
            <input
              ref="inlineNameInput"
              v-model.trim="draftName"
              type="text"
              maxlength="24"
              class="nameplate-input"
              placeholder="空座位"
              @blur="finishEditName"
              @keyup.enter="finishEditName"
              @keyup.esc="finishEditName"
            />
          </span>
        </div>
      </div>

      <!-- 3D 实体起飞翻转 Hero Token -->
      <div
        v-if="activeCard"
        class="hero-token-anchor"
        :class="{ returning: isReturningCard }"
        :style="heroAnchorStyle"
        aria-hidden="true"
        @transitionend="onHeroAnchorTransitionEnd"
      >
        <div
          class="coin-3d"
          :class="{ flipped: isHeroFlipped, returning: isReturningCard }"
        >
          <div class="coin-face coin-back"></div>
          <div
            v-for="layer in thicknessLayers"
            :key="layer"
            class="coin-edge-slice"
            :style="{ transform: `translateZ(${-layer}px)` }"
          ></div>
          <div class="coin-face coin-front">
            <Token class="hero-front-token" :role="revealedRole" />
          </div>
        </div>
      </div>

      <!-- 居中大号 Token 下方整合信息框 + 确认按钮 -->
      <div
        v-if="activeCard"
        class="inspect-bottom-info"
        :class="{ visible: isHeroDetailsVisible, returning: isReturningCard }"
      >
        <div class="reveal-info-plaque">
          <div class="reveal-identity">
            <span class="reveal-identity-spacer" aria-hidden="true"></span>
            <h2 class="reveal-role-name gothic-title">
              {{ revealedRole.name }}
            </h2>
            <span class="reveal-team-pill" :class="revealedRole.team">
              {{ teamLabel(revealedRole.team) }}
            </span>
          </div>

          <div class="reveal-plaque-divider" v-if="abilitySegments.length"></div>

          <p class="reveal-ability gothic-title" v-if="abilitySegments.length">
            <template v-for="(seg, idx) in abilitySegments">
              <span
                v-if="seg.isSetup"
                :key="idx"
                class="setup-modifier-badge"
                >{{ seg.text }}</span
              >
              <template v-else>{{ seg.text }}</template>
            </template>
          </p>
        </div>

        <button
          type="button"
          class="bag-btn primary reveal-confirm-btn"
          :disabled="isReturningCard"
          @click="confirmCurrentPlayer"
        >
          <font-awesome-icon
            :icon="isLastPlayer ? 'check-circle' : 'hand-point-right'"
          />
          <span>{{
            isLastPlayer ? "我已记住，完成抽牌" : "我已记住，交给下一位"
          }}</span>
        </button>
      </div>
    </div>

    <!-- 阶段 4：全员抽完，锁定等待说书人接手 -->
    <div
      v-else-if="phase === 'handoff-st'"
      class="blind-draw-stage handoff-stage"
    >
      <div class="handoff-card">
        <div class="handoff-emblem" aria-hidden="true">
          <font-awesome-icon icon="lock" />
        </div>
        <h2 class="gothic-title">全部抽牌完成</h2>
        <p class="handoff-prompt gothic-title">请将盲抽袋交还说书人</p>
        <p class="handoff-meta">
          共 {{ targetPlayerIndexes.length }} 位玩家已完成抽牌
        </p>

        <div class="handoff-actions">
          <button
            type="button"
            class="bag-btn primary handoff-confirm-btn"
            @click="completeSeating"
          >
            <font-awesome-icon icon="check" />
            <span>说书人确认入座</span>
          </button>
          <button
            type="button"
            class="ghost-exit-btn subtle"
            @click="requestAbort"
          >
            <span>放弃本次抽牌</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import Token from "../Token";
import {
  buildBlindDrawDeck,
  buildDefaultDisguiseMap,
  getBlindDrawOrder,
  getDisguiseCandidates,
  getDisguiseRequirements,
  resolveBlindDrawAssignments,
} from "../../blindDrawBag";

const TEAM_LABELS = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
  traveler: "旅行者",
};

const THICKNESS_LAYERS = [1.5, 3.5, 5.5, 7];

export default {
  name: "BlindDrawBagOverlay",
  components: { Token },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    players: {
      type: Array,
      default: () => [],
    },
    targetPlayerIndexes: {
      type: Array,
      default: () => [],
    },
    selectedRoleIds: {
      type: Array,
      default: () => [],
    },
    roles: {
      type: Map,
      default: () => new Map(),
    },
  },
  data() {
    return {
      phase: "draw",
      disguiseMap: {},
      deck: [],
      drawnCardIds: [],
      draws: [],
      playerNames: {},
      firstPlayerIndex: null,
      currentTurnIndex: 0,
      activeCard: null,
      draftName: "",
      isEditingName: false,
      heroOrigin: null,
      isHeroCentered: false,
      isHeroFlipped: false,
      isHeroDetailsVisible: false,
      isReturningCard: false,
      thicknessLayers: THICKNESS_LAYERS,
      viewportWidth: typeof window !== "undefined" ? window.innerWidth : 1280,
      viewportHeight: typeof window !== "undefined" ? window.innerHeight : 800,
    };
  },
  computed: {
    disguiseRequirements() {
      return getDisguiseRequirements(this.selectedRoleIds, this.roles);
    },
    allDisguisesSelected() {
      return this.disguiseRequirements.every((req) =>
        Boolean(this.disguiseMap[req.slotKey]),
      );
    },
    drawOrder() {
      return getBlindDrawOrder(this.targetPlayerIndexes, this.firstPlayerIndex);
    },
    currentPlayerIndex() {
      return this.drawOrder[this.currentTurnIndex] ?? -1;
    },
    currentSeatNumber() {
      return this.currentPlayerIndex + 1;
    },
    currentPlayer() {
      return this.players[this.currentPlayerIndex] || {};
    },
    editableSeatName() {
      return (this.draftName || "").trim() || "空座位";
    },
    isLastPlayer() {
      return this.currentTurnIndex >= this.targetPlayerIndexes.length - 1;
    },
    revealedRole() {
      if (!this.activeCard) return {};
      return this.roles.get(this.activeCard.displayRoleId) || {};
    },
    abilitySegments() {
      const text = (this.revealedRole.ability || "").trim();
      if (!text) return [];
      const parts = text.split(/(\[[^\]]+\]|［[^］]+］)/g).filter(Boolean);
      return parts.map((part) => {
        const isSetup =
          (part.startsWith("[") && part.endsWith("]")) ||
          (part.startsWith("［") && part.endsWith("］"));
        return {
          text: isSetup ? this.formatSetupBadge(part) : part,
          isSetup,
        };
      });
    },
    disguiseLayoutStyle() {
      const reqs = this.disguiseRequirements;
      const cardCount = Math.max(reqs.length, 1);
      const counts = reqs.map((req) => this.candidatesFor(req).length);
      const vw = this.viewportWidth;
      const vh = this.viewportHeight;
      const isNarrow = vw <= 640;

      const overlayPadY = Math.min(48, Math.max(24, vh * 0.044));
      const stageGap = Math.min(20, Math.max(10, vh * 0.02));
      const headerH = isNarrow ? 98 : 66;
      const footerH = 48;
      const listAvailH = Math.max(
        160,
        vh - overlayPadY - stageGap * 2 - headerH - footerH - 8,
      );

      const overlayPadX = Math.min(56, Math.max(28, vw * 0.05));
      const stageW = Math.min(1060, Math.max(280, vw - overlayPadX));
      const cardPadX = isNarrow ? 12 : 16;
      const innerW = Math.max(220, stageW - cardPadX * 2 - 2);

      let chosen = null;
      for (let size = 72; size >= 30; size -= 2) {
        const gap = size >= 58 ? 10 : size >= 46 ? 8 : 6;
        const cardPadY = size >= 58 ? 12 : size >= 46 ? 9 : 7;
        const listGap = size >= 58 ? 12 : size >= 46 ? 9 : 6;
        const sourceSize = size >= 58 ? 44 : size >= 46 ? 36 : 30;
        const headMargin = size >= 58 ? 10 : 6;
        const headH = Math.max(sourceSize, 36) + headMargin;

        let totalH = Math.max(0, cardCount - 1) * listGap;
        for (let i = 0; i < counts.length; i += 1) {
          const perRow = Math.max(1, Math.floor((innerW + gap) / (size + gap)));
          const rows = Math.max(1, Math.ceil(counts[i] / perRow));
          const cardH =
            cardPadY * 2 + 2 + headH + rows * size + (rows - 1) * gap + 4;
          totalH += cardH;
        }

        chosen = {
          size,
          gap,
          cardPadY,
          cardPadX,
          listGap,
          sourceSize,
          headMargin,
        };
        if (totalH <= listAvailH) break;
      }

      const layout = chosen || {
        size: 56,
        gap: 8,
        cardPadY: 10,
        cardPadX: 14,
        listGap: 10,
        sourceSize: 40,
        headMargin: 8,
      };
      return {
        "--disguise-token-size": `${layout.size}px`,
        "--disguise-gap": `${layout.gap}px`,
        "--disguise-card-pad-y": `${layout.cardPadY}px`,
        "--disguise-card-pad-x": `${layout.cardPadX}px`,
        "--disguise-list-gap": `${layout.listGap}px`,
        "--disguise-source-size": `${layout.sourceSize}px`,
        "--disguise-head-margin": `${layout.headMargin}px`,
      };
    },
    gridMetrics() {
      const total = Math.max(this.deck.length, 1);
      const isPortrait = this.viewportHeight > this.viewportWidth;
      let cols;
      if (isPortrait) {
        cols = total <= 4 ? 2 : total <= 9 ? 3 : 4;
      } else {
        cols = total <= 6 ? 3 : total <= 12 ? 4 : 5;
      }
      const rows = Math.ceil(total / cols);
      const gap = this.viewportWidth < 640 ? 14 : 20;
      const availW = Math.min(920, this.viewportWidth - 40);
      const availH = Math.max(220, this.viewportHeight - 150);
      const slotW = (availW - (cols - 1) * gap) / cols;
      const slotH = (availH - (rows - 1) * gap) / rows;
      const tokenSize = Math.floor(Math.max(48, Math.min(slotW, slotH, 124)));
      return { cols, rows, gap, tokenSize };
    },
    gridLayoutStyle() {
      const { cols, gap, tokenSize } = this.gridMetrics;
      return {
        "--bag-cols": cols,
        "--bag-gap": `${gap}px`,
        "--bag-slot-size": `${tokenSize}px`,
      };
    },
    heroTargetSize() {
      return Math.round(
        Math.max(
          148,
          Math.min(this.viewportHeight * 0.25, this.viewportWidth * 0.44, 212),
        ),
      );
    },
    heroAnchorStyle() {
      if (!this.heroOrigin) return {};
      const { cx, cy, size, rot } = this.heroOrigin;
      const targetSize = this.heroTargetSize;
      const targetCx = this.viewportWidth / 2;
      const targetCy = Math.round(this.viewportHeight * 0.36);

      if (this.isHeroCentered) {
        return {
          width: `${targetSize}px`,
          height: `${targetSize}px`,
          left: `${targetCx - targetSize / 2}px`,
          top: `${targetCy - targetSize / 2}px`,
          transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)",
        };
      }

      const scale = size / targetSize;
      const dx = cx - targetCx;
      const dy = cy - targetCy;
      return {
        width: `${targetSize}px`,
        height: `${targetSize}px`,
        left: `${targetCx - targetSize / 2}px`,
        top: `${targetCy - targetSize / 2}px`,
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rot}deg)`,
      };
    },
  },
  watch: {
    visible(isOpen) {
      if (isOpen) {
        this.updateViewportSize();
        this.initSession();
      } else {
        this.clearTimers();
      }
    },
  },
  mounted() {
    this.updateViewportSize();
    if (typeof window !== "undefined") {
      window.addEventListener("resize", this.updateViewportSize);
    }
    if (this.visible) {
      this.initSession();
    }
  },
  beforeDestroy() {
    this.clearTimers();
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this.updateViewportSize);
    }
  },
  methods: {
    updateViewportSize() {
      if (typeof window === "undefined") return;
      this.viewportWidth = window.innerWidth;
      this.viewportHeight = window.innerHeight;
    },
    clearTimers() {
      (this._timers || []).forEach((id) => clearTimeout(id));
      this._timers = [];
    },
    scheduleTimer(fn, delay) {
      this._timers = this._timers || [];
      const id = setTimeout(() => {
        this._timers = (this._timers || []).filter((item) => item !== id);
        fn();
      }, delay);
      this._timers.push(id);
    },
    playerLabel(index) {
      const seat = `${index + 1} 号玩家`;
      const name = (this.players[index]?.name || "").trim();
      return name ? `${seat}（${name}）` : seat;
    },
    initSession() {
      this.clearTimers();
      this.firstPlayerIndex = this.targetPlayerIndexes[0] ?? null;
      this.deck = [];
      this.drawnCardIds = [];
      this.draws = [];
      this.playerNames = {};
      this.currentTurnIndex = 0;
      this.activeCard = null;
      this.draftName = "";
      this.isEditingName = false;
      this.heroOrigin = null;
      this.isHeroCentered = false;
      this.isHeroFlipped = false;
      this.isHeroDetailsVisible = false;
      this.isReturningCard = false;

      if (this.disguiseRequirements.length) {
        this.disguiseMap = buildDefaultDisguiseMap(
          this.selectedRoleIds,
          this.roles,
        );
        this.phase = "disguise";
      } else {
        this.disguiseMap = {};
        this.startDrawing();
      }
    },
    candidatesFor(req) {
      return getDisguiseCandidates(
        req.roleId,
        this.selectedRoleIds,
        this.disguiseMap,
        req.slotKey,
        this.roles,
      );
    },
    selectDisguise(slotKey, roleId) {
      this.$set(this.disguiseMap, slotKey, roleId);
    },
    randomizeDisguises() {
      this.disguiseMap = buildDefaultDisguiseMap(
        this.selectedRoleIds,
        this.roles,
      );
    },
    formatSetupBadge(raw) {
      const open = raw[0];
      const close = raw[raw.length - 1];
      const inner = raw
        .slice(1, -1)
        .trim()
        .replace(/([+-]?\d+)([\u4e00-\u9fa5])/g, "$1 $2")
        .replace(/([\u4e00-\u9fa5])([+-]?\d+)/g, "$1 $2")
        .replace(/\s+/g, " ");
      return `${open} ${inner} ${close}`;
    },
    startDrawing() {
      if (this.disguiseRequirements.length && !this.allDisguisesSelected) {
        return;
      }
      this.deck = buildBlindDrawDeck(this.selectedRoleIds, this.disguiseMap);
      this.drawnCardIds = [];
      this.draws = [];
      this.playerNames = {};
      this.currentTurnIndex = 0;
      this.activeCard = null;
      this.heroOrigin = null;
      this.isHeroCentered = false;
      this.isHeroFlipped = false;
      this.isHeroDetailsVisible = false;
      this.isReturningCard = false;
      this.phase = "draw";
    },
    isCardDrawn(cardId) {
      return this.drawnCardIds.includes(cardId);
    },
    measureSlotOrigin(cardId, fallbackEl = null) {
      const refEntry = this.$refs[`slot-btn-${cardId}`];
      const btnEl = Array.isArray(refEntry) ? refEntry[0] : refEntry || fallbackEl;
      // 读取未受 hover/active transform 偏移的静态父容器 .bag-slot 坐标，避免落位时产生像素跳动
      const slotEl = btnEl?.parentElement || btnEl;
      if (!slotEl) {
        return {
          cx: this.viewportWidth / 2,
          cy: this.viewportHeight / 2,
          size: this.gridMetrics.tokenSize,
          rot: 0,
        };
      }
      const rect = slotEl.getBoundingClientRect();
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        size: rect.width || this.gridMetrics.tokenSize,
        rot: 0,
      };
    },
    pickCard(card, event) {
      if (!card || this.isCardDrawn(card.id) || this.activeCard) return;
      this.heroOrigin = this.measureSlotOrigin(card.id, event?.currentTarget);
      this.activeCard = card;
      this.draftName = (this.currentPlayer.name || "").trim();
      this.isEditingName = false;
      this.isHeroCentered = false;
      this.isHeroFlipped = false;
      this.isHeroDetailsVisible = false;
      this.isReturningCard = false;

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          this.isHeroCentered = true;
          this.scheduleTimer(() => {
            this.isHeroFlipped = true;
          }, 90);
          this.scheduleTimer(() => {
            this.isHeroDetailsVisible = true;
          }, 300);
        });
      });
    },
    beginEditName() {
      this.isEditingName = true;
      this.$nextTick(() => {
        const input = this.$refs.inlineNameInput;
        if (input) {
          input.focus();
          input.select();
        }
      });
    },
    finishEditName() {
      this.isEditingName = false;
    },
    confirmCurrentPlayer() {
      if (!this.activeCard || this.isReturningCard) return;
      this.isEditingName = false;
      this.heroOrigin = this.measureSlotOrigin(this.activeCard.id);
      this.isReturningCard = true;
      this.isHeroDetailsVisible = false;
      this.isHeroFlipped = false;

      this.scheduleTimer(() => {
        this.isHeroCentered = false;
      }, 40);

      // 兜底定时器，正常情况下由 hero-token-anchor 的 transform transitionend 精确触发落位交接
      this.scheduleTimer(() => {
        this.finalizeReturnCard();
      }, 460);
    },
    onHeroAnchorTransitionEnd(event) {
      if (
        !this.isReturningCard ||
        this.isHeroCentered ||
        event.target !== event.currentTarget ||
        event.propertyName !== "transform"
      ) {
        return;
      }
      this.finalizeReturnCard();
    },
    finalizeReturnCard() {
      if (!this.activeCard || !this.isReturningCard) return;
      this.clearTimers();
      const playerIndex = this.currentPlayerIndex;
      this.drawnCardIds.push(this.activeCard.id);
      this.draws.push({
        playerIndex,
        card: this.activeCard,
      });
      const existingName = (this.currentPlayer.name || "").trim();
      if (this.draftName && this.draftName !== existingName) {
        this.$set(this.playerNames, playerIndex, this.draftName);
      }
      this.activeCard = null;
      this.heroOrigin = null;
      this.draftName = "";
      this.isReturningCard = false;

      if (this.isLastPlayer) {
        this.phase = "handoff-st";
      } else {
        this.currentTurnIndex += 1;
      }
    },
    completeSeating() {
      const { assignments, marionetteSeats } = resolveBlindDrawAssignments(
        this.draws,
        this.players.length,
        this.roles,
        Math.random,
        { lilMonstaInPlay: this.selectedRoleIds.includes("lilmonsta") },
      );
      this.$emit("complete", {
        assignments,
        playerNames: this.playerNames,
        marionetteSeats,
      });
    },
    requestCancel() {
      this.$emit("close");
    },
    requestAbort() {
      if (confirm("确定退出盲抽袋？当前抽牌进度不会保存。")) {
        this.$emit("close");
      }
    },
    roleName(roleId) {
      return this.roles.get(roleId)?.name || roleId;
    },
    teamLabel(team) {
      return TEAM_LABELS[team] || "";
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../vars.scss";

.gothic-title {
  font-family: PiratesBay, "Papyrus", "Songti SC", "STSong", serif;
}

.blind-draw-overlay {
  position: fixed;
  inset: 0;
  z-index: 320;
  box-sizing: border-box;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(12px, 2.2dvh, 24px) clamp(14px, 2.5vw, 28px);
  background: radial-gradient(
      circle at 50% 44%,
      rgba(120, 86, 44, 0.14),
      transparent 56%
    ),
    radial-gradient(circle at 50% 90%, rgba(56, 30, 64, 0.22), transparent 55%),
    linear-gradient(180deg, #120d16 0%, #09070c 100%);
  color: #f4ebd8;
  overflow: hidden;
}

.blind-draw-stage {
  width: min(920px, 100%);
  height: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(10px, 2dvh, 20px);
  overflow: hidden;
}

.stage-header {
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  position: relative;
  transition: opacity 260ms ease;

  .is-inspecting & {
    opacity: 0.14;
    pointer-events: none;
  }
}

.stage-title-wrap,
.turn-banner {
  flex: 1;
  min-width: 0;
  text-align: center;
  padding: 0 72px;
}

.stage-title-wrap h2,
.turn-prompt {
  margin: 0;
  font-size: clamp(22px, 3vw, 30px);
  font-weight: 700;
  color: #f8eed9;
  letter-spacing: 0.05em;
}

.start-seat {
  max-width: 100%;
  padding: 3px 2px;
  border: 0;
  background: linear-gradient(90deg, transparent, #d9ad64, transparent)
    center bottom / 100% 1px no-repeat;
  font: inherit;
  letter-spacing: inherit;
  cursor: pointer;

  &:hover, &:focus-visible {
    color: #ffe8ad;
  }
}

.seat-picker {
  margin: auto;
  padding: 0;
  border: 1px solid #84623b;
  border-radius: 16px;
  background: #1c151b;
  box-shadow: 0 16px 56px #000a;

  &::backdrop {
    background: rgba(9, 7, 12, 0.72);
  }
}

.seat-options {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  width: min(314px, 76vw);
  padding: clamp(12px, 4vw, 22px);
  box-sizing: content-box;

  button {
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid #84623b;
    border-radius: 50%;
    background: transparent;
    color: #f8eed9;
    font: bold 20px Georgia, serif;
    cursor: pointer;
  }

  button:hover, button:focus-visible {
    border-color: #f4cf7e;
    background: #3b2c1c;
  }

  button[aria-pressed="true"] {
    background: #f4cf7e;
    border-color: #ffe8ad;
    color: #24171a;
  }
}

.turn-player-highlight {
  color: #f4cf7e;
  text-shadow: 0 0 18px rgba(244, 207, 126, 0.32);
}

.stage-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: rgba(235, 224, 200, 0.68);
}

.ghost-exit-btn {
  position: absolute;
  top: 0;
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(20, 16, 26, 0.72);
  color: rgba(240, 232, 214, 0.76);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 180ms ease, color 180ms ease, background 180ms ease;

  &:hover {
    border-color: rgba(232, 191, 112, 0.6);
    color: #f8e3b3;
    background: rgba(38, 29, 44, 0.9);
  }

  &.subtle {
    opacity: 0.72;
    &:hover {
      opacity: 1;
    }
  }
}

/* 假牌面配置阶段 */
.disguise-stage {
  width: min(1060px, 100%);
  max-width: 1060px;
}

.disguise-list {
  width: 100%;
  flex: 0 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--disguise-list-gap, 10px);
  overflow: hidden;
}

.disguise-card {
  background: rgba(24, 18, 30, 0.86);
  border: 1px solid rgba(216, 174, 98, 0.28);
  border-radius: 14px;
  padding: var(--disguise-card-pad-y, 12px) var(--disguise-card-pad-x, 16px);
}

.disguise-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: var(--disguise-head-margin, 8px);
  flex-wrap: wrap;
}

.disguise-role-badge {
  display: flex;
  align-items: center;
  gap: 10px;
}

.disguise-source-token {
  width: var(--disguise-source-size, 42px) !important;
  height: var(--disguise-source-size, 42px) !important;
  flex: 0 0 var(--disguise-source-size, 42px);
  pointer-events: none;
}

.disguise-title {
  font-size: 15px;
  font-weight: 700;
  color: #f6dfab;
}

.disguise-hint {
  font-size: 12px;
  color: rgba(236, 226, 206, 0.7);
  margin-top: 2px;
}

.disguise-picked-name {
  font-size: 13px;
  font-weight: 600;
  color: #f5d284;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(214, 169, 86, 0.14);
  border: 1px solid rgba(214, 169, 86, 0.35);
}

.disguise-candidates {
  list-style: none;
  margin: 0;
  padding: 2px 0 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--disguise-gap, 8px);
}

.disguise-candidate {
  width: var(--disguise-token-size, 62px);
  height: var(--disguise-token-size, 62px);
  border-radius: 50%;
  padding: 2px;
  border: 2px solid transparent;
  opacity: 0.76;
  cursor: pointer;
  transition: transform 160ms ease, opacity 160ms ease, border-color 160ms ease,
    box-shadow 160ms ease;

  &:hover {
    opacity: 1;
    transform: translateY(-2px);
    border-color: rgba(236, 198, 122, 0.65);
  }

  &.selected {
    opacity: 1;
    border-color: #f3c86b;
    box-shadow: 0 0 0 2px rgba(243, 200, 107, 0.35),
      0 6px 18px rgba(243, 200, 107, 0.28);
  }

  ::v-deep .token {
    width: 100%;
    height: 100%;
    .ability {
      display: none;
    }
  }
}

.stage-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
}

/* 桌面实体 Token 牌池 */
.draw-stage {
  justify-content: space-between;

  .turn-banner {
    position: relative;
    top: clamp(0px, 10dvh - 54px, 48px);
  }
}

.bag-grid-wrap {
  width: 100%;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bag-grid {
  display: grid;
  grid-template-columns: repeat(
    var(--bag-cols, 4),
    var(--bag-slot-size, 104px)
  );
  gap: var(--bag-gap, 20px);
  justify-content: center;
  align-content: center;
}

.bag-slot {
  width: var(--bag-slot-size, 104px);
  height: var(--bag-slot-size, 104px);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 厚重实体木片/厚纸板 Token（桌面态） */
.table-token {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(77, 52, 27, 0.72);
  background: #23150b;
  cursor: pointer;
  /* 多层实体侧边厚度 + 柔和桌面长投影 */
  box-shadow: 0 1px 0 #3d2716, 0 2px 0 #311f11, 0 3px 0 #26170c,
    0 4px 0 #1c1008, 0 5px 0 #130b05, 0 12px 22px rgba(0, 0, 0, 0.72),
    0 5px 10px rgba(0, 0, 0, 0.52);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 200ms ease, filter 240ms ease, opacity 240ms ease,
    border-color 200ms ease;

  &:hover:not(:disabled),
  &:focus-visible {
    outline: none;
    transform: translateY(-7px) scale(1.06);
    border-color: #d7ad5c;
    box-shadow: 0 1px 0 #4d321c, 0 2px 0 #3c2514, 0 3px 0 #2d1b0e,
      0 4px 0 #201309, 0 6px 0 #140b05, 0 20px 32px rgba(0, 0, 0, 0.78),
      0 0 22px rgba(232, 190, 104, 0.38);
    filter: brightness(1.06);
  }

  &:active:not(:disabled) {
    transform: translateY(-2px) scale(0.98);
  }

  /* 已抽 Token：柔和暗化贴平桌面，无文字 */
  &.drawn {
    cursor: default;
    filter: brightness(0.52) saturate(0.55);
    opacity: 0.72;
    border-color: #1c120a;
    box-shadow: 0 1px 0 #26180d, 0 2px 0 #191009,
      0 5px 12px rgba(0, 0, 0, 0.52);
  }

  /* 正在起飞/居中检视的原位隐身占位（避免卸载时 opacity 二次淡入闪烁） */
  &.lifted {
    visibility: hidden;
    pointer-events: none;
  }
}

.table-token-surface {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: url("../../assets/life.png") center center / 100% 100% no-repeat;
  /* 斜面高光与边缘微暗，模拟实体圆片打光 */
  box-shadow: inset 0 2px 4px rgba(255, 245, 214, 0.42),
    inset 0 -3px 6px rgba(26, 15, 7, 0.58);
  pointer-events: none;
}

/* 沉浸式暗化虚化背景 */
.inspect-scrim {
  position: fixed;
  inset: 0;
  z-index: 330;
  background: radial-gradient(
    circle at 50% 38%,
    rgba(24, 17, 30, 0.72),
    rgba(6, 4, 10, 0.9) 75%
  );
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  opacity: 0;
  will-change: opacity;
  contain: strict;
  transition: opacity 280ms ease;

  &.active {
    opacity: 1;
  }

  &.returning {
    transition: opacity 240ms ease-out;
  }
}

/* 顶部可点击改名标签 */
.inspect-top-bar {
  position: fixed;
  top: clamp(18px, 4.5dvh, 42px);
  left: 50%;
  transform: translateX(-50%) translateY(-8px);
  z-index: 350;
  opacity: 0;
  pointer-events: none;
  transition: opacity 260ms ease, transform 260ms ease;

  &.visible {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
    pointer-events: auto;
  }

  &.returning {
    transition: opacity 160ms ease-out, transform 160ms ease-out;
  }
}

.grimoire-nameplate {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 2px 16px 2px 3px;
  border-radius: 999px;
  background: rgba(26, 16, 11, 0.96);
  border: 1.5px solid #8c785b;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(0, 0, 0, 0.65);
  color: #f6f2e9;
  cursor: pointer;
  transition: border-color 180ms ease, box-shadow 180ms ease;

  &:hover,
  &:focus-visible {
    outline: none;
    border-color: #d7b269;
    box-shadow: 0 3px 14px rgba(0, 0, 0, 0.8),
      0 0 14px rgba(226, 190, 116, 0.32);
  }

  &.editing {
    cursor: text;
    border-color: #e6c278;
    box-shadow: 0 0 0 2px rgba(230, 194, 120, 0.28),
      0 4px 16px rgba(0, 0, 0, 0.8);
  }
}

.nameplate-seat {
  flex: 0 0 auto;
  min-width: 28px;
  height: 28px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 50%;
  background: #0c0908;
  border: 1.5px solid rgba(196, 190, 180, 0.72);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #e6c478;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.nameplate-text {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: #f7f4ec;
  white-space: nowrap;
  padding-right: 2px;
}

.nameplate-input-sizer {
  position: relative;
  display: inline-grid;
  align-items: center;
  min-width: 2.6em;
  max-width: 180px;
}

.nameplate-input-mirror {
  visibility: hidden;
  white-space: pre;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.03em;
  padding: 0 4px 0 0;
  line-height: 1.2;
}

.nameplate-input {
  position: absolute;
  inset: 0;
  width: 100%;
  background: transparent;
  border: none;
  color: #fff8ea;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.03em;
  padding: 0 2px 0 0;
  line-height: 1.2;

  &::placeholder {
    color: rgba(235, 224, 200, 0.42);
    font-weight: 400;
  }

  &:focus {
    outline: none;
  }
}

/* 起飞至屏幕正中的 3D 实体 Hero Token */
.hero-token-anchor {
  position: fixed;
  z-index: 345;
  perspective: 1100px;
  pointer-events: none;
  will-change: transform;
  transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);

  &.returning {
    transition: transform 340ms cubic-bezier(0.4, 0, 0.2, 1);
  }
}

.coin-3d {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transform: rotateY(0deg);
  will-change: transform;
  transition: transform 560ms cubic-bezier(0.22, 1, 0.36, 1);

  &.flipped {
    transform: rotateY(180deg);
  }

  &.returning {
    transition: transform 320ms cubic-bezier(0.4, 0, 0.2, 1);
  }
}

.coin-face {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.coin-back {
  background: url("../../assets/life.png") center center / 100% 100% no-repeat;
  border: 1px solid rgba(77, 52, 27, 0.72);
  box-shadow: inset 0 2px 5px rgba(255, 245, 214, 0.38),
    inset 0 -3px 6px rgba(24, 14, 6, 0.45),
    0 20px 44px rgba(0, 0, 0, 0.72);
  transform: translateZ(1px);
  overflow: hidden;
  transition: opacity 200ms ease-out 140ms;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: rgba(14, 9, 6, 0.48);
    opacity: 0;
    pointer-events: none;
    transition: opacity 200ms ease-out 120ms;
  }

  .returning & {
    opacity: 0.76;

    &::after {
      opacity: 1;
    }
  }
}

/* 3D 翻转时可见的多层木质/厚纸板实体侧边 */
.coin-edge-slice {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, #4b311c 0%, #2b1a0e 52%, #190e07 100%);
  border: 1px solid rgba(110, 74, 42, 0.45);
  transition: opacity 140ms ease-out 180ms;

  .returning & {
    opacity: 0;
  }
}

.coin-front {
  transform: rotateY(180deg) translateZ(8px);
  border: 1px solid rgba(77, 52, 27, 0.72);
  box-shadow: inset 0 2px 5px rgba(255, 245, 214, 0.35),
    0 22px 48px rgba(0, 0, 0, 0.75);
  overflow: hidden;

  ::v-deep .token {
    width: 100%;
    height: 100%;
    cursor: default;
    border: none;
    box-shadow: none;
    .ability {
      display: none;
    }
  }
}

/* 整合暗金信息框 + 确认按钮 */
.inspect-bottom-info {
  position: fixed;
  top: calc(36dvh + clamp(82px, 14dvh, 122px));
  left: 50%;
  transform: translateX(-50%) translateY(14px);
  z-index: 350;
  width: min(468px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: clamp(12px, 2dvh, 18px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 280ms ease, transform 280ms ease;

  &.visible {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
    pointer-events: auto;
  }

  &.returning {
    transition: opacity 160ms ease-out, transform 160ms ease-out;
  }
}

.reveal-info-plaque {
  width: 100%;
  box-sizing: border-box;
  padding: clamp(12px, 1.8dvh, 16px) clamp(16px, 3vw, 22px);
  border-radius: 14px;
  background: linear-gradient(
    180deg,
    rgba(24, 17, 31, 0.84) 0%,
    rgba(13, 9, 19, 0.88) 100%
  );
  border: 1px solid rgba(226, 188, 114, 0.3);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.56),
    inset 0 1px 0 rgba(255, 236, 192, 0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.reveal-plaque-divider {
  width: 82%;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(226, 188, 114, 0.35) 50%,
    transparent 100%
  );
}

.reveal-identity {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  column-gap: 12px;
}

.reveal-identity-spacer {
  display: block;
}

.reveal-role-name {
  margin: 0;
  justify-self: center;
  font-size: clamp(24px, 3.6vw, 30px);
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #fbf2de;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.75);
}

.reveal-team-pill {
  justify-self: start;
  padding: 3px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;

  &.townsfolk {
    background: rgba($townsfolk, 0.28);
    color: #a6d8ff;
    border: 1px solid rgba($townsfolk, 0.6);
  }
  &.outsider {
    background: rgba($outsider, 0.28);
    color: #9be8f2;
    border: 1px solid rgba($outsider, 0.6);
  }
  &.minion {
    background: rgba($minion, 0.28);
    color: #ffb88c;
    border: 1px solid rgba($minion, 0.6);
  }
  &.demon {
    background: rgba($demon, 0.28);
    color: #ff9c9c;
    border: 1px solid rgba($demon, 0.6);
  }
}

.reveal-ability {
  margin: 0;
  width: 100%;
  max-height: 22dvh;
  overflow-y: auto;
  box-sizing: border-box;
  font-size: clamp(14px, 1.95dvh, 16px);
  line-height: 1.7;
  color: #f1e8d6;
  text-align: center;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  scrollbar-width: thin;
  scrollbar-color: rgba(216, 174, 98, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(216, 174, 98, 0.28);
    border-radius: 999px;
  }

  &::-webkit-scrollbar-button {
    display: none;
    width: 0;
    height: 0;
  }
}

.setup-modifier-badge {
  display: inline-block;
  margin: 0 3px;
  padding: 1px 8px;
  border-radius: 6px;
  background: rgba(218, 134, 48, 0.22);
  color: #ffd796;
  font-weight: 700;
  font-size: 0.92em;
  line-height: 1.45;
  vertical-align: baseline;
}

/* 按钮样式 */
.bag-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 22px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 140ms ease, filter 160ms ease, border-color 160ms ease,
    background 160ms ease;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &.primary {
    background: linear-gradient(135deg, #d7a84f 0%, #b57e2a 100%);
    color: #16100a;
    border-color: rgba(255, 229, 165, 0.6);
    box-shadow: 0 8px 22px rgba(181, 126, 42, 0.38);

    &:hover:not(:disabled) {
      filter: brightness(1.08);
      transform: translateY(-1px);
    }
  }

  &.secondary {
    background: rgba(34, 26, 42, 0.85);
    color: #f2e4c7;
    border-color: rgba(220, 182, 108, 0.36);

    &:hover:not(:disabled) {
      border-color: rgba(243, 200, 107, 0.72);
      color: #fff2d4;
    }
  }
}

.reveal-confirm-btn {
  min-width: 220px;
  padding: 12px 28px;
  border-radius: 999px;
}

/* 说书人交接遮罩 */
.handoff-stage {
  justify-content: center;
}

.handoff-card {
  width: min(440px, 100%);
  max-height: 100%;
  box-sizing: border-box;
  padding: 28px 24px 24px;
  border-radius: 20px;
  background: linear-gradient(
    180deg,
    rgba(30, 22, 38, 0.96) 0%,
    rgba(16, 12, 22, 0.98) 100%
  );
  border: 1px solid rgba(224, 184, 106, 0.42);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.72),
    inset 0 1px 0 rgba(255, 238, 196, 0.14);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 14px;
}

.handoff-emblem {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #f3cd7a;
  background: rgba(214, 170, 88, 0.14);
  border: 1px solid rgba(243, 205, 122, 0.42);
}

.handoff-card h2 {
  margin: 4px 0 0;
  font-size: 26px;
  color: #fbf1dc;
}

.handoff-prompt {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f4cf7e;
}

.handoff-meta {
  margin: 0;
  font-size: 13px;
  color: rgba(234, 222, 200, 0.68);
}

.handoff-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: 8px;

  .ghost-exit-btn {
    position: static;
  }
}

.handoff-confirm-btn {
  width: 100%;
  padding: 13px 20px;
}

@media (max-width: 640px) {
  .stage-title-wrap,
  .turn-banner {
    padding: 32px 8px 0;
  }
}
</style>
