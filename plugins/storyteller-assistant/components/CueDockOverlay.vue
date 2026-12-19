<template>
  <div class="cue-dock-root">
    <!-- Compact Top-Right Floating Entry (beside Menu cog, never overlaps TownInfo) -->
    <div
      class="cue-floating-bar"
      :class="{
        'is-night': isNightMode,
        'has-session': Boolean(session.sessionId),
      }"
    >
      <button
        type="button"
        class="cue-dock-btn main"
        :class="{ active: showCueBoard }"
        @click="openCueBoard"
        title="打开夜间亮牌板（卡库 / 手写牌 / 防窥全屏）"
        aria-label="打开夜间亮牌板"
      >
        <font-awesome-icon icon="address-card" />
        <span class="cue-label">亮牌</span>
      </button>
    </div>

    <CueBoardModal
      v-if="showCueBoard"
      :library-cards="cueCards"
      :preset-cards="currentStepCuePresets"
      :roles="roles"
      :step-label="cueStepLabel"
      :theme="cuePrefs.theme"
      :flipped="cuePrefs.flipped"
      @close="showCueBoard = false"
      @update-cards="updateCueCards"
      @toggle-theme="toggleCueTheme"
      @toggle-flip="toggleCueFlip"
      @launch-fullscreen="launchCueFullscreen"
      @open-admin="openCueAdmin"
    />

    <CueFullscreen
      v-if="fullscreenCueCards.length"
      :cards="fullscreenCueCards"
      :active-index="fullscreenCueIndex"
      :theme="cuePrefs.theme"
      :flipped="cuePrefs.flipped"
      @close="closeCueFullscreen"
      @change-index="fullscreenCueIndex = $event"
      @toggle-theme="toggleCueTheme"
      @toggle-flip="toggleCueFlip"
      @open-admin="openCueAdmin"
    />
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import CueBoardModal from "./CueBoardModal";
import CueFullscreen from "./CueFullscreen";
import {
  CUE_CARDS_STORAGE_KEY,
  loadCueCards,
  loadCuePrefs,
  registerBluffsFullscreenHandler,
  saveCueCards,
  saveCuePrefs,
} from "../cue/storage";
import {
  buildBluffsCueCard,
  buildEvilTwinTaskPresetCards,
  buildStepPresetCards,
  getDefaultStepPresetIndex,
} from "../cue/stepPresets";

