<template>
  <div class="cue-dock-root">
    <!-- Independent Top-Left Floating Entry (completely outside StorytellerAssistant window) -->
    <div class="cue-floating-bar" :class="{ 'is-night': isNightMode }">
      <button
        type="button"
        class="cue-dock-btn main"
        :class="{ active: showCueBoard }"
        @click="openCueBoard"
        title="打开夜间亮牌板（平板翻转防窥展示给玩家）"
      >
        <font-awesome-icon icon="address-card" />
        <span>夜间亮牌</span>
      </button>

      <button
        v-if="isNightStepReady && currentStepCuePresets.length"
        type="button"
        class="cue-dock-btn quick"
        @click="launchStepPresetFullscreen"
        :title="`一键防窥全屏展示：${quickLaunchTooltip}`"
      >
        <font-awesome-icon icon="window-maximize" />
        <span>{{ quickLaunchLabel }}</span>
      </button>
    </div>

    <CueBoardModal
      v-if="showCueBoard"
      :library-cards="cueCards"
      :preset-cards="currentStepCuePresets"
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
import { buildBluffsCueCard, buildStepPresetCards } from "../cue/stepPresets";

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
    ...mapState(["grimoire", "roles"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", ["currentStep", "currentSelection"]),
    isNightMode() {
      return Boolean(
        this.grimoire.isNight ||
          (this.storyteller?.enabled &&
            ["firstNight", "otherNight"].includes(this.storyteller.phase)),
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
      if (!this.isNightStepReady) return [];
      return buildStepPresetCards({
        step: this.currentStep,
        players: this.players,
        bluffs: this.bluffs,
        roles: this.roles,
        selection: this.currentSelection,
        libraryCards: this.cueCards,
      });
    },
    cueStepLabel() {
      if (!this.isNightStepReady) return "";
      return this.currentStep.roleName || "";
    },
    quickLaunchLabel() {
      const presets = this.currentStepCuePresets;
      if (!presets.length) return "";
      if (presets.length > 1) {
        return `${this.cueStepLabel}（${presets.length}张连播）`;
      }
      return `${presets[0].title}`;
    },
    quickLaunchTooltip() {
      return this.currentStepCuePresets.map((c) => c.title).join(" → ");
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
    openCueAdmin() {
      if (typeof window === "undefined") return;
      const target = window.open(
        "./assistant-copy.html?tab=cue",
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
        index: 0,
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
  top: 14px;
  left: 14px;
  z-index: 75;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 88px);
  flex-wrap: wrap;
}

.cue-dock-btn {
  min-height: 40px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1.5px solid rgba($gold, 0.42);
  background: rgba(14, 11, 16, 0.86);
  backdrop-filter: blur(10px);
  box-shadow:
    inset 0 1px 0 rgba(255, 244, 218, 0.16),
    0 6px 20px rgba(0, 0, 0, 0.58);
  color: #efe4cc;
  font: inherit;
  font-size: 74%;
  font-weight: 700;
  letter-spacing: 0.03em;
  display: inline-flex;
  align-items: center;
  gap: 7px;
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
    background: rgba(28, 22, 34, 0.94);
  }

  &:active {
    transform: translateY(1px);
  }

  &.active {
    border-color: $gold-bright;
    background: rgba($gold, 0.24);
    color: #fff8e7;
  }

  &.quick {
    border-color: rgba($gold-bright, 0.72);
    background: linear-gradient(
      180deg,
      rgba($gold, 0.34),
      rgba(48, 33, 18, 0.92)
    );
    color: #fff8e7;

    &:hover {
      border-color: #fff2cc;
      background: linear-gradient(
        180deg,
        rgba($gold, 0.46),
        rgba(60, 42, 22, 0.96)
      );
    }
  }
}

.cue-floating-bar.is-night .cue-dock-btn.main {
  border-color: rgba(#92b4ff, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(190, 215, 255, 0.2),
    0 6px 22px rgba(0, 0, 0, 0.68);
}

@media (max-width: 640px) {
  .cue-floating-bar {
    top: 10px;
    left: 10px;
    gap: 6px;
  }

  .cue-dock-btn {
    min-height: 36px;
    padding: 5px 11px;
    font-size: 68%;
  }
}
</style>
