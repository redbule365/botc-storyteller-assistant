<template>
  <div
    id="townsquare"
    class="square"
    :style="voteThemeStyle"
    :class="{
      public: grimoire.isPublic,
      'reminders-hidden': grimoire.isRemindersHidden,
      spectator: session.isSpectator,
      vote: session.nomination,
    }"
  >
    <ul class="circle" :class="['size-' + players.length]">
      <Player
        v-for="(player, index) in players"
        :key="index"
        :player="player"
        :is-menu-open="openMenuIndex === index"
        @trigger="handleTrigger(index, $event)"
        :class="{
          from: Math.max(swap, move, nominate) === index,
          swap: swap > -1,
          move: move > -1,
          nominate: nominate > -1,
        }"
      ></Player>
    </ul>

    <ul
      v-if="players.length"
      class="circle status-fx-layer"
      :class="['size-' + players.length]"
      aria-hidden="true"
    >
      <li
        v-for="(player, index) in players"
        :key="`status-fx-layer-${index}`"
        :style="playerZoomStyle"
      >
        <div class="player status-fx-proxy">
          <div
            v-if="getPluginStatusTransient(player, index)"
            :key="`status-fx-${getPluginStatusTransient(player, index).seq}`"
            class="status-change-fx"
            :class="[`fx-${getPluginStatusTransient(player, index).status}`]"
          >
            <span class="status-fx-pill">
              <template
                v-if="getPluginStatusTransient(player, index).icon === 'both'"
              >
                <font-awesome-icon
                  :icon="
                    getPluginStatusTransient(player, index).poisonIcon ||
                    'flask'
                  "
                  class="status-fx-icon is-poison"
                />
                <font-awesome-icon
                  icon="beer"
                  class="status-fx-icon is-drunk"
                />
              </template>
              <font-awesome-icon
                v-else-if="getPluginStatusTransient(player, index).icon"
                :icon="getPluginStatusTransient(player, index).icon"
                class="status-fx-icon"
              />
              <span>{{ getPluginStatusTransient(player, index).label }}</span>
            </span>
          </div>
        </div>
      </li>
    </ul>

    <div
      class="bluffs"
      v-if="showBluffs"
      ref="bluffs"
      :class="{ closed: !isBluffsOpen }"
    >
      <h3>
        <span v-if="session.isSpectator">其他角色</span>
        <span v-else>恶魔的伪装</span>
        <font-awesome-icon
          v-if="!session.isSpectator"
          icon="expand"
          class="bluffs-fullscreen-btn"
          :class="{ empty: !validBluffs.length }"
          :title="
            validBluffs.length
              ? '全屏展示恶魔伪装（夜间展示板）'
              : '全屏展示恶魔伪装（尚未配置伪装角色）'
          "
          @click.stop="openBluffsFullscreen"
        />
        <font-awesome-icon
          icon="times-circle"
          title="收起"
          @click.stop="toggleBluffs"
        />
        <font-awesome-icon
          icon="plus-circle"
          title="展开"
          @click.stop="toggleBluffs"
        />
      </h3>
      <ul>
        <li
          v-for="index in bluffSize"
          :key="index"
          @click="openRoleModal(index * -1)"
        >
          <Token :role="bluffs[index - 1]"></Token>
        </li>
      </ul>
    </div>

    <div class="fabled" :class="{ closed: !isFabledOpen }" v-if="fabled.length">
      <h3>
        <span>传奇角色</span>
        <font-awesome-icon icon="times-circle" @click.stop="toggleFabled" />
        <font-awesome-icon icon="plus-circle" @click.stop="toggleFabled" />
      </h3>
      <ul>
        <li
          v-for="(role, index) in fabled"
          :key="index"
          @click="removeFabled(index)"
        >
          <div
            class="night-order first"
            v-if="nightOrder.get(role).first && grimoire.isNightOrder"
          >
            <em>{{ nightOrder.get(role).first }}</em>
            <span v-if="role.firstNightReminder">{{
              role.firstNightReminder
            }}</span>
          </div>
          <div
            class="night-order other"
            v-if="nightOrder.get(role).other && grimoire.isNightOrder"
          >
            <em>{{ nightOrder.get(role).other }}</em>
            <span v-if="role.otherNightReminder">{{
              role.otherNightReminder
            }}</span>
          </div>
          <Token :role="role"></Token>
        </li>
      </ul>
    </div>

    <ReminderModal :player-index="selectedPlayer"></ReminderModal>
    <RoleModal
      :player-index="selectedPlayer"
      :mode="roleModalMode"
      :bluff-size="bluffSize"
    ></RoleModal>

    <div
      v-if="isBluffsFullscreen"
      class="bluffs-fullscreen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="恶魔伪装全屏展示板"
    >
      <div class="bluffs-fullscreen-hud" @click.stop>
        <button
          type="button"
          class="bluffs-hud-btn"
          :class="{ active: isBluffsFlipped }"
          @click="isBluffsFlipped = !isBluffsFlipped"
          title="将展示画面旋转 180°，适合平板平放桌面展示给对面玩家"
        >
          <font-awesome-icon icon="redo-alt" />
          <span>{{ isBluffsFlipped ? "已翻转 180°" : "翻转 180°" }}</span>
        </button>
        <button
          type="button"
          class="bluffs-hud-btn exit"
          @click="closeBluffsFullscreen"
          title="关闭全屏并返回魔典"
        >
          <font-awesome-icon icon="times" />
          <span>返回魔典</span>
        </button>
      </div>
      <div
        class="bluffs-fullscreen-stage"
        :class="{ flipped: isBluffsFlipped }"
      >
        <div class="bluffs-fullscreen-frame">
          <div class="bluffs-fullscreen-title">
            {{ bluffsFullscreenHeading }}
          </div>
          <div v-if="validBluffs.length" class="bluffs-fullscreen-roles">
            <div
              v-for="role in validBluffs"
              :key="role.id"
              class="bluffs-fullscreen-role"
            >
              <div class="bluffs-fullscreen-token" :class="[role.team]">
                <Token :role="role" />
              </div>
              <span class="bluffs-fullscreen-name">{{ role.name }}</span>
            </div>
          </div>
          <p v-else class="bluffs-fullscreen-empty">尚未配置恶魔伪装</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import Player from "./Player";
