<template>
  <Modal
    class="role-entry"
    v-if="modals.roleEntry && players.length"
    @close="close"
  >
    <div class="role-entry-content">
      <header class="role-entry-header">
        <h3>录入角色</h3>
        <span class="entry-progress"
          >{{ selectedCount }} / {{ targetCount }}</span
        >
      </header>

      <section class="role-catalog" aria-label="当前剧本角色">
        <div class="role-team" v-for="group in roleGroups" :key="group.team">
          <span class="team-name" :class="group.team">{{ group.name }}</span>
          <ul class="role-grid">
            <li
              v-for="role in group.roles"
              :key="role.id"
              :class="[
                role.team,
                {
                  selected: assignedSeatNumbers(role.id).length,
                  unavailable: isRoleUnavailable(role.id),
                },
              ]"
              @click="selectRole(role)"
              :title="role.name"
            >
              <Token :role="role" />
              <span
                class="assigned-seats"
                v-if="assignedSeatNumbers(role.id).length"
              >
                {{ assignedSeatNumbers(role.id).join("、") }}
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section class="seat-ledger" aria-label="玩家角色顺序">
        <div class="ledger-heading">
          <h4>玩家顺序</h4>
          <span v-if="activePlayerIndex >= 0">
            当前：{{ activePlayerIndex + 1 }} 号
            {{ players[activePlayerIndex].name }}
          </span>
          <span v-else-if="isComplete">已完成录入</span>
        </div>
        <ul class="seat-grid">
          <li
            v-for="(player, index) in players"
            :key="player.storytellerId || player.id || index"
            :class="{
              active: activePlayerIndex === index,
              locked: isTraveler(index),
              filled: roleForSeat(index).id,
            }"
            @click="activateSeat(index)"
          >
            <span class="seat-number">{{ index + 1 }}</span>
            <div class="seat-token">
              <Token v-if="roleForSeat(index).id" :role="roleForSeat(index)" />
              <font-awesome-icon v-else icon="user" />
            </div>
            <span class="seat-name">{{ player.name }}</span>
            <font-awesome-icon
              v-if="isTraveler(index)"
              class="traveler-lock"
              icon="lock"
              title="旅行者角色将被保留"
            />
          </li>
        </ul>
      </section>

      <footer class="role-entry-actions">
        <label class="multiple" :class="{ checked: allowMultiple }">
          <input
            type="checkbox"
            :checked="allowMultiple"
            @change="setAllowMultiple($event.target.checked)"
          />
          <font-awesome-icon
            :icon="allowMultiple ? 'check-square' : 'square'"
          />
          允许重复角色
        </label>
        <div class="button-group">
          <button class="button" type="button" @click="clearAll">
            <font-awesome-icon icon="trash-alt" />
            全部清除
          </button>
          <button
            class="button"
            :class="{ disabled: !isComplete }"
            type="button"
            @click="submit"
          >
            <font-awesome-icon icon="check" />
            确认录入
          </button>
        </div>
      </footer>
    </div>
  </Modal>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import Modal from "./Modal";
import Token from "../Token";

const TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon"];
const TEAM_NAMES = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
};

