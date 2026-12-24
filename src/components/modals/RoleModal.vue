<template>
  <RolePickerModal
    v-if="modals.role && availableRoles.length && (!isBluffMode || allowBluffs)"
    :title="modalTitle"
    :roles="displayedRoles"
    :multi-select="isBluffMode"
    :selected-ids="selectedBluffIds"
    :max-select="isBluffMode ? bluffSize : 0"
    :show-order-badge="isBluffMode"
    :selection-theme="isBluffMode ? 'crimson' : 'gold'"
    @select="handleRoleClick"
    @close="close"
  >
    <template v-if="hasFooter" #footer>
      <template v-if="isBluffMode">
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
      </template>
      <template v-else-if="showClearGainedRole">
        <span class="button demon" @click="clearGainedRole">{{
          isCognitiveOverrideMode ? "清除认知覆盖" : "清除获得的能力"
        }}</span>
      </template>
      <template v-else-if="showTravelerTabs">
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
      </template>
    </template>
  </RolePickerModal>
</template>

<script>
import { canChooseMarionetteRole } from "@/bluffs";
import { mapMutations, mapState } from "vuex";
import RolePickerModal from "./RolePickerModal";
import { hasDemonBluffs } from "../../teensyville";
import { getAvailableBluffRoles, pickRandomBluffRoles } from "../../bluffs";

export default {
  components: { RolePickerModal },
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
    isMarionetteGainedMode() {
      return (
        this.mode === "gainedRole" &&
        this.players[this.playerIndex]?.role?.id === "marionette"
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
      return (
        this.isMarionetteGainedMode ||
        this.isDrunkGainedMode ||
        this.isLunaticGainedMode
      );
    },
    modalTitle() {
      if (this.isBluffMode) {
        return `为${
          this.session.isSpectator ? "其他角色" : "恶魔伪装"
        }选择角色（${this.selectedBluffIds.length} / ${this.bluffSize}）`;
      }
      const playerName = this.players.length
        ? this.players[this.playerIndex].name
        : "";
      const actionLabel =
        this.mode === "gainedRole"
          ? this.isMarionetteGainedMode
            ? "选择认知覆盖善良角色"
            : this.isDrunkGainedMode
            ? "选择认知覆盖镇民"
            : this.isLunaticGainedMode
            ? "选择认知覆盖恶魔"
            : "选择获得的能力"
          : "选择新角色";
      return `为 ${playerName} ${actionLabel}`;
    },
    showClearGainedRole() {
      return (
        this.mode === "gainedRole" &&
        this.playerIndex >= 0 &&
        this.players[this.playerIndex] &&
        this.players[this.playerIndex].gainedRole &&
        this.players[this.playerIndex].gainedRole.id
      );
    },
    showTravelerTabs() {
      return (
        this.mode !== "gainedRole" &&
        this.playerIndex >= 0 &&
        this.otherTravelers.size &&
        !this.session.isSpectator
      );
    },
    hasFooter() {
      return (
        this.isBluffMode || this.showClearGainedRole || this.showTravelerTabs
      );
    },
    displayedRoles() {
      if (this.tab === "otherTravelers" && this.otherTravelers.size) {
        return Array.from(this.otherTravelers.values());
      }
      return this.availableRoles;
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
        if (this.isMarionetteGainedMode) {
          if (
            canChooseMarionetteRole(
              role,
              players,
              this.playerIndex,
              this.bluffs,
            )
          )
            availableRoles.push(role);
        } else if (this.isDrunkGainedMode) {
          const isTakenByOther = players.some(
            (player, idx) =>
              player.role.id === role.id ||
              (idx !== this.playerIndex &&
                ["drunk", "marionette"].includes(player.role.id) &&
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
            !this.players.some(
              (p) =>
                p.role?.id === "marionette" && p.gainedRole?.id === role.id,
            ) &&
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
    clearGainedRole() {
      if (this.session.isSpectator) return;
      if (this.isCognitiveOverrideMode) {
        const player = this.players[this.playerIndex];
        const perceivedRole = player?.gainedRole;
        if (perceivedRole && perceivedRole.id) {
          this.$store.dispatch("changePlayerRole", {
            playerIndex: this.playerIndex,
            role: perceivedRole,
            gainedRole: null,
            preserveAlignment:
              this.isMarionetteGainedMode || this.isLunaticGainedMode
                ? false
                : undefined,
          });
          this.tab = "editionRoles";
          this.$store.commit("toggleModal", "role");
          return;
        }
      }
      this.setRole({});
    },
    setRole(role) {
      if (this.mode === "gainedRole") {
        if (this.session.isSpectator) return;
        if (
          this.isMarionetteGainedMode &&
          role?.id &&
          !canChooseMarionetteRole(
            role,
            this.players,
            this.playerIndex,
            this.bluffs,
          )
        )
          return;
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