import Token from "./Token";
import ReminderModal from "./modals/ReminderModal";
import RoleModal from "./modals/RoleModal";
import { hasDemonBluffs } from "../teensyville";
import { getEditionById } from "../editionsStorage";
import {
  DEFAULT_EDITION_THEME_COLOR,
  buildVoteThemeVars,
  extractThemeColorFromImageUrl,
  normalizeHexColor,
} from "../editionThemeColor";

export default {
  components: {
    Player,
    Token,
    RoleModal,
    ReminderModal,
  },
  computed: {
    ...mapGetters({ nightOrder: "players/nightOrder" }),
    ...mapState(["grimoire", "roles", "session", "edition"]),
    ...mapState("players", ["players", "bluffs", "fabled"]),
    showBluffs() {
      return hasDemonBluffs({
        players: this.players,
        edition: this.edition,
      });
    },
    validBluffs() {
      return (this.bluffs || []).filter((role) => role && role.id);
    },
    bluffsFullscreenHeading() {
      if (!this.validBluffs.length || this.validBluffs.length === 3) {
        return "以下三名角色不在场";
      }
      return "以下角色不在场";
    },
    playerZoomStyle() {
      let base = 12;
      if (this.players.length < 7) {
        base = 18;
      } else if (this.players.length <= 10) {
        base = 16;
      } else if (this.players.length <= 15) {
        base = 14;
      }
      return { "--player-size": Math.max(4, base + this.grimoire.zoom) };
    },
    isCenterOccupied() {
      return this.$plugins
        ? this.$plugins.isCenterOccupied(this.$store)
        : false;
    },
    editionThemeSourceKey() {
      const ed = this.edition || {};
      return `${ed.id || ""}|${ed.themeColor || ""}|${ed.coverImage || ""}|${
        ed.logo || ""
      }`;
    },
    effectiveEditionThemeColor() {
      const explicit =
        normalizeHexColor(this.edition?.themeColor) ||
        (this.edition?.id && this.edition.id !== "custom"
          ? normalizeHexColor(getEditionById(this.edition.id)?.themeColor)
          : "");
      return explicit || this.autoEditionThemeColor || DEFAULT_EDITION_THEME_COLOR;
    },
    voteThemeStyle() {
      return buildVoteThemeVars(this.effectiveEditionThemeColor);
    },
  },
  data() {
    return {
      selectedPlayer: 0,
      roleModalMode: "role",
      bluffSize: 3,
      swap: -1,
      move: -1,
      nominate: -1,
      openMenuIndex: -1,
      isBluffsOpen: true,
      isFabledOpen: true,
      isBluffsFullscreen: false,
      isBluffsFlipped: false,
      autoEditionThemeColor: DEFAULT_EDITION_THEME_COLOR,
      editionThemeReqId: 0,
    };
  },
  watch: {
    editionThemeSourceKey: {
      immediate: true,
      handler() {
        this.refreshAutoEditionThemeColor();
      },
    },
    "players.length"() {
      this.openMenuIndex = -1;
    },
    isCenterOccupied(occupied) {
      if (occupied) {
        this.openMenuIndex = -1;
      }
    },
    showBluffs(visible) {
      if (!visible) {
        if (this.isBluffsFullscreen) {
          this.closeBluffsFullscreen();
        }
        if (this.$store.state.modals.role && this.selectedPlayer < 0) {
          this.$store.commit("toggleModal", "role");
        }
      }
    },
  },
  mounted() {
    this.menuOutsidePointerDown = null;
    if (typeof document !== "undefined") {
      document.addEventListener("pointerdown", this.onDocumentPointerDown, {
        passive: true,
      });
      document.addEventListener("click", this.onDocumentClick);
    }
  },
  beforeDestroy() {
    if (typeof document !== "undefined") {
      document.removeEventListener("pointerdown", this.onDocumentPointerDown, {
        passive: true,
      });
      document.removeEventListener("click", this.onDocumentClick);
    }
  },
  methods: {
    resolveEditionCoverUrl(edition) {
      if (!edition) return "";
      if (edition.coverImage) return edition.coverImage;
      if (edition.logo) return edition.logo;
      if (edition.id) {
        try {
          return require("../assets/editions/" + edition.id + ".png");
        } catch (e) {
          // fallback below
        }
      }
      return require("../assets/editions/custom.png");
    },
    refreshAutoEditionThemeColor() {
      const explicit =
        normalizeHexColor(this.edition?.themeColor) ||
        (this.edition?.id && this.edition.id !== "custom"
          ? normalizeHexColor(getEditionById(this.edition.id)?.themeColor)
          : "");
      if (explicit) {
        this.autoEditionThemeColor = explicit;
        return;
      }
      const coverUrl = this.resolveEditionCoverUrl(this.edition);
      if (!coverUrl) {
        this.autoEditionThemeColor = DEFAULT_EDITION_THEME_COLOR;
        return;
      }
      const reqId = ++this.editionThemeReqId;
      extractThemeColorFromImageUrl(coverUrl).then((hex) => {
        if (reqId === this.editionThemeReqId) {
          this.autoEditionThemeColor = hex || DEFAULT_EDITION_THEME_COLOR;
        }
      });
    },
    getPluginStatusTransient(player, index) {
      const effect = this.$plugins
        ? this.$plugins.getPlayerStatusEffect(this.$store, player, index)
        : null;
      return effect && effect.transient ? effect.transient : null;
    },
    toggleBluffs() {
      this.isBluffsOpen = !this.isBluffsOpen;
    },
    openBluffsFullscreen() {
      if (this.session.isSpectator || !this.showBluffs) return;
      const handled =
        this.$plugins &&
        this.$plugins.handleShowBluffsFullscreen(this.$store, this.bluffs);
      if (handled) return;
      this.isBluffsFullscreen = true;
    },
    closeBluffsFullscreen() {
      this.isBluffsFullscreen = false;
    },
    toggleFabled() {
      this.isFabledOpen = !this.isFabledOpen;
    },
    removeFabled(index) {
      if (this.session.isSpectator) return;
      this.$store.commit("players/setFabled", { index });
    },
    handleTrigger(playerIndex, [method, params]) {
      if (typeof this[method] === "function") {
        this[method](playerIndex, params);
      }
    },
    toggleMenu(playerIndex) {
      const nextIndex = this.openMenuIndex === playerIndex ? -1 : playerIndex;
      this.openMenuIndex = nextIndex;
      if (nextIndex !== -1 && this.$plugins) {
        this.$plugins.notify("onPlayerMenuOpen", {
          store: this.$store,
          playerIndex: nextIndex,
          player: this.players[nextIndex],
        });
      }
    },
    closeMenu(playerIndex) {
      if (playerIndex === undefined || this.openMenuIndex === playerIndex) {
        this.openMenuIndex = -1;
      }
    },
    isPlayerMenuTarget(target) {
      return Boolean(
        target &&
          typeof target.closest === "function" &&
          target.closest(".player .menu, .player .name"),
      );
    },
    onDocumentPointerDown(event) {
      if (this.openMenuIndex === -1) {
        this.menuOutsidePointerDown = null;
        return;
      }
      const valid =
        (typeof event.button !== "number" || event.button === 0) &&
        !this.isPlayerMenuTarget(event.target);
      this.menuOutsidePointerDown = {
        x: event.clientX,
        y: event.clientY,
        valid,
      };
    },
    onDocumentClick(event) {
      const down = this.menuOutsidePointerDown;
      this.menuOutsidePointerDown = null;
      if (this.openMenuIndex === -1 || event.defaultPrevented) return;
      if (down && !down.valid) return;
      if (this.isPlayerMenuTarget(event.target)) return;
      if (down) {
        const distance = Math.hypot(
          event.clientX - down.x,
          event.clientY - down.y,
        );
        if (distance > 8) return;
      }
      this.closeMenu();
    },
    claimSeat(playerIndex) {
      if (!this.session.isSpectator) return;
      if (this.session.playerId === this.players[playerIndex].id) {
        this.$store.commit("session/claimSeat", -1);
      } else {
        this.$store.commit("session/claimSeat", playerIndex);
      }
    },
    openReminderModal(playerIndex) {
      this.selectedPlayer = playerIndex;
      this.$store.commit("toggleModal", "reminder");
    },
    openRoleModal(playerIndex) {
      if (playerIndex < 0 && !this.showBluffs) return;
      const player = this.players[playerIndex];
      if (this.session.isSpectator && player && player.role.team === "traveler")
        return;
      this.roleModalMode = "role";
      this.selectedPlayer = playerIndex;
      this.$store.commit("toggleModal", "role");
    },
    openGainedRoleModal(playerIndex) {
      if (this.session.isSpectator) return;
      this.roleModalMode = "gainedRole";
      this.selectedPlayer = playerIndex;
      this.$store.commit("toggleModal", "role");
    },
    removePlayer(playerIndex) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (confirm(`确定要移除“${this.players[playerIndex].name}”吗？`)) {
        const { nomination } = this.session;
        if (nomination) {
          if (nomination.includes(playerIndex)) {
            // abort vote if removed player is either nominator or nominee
            this.$store.commit("session/nomination");
          } else if (
            nomination[0] > playerIndex ||
            nomination[1] > playerIndex
          ) {
            // update nomination array if removed player has lower index
            this.$store.commit("session/setNomination", [
              nomination[0] > playerIndex ? nomination[0] - 1 : nomination[0],
              nomination[1] > playerIndex ? nomination[1] - 1 : nomination[1],
            ]);
          }
        }
        this.$store.commit("players/remove", playerIndex);
      }
    },
    swapPlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        this.swap = from;
      } else {
        if (this.session.nomination) {
          // update nomination if one of the involved players is swapped
          const swapTo = this.players.indexOf(to);
          const updatedNomination = this.session.nomination.map((nom) => {
            if (nom === this.swap) return swapTo;
            if (nom === swapTo) return this.swap;
            return nom;
          });
          if (
            this.session.nomination[0] !== updatedNomination[0] ||
            this.session.nomination[1] !== updatedNomination[1]
          ) {
            this.$store.commit("session/setNomination", updatedNomination);
          }
        }
        this.$store.commit("players/swap", [
          this.swap,
          this.players.indexOf(to),
        ]);
        this.cancel();
      }
    },
    movePlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        this.move = from;
      } else {
        if (this.session.nomination) {
          // update nomination if it is affected by the move
          const moveTo = this.players.indexOf(to);
          const updatedNomination = this.session.nomination.map((nom) => {
            if (nom === this.move) return moveTo;
            if (nom > this.move && nom <= moveTo) return nom - 1;
            if (nom < this.move && nom >= moveTo) return nom + 1;
            return nom;
          });
          if (
            this.session.nomination[0] !== updatedNomination[0] ||
            this.session.nomination[1] !== updatedNomination[1]
          ) {
            this.$store.commit("session/setNomination", updatedNomination);
          }
        }
        this.$store.commit("players/move", [
          this.move,
          this.players.indexOf(to),
        ]);
        this.cancel();
      }
    },
    nominatePlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        if (from !== this.nominate) {
          this.nominate = from;
        }
      } else {
        const nomination = [this.nominate, this.players.indexOf(to)];
        this.$store.commit("session/nomination", { nomination });
        if (this.$plugins) {
          this.$plugins.notify("onNomination", {
            store: this.$store,
            nomination,
          });
        }
        this.cancel();
      }
    },
    cancel() {
      this.move = -1;
      this.swap = -1;
      this.nominate = -1;
      this.openMenuIndex = -1;
    },
  },
};
</script>

