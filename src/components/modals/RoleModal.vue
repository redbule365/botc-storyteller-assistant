<template>
  <Modal
    v-if="modals.role && availableRoles.length && (!isBluffMode || allowBluffs)"
    @close="close"
  >
    <h3 v-if="isBluffMode">
      为{{ session.isSpectator ? "其他角色" : "恶魔伪装" }}选择角色（{{
        selectedBluffIds.length
      }}
      / {{ bluffSize }}）
    </h3>
    <h3 v-else>
      为
      {{ players.length ? players[playerIndex].name : "" }}
      {{
        mode === "gainedRole"
          ? isDrunkGainedMode
            ? "选择认知覆盖镇民"
            : isLunaticGainedMode
            ? "选择认知覆盖恶魔"
            : "选择获得的能力"
          : "选择新角色"
      }}
    </h3>
    <ul
      class="tokens"
      :class="{ 'bluff-multi': isBluffMode }"
      v-if="tab === 'editionRoles' || !otherTravelers.size"
    >
      <li
        v-for="role in availableRoles"
        :class="[
          role.team,
          {
            selected: isBluffMode && isBluffSelected(role),
            disabled: isBluffMode && isBluffDisabled(role),
          },
        ]"
        :key="role.id || 'empty'"
        @click="handleRoleClick(role)"
      >
        <Token :role="role" />
        <span v-if="isBluffMode && bluffOrder(role)" class="bluff-order">
          {{ bluffOrder(role) }}
        </span>
      </li>
    </ul>
    <ul class="tokens" v-if="tab === 'otherTravelers' && otherTravelers.size">
      <li
        v-for="role in otherTravelers.values()"
        :class="[role.team]"
        :key="role.id"
        @click="setRole(role)"
      >
        <Token :role="role" />
      </li>
    </ul>
    <div class="button-group" v-if="isBluffMode">
      <span
        class="button"
        :class="{ disabled: !availableRoles.length }"
        @click="randomizeBluffs"
      >
        <font-awesome-icon icon="random" />
        随机
      </span>
      <span
        class="button demon"
        :class="{ disabled: !selectedBluffIds.length }"
        @click="clearBluffs"
      >
        清空
      </span>
      <span class="button townsfolk" @click="confirmBluffs">
        确定（{{ selectedBluffIds.length }}/{{ bluffSize }}）
      </span>
    </div>
    <div
      class="button-group"
      v-if="
        mode === 'gainedRole' &&
        playerIndex >= 0 &&
        players[playerIndex] &&
        players[playerIndex].gainedRole &&
        players[playerIndex].gainedRole.id
      "
    >
      <span class="button demon" @click="setRole({})">{{
        isCognitiveOverrideMode ? "清除认知覆盖" : "清除获得的能力"
      }}</span>
    </div>
    <div
      class="button-group"
      v-if="
        mode !== 'gainedRole' &&
        playerIndex >= 0 &&
        otherTravelers.size &&
        !session.isSpectator
      "
    >
      <span
        class="button"
        :class="{ townsfolk: tab === 'editionRoles' }"
        @click="tab = 'editionRoles'"
        >剧本角色</span
      >
      <span
        class="button"
        :class="{ townsfolk: tab === 'otherTravelers' }"
        @click="tab = 'otherTravelers'"
        >其他旅行者</span
      >
    </div>
  </Modal>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import Modal from "./Modal";
import Token from "../Token";
import { hasDemonBluffs } from "../../teensyville";
import { getAvailableBluffRoles, pickRandomBluffRoles } from "../../bluffs";

