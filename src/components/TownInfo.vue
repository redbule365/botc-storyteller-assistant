<template>
  <div class="town-info-root">
    <div
      v-if="edition && (edition.id || edition.logo)"
      class="edition-center"
      :class="[
        'edition-' + edition.id,
        {
          watermark: isCenterOccupied,
          interactive: canActivateCenter,
          'is-hovered': canActivateCenter && isCenterHovered,
          'is-pressed': canActivateCenter && isCenterPressed,
          'is-edition-reveal': isEditionRevealActive,
        },
      ]"
      :style="{
        backgroundImage: `url(${
          edition.logo && grimoire.isImageOptIn
            ? edition.logo
            : require('../assets/editions/' + (edition.id || 'custom') + '.png')
        })`,
      }"
    >
      <button
        v-if="canActivateCenter"
        type="button"
        class="edition-center-hitbox"
        title="展开说书助手"
        aria-label="展开说书助手"
        @click.stop="handleCenterClick"
        @mouseenter="isCenterHovered = true"
        @mouseleave="resetCenterInteraction"
        @pointerdown="isCenterPressed = true"
        @pointerup="isCenterPressed = false"
        @pointercancel="isCenterPressed = false"
        @focus="isCenterHovered = true"
        @blur="resetCenterInteraction"
      ></button>
    </div>
    <ul
      class="info"
      :class="{ 'is-script-clickable': hasScriptImages }"
      :role="hasScriptImages ? 'button' : undefined"
      :tabindex="hasScriptImages ? 0 : undefined"
      :title="hasScriptImages ? '点击查看剧本图' : undefined"
      :aria-label="hasScriptImages ? '查看当前剧本图' : undefined"
      v-if="players.length"
      @click="openScriptSheet"
      @keyup.enter="openScriptSheet"
      @keyup.space.prevent="openScriptSheet"
    >
      <li
        class="edition"
        :class="['edition-' + edition.id]"
        :style="{
          backgroundImage: `url(${
            edition.logo && grimoire.isImageOptIn
              ? edition.logo
              : require('../assets/editions/' + edition.id + '.png')
          })`,
        }"
      ></li>
      <li
        v-if="edition && !edition.isOfficial && edition.name"
        class="meta-row"
      >
        <span class="meta">
          {{ edition.name }}{{ edition.author ? " by " + edition.author : "" }}
        </span>
      </li>
      <li v-if="players.length - teams.traveler < 5">请添加更多玩家！</li>
      <li v-if="players.length - teams.traveler >= 5" class="stats-row">
        <span class="stat-item">
          {{ teams.townsfolk }}<span class="role-label townsfolk">民</span>
        </span>
        <span class="stat-item">
          {{ teams.outsider }}<span class="role-label outsider">外</span>
        </span>
        <span class="stat-item">
          {{ teams.minion }}<span class="role-label minion">爪</span>
        </span>
        <span class="stat-item">
          {{ teams.demon }}<span class="role-label demon">恶</span>
        </span>
        <span v-if="teams.traveler" class="stat-item">
          {{ teams.traveler }}<span class="role-label traveler">旅</span>
        </span>
      </li>
      <li class="stats-row">
        <span class="stat-item">
          {{ players.length }}
          <font-awesome-icon class="players" icon="user" />
        </span>
        <span class="stat-item">
          {{ teams.alive }}
          <font-awesome-icon class="alive" icon="heartbeat" />
        </span>
        <span class="stat-item">
          {{ teams.votes }}
          <font-awesome-icon class="votes" icon="vote-yea" />
        </span>
      </li>
    </ul>
  </div>
</template>

<script>
import gameJSON from "./../game";
import { mapState } from "vuex";
import { hasEditionScriptImages } from "../editionsStorage";

export default {
  data() {
    return {
      isCenterHovered: false,
      isCenterPressed: false,
    };
  },
  computed: {
    teams: function () {
      const { players } = this.$store.state.players;
      const nonTravelers = this.$store.getters["players/nonTravelers"];
      const alive = players.filter((player) => player.isDead !== true).length;
      return {
        ...gameJSON[nonTravelers - 5],
        traveler: players.length - nonTravelers,
        alive,
        votes:
          alive +
          players.filter(
            (player) => player.isDead === true && player.isVoteless !== true,
          ).length,
      };
    },
    ...mapState(["edition", "grimoire"]),
    ...mapState("players", ["players"]),
    isCenterOccupied() {
      return this.$plugins
        ? this.$plugins.isCenterOccupied(this.$store)
        : false;
    },
    canActivateCenter() {
      return this.$plugins
        ? this.$plugins.canActivateCenter(this.$store)
        : false;
    },
    isEditionRevealActive() {
      return Boolean(
        this.$store.state.storyteller &&
          this.$store.state.storyteller.editionRevealActive,
      );
    },
    hasScriptImages() {
      return hasEditionScriptImages(this.edition);
    },
  },
  watch: {
    canActivateCenter(active) {
      if (!active) {
        this.resetCenterInteraction();
      }
    },
  },
  methods: {
    resetCenterInteraction() {
      this.isCenterHovered = false;
      this.isCenterPressed = false;
    },
    handleCenterClick() {
      if (!this.canActivateCenter) return;
      this.resetCenterInteraction();
      if (this.$plugins) {
        this.$plugins.handleCenterClick(this.$store);
      }
    },
    openScriptSheet() {
      if (!this.hasScriptImages) return;
      this.$store.commit("toggleModal", "scriptSheet");
    },
  },
};
</script>