<style lang="scss">
@use "sass:math";
@import "../vars.scss";

#townsquare {
  width: 100%;
  height: 100%;
  padding: 20px;
  display: flex;
  align-items: center;
  align-content: center;
  justify-content: center;
}

.circle {
  padding: 0;
  height: 100%;
  width: auto;
  aspect-ratio: 1 / 1;
  max-width: 100%;
  max-height: 100%;
  list-style: none;
  margin: 0;

  > li {
    position: absolute;
    left: 50%;
    height: 50%;
    width: calc(var(--player-size, 16) * 1vmin);
    width: calc(var(--player-size, 16) * 1dvmin);
    transform-origin: 0 100%;
    pointer-events: none;

    &:hover {
      z-index: 25 !important;
    }

    > .player {
      margin-left: -50%;
      width: 100%;
      pointer-events: all;
    }
    > .reminder {
      margin-left: -25%;
      width: 50%;
      pointer-events: all;
    }
  }
}

#townsquare.square > .circle > li.lilmonsta-holder {
  z-index: 22 !important;
}

#townsquare.square > .circle > li.lilmonsta-holder:hover {
  z-index: 26 !important;
}

#townsquare.square > .circle > li.menu-open,
#townsquare.square > .circle > li.menu-open:hover,
#townsquare.square > .circle > li.menu-open.status-fx-active,
#townsquare.square > .circle > li.menu-open.status-fx-active:hover {
  z-index: 98 !important;
}

