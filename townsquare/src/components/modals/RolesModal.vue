<template>
  <Modal
    class="roles-new"
    v-if="modals.rolesNew && players.length"
    @close="close"
  >
    <div class="role-config-content">
      <header class="role-config-header">
        <div>
          <h3>为 {{ nonTravelers }} 名玩家配置角色</h3>
          <p v-if="activeMode === 'entry'">
            {{ entrySelectedCount }} / {{ targetCount }} 名非旅行者已配置
          </p>
          <p v-else>已选择 {{ selectedRoles }} 个角色</p>
        </div>
        <div class="mode-switch" role="tablist" aria-label="角色配置方式">
          <button
            type="button"
            role="tab"
            :aria-selected="activeMode === 'entry'"
            :class="{ active: activeMode === 'entry' }"
            @click="setMode('entry')"
          >
            <font-awesome-icon icon="list-ol" />
            按座位录入
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeMode === 'random'"
            :class="{ active: activeMode === 'random' }"
            :disabled="!canUseRandom"
            :title="canUseRandom ? '随机分配角色' : '至少需要 5 名非旅行者'"
            @click="setMode('random')"
          >
            <font-awesome-icon icon="random" />
            随机分配
          </button>
        </div>
      </header>

      <p v-if="!canUseRandom" class="mode-hint">
        随机分配需要至少 5 名非旅行者，当前仍可按座位录入。
      </p>

      <section
        v-if="activeMode === 'entry'"
        class="seat-ribbon"
        aria-label="玩家座位"
      >
        <button
          v-for="(player, index) in players"
          :key="player.storytellerId || player.id || index"
          type="button"
          :disabled="isTraveler(index)"
          :class="[
            roleForSeat(index).team,
            {
              active: activePlayerIndex === index,
              locked: isTraveler(index),
              filled: Boolean(roleForSeat(index).id),
            },
          ]"
          :title="seatTitle(player, index)"
          @click="activateSeat(index)"
        >
          <span class="seat-number">{{ index + 1 }}</span>
          <Token
            v-if="roleForSeat(index).id"
            class="seat-token"
            :role="roleForSeat(index)"
          />
          <font-awesome-icon v-else class="seat-empty" icon="plus" />
          <span class="seat-accessible-label">
            {{ player.name }}，{{ roleForSeat(index).name || "未配置" }}
          </span>
          <font-awesome-icon
            v-if="isTraveler(index)"
            class="seat-lock"
            icon="lock"
          />
        </button>
      </section>

      <section class="role-wall" aria-label="当前剧本角色">
        <ul
          class="tokens"
          :class="group.team"
          v-for="group in roleGroups"
          :key="group.team"
        >
          <li class="count" :class="group.team">
            {{ activeTeamCount(group.team) }}
            <template v-if="hasStandardComposition">
              /
              {{ composition[group.team] || 0 }}
            </template>
          </li>
          <li
            v-for="role in group.roles"
            :key="role.id"
            role="button"
            tabindex="0"
            :aria-label="role.name"
            :aria-disabled="
              activeMode === 'entry' && isEntryRoleUnavailable(role.id)
            "
            :class="[
              role.team,
              {
                selected: isRoleSelected(role.id),
                unavailable:
                  activeMode === 'entry' &&
                  isEntryRoleUnavailable(role.id),
              },
            ]"
            @click="selectRole(role)"
            @keyup.enter="selectRole(role)"
            @keyup.space.prevent="selectRole(role)"
          >
            <Token :role="role" />
            <font-awesome-icon
              icon="exclamation-triangle"
              v-if="role.setup"
            />
            <span
              v-if="
                activeMode === 'entry' && assignedSeatNumbers(role.id).length
              "
              class="assigned-seats"
            >
              {{ assignedSeatNumbers(role.id).join("、") }}
            </span>
            <div
              class="role-count-buttons"
              v-if="activeMode === 'random' && randomAllowMultiple"
            >
              <font-awesome-icon
                icon="minus-circle"
                @click.stop="adjustRandomRole(role.id, -1)"
              />
              <span>{{ randomRoleCount(role.id) || "" }}</span>
              <font-awesome-icon
                icon="plus-circle"
                @click.stop="adjustRandomRole(role.id, 1)"
              />
            </div>
          </li>
        </ul>
      </section>

      <div class="setup-warning" v-if="hasCompositionRoleSelected">
        <font-awesome-icon icon="exclamation-triangle" />
        <span>
          阵营数量已按所选角色调整，其他开局规则仍需由说书人处理。
        </span>
      </div>

      <footer class="role-config-actions">
        <label class="multiple" :class="{ checked: currentAllowMultiple }">
          <input
            type="checkbox"
            :checked="currentAllowMultiple"
            @change="setAllowMultiple($event.target.checked)"
          />
          <font-awesome-icon
            :icon="currentAllowMultiple ? 'check-square' : 'square'"
          />
          允许重复角色
        </label>

        <div v-if="activeMode === 'entry'" class="button-group">
          <button class="button" type="button" @click="clearEntryDraft">
            <font-awesome-icon icon="trash-alt" />
            全部清除
          </button>
          <button
            class="button primary-action"
            type="button"
            :disabled="!entryComplete"
            @click="saveEntry"
          >
            <font-awesome-icon icon="check" />
            保存配置
          </button>
        </div>

        <div v-else class="button-group">
          <button
            class="button"
            type="button"
            :disabled="selectedRoles > nonTravelers || !selectedRoles"
            @click="assignRandomRoles"
          >
            <font-awesome-icon icon="people-arrows" />
            随机分配 {{ selectedRoles }} 个角色
          </button>
          <button class="button" type="button" @click="selectRandomRoles">
            <font-awesome-icon icon="random" />
            随机选择角色
          </button>
        </div>
      </footer>
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal";
import gameJSON from "./../../game";
import Token from "./../Token";
import { mapMutations, mapState } from "vuex";
import {
  adjustCompositionForRoles,
  COMPOSITION_ROLE_IDS,
} from "../../roleComposition";

const TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon"];
const randomElement = (items) =>
  items[Math.floor(Math.random() * items.length)];

export default {
  components: { Token, Modal },
  data() {
    return {
      activeMode: "entry",
      activePlayerIndex: -1,
      draftRoleIds: [],
      entryAllowMultiple: false,
      randomAllowMultiple: false,
      selectedRoleCounts: {},
      game: gameJSON,
    };
  },
  computed: {
    roleGroups() {
      const availableRoles = Array.from(this.roles.values()).filter((role) =>
        TEAM_ORDER.includes(role.team),
      );
      return TEAM_ORDER.map((team) => ({
        team,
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
    nonTravelers() {
      return this.targetCount;
    },
    entrySelectedCount() {
      return this.targetPlayerIndexes.filter(
        (index) => this.draftRoleIds[index],
      ).length;
    },
    entryComplete() {
      return (
        this.targetCount > 0 &&
        this.targetPlayerIndexes.every((index) => this.draftRoleIds[index])
      );
    },
    selectedRoles() {
      return Object.values(this.selectedRoleCounts).reduce(
        (total, count) => total + count,
        0,
      );
    },
    baseComposition() {
      if (!this.hasStandardComposition) return {};
      return this.game[Math.min(this.nonTravelers, 15) - 5] || {};
    },
    composition() {
      return this.activeMode === "entry"
        ? this.entryComposition
        : this.randomComposition;
    },
    entryComposition() {
      return adjustCompositionForRoles(
        this.baseComposition,
        this.entryRoleCounts,
      );
    },
    randomComposition() {
      return adjustCompositionForRoles(
        this.baseComposition,
        this.selectedRoleCounts,
      );
    },
    entryRoleCounts() {
      return this.targetPlayerIndexes.reduce((counts, index) => {
        const roleId = this.draftRoleIds[index];
        if (roleId) counts[roleId] = (counts[roleId] || 0) + 1;
        return counts;
      }, {});
    },
    activeRoleCounts() {
      return this.activeMode === "random"
        ? this.selectedRoleCounts
        : this.entryRoleCounts;
    },
    hasStandardComposition() {
      return this.nonTravelers >= 5;
    },
    canUseRandom() {
      return this.nonTravelers >= 5;
    },
    hasCompositionRoleSelected() {
      return Object.keys(this.activeRoleCounts).some(
        (roleId) =>
          this.activeRoleCounts[roleId] > 0 &&
          COMPOSITION_ROLE_IDS.has(roleId),
      );
    },
    currentAllowMultiple() {
      return this.activeMode === "entry"
        ? this.entryAllowMultiple
        : this.randomAllowMultiple;
    },
    isGameInProgress() {
      return this.$plugins
        ? this.$plugins.isGameInProgress(this.$store.state)
        : false;
    },
    ...mapState(["roles", "modals"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    setMode(mode) {
      if (mode === "random" && !this.canUseRandom) return;
      this.activeMode = mode;
    },
    resetEntryDraft() {
      this.draftRoleIds = this.players.map((player) => player.role?.id || "");
      this.entryAllowMultiple = this.hasDuplicateEntryRoles();
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
    },
    hasDuplicateEntryRoles() {
      const roleIds = this.targetPlayerIndexes
        .map((index) => this.draftRoleIds[index])
        .filter(Boolean);
      return new Set(roleIds).size !== roleIds.length;
    },
    resetRandomDraft() {
      this.selectedRoleCounts = {};
      if (this.canUseRandom) this.selectRandomRoles();
    },
    randomRoleCount(roleId) {
      return this.selectedRoleCounts[roleId] || 0;
    },
    randomTeamCount(team) {
      const group = this.roleGroups.find((candidate) => candidate.team === team);
      return group
        ? group.roles.reduce(
            (total, role) => total + this.randomRoleCount(role.id),
            0,
          )
        : 0;
    },
    entryTeamCount(team) {
      return this.targetPlayerIndexes.reduce((total, index) => {
        const role = this.roles.get(this.draftRoleIds[index]);
        return total + (role?.team === team ? 1 : 0);
      }, 0);
    },
    activeTeamCount(team) {
      return this.activeMode === "entry"
        ? this.entryTeamCount(team)
        : this.randomTeamCount(team);
    },
    isRoleSelected(roleId) {
      return this.activeMode === "entry"
        ? this.assignedSeatNumbers(roleId).length > 0
        : this.randomRoleCount(roleId) > 0;
    },
    selectRole(role) {
      if (this.activeMode === "entry") this.selectEntryRole(role);
      else this.toggleRandomRole(role.id);
    },
    selectEntryRole(role) {
      if (
        this.activePlayerIndex < 0 ||
        this.isTraveler(this.activePlayerIndex) ||
        this.isEntryRoleUnavailable(role.id)
      )
        return;
      this.$set(this.draftRoleIds, this.activePlayerIndex, role.id);
      const nextIndex = this.nextEmptyPlayerIndex(this.activePlayerIndex);
      if (nextIndex >= 0) this.activePlayerIndex = nextIndex;
    },
    toggleRandomRole(roleId) {
      this.$set(
        this.selectedRoleCounts,
        roleId,
        this.randomRoleCount(roleId) ? 0 : 1,
      );
    },
    adjustRandomRole(roleId, amount) {
      this.$set(
        this.selectedRoleCounts,
        roleId,
        Math.max(0, this.randomRoleCount(roleId) + amount),
      );
    },
    selectRandomRoles() {
      if (!this.canUseRandom) return;
      this.selectedRoleCounts = {};
      Object.entries(this.baseComposition).forEach(([team, count]) => {
        const group = this.roleGroups.find((candidate) => candidate.team === team);
        const available = group ? group.roles : [];
        for (let index = 0; index < count; index += 1) {
          const candidates = available.filter(
            (role) => !this.randomRoleCount(role.id),
          );
          if (!candidates.length) break;
          this.$set(this.selectedRoleCounts, randomElement(candidates).id, 1);
        }
      });
      this.balanceRandomSelection();
    },
    balanceRandomSelection() {
      for (let pass = 0; pass < 12; pass += 1) {
        let changed = false;
        TEAM_ORDER.forEach((team) => {
          const group = this.roleGroups.find(
            (candidate) => candidate.team === team,
          );
          if (!group) return;
          const target = this.randomComposition[team] || 0;
          while (this.randomTeamCount(team) > target) {
            const selected = group.roles.filter(
              (role) => this.randomRoleCount(role.id) > 0,
            );
            const removable =
              selected.filter((role) => !COMPOSITION_ROLE_IDS.has(role.id))[0] ||
              selected[0];
            if (!removable) break;
            this.$set(this.selectedRoleCounts, removable.id, 0);
            changed = true;
          }
          while (this.randomTeamCount(team) < target) {
            const available = group.roles.filter(
              (role) => !this.randomRoleCount(role.id),
            );
            if (!available.length) break;
            this.$set(this.selectedRoleCounts, randomElement(available).id, 1);
            changed = true;
          }
        });
        if (!changed) break;
      }
    },
    isTraveler(index) {
      return this.players[index]?.role?.team === "traveler";
    },
    roleForSeat(index) {
      if (this.isTraveler(index)) return this.players[index].role || {};
      return this.roles.get(this.draftRoleIds[index]) || {};
    },
    seatTitle(player, index) {
      return `${index + 1} 号 ${player.name}：${
        this.roleForSeat(index).name || "未配置"
      }`;
    },
    activateSeat(index) {
      if (!this.isTraveler(index)) this.activePlayerIndex = index;
    },
    assignedSeatNumbers(roleId) {
      return this.targetPlayerIndexes
        .filter((index) => this.draftRoleIds[index] === roleId)
        .map((index) => index + 1);
    },
    isEntryRoleUnavailable(roleId) {
      if (this.entryAllowMultiple) return false;
      return this.targetPlayerIndexes.some(
        (index) =>
          index !== this.activePlayerIndex &&
          this.draftRoleIds[index] === roleId,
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
      if (this.activeMode === "random") {
        this.randomAllowMultiple = value;
        if (!value) {
          Object.keys(this.selectedRoleCounts).forEach((roleId) => {
            if (this.selectedRoleCounts[roleId] > 1) {
              this.$set(this.selectedRoleCounts, roleId, 1);
            }
          });
        }
        return;
      }

      this.entryAllowMultiple = value;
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
    clearEntryDraft() {
      this.targetPlayerIndexes.forEach((index) => {
        this.$set(this.draftRoleIds, index, "");
      });
      this.activePlayerIndex = this.targetPlayerIndexes[0] ?? -1;
    },
    confirmBulkChange() {
      return (
        !this.isGameInProgress ||
        confirm(
          "对局已经开始。整批重新配置角色会覆盖玩家角色，并重置相关说书助手角色状态。确定继续吗？",
        )
      );
    },
    async saveEntry() {
      if (!this.entryComplete || !this.confirmBulkChange()) return;
      const assignments = this.targetPlayerIndexes.map((playerIndex) => ({
        playerIndex,
        roleId: this.draftRoleIds[playerIndex],
      }));
      await this.$store.dispatch("bulkAssignPlayerRoles", { assignments });
      this.toggleModal("rolesNew");
    },
    async assignRandomRoles() {
      if (
        !this.canUseRandom ||
        !this.selectedRoles ||
        this.selectedRoles > this.nonTravelers ||
        !this.confirmBulkChange()
      )
        return;
      const shuffledRoleIds = this.roleGroups
        .flatMap(({ roles }) =>
          roles.flatMap((role) =>
            Array(this.randomRoleCount(role.id)).fill(role.id),
          ),
        )
        .map((roleId) => [Math.random(), roleId])
        .sort((first, second) => first[0] - second[0])
        .map(([, roleId]) => roleId);
      const assignments = this.targetPlayerIndexes
        .slice(0, shuffledRoleIds.length)
        .map((playerIndex, index) => ({
          playerIndex,
          roleId: shuffledRoleIds[index],
        }));
      await this.$store.dispatch("bulkAssignPlayerRoles", { assignments });
      this.toggleModal("rolesNew");
    },
    close() {
      this.resetEntryDraft();
      this.toggleModal("rolesNew");
    },
    ...mapMutations(["toggleModal"]),
  },
  mounted() {
    this.resetEntryDraft();
    this.resetRandomDraft();
  },
  watch: {
    "modals.rolesNew"(isOpen) {
      if (!isOpen) return;
      if (!this.canUseRandom && this.activeMode === "random") {
        this.activeMode = "entry";
      }
      this.resetEntryDraft();
      this.resetRandomDraft();
    },
    roles() {
      if (!this.modals.rolesNew) return;
      this.resetEntryDraft();
      this.resetRandomDraft();
    },
  },
};
</script>

<style lang="scss">
@import "../../vars.scss";

.roles-new {
  .modal {
    width: min(1180px, 96vw);
    max-width: 96vw;
    max-height: 96vh;
    padding: clamp(10px, 1.5vh, 18px) clamp(12px, 1.8vw, 24px);
  }

  .modal > .slot {
    overflow-y: auto;
    overflow-x: hidden;
  }
}

.role-config-content {
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.4vh, 14px);
  width: 100%;
}

.role-config-header,
.role-config-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.role-config-header {
  padding-right: 72px;

  h3,
  p {
    margin: 0;
  }

  h3 {
    font-family: PiratesBay, sans-serif;
    letter-spacing: 1px;
  }

  p {
    margin-top: 3px;
    color: rgba(255, 255, 255, 0.68);
    font-size: 78%;
  }
}

.mode-switch {
  display: inline-flex;
  flex: 0 0 auto;
  padding: 3px;
  border: 1px solid rgba(255, 225, 139, 0.35);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.32);

  button {
    min-height: 34px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: rgba(255, 255, 255, 0.66);
    cursor: pointer;
    font-family: inherit;
    transition:
      color 160ms ease,
      background 160ms ease,
      box-shadow 160ms ease;

    svg {
      margin-right: 5px;
    }

    &.active {
      background: linear-gradient(180deg, #ffe9a7, #d9a83d);
      box-shadow: 0 2px 10px rgba(218, 169, 62, 0.35);
      color: #211406;
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.35;
    }

    &:focus-visible {
      outline: 2px solid #fff3c4;
      outline-offset: 2px;
    }
  }
}

.mode-hint {
  margin: -4px 0 0;
  color: #ffe18b;
  font-size: 78%;
  text-align: right;
}

.seat-ribbon {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 5px;
  border: 1px solid rgba(255, 225, 139, 0.28);
  border-radius: 11px;
  background:
    linear-gradient(
      90deg,
      rgba(82, 48, 19, 0.35),
      transparent 14% 86%,
      rgba(82, 48, 19, 0.35)
    ),
    rgba(0, 0, 0, 0.25);

  button {
    position: relative;
    display: flex;
    flex: 0 0 48px;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    min-width: 0;
    min-height: 0;
    padding: 3px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.045);
    color: #fff;
    cursor: pointer;
    font-family: inherit;
    text-align: left;
    transition:
      border-color 160ms ease,
      box-shadow 160ms ease,
      transform 160ms ease;

    &.active {
      border-color: #ffe18b;
      box-shadow:
        0 0 0 2px rgba(255, 225, 139, 0.18),
        inset 0 0 16px rgba(255, 225, 139, 0.08);
      transform: translateY(-1px);
    }

    &.locked {
      border-color: rgba($traveler, 0.5);
      cursor: default;
      opacity: 0.78;
    }

    &:focus-visible {
      outline: 2px solid #fff3c4;
      outline-offset: 1px;
    }
  }
}

.seat-number {
  position: absolute;
  left: -3px;
  top: -3px;
  z-index: 4;
  display: flex;
  width: 17px;
  height: 17px;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 50%;
  background: rgba(3, 7, 12, 0.92);
  color: #fff;
  font-family: PiratesBay, sans-serif;
  font-size: 62%;
  line-height: 1;
  text-align: center;
}

.seat-token {
  width: 42px;
  pointer-events: none;
}

.seat-empty {
  color: rgba(255, 255, 255, 0.42);
  font-size: 72%;
}

.seat-accessible-label {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.seat-lock {
  position: absolute;
  right: 4px;
  top: 4px;
  color: $traveler;
  font-size: 62%;
}

.role-wall {
  display: flex;
  flex-direction: column;
  gap: clamp(3px, 0.8vh, 8px);
  align-self: center;
  width: min(840px, 100%);
}

.roles-new ul.tokens {
  position: relative;
  min-height: clamp(48px, 7vw, 78px);
  padding-left: 54px;

  > li:not(.count) {
    width: clamp(44px, min(5.2vw, 8.5vh), 72px);
    margin: clamp(2px, 0.45vw, 6px);
    border-radius: 50%;
    opacity: 0.5;
    transition: all 250ms;

    &.selected {
      opacity: 1;
    }

    &.unavailable {
      cursor: not-allowed;
    }

    &:hover {
      z-index: 10;
      opacity: 1;
      outline: none;
      transform: scale(1.2);
    }

    &:focus-visible {
      z-index: 10;
      opacity: 1;
      outline: 2px solid rgba(255, 255, 255, 0.75);
      outline-offset: 1px;
      transform: scale(1.2);
    }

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

    > .fa-exclamation-triangle {
      position: absolute;
      right: -4px;
      top: 3px;
      display: none;
      color: #ff4b3e;
      filter: drop-shadow(0 0 3px #000);
      font-size: 135%;
    }

    &.selected > .fa-exclamation-triangle {
      display: block;
    }
  }

  .count {
    position: absolute;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 50px;
    height: 100%;
    font-weight: bold;
    font-size: 74%;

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
}

.roles-new ul.tokens.townsfolk {
  &::before {
    content: "";
    order: 2;
    flex: 0 0 100%;
    height: 0;
  }

  > li:not(.count):nth-child(-n + 10) {
    order: 1;
  }

  > li:not(.count):nth-child(n + 11) {
    order: 3;
  }
}

.assigned-seats {
  position: absolute;
  right: -6px;
  top: -6px;
  z-index: 4;
  min-width: 22px;
  padding: 3px 5px;
  border: 1px solid rgba(255, 255, 255, 0.62);
  border-radius: 999px;
  background: rgba(3, 7, 12, 0.92);
  color: #fff;
  font-size: 62%;
  font-weight: bold;
  line-height: 1;
  text-align: center;
  pointer-events: none;
}

.role-count-buttons {
  position: absolute;
  top: 94%;
  z-index: 20;
  display: none;
  width: 100%;
  align-items: center;
  color: #fff;
  font-weight: bold;
  filter: drop-shadow(0 1px 4px #000);

  span {
    flex: 1;
    text-align: center;
  }

  svg {
    cursor: pointer;
    opacity: 0.55;

    &:hover {
      color: #ffe18b;
      opacity: 1;
    }
  }
}

.roles-new ul.tokens > li.selected .role-count-buttons {
  display: flex;
}

.setup-warning {
  color: #ff695e;
  font-size: 78%;

  svg {
    margin-right: 5px;
  }
}

.role-config-actions {
  padding-top: 4px;
  border-top: 1px solid rgba(255, 225, 139, 0.2);

  .multiple {
    cursor: pointer;
    font-size: 84%;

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
    border: 0;
    font-family: inherit;

    svg {
      margin-right: 6px;
    }

    &:disabled {
      cursor: not-allowed;
      filter: grayscale(1);
      opacity: 0.35;
    }

    &.primary-action:not(:disabled) {
      color: #ffe18b;
    }
  }
}

@media (max-width: 760px) {
  .role-config-header,
  .role-config-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .role-config-header {
    padding-right: 62px;
  }

  .mode-switch,
  .role-config-actions .button-group {
    display: flex;
    width: 100%;
  }

  .mode-switch button,
  .role-config-actions button.button {
    flex: 1;
  }

  .roles-new ul.tokens {
    padding-left: 40px;

    .count {
      width: 38px;
    }
  }
}

@media (max-height: 650px) {
  .role-config-content {
    gap: 5px;
  }

  .seat-ribbon {
    padding: 4px;

    button {
      flex-basis: 42px;
      width: 42px;
      height: 42px;
    }
  }

  .roles-new ul.tokens {
    min-height: 42px;

    > li:not(.count) {
      width: clamp(36px, 6.5vh, 48px);
      margin-top: 1px;
      margin-bottom: 1px;
    }
  }

}

@media (prefers-reduced-motion: reduce) {
  .mode-switch button,
  .seat-ribbon button,
  .roles-new ul.tokens > li:not(.count) {
    transition: none;
  }
}
</style>