export default {
  components: { Modal, Token },
  data() {
    return {
      activePlayerIndex: -1,
      allowMultiple: false,
      draftRoleIds: [],
    };
  },
  computed: {
    roleGroups() {
      const availableRoles = Array.from(this.roles.values()).filter((role) =>
        TEAM_ORDER.includes(role.team),
      );
      return TEAM_ORDER.map((team) => ({
        team,
        name: TEAM_NAMES[team],
        roles: availableRoles.filter((role) => role.team === team),
      })).filter(({ roles }) => roles.length);
    },
    targetPlayerIndexes() {
      return this.players
        .map((player, index) => (player.role?.team === "traveler" ? -1 : index))
        .filter((index) => index >= 0);
    },
    targetCount() {
      return this.targetPlayerIndexes.length;
    },
    selectedCount() {
      return this.targetPlayerIndexes.filter(
        (index) => this.draftRoleIds[index],
      ).length;
    },
    isComplete() {
      return (
        this.targetCount > 0 &&
        this.targetPlayerIndexes.every((index) => this.draftRoleIds[index])
      );
    },
    ...mapState(["modals", "roles", "storyteller"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    resetDraft() {
      this.draftRoleIds = this.players.map(() => "");
      this.allowMultiple = false;
      this.activePlayerIndex = this.targetPlayerIndexes[0] ?? -1;
    },
    isTraveler(index) {
      return this.players[index]?.role?.team === "traveler";
    },
    roleForSeat(index) {
      if (this.isTraveler(index)) return this.players[index].role || {};
      return this.roles.get(this.draftRoleIds[index]) || {};
    },
    assignedSeatNumbers(roleId) {
      return this.targetPlayerIndexes
        .filter((index) => this.draftRoleIds[index] === roleId)
        .map((index) => index + 1);
    },
    isRoleUnavailable(roleId) {
      if (this.allowMultiple) return false;
      return this.targetPlayerIndexes.some(
        (index) =>
          index !== this.activePlayerIndex &&
          this.draftRoleIds[index] === roleId,
      );
    },
    activateSeat(index) {
      if (this.isTraveler(index)) return;
      this.activePlayerIndex = index;
    },
    selectRole(role) {
      if (this.activePlayerIndex < 0 || this.isRoleUnavailable(role.id)) return;
      this.$set(this.draftRoleIds, this.activePlayerIndex, role.id);
      this.activePlayerIndex = this.nextEmptyPlayerIndex(
        this.activePlayerIndex,
      );
    },
    nextEmptyPlayerIndex(currentIndex) {
      const later = this.targetPlayerIndexes.find(
        (index) => index > currentIndex && !this.draftRoleIds[index],
      );
      if (later !== undefined) return later;
      const earlier = this.targetPlayerIndexes.find(
        (index) => !this.draftRoleIds[index],
      );
      return earlier === undefined ? -1 : earlier;
    },
    setAllowMultiple(value) {
      this.allowMultiple = value;
      if (value) return;

      const seen = new Set();
      let firstCleared = -1;
      this.targetPlayerIndexes.forEach((index) => {
        const roleId = this.draftRoleIds[index];
        if (!roleId) return;
        if (seen.has(roleId)) {
          this.$set(this.draftRoleIds, index, "");
          if (firstCleared < 0) firstCleared = index;
        } else {
          seen.add(roleId);
        }
      });
      if (firstCleared >= 0) this.activePlayerIndex = firstCleared;
    },
    clearAll() {
      this.draftRoleIds = this.players.map(() => "");
      this.activePlayerIndex = this.targetPlayerIndexes[0] ?? -1;
    },
    submit() {
      if (!this.isComplete) return;
      const assignments = this.targetPlayerIndexes.map((playerIndex) => ({
        playerIndex,
        roleId: this.draftRoleIds[playerIndex],
      }));
      const overwritesExistingRole = assignments.some(
        ({ playerIndex, roleId }) =>
          this.players[playerIndex].role?.id &&
          this.players[playerIndex].role.id !== roleId,
      );
      const isGameInProgress = this.storyteller.phase !== "setup";
      if (
        (overwritesExistingRole || isGameInProgress) &&
        !confirm(
          "确定要按当前顺序覆盖玩家角色吗？角色离场效果和说书助手状态会按魔典实时情况更新。",
        )
      )
        return;

      this.$store.dispatch("bulkAssignPlayerRoles", { assignments });
      this.toggleModal("roleEntry");
      this.resetDraft();
    },
    close() {
      this.resetDraft();
      this.toggleModal("roleEntry");
    },
    ...mapMutations(["toggleModal"]),
  },
  watch: {
    "modals.roleEntry"(isOpen) {
      if (isOpen) this.resetDraft();
    },
    roles() {
      if (this.modals.roleEntry) this.resetDraft();
    },
  },
};
</script>

<style lang="scss">
@import "../../vars.scss";

.role-entry {
  .modal {
    width: min(1180px, 96vw);
    max-width: 96vw;
    max-height: 96vh;
    padding: clamp(8px, 1.4vh, 16px) clamp(10px, 1.5vw, 20px);
    overflow: visible;
  }

  .modal > .slot {
    max-height: none;
    overflow: visible;
  }
}

.role-entry-content {
  display: flex;
  flex-direction: column;
  gap: clamp(5px, 1vh, 10px);
  width: 100%;
}

.role-entry-header,
.ledger-heading,
.role-entry-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.role-entry-header {
  padding-right: 72px;
}

.role-entry-header h3,
.ledger-heading h4 {
  margin: 0;
  font-family: PiratesBay, sans-serif;
  letter-spacing: 1px;
}

.entry-progress {
  min-width: 70px;
  padding: 3px 12px;
  border: 1px solid rgba(255, 225, 139, 0.75);
  border-radius: 999px;
  color: #ffe18b;
  font-weight: bold;
  text-align: center;
}

.role-catalog {
  display: flex;
  flex-direction: column;
  gap: clamp(2px, 0.5vh, 6px);
  padding: clamp(4px, 0.7vh, 8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.24);
}

.role-team {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  align-items: center;
}

.team-name {
  font-size: 75%;
  font-weight: bold;
  text-align: center;
  writing-mode: vertical-rl;
  letter-spacing: 0.12em;

  &.townsfolk {
    color: $townsfolk;
  }
  &.outsider {
    color: $outsider;
  }
  &.minion {
    color: $minion;
  }
  &.demon {
    color: $demon;
  }
}

.role-entry ul.role-grid {
  display: grid;
  grid-template-columns: repeat(13, minmax(0, 1fr));
  align-items: center;
  justify-items: center;
  gap: clamp(2px, 0.45vw, 6px);
}

.role-grid li {
  width: clamp(42px, min(5.2vw, 8.5vh), 68px);
  border: 3px solid transparent;
  border-radius: 50%;
  transition:
    opacity 160ms ease,
    border-color 160ms ease,
    transform 160ms ease;

  &:hover:not(.unavailable) {
    z-index: 5;
    border-color: rgba(255, 225, 139, 0.85);
    transform: translateY(-2px);
  }

  &.selected {
    border-color: #ffe18b;
  }

  &.unavailable {
    cursor: not-allowed;
    filter: grayscale(0.8);
    opacity: 0.34;
  }
}

.role-entry .role-grid .ability {
  display: none;
}

.assigned-seats {
  position: absolute;
  right: -5px;
  top: -5px;
  z-index: 4;
  min-width: 22px;
  padding: 3px 5px;
  border: 2px solid #171008;
  border-radius: 999px;
  background: #ffe18b;
  color: #171008;
  font-size: 65%;
  font-weight: bold;
  line-height: 1;
  text-align: center;
  pointer-events: none;
}

.seat-ledger {
  padding-top: 2px;
  border-top: 1px solid rgba(255, 225, 139, 0.28);
}

.ledger-heading {
  min-height: 24px;
  margin-bottom: 4px;

  span {
    color: #ffe18b;
    font-size: 80%;
  }
}

.role-entry ul.seat-grid {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: clamp(3px, 0.6vw, 8px);
}

.seat-grid li {
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: 1fr auto;
  align-items: center;
  min-width: 0;
  min-height: clamp(54px, 8.5vh, 76px);
  padding: 4px 5px;
  border: 2px solid rgba(255, 255, 255, 0.16);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.045);
  cursor: pointer;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease;

  &.active {
    border-color: #ffe18b;
    box-shadow:
      0 0 0 2px rgba(255, 225, 139, 0.22),
      0 0 14px rgba(255, 225, 139, 0.42);
    transform: translateY(-1px);
  }

  &.locked {
    border-color: rgba($traveler, 0.55);
    cursor: default;
  }
}

.seat-number {
  align-self: start;
  min-width: 22px;
  color: #ffe18b;
  font-family: PiratesBay, sans-serif;
  font-size: 115%;
  text-align: center;
}

.seat-token {
  grid-row: 1 / span 2;
  grid-column: 2;
  justify-self: center;
  display: flex;
  align-items: center;
  justify-content: center;
  width: clamp(38px, min(4.3vw, 7vh), 56px);
  color: rgba(255, 255, 255, 0.25);

  > svg {
    font-size: 160%;
  }
}

.seat-name {
  grid-column: 1 / span 2;
  overflow: hidden;
  padding-top: 2px;
  font-size: 68%;
  line-height: 1.1;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.traveler-lock {
  position: absolute;
  right: 4px;
  top: 4px;
  color: $traveler;
  font-size: 70%;
}

.role-entry-actions {
  gap: 12px;

  .multiple {
    cursor: pointer;
    font-size: 85%;

    input {
      display: none;
    }

    svg {
      margin-right: 5px;
    }

    &.checked,
    &:hover {
      color: #ffe18b;
    }
  }

  .button-group {
    margin-left: auto;
  }

  button.button {
    min-height: 38px;
    padding: 0 14px;
    font-family: inherit;

    svg {
      margin-right: 6px;
    }
  }
}

@media (max-width: 900px) {
  .role-entry ul.role-grid {
    grid-template-columns: repeat(13, minmax(0, 1fr));
  }

  .role-entry ul.seat-grid {
    grid-template-columns: repeat(8, minmax(0, 1fr));
  }

  .role-team {
    grid-template-columns: 34px minmax(0, 1fr);
  }
}

@media (max-height: 620px) {
  .role-entry-content {
    gap: 3px;
  }

  .role-entry .modal {
    padding-top: 6px;
    padding-bottom: 6px;
  }

  .role-catalog {
    gap: 1px;
    padding-top: 2px;
    padding-bottom: 2px;
  }

  .role-grid li {
    width: clamp(34px, 7.2vh, 46px);
  }

  .seat-grid li {
    min-height: 48px;
    padding-top: 2px;
    padding-bottom: 2px;
  }

  .seat-token {
    width: clamp(32px, 6.5vh, 42px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .role-grid li,
  .seat-grid li {
    transition: none;
  }
}
</style>