#townsquare > .circle.status-fx-layer {
  position: absolute;
  top: 20px;
  left: 20px;
  right: 20px;
  bottom: 20px;
  margin: auto;
  pointer-events: none;
  z-index: 40;

  > li {
    height: 50vh;
    height: 50dvh;
    pointer-events: none;
  }

  > li:hover,
  > li > .player {
    pointer-events: none;
  }

  > li > .player.status-fx-proxy {
    position: relative;
  }
}

@mixin on-circle($item-count) {
  $angle: math.div(360, $item-count);
  $rot: 0;

  // rotation and tooltip placement
  @for $i from 1 through $item-count {
    &:nth-child(#{$i}) {
      transform: rotate($rot * 1deg);
      @if $i - 1 <= math.div($item-count, 2) {
        // first half of players
        z-index: $item-count - $i + 1;
        // open menu on the left
        .player > .menu {
          left: auto;
          right: 110%;
          margin-right: 15px;
          &:before {
            border-left-color: black;
            border-right-color: transparent;
            right: auto;
            left: 100%;
          }
        }
        .fold-enter-active,
        .fold-leave-active {
          transform-origin: right center;
        }
        .fold-enter,
        .fold-leave-to {
          transform: perspective(200px) rotateY(-90deg);
        }
        // show ability tooltip on the left
        .ability {
          right: 120%;
          left: auto;
          &:before {
            border-right-color: transparent;
            border-left-color: black;
            right: auto;
            left: 100%;
          }
        }
        .gained-ability .gained-tooltip {
          right: 122%;
          left: auto;
          &:before {
            border-right-color: transparent;
            border-left-color: var(--gained-tooltip-border, #c9a667);
            right: auto;
            left: 100%;
          }
        }
        .pronouns {
          left: 110%;
          right: auto;
          &:before {
            border-left-color: transparent;
            border-right-color: black;
            left: auto;
            right: 100%;
          }
        }
      } @else {
        // second half of players
        z-index: $i - 1;
      }

      // open menu downward for top-half players to prevent top viewport clipping
      @if $rot < 90 or $rot > 270 {
        .player > .menu {
          top: -5px;
          bottom: auto;
          &:before {
            top: 12px;
            bottom: auto;
          }
        }
      }

      > * {
        transform: rotate($rot * -1deg);
      }

      // animation cascade
      .life,
      .token,
      .shroud,
      .night-order,
      .seat {
        animation-delay: ($i - 1) * 50ms;
        transition-delay: ($i - 1) * 50ms;
      }

      // move reminders closer to the sides of the circle
      $q: math.div($item-count, 4);
      $x: $i - 1;
      @if $x < $q or ($x >= math.div($item-count, 2) and $x < $q * 3) {
        .player {
          margin-bottom: -10% + 20% * (1 - math.div($x % $q, $q));
        }
      } @else {
        .player {
          margin-bottom: -10% + 20% * math.div($x % $q, $q);
        }
      }
    }
    $rot: $rot + $angle;
  }
}

@for $i from 1 through 20 {
  .circle.size-#{$i} > li {
    @include on-circle($item-count: $i);
  }
}