<style lang="scss" scoped>
@import "../vars.scss";

.info {
  position: fixed;
  z-index: 60;
  top: 10px;
  left: 10px;
  display: flex;
  width: auto;
  max-width: calc(100vw - 100px);
  min-height: 48px;
  padding: 6px 8px;
  align-items: flex-start;
  align-content: flex-start;
  justify-content: flex-start;
  flex-direction: column;
  gap: 2px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  background: rgba(3, 7, 12, 0.26);
  box-shadow: 0 5px 18px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    box-shadow 180ms ease,
    transform 150ms ease;

  &.is-script-clickable {
    cursor: pointer;

    &:hover {
      background: rgba(14, 18, 28, 0.46);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.36);
    }

    &:active {
      transform: scale(0.985);
    }

    &:focus-visible {
      outline: none;
      border-color: rgba(242, 210, 146, 0.82);
      box-shadow: 0 0 0 2px rgba(242, 210, 146, 0.38);
    }
  }

  li {
    font-weight: bold;
    width: auto;
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.75));
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    line-height: 1.3;
    text-shadow:
      0 2px 1px black,
      0 -1px 1px black,
      1px 0 1px black,
      -1px 0 1px black;

    &.stats-row {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px 6px;
    }

    span {
      white-space: nowrap;
    }

    .stat-item {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-variant-numeric: tabular-nums;
    }

    .meta {
      text-align: left;
      flex-basis: 100%;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
    }

    .players {
      color: #c4cad4;
    }
    .alive {
      color: #34d399;
    }
    .votes {
      color: #fff;
    }
    .townsfolk {
      color: $townsfolk;
    }
    .outsider {
      color: $outsider;
    }
    .minion {
      color: $minion;
    }
    .demon {
      color: $demon;
    }
    .traveler {
      color: $traveler;
    }
  }

  li.edition {
    display: none;
  }
}

.edition-center {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(36vh, 34vw);
  height: min(24vh, 22vw);
  background-position: center center;
  background-size: contain;
  background-repeat: no-repeat;
  pointer-events: none;
  z-index: 1;
  opacity: 0.92;
  filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.75));
  transition:
    opacity 320ms ease,
    filter 320ms ease,
    transform 320ms ease;

  &.watermark {
    opacity: 0.16;
    filter: blur(1.5px) saturate(0.8) drop-shadow(0 6px 18px rgba(0, 0, 0, 0.5));
    transform: translate(-50%, -50%) scale(0.96);
  }

  &.interactive.is-hovered {
    opacity: 1;
    filter: brightness(1.08) drop-shadow(0 8px 22px rgba(0, 0, 0, 0.82));
    transform: translate(-50%, -50%) scale(1.03);
  }

  &.interactive.is-pressed {
    transform: translate(-50%, -50%) scale(0.98);
  }

  &.is-edition-reveal {
    opacity: 1;
    filter: brightness(1.06) drop-shadow(0 10px 24px rgba(0, 0, 0, 0.85));
    transform: translate(-50%, -50%) scale(1.04);
    animation: edition-center-pop 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .edition-center-hitbox {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 56%;
    height: 62%;
    min-width: 72px;
    min-height: 54px;
    max-width: 168px;
    max-height: 118px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    pointer-events: auto;
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;

    &:focus-visible {
      box-shadow: 0 0 0 2px rgba(245, 223, 176, 0.72);
    }
  }
}

@keyframes edition-center-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.76);
    filter: blur(2px) drop-shadow(0 4px 12px rgba(0, 0, 0, 0.5));
  }
  68% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.07);
    filter: brightness(1.08) drop-shadow(0 10px 26px rgba(0, 0, 0, 0.88));
  }
  100% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.04);
    filter: brightness(1.06) drop-shadow(0 10px 24px rgba(0, 0, 0, 0.85));
  }
}

@media (prefers-reduced-motion: reduce) {
  .edition-center.is-edition-reveal {
    animation: none;
  }
}

@media (max-width: 700px) {
  .edition-center {
    width: min(26vh, 42vw);
    height: min(18vh, 28vw);
  }
  .info {
    top: 6px;
    left: 6px;
    min-height: 44px;
    max-width: calc(100vw - 72px);
    padding: 4px 6px;
    font-size: 88%;

    li.stats-row {
      gap: 2px 5px;
    }
  }
}
</style>