export default {
  name: "CueDockOverlay",
  components: { CueBoardModal, CueFullscreen },
  data() {
    return {
      showCueBoard: false,
      cueCards: loadCueCards(),
      cuePrefs: loadCuePrefs(),
      fullscreenCueCards: [],
      fullscreenCueIndex: 0,
    };
  },
  computed: {
    ...mapState(["grimoire", "roles", "session", "edition"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "currentSelection",
      "activeEvilTwinTask",
      "wokeTonightPlayerIndexes",
    ]),
    isNightMode() {
      return Boolean(
        this.grimoire.isNight ||
          (this.storyteller?.enabled &&
            ["firstNight", "otherNight"].includes(this.storyteller.phase)),
      );
    },
    isNightEvilTwinCueReady() {
      return Boolean(
        this.storyteller?.enabled &&
          ["firstNight", "otherNight"].includes(this.storyteller.phase) &&
          this.activeEvilTwinTask &&
          ["introduce", "notifyRoleChange"].includes(
            this.activeEvilTwinTask.stage,
          ),
      );
    },
    isNightStepReady() {
      return Boolean(
        this.storyteller?.enabled &&
          ["firstNight", "otherNight"].includes(this.storyteller.phase) &&
          this.currentStep,
      );
    },
    currentStepCuePresets() {
      if (this.isNightEvilTwinCueReady) {
        return buildEvilTwinTaskPresetCards({
          task: this.activeEvilTwinTask,
          players: this.players,
          roles: this.roles,
        });
      }
      if (!this.isNightStepReady) return [];
      return buildStepPresetCards({
        step: this.currentStep,
        players: this.players,
        bluffs: this.bluffs,
        roles: this.roles,
        selection: this.currentSelection,
        libraryCards: this.cueCards,
        wokeTonightPlayerIndexes: this.wokeTonightPlayerIndexes,
        edition: this.edition,
        setup: this.storyteller?.setup || null,
      });
    },
    cueStepLabel() {
      if (this.isNightEvilTwinCueReady) {
        return this.activeEvilTwinTask.stage === "notifyRoleChange"
          ? "镜像双子 · 角色变更通知"
          : "镜像双子 · 新双子互认";
      }
      if (!this.isNightStepReady) return "";
      return this.currentStep.roleName || "";
    },
    quickLaunchSummary() {
      const presets = this.currentStepCuePresets;
      if (!presets.length) return null;
      return {
        count: presets.length,
        label:
          presets.length > 1 ? `亮牌 (${presets.length})` : presets[0].title,
        tooltip: presets.map((c) => c.title).join(" → "),
      };
    },
  },
  watch: {
    quickLaunchSummary: {
      immediate: true,
      handler(summary) {
        this.$emit("step-cue-change", summary);
      },
    },
  },
  mounted() {
    window.addEventListener("storage", this.syncCueCardsFromStorage);
    window.addEventListener("focus", this.syncCueCardsFromStorage);
    registerBluffsFullscreenHandler(this.launchBluffsFullscreen);
  },
  beforeDestroy() {
    window.removeEventListener("storage", this.syncCueCardsFromStorage);
    window.removeEventListener("focus", this.syncCueCardsFromStorage);
    registerBluffsFullscreenHandler(null);
  },
  methods: {
    syncCueCardsFromStorage(event) {
      if (event && event.key && event.key !== CUE_CARDS_STORAGE_KEY) return;
      this.cueCards = loadCueCards();
    },
    openCueBoard() {
      this.cueCards = loadCueCards();
      this.showCueBoard = true;
    },
    openCueAdmin(card = null) {
      if (typeof window === "undefined") return;
      const cardId = card?.sourceCardId || card?.id || "";
      const query = cardId
        ? `?tab=cue&card=${encodeURIComponent(cardId)}`
        : "?tab=cue";
      const target = window.open(
        `./assistant-copy.html${query}`,
        "storyteller-copy-admin",
      );
      if (target && typeof target.focus === "function") {
        target.focus();
      }
    },
    updateCueCards(nextCards) {
      const saved = saveCueCards(nextCards);
      this.cueCards = saved.cards;
    },
    toggleCueTheme() {
      this.cuePrefs = {
        ...this.cuePrefs,
        theme: this.cuePrefs.theme === "dark" ? "parchment" : "dark",
      };
      saveCuePrefs(this.cuePrefs);
    },
    toggleCueFlip() {
      this.cuePrefs = {
        ...this.cuePrefs,
        flipped: !this.cuePrefs.flipped,
      };
      saveCuePrefs(this.cuePrefs);
    },
    launchCueFullscreen({ cards, index = 0 }) {
      if (!cards || !cards.length) return;
      this.fullscreenCueCards = cards;
      this.fullscreenCueIndex = Math.min(Math.max(0, index), cards.length - 1);
    },
    launchBluffsFullscreen({ bluffs } = {}) {
      this.cueCards = loadCueCards();
      const card = buildBluffsCueCard({
        bluffs: bluffs || this.bluffs,
        libraryCards: this.cueCards,
        roles: this.roles,
      });
      this.launchCueFullscreen({
        cards: [card],
        index: 0,
      });
    },
    launchStepPresetFullscreen() {
      if (!this.currentStepCuePresets.length) {
        this.openCueBoard();
        return;
      }
      this.launchCueFullscreen({
        cards: this.currentStepCuePresets,
        index: getDefaultStepPresetIndex(this.currentStepCuePresets),
      });
    },
    closeCueFullscreen() {
      this.fullscreenCueCards = [];
      this.fullscreenCueIndex = 0;
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f3dca8;

.cue-dock-root {
  position: static;
}

.cue-floating-bar {
  position: fixed;
  top: 10px;
  right: 58px;
  z-index: 74;
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &.has-session {
    top: 56px;
    right: 10px;
  }
}

.cue-dock-btn {
  min-height: 36px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.36);
  background: rgba(12, 10, 15, 0.76);
  backdrop-filter: blur(8px);
  box-shadow:
    inset 0 1px 0 rgba(255, 244, 218, 0.14),
    0 4px 14px rgba(0, 0, 0, 0.5);
  color: #efe4cc;
  font: inherit;
  font-size: 70%;
  font-weight: 700;
  letter-spacing: 0.03em;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color 160ms ease,
    background 160ms ease,
    color 160ms ease,
    transform 120ms ease;

  &:hover {
    border-color: $gold-bright;
    color: #fff;
    background: rgba(24, 19, 30, 0.9);
  }

  &:active {
    transform: translateY(1px);
  }

  &.active {
    border-color: $gold-bright;
    background: rgba($gold, 0.22);
    color: #fff8e7;
  }
}

.cue-floating-bar.is-night .cue-dock-btn.main {
  border-color: rgba(#92b4ff, 0.52);
  box-shadow:
    inset 0 1px 0 rgba(190, 215, 255, 0.18),
    0 4px 16px rgba(0, 0, 0, 0.62);
}

@media (max-width: 560px) {
  .cue-floating-bar {
    top: 8px;
    right: 52px;
  }

  .cue-dock-btn {
    min-height: 34px;
    padding: 5px 9px;
    font-size: 66%;
  }
}
</style>