/***** Demon bluffs / Fabled *******/
#townsquare > .bluffs,
#townsquare > .fabled {
  --corner-token-size: clamp(56px, min(13vh, 8.5vw), 140px);
  position: absolute;
  bottom: clamp(6px, 1vh, 12px);
  &.bluffs {
    left: clamp(6px, 1vw, 12px);
    transform-origin: bottom left;
  }
  &.fabled {
    right: clamp(6px, 1vw, 12px);
    transform-origin: bottom right;

    .token .ability {
      right: 120%;
      left: auto;

      &:before {
        border-right-color: transparent;
        border-left-color: black;
        right: auto;
        left: 100%;
        margin-right: 0;
        margin-left: 2px;
      }
    }
  }
  padding: clamp(2px, 0.45vmin, 6px);
  background: rgba(0, 0, 0, 0.5);
  border-radius: clamp(6px, 1vmin, 10px);
  border: 3px solid black;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
  transform: scale(1);
  opacity: 1;
  transition: all 200ms ease-in-out;
  z-index: 50;

  > svg {
    position: absolute;
    top: 10px;
    right: 10px;
    cursor: pointer;
    &:hover {
      color: red;
    }
  }
  h3 {
    margin: clamp(2px, 0.45vh, 5px) clamp(4px, 0.8vmin, 10px)
      clamp(2px, 0.3vh, 4px);
    font-size: clamp(0.78rem, min(1.85vh, 1.35vw), 1.15rem);
    display: flex;
    align-items: center;
    align-content: center;
    justify-content: center;
    span {
      flex-grow: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    svg {
      cursor: pointer;
      flex-grow: 0;
      flex-shrink: 0;
      &.bluffs-fullscreen-btn {
        margin-left: clamp(4px, 0.7vmin, 10px);
        font-size: 0.88em;
        color: #f3dca8;
        transition:
          transform 150ms ease,
          opacity 150ms ease,
          color 150ms ease;
        &.empty {
          opacity: 0.55;
        }
        &:hover {
          opacity: 1;
          color: #fff8e7;
          transform: scale(1.12);
          filter: drop-shadow(0 0 6px rgba(243, 220, 168, 0.72));
          path {
            fill: currentColor;
            stroke: none;
          }
        }
      }
      &.fa-times-circle {
        margin-left: clamp(4px, 0.7vmin, 10px);
      }
      &.fa-plus-circle {
        margin-left: clamp(4px, 0.7vmin, 10px);
        display: none;
      }
      &:hover path {
        fill: url(#demon);
        stroke-width: 30px;
        stroke: white;
      }
    }
  }
  ul {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(2px, 0.35vmin, 6px);
    li {
      width: var(--corner-token-size);
      height: var(--corner-token-size);
      display: inline-block;
      transition: all 250ms;
    }
  }
  &.closed {
    svg.fa-times-circle {
      display: none;
    }
    svg.fa-plus-circle {
      display: block;
    }
    ul li {
      width: 0;
      height: 0;
      .night-order {
        opacity: 0;
      }
      .token {
        border-width: 0;
      }
    }
  }
}

#townsquare.public > .bluffs {
  opacity: 0;
  transform: scale(0.1);
}