export default {
  components: { Token, Modal },
  props: {
    playerIndex: {
      type: Number,
      default: 0,
    },
    mode: {
      type: String,
      default: "role",
    },
    bluffSize: {
      type: Number,
      default: 3,
    },
  },
  computed: {
    isBluffMode() {
      return this.playerIndex < 0;
    },
    allowBluffs() {
      return hasDemonBluffs({
        players: this.players,
        edition: this.edition,
      });
    },
    isDrunkGainedMode() {
      return (
        this.mode === "gainedRole" &&
        this.playerIndex >= 0 &&
        this.players[this.playerIndex]?.role?.id === "drunk"
      );
    },
    isLunaticGainedMode() {
      return (
        this.mode === "gainedRole" &&
        this.playerIndex >= 0 &&
        this.players[this.playerIndex]?.role?.id === "lunatic"
      );
    },
    isCognitiveOverrideMode() {
      return this.isDrunkGainedMode || this.isLunaticGainedMode;
    },
    availableRoles() {
      const players = this.$store.state.players.players;
      if (this.isBluffMode) {
        return getAvailableBluffRoles({
          roles: this.$store.state.roles,
          players,
          selectedIds: this.selectedBluffIds,
        });
      }
      const availableRoles = [];
      this.$store.state.roles.forEach((role) => {
        if (this.isDrunkGainedMode) {
          const isTakenByOther = players.some(
            (player, idx) =>
              player.role.id === role.id ||
              (idx !== this.playerIndex &&
                player.role.id === "drunk" &&
                player.gainedRole &&
                player.gainedRole.id === role.id),
          );
          if (role.team === "townsfolk" && !isTakenByOther) {
            availableRoles.push(role);
          }
        } else if (this.isLunaticGainedMode) {
          if (role.team === "demon") {
            availableRoles.push(role);
          }
        } else {
          availableRoles.push(role);
        }
      });
      availableRoles.push({});
      return availableRoles;
    },
    ...mapState(["modals", "roles", "session", "edition"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState(["otherTravelers"]),
  },
  data() {
    return {
      tab: "editionRoles",
      selectedBluffIds: [],
    };
  },
  watch: {
    "modals.role"(isOpen) {
      if (isOpen && this.isBluffMode) {
        this.syncBluffSelection();
      }
    },
    playerIndex() {
      if (this.modals.role && this.isBluffMode) {
        this.syncBluffSelection();
      }
    },
  },
  methods: {
    syncBluffSelection() {
      const seen = new Set();
      this.selectedBluffIds = (this.bluffs || [])
        .filter(
          (role) =>
            role &&
            role.id &&
            (role.team === "townsfolk" || role.team === "outsider") &&
            this.$store.state.roles.has(role.id),
        )
        .map((role) => role.id)
        .filter((id) => {
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .slice(0, this.bluffSize);
    },
    bluffOrder(role) {
      if (!role || !role.id) return 0;
      return this.selectedBluffIds.indexOf(role.id) + 1;
    },
    isBluffSelected(role) {
      return this.bluffOrder(role) > 0;
    },
    isBluffDisabled(role) {
      return (
        !this.isBluffSelected(role) &&
        this.selectedBluffIds.length >= this.bluffSize
      );
    },
    handleRoleClick(role) {
      if (this.isBluffMode) {
        this.toggleBluffRole(role);
      } else {
        this.setRole(role);
      }
    },
    toggleBluffRole(role) {
      if (!role || !role.id) return;
      const existingIndex = this.selectedBluffIds.indexOf(role.id);
      if (existingIndex >= 0) {
        this.selectedBluffIds.splice(existingIndex, 1);
        return;
      }
      if (this.selectedBluffIds.length >= this.bluffSize) return;
      this.selectedBluffIds.push(role.id);
    },
    randomizeBluffs() {
      const picked = pickRandomBluffRoles({
        roles: this.$store.state.roles,
        players: this.players,
        count: this.bluffSize,
      });
      if (!picked.length) return;
      this.selectedBluffIds = picked.map((role) => role.id);
    },
    clearBluffs() {
      if (!this.selectedBluffIds.length) return;
      this.selectedBluffIds = [];
    },
    confirmBluffs() {
      this.$store.commit("players/setBluff");
      this.selectedBluffIds.forEach((roleId, index) => {
        const role = this.$store.state.roles.get(roleId);
        if (role) {
          this.$store.commit("players/setBluff", { index, role });
        }
      });
      this.tab = "editionRoles";
      this.$store.commit("toggleModal", "role");
    },
    setRole(role) {
      if (this.mode === "gainedRole") {
        if (this.session.isSpectator) return;
        this.$store.commit("players/setGainedRole", {
          playerIndex: this.playerIndex,
          role,
        });
      } else {
        if (this.session.isSpectator && role.team === "traveler") return;
        // assign to player
        this.$store.dispatch("changePlayerRole", {
          playerIndex: this.playerIndex,
          role,
        });
      }
      this.tab = "editionRoles";
      this.$store.commit("toggleModal", "role");
    },
    close() {
      this.tab = "editionRoles";
      this.toggleModal("role");
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
@import "../../vars.scss";

ul.tokens li {
  border-radius: 50%;
  width: 6vw;
  margin: 1%;
  transition: transform 500ms ease;

  &.townsfolk {
    box-shadow:
      0 0 10px $townsfolk,
      0 0 10px #004cff;
  }
  &.outsider {
    box-shadow:
      0 0 10px $outsider,
      0 0 10px $outsider;
  }
  &.minion {
    box-shadow:
      0 0 10px $minion,
      0 0 10px $minion;
  }
  &.demon {
    box-shadow:
      0 0 10px $demon,
      0 0 10px $demon;
  }
  &.traveler {
    box-shadow:
      0 0 10px $traveler,
      0 0 10px $traveler;
  }
  &:hover {
    transform: scale(1.2);
    z-index: 10;
  }
}

ul.tokens.bluff-multi li {
  position: relative;
  transition:
    transform 250ms ease,
    box-shadow 250ms ease,
    opacity 250ms ease;

  &.selected {
    box-shadow:
      0 0 0 3px #a31621,
      0 0 16px rgba(139, 0, 0, 0.95),
      0 0 26px rgba(90, 0, 0, 0.7);
    z-index: 2;
  }

  &.disabled {
    opacity: 0.72;
    cursor: not-allowed;

    &:hover {
      transform: none;
      z-index: auto;
    }
  }

  .bluff-order {
    position: absolute;
    top: -4%;
    right: -4%;
    width: 1.5em;
    height: 1.5em;
    line-height: 1.5em;
    border-radius: 50%;
    background: #7a0a12;
    border: 2px solid #d47a7a;
    color: #f5e6e6;
    font-size: 0.85em;
    font-weight: bold;
    text-align: center;
    pointer-events: none;
    box-shadow:
      0 0 6px rgba(0, 0, 0, 0.9),
      0 0 8px rgba(122, 10, 18, 0.85);
    z-index: 5;
  }
}

#townsquare.spectator ul.tokens li.traveler {
  display: none;
}
</style>
