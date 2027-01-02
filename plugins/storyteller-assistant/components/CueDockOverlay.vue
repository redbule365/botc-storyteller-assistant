<template>
  <div class="cue-dock-root">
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
      :can-open-copy="Boolean(activeFullscreenCopyTargetId)"
      @close="closeCueFullscreen"
      @change-index="fullscreenCueIndex = $event"
      @toggle-theme="toggleCueTheme"
      @toggle-flip="toggleCueFlip"
      @open-copy="openCueCopy"
      @open-admin="openCueAdmin"
    />
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import {
  CUE_CARDS_STORAGE_KEY,
  loadCueCards,
  loadCuePrefs,
  registerBluffsFullscreenHandler,
  saveCueCards,
  saveCuePrefs,
} from "../cue/storage";
import { activeSnakeScreen, liveSnakeCopy } from "../copy/nightScreens";
import { formatPlayerLabel } from "../engine/rules";
import { DEFAULT_SYSTEM_STEP_MAP } from "../copy/defaults";
import {
  buildBluffsCueCard,
  buildEvilTwinTaskPresetCards,
  buildStepPresetCards,
  getDefaultStepPresetIndex,
} from "../cue/stepPresets";

export default {
  name: "CueDockOverlay",
  components: {
    CueBoardModal: () => import("./CueBoardModal"),
    CueFullscreen: () => import("./CueFullscreen"),
  },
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
          copyOverrides: this.storyteller.copyOverrides,
          libraryCards: this.cueCards,
          players: this.players,
          roles: this.roles,
        });
      }
      if (!this.isNightStepReady) return [];
      return buildStepPresetCards({
        phase: this.storyteller.phase,
        copyOverrides: this.storyteller.copyOverrides,
        step: this.currentStep,
        players: this.players,
        bluffs: this.bluffs,
        roles: this.roles,
        selection: this.currentSelection,
        libraryCards: this.cueCards,
        wokeTonightPlayerIndexes: this.wokeTonightPlayerIndexes,
        edition: this.edition,
        setup: this.storyteller?.setup || null,
        roleStates: this.storyteller?.roleStates || null,
        night: this.storyteller?.night || 1,
      });
    },
    cueStepLabel() {
      if (this.isNightEvilTwinCueReady) {
        return this.activeEvilTwinTask.stage === "notifyRoleChange"
          ? "镜像双子 · 角色变更通知"
          : "镜像双子 · 新双子互认";
      }
      if (!this.isNightStepReady) return "";
      if (this.currentSelection?.followUpNotify?.kind === "exorcist") {
        return "驱魔人 · 唤醒恶魔";
      }
      const snake = liveSnakeCopy(this.currentStep, this.currentSelection?.followUpNotify,
        this.storyteller, this.players, this.roles, index => formatPlayerLabel(this.players, index));
      if (snake) return snake.title;
      if (this.currentSelection?.followUpNotify?.kind === "nightwatchman") {
        return "守夜人 · 唤醒玩家";
      }
      if (this.currentSelection?.followUpNotify?.kind === "widow") {
        return "寡妇 · 通知善良玩家";
      }
      if (this.currentSelection?.followUpNotify?.kind === "fanggu") {
        return "方古 · 唤醒新方古";
      }
      return this.currentStep.roleName || "";
    },
    activeFullscreenCard() {
      if (!this.fullscreenCueCards.length) return null;
      return (
        this.fullscreenCueCards[this.fullscreenCueIndex] ||
        this.fullscreenCueCards[0] ||
        null
      );
    },
    activeFullscreenCopyTargetId() {
      return this.resolveCopyTargetId(this.activeFullscreenCard);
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
    resolveCopyTargetId(card = null) {
      if (card) {
        const directBound = Array.isArray(card.boundRoles)
          ? card.boundRoles.find(Boolean)
          : "";
        if (directBound) return directBound;
        const sourceId = card.sourceCardId || card.id || "";
        if (sourceId) {
          const libraryCard = (this.cueCards || []).find(
            (item) => item && item.id === sourceId,
          );
          const libraryBound = Array.isArray(libraryCard?.boundRoles)
            ? libraryCard.boundRoles.find(Boolean)
            : "";
          if (libraryBound) return libraryBound;
        }
      }
      if (this.isNightEvilTwinCueReady) return "eviltwin";
      if (this.isNightStepReady && this.currentStep?.roleId) {
        return this.currentStep.roleId;
      }
      return "";
    },
    openSnakeScreen(card) {
      if (!this.isNightStepReady || (card && !card.isPreset)) return false;
      const screen = activeSnakeScreen(this.currentStep, this.currentSelection?.followUpNotify);
      if (!screen) return false;
      const params = new URLSearchParams({
        role: "snakecharmer", screen: screen.id, phase: this.storyteller.phase,
      });
      window.open("./assistant-copy.html?" + params, "storyteller-copy-admin")?.focus();
      return true;
    },
    openCueCopy(card = null) {
      if (typeof window === "undefined" || this.openSnakeScreen(card)) return;
      const targetId = this.resolveCopyTargetId(card);
      if (!targetId) return;
      const query = DEFAULT_SYSTEM_STEP_MAP[targetId]
        ? `?system=${encodeURIComponent(targetId)}`
        : `?role=${encodeURIComponent(targetId)}`;
      const target = window.open(
        `./assistant-copy.html${query}`,
        "storyteller-copy-admin",
      );
      if (target && typeof target.focus === "function") {
        target.focus();
      }
    },
    openCueAdmin(card = null) {
      if (typeof window === "undefined" || this.openSnakeScreen(card)) return;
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
.cue-dock-root {
  position: static;
}
</style>