.fabled ul li .token:before {
  content: " ";
  opacity: 0;
  transition: opacity 250ms;
  background-image: url("../assets/icons/x.png");
  z-index: 2;
}

/**** Night reminders ****/
.night-order {
  position: absolute;
  width: 100%;
  cursor: pointer;
  opacity: 1;
  transition: opacity 200ms;
  display: flex;
  top: 0;
  align-items: center;
  pointer-events: none;

  &:after {
    content: " ";
    display: block;
    padding-top: 100%;
  }

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }

  &:hover ~ .token .ability {
    opacity: 0;
  }

  span {
    display: flex;
    position: absolute;
    padding: 5px 10px 5px 30px;
    width: 350px;
    z-index: 25;
    font-size: 70%;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 10px;
    border: 3px solid black;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
    text-align: left;
    align-items: center;
    opacity: 0;
    transition: opacity 200ms ease-in-out;

    &:before {
      transform: rotate(-90deg);
      transform-origin: center top;
      left: -98px;
      top: 50%;
      font-size: 100%;
      position: absolute;
      font-weight: bold;
      text-align: center;
      width: 200px;
    }

    &:after {
      content: " ";
      border: 10px solid transparent;
      width: 0;
      height: 0;
      position: absolute;
    }
  }

  &.first span {
    right: 120%;
    background: linear-gradient(
      to right,
      $townsfolk 0%,
      rgba(0, 0, 0, 0.5) 20%
    );
    &:before {
      content: "首夜";
    }
    &:after {
      border-left-color: $townsfolk;
      margin-left: 3px;
      left: 100%;
    }
  }

  &.other span {
    left: 120%;
    background: linear-gradient(to right, $demon 0%, rgba(0, 0, 0, 0.5) 20%);
    &:before {
      content: "其他夜晚";
    }
    &:after {
      right: 100%;
      margin-right: 3px;
      border-right-color: $demon;
    }
  }

  em {
    font-style: normal;
    position: absolute;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 3px solid black;
    filter: drop-shadow(0 0 6px rgba(0, 0, 0, 0.5));
    font-weight: bold;
    opacity: 1;
    pointer-events: all;
    transition: opacity 200ms;
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 3;
  }

  &.first em {
    left: -10%;
    background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, $townsfolk 100%);
  }

  &.other em {
    right: -10%;
    background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, $demon 100%);
  }

  em:hover + span {
    opacity: 1;
  }

  // adjustment for fabled (bottom-right: open tooltips to the left)
  .fabled &.other {
    span {
      left: auto;
      right: 40px;
      &:after {
        right: auto;
        left: 100%;
        margin-right: 0;
        margin-left: 3px;
        border-right-color: transparent;
        border-left-color: $demon;
      }
    }
  }
}

#townsquare:not(.spectator) .fabled ul li:hover .token:before {
  opacity: 1;
}

/**** Standalone Bluffs Fullscreen Fallback ****/
.bluffs-fullscreen-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100dvh;
  background: radial-gradient(
    80% 70% at 50% 48%,
    #18131d 0%,
    #0b090f 65%,
    #060508 100%
  );
  color: #fff6e5;
  user-select: none;
}

.bluffs-fullscreen-hud {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: max(12px, env(safe-area-inset-top)) 16px 10px;
  background: rgba(8, 7, 11, 0.72);
  border-bottom: 1px solid rgba(216, 178, 110, 0.22);
}

.bluffs-hud-btn {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 10px;
  border: 1px solid rgba(216, 178, 110, 0.32);
  background: rgba(28, 23, 32, 0.85);
  color: #efe4cc;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;

  &.active {
    border-color: #f3dca8;
    background: rgba(216, 178, 110, 0.24);
    color: #fff8e8;
  }

  &.exit {
    border-color: rgba($demon, 0.68);
    background: rgba($demon, 0.22);
    color: #ffd5d5;
  }
}

.bluffs-fullscreen-stage {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px clamp(20px, 5vw, 64px);
  overflow: hidden;
  transition: transform 280ms ease;

  &.flipped {
    transform: rotate(180deg);
  }
}

.bluffs-fullscreen-frame {
  width: min(1100px, 100%);
  max-height: 100%;
  padding: clamp(24px, 4.5vmin, 64px);
  border-radius: 24px;
  border: 2px solid rgba(216, 178, 110, 0.32);
  background: linear-gradient(
    180deg,
    rgba(255, 244, 218, 0.045),
    rgba(255, 244, 218, 0.015)
  );
  box-shadow:
    inset 0 0 0 1px rgba(216, 178, 110, 0.14),
    0 24px 64px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(18px, 3.6vmin, 42px);
  text-align: center;
  overflow-y: auto;
}

.bluffs-fullscreen-title {
  font-size: clamp(32px, 8vmin, 80px);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: 0.03em;
  text-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
}

.bluffs-fullscreen-roles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: clamp(16px, 4vw, 48px);
  width: 100%;
}

.bluffs-fullscreen-role {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.bluffs-fullscreen-token {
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

  .token {
    width: 100%;
    height: 100%;
    position: relative;
    cursor: default;

    .ability {
      display: none;
    }
  }
}

.bluffs-fullscreen-name {
  font-size: clamp(20px, 3.2vmin, 32px);
  font-weight: 700;
  letter-spacing: 0.05em;
  color: #f3dca8;
}

.bluffs-fullscreen-empty {
  margin: 0;
  font-size: clamp(20px, 3.5vmin, 34px);
  color: rgba(255, 246, 229, 0.72);
}
</style>
