<template>
  <Modal class="roles" v-if="modals.roles && players.length" @close="close">
    <div class="role-config-content">
      <header class="role-config-header">
        <div>
          <h3 v-if="!isPickingPool">为 {{ nonTravelers }} 名玩家配置角色</h3>
          <h3 v-else>为 {{ nonTravelers }} 名玩家随机选角</h3>
          <p v-if="!isPickingPool">
            {{ entrySelectedCount }} / {{ targetCount }} 名非旅行者已配置
          </p>
          <p v-else>
            已选择 {{ pendingPoolTotal }} / {{ nonTravelers }} 个备选角色
          </p>
        </div>
        <button
          v-if="!isPickingPool"
          type="button"
          class="header-action"
          :disabled="!canUseRandom"
          :title="
            canUseRandom ? '随机生成一组备选角色' : '至少需要 5 名非旅行者'
          "
          @click="startRandomPicking"
        >
          <font-awesome-icon icon="random" />
          随机选角
        </button>
        <button
          v-else
          type="button"
          class="header-action"
          @click="cancelRandomPicking"
        >
          <font-awesome-icon icon="undo" />
          返回
        </button>
      </header>

      <p v-if="!canUseRandom" class="mode-hint">
        随机选角需要至少 5 名非旅行者，当前仍可按座位录入。
      </p>

      <section v-if="!isPickingPool" class="seat-ribbon" aria-label="玩家座位">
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
            :aria-disabled="!isPickingPool && isEntryRoleUnavailable(role.id)"
            :class="[
              role.team,
              {
                selected: isRoleSelected(role.id),
                unavailable: !isPickingPool && isEntryRoleUnavailable(role.id),
              },
            ]"
            @click="selectRole(role)"
            @keyup.enter="selectRole(role)"
            @keyup.space.prevent="selectRole(role)"
          >
            <Token :role="role" />
            <font-awesome-icon icon="exclamation-triangle" v-if="role.setup" />
            <span
              v-if="!isPickingPool && assignedSeatNumbers(role.id).length"
              class="assigned-seats"
            >
              {{ assignedSeatNumbers(role.id).join("、") }}
            </span>
            <div
              class="role-count-buttons"
              v-if="isPickingPool && allowMultiple"
            >
              <font-awesome-icon
                icon="minus-circle"
                @click.stop="adjustPendingPoolRole(role.id, -1)"
              />
              <span>{{ pendingPoolRoleCount(role.id) || "" }}</span>
              <font-awesome-icon
                icon="plus-circle"
                @click.stop="adjustPendingPoolRole(role.id, 1)"
              />
            </div>
          </li>
        </ul>
      </section>

      <div class="setup-warning" v-if="hasCompositionRoleSelected">
        <font-awesome-icon icon="exclamation-triangle" />
        <span> 阵营数量已按所选角色调整，其他开局规则仍需由说书人处理。 </span>
      </div>

      <footer class="role-config-actions">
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

        <div v-if="!isPickingPool" class="button-group">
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
          <button class="button" type="button" @click="rollPendingPool">
            <font-awesome-icon icon="random" />
            重新随机
          </button>
          <button
            class="button"
            type="button"
            :disabled="!canAssignPendingPool"
            @click="applyPendingPoolToSeats"
          >
            <font-awesome-icon icon="people-arrows" />
            直接随机分座位
          </button>
          <button
            class="button primary-action"
            type="button"
            :disabled="!pendingPoolTotal"
            @click="startSeatEntryFromPool"
          >
            <font-awesome-icon icon="list-ol" />
            开始录入座位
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
      isPickingPool: false,
      activePlayerIndex: -1,
      draftRoleIds: [],
      allowMultiple: false,
      highlightedPoolCounts: {},
      pendingPoolCounts: {},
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
    pendingPoolTotal() {
      return Object.values(this.pendingPoolCounts).reduce(
        (total, count) => total + count,
        0,
      );
    },
    canAssignPendingPool() {
      return (
        this.canUseRandom &&
        this.pendingPoolTotal > 0 &&
        this.pendingPoolTotal <= this.nonTravelers
      );
    },
    baseComposition() {
      if (!this.hasStandardComposition) return {};
      return this.game[Math.min(this.nonTravelers, 15) - 5] || {};
    },
    composition() {
      return this.isPickingPool ? this.poolComposition : this.entryComposition;
    },
    entryComposition() {
      return adjustCompositionForRoles(
        this.baseComposition,
        this.entryRoleCounts,
      );
    },
    poolComposition() {
      return adjustCompositionForRoles(
        this.baseComposition,
        this.pendingPoolCounts,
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
      return this.isPickingPool ? this.pendingPoolCounts : this.entryRoleCounts;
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
          this.activeRoleCounts[roleId] > 0 && COMPOSITION_ROLE_IDS.has(roleId),
      );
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
    startRandomPicking() {
      if (!this.canUseRandom) return;
      this.rollPendingPool();
      this.isPickingPool = true;
    },
    cancelRandomPicking() {
      this.isPickingPool = false;
    },
    resetModalDraft() {
      this.isPickingPool = false;
      this.highlightedPoolCounts = {};
      this.pendingPoolCounts = {};
      this.resetEntryDraft();
    },
    resetEntryDraft() {
      this.draftRoleIds = this.players.map((player) => player.role?.id || "");
      this.allowMultiple = this.hasDuplicateEntryRoles();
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
    pendingPoolRoleCount(roleId) {
      return this.pendingPoolCounts[roleId] || 0;
    },
    pendingPoolTeamCount(team) {
      const group = this.roleGroups.find(
        (candidate) => candidate.team === team,
      );
      return group
        ? group.roles.reduce(
            (total, role) => total + this.pendingPoolRoleCount(role.id),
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
      return this.isPickingPool
        ? this.pendingPoolTeamCount(team)
        : this.entryTeamCount(team);
    },
    isRoleSelected(roleId) {
      if (this.isPickingPool) {
        return this.pendingPoolRoleCount(roleId) > 0;
      }
      return (
        this.assignedSeatNumbers(roleId).length > 0 ||
        (this.highlightedPoolCounts[roleId] || 0) > 0
      );
    },
    selectRole(role) {
      if (this.isPickingPool) this.togglePendingPoolRole(role.id);
      else this.selectEntryRole(role);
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
    togglePendingPoolRole(roleId) {
      this.$set(
        this.pendingPoolCounts,
        roleId,
        this.pendingPoolRoleCount(roleId) ? 0 : 1,
      );
    },
    adjustPendingPoolRole(roleId, amount) {
      this.$set(
        this.pendingPoolCounts,
        roleId,
        Math.max(0, this.pendingPoolRoleCount(roleId) + amount),
      );
    },
    rollPendingPool() {
      if (!this.canUseRandom) return;
      this.pendingPoolCounts = {};
      Object.entries(this.baseComposition).forEach(([team, count]) => {
        const group = this.roleGroups.find(
          (candidate) => candidate.team === team,
        );
        const available = group ? group.roles : [];
        for (let index = 0; index < count; index += 1) {
          const candidates = available.filter(
            (role) => !this.pendingPoolRoleCount(role.id),
          );
          if (!candidates.length) break;
          this.$set(this.pendingPoolCounts, randomElement(candidates).id, 1);
        }
      });
      this.balancePendingPool();
    },
    balancePendingPool() {
      for (let pass = 0; pass < 12; pass += 1) {
        let changed = false;
        TEAM_ORDER.forEach((team) => {
          const group = this.roleGroups.find(
            (candidate) => candidate.team === team,
          );
          if (!group) return;
          const target = this.poolComposition[team] || 0;
          while (this.pendingPoolTeamCount(team) > target) {
            const selected = group.roles.filter(
              (role) => this.pendingPoolRoleCount(role.id) > 0,
            );
            const nonComposition = selected.filter(
              (role) => !COMPOSITION_ROLE_IDS.has(role.id),
            );
            const removable = nonComposition.length
              ? randomElement(nonComposition)
              : randomElement(selected);
            if (!removable) break;
            this.$set(this.pendingPoolCounts, removable.id, 0);
            changed = true;
          }
          while (this.pendingPoolTeamCount(team) < target) {
            const available = group.roles.filter(
              (role) => !this.pendingPoolRoleCount(role.id),
            );
            if (!available.length) break;
            this.$set(this.pendingPoolCounts, randomElement(available).id, 1);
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
      if (this.allowMultiple) return false;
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
      this.allowMultiple = value;
      if (value) return;

      Object.keys(this.pendingPoolCounts).forEach((roleId) => {
        if (this.pendingPoolCounts[roleId] > 1) {
          this.$set(this.pendingPoolCounts, roleId, 1);
        }
      });
      Object.keys(this.highlightedPoolCounts).forEach((roleId) => {
        if (this.highlightedPoolCounts[roleId] > 1) {
          this.$set(this.highlightedPoolCounts, roleId, 1);
        }
      });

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
    clearNonTravelerDraftSeats() {
      this.targetPlayerIndexes.forEach((index) => {
        this.$set(this.draftRoleIds, index, "");
      });
      this.activePlayerIndex = this.targetPlayerIndexes[0] ?? -1;
    },
    clearEntryDraft() {
      this.highlightedPoolCounts = {};
      this.clearNonTravelerDraftSeats();
    },
    startSeatEntryFromPool() {
      if (!this.pendingPoolTotal) return;
      const nextHighlighted = {};
      Object.entries(this.pendingPoolCounts).forEach(([roleId, count]) => {
        if (count > 0) nextHighlighted[roleId] = count;
      });
      this.highlightedPoolCounts = nextHighlighted;
      this.clearNonTravelerDraftSeats();
      this.isPickingPool = false;
    },
    applyPendingPoolToSeats() {
      if (!this.canAssignPendingPool) return;
      const shuffledRoleIds = this.roleGroups
        .flatMap(({ roles }) =>
          roles.flatMap((role) =>
            Array(this.pendingPoolRoleCount(role.id)).fill(role.id),
          ),
        )
        .map((roleId) => [Math.random(), roleId])
        .sort((first, second) => first[0] - second[0])
        .map(([, roleId]) => roleId);

      this.targetPlayerIndexes.forEach((playerIndex, index) => {
        this.$set(this.draftRoleIds, playerIndex, shuffledRoleIds[index] || "");
      });
      this.highlightedPoolCounts = {};
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
      this.isPickingPool = false;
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
      this.toggleModal("roles");
    },
    close() {
      this.resetModalDraft();
      this.toggleModal("roles");
    },
    ...mapMutations(["toggleModal"]),
  },
  mounted() {
    this.resetModalDraft();
  },
  watch: {
    "modals.roles"(isOpen) {
      if (!isOpen) return;
      this.resetModalDraft();
    },
    canUseRandom(canUse) {
      if (!canUse && this.isPickingPool) {
        this.isPickingPool = false;
      }
    },
    roles() {
      if (!this.modals.roles) return;
      this.resetModalDraft();
    },
  },
};
</script>

<style lang="scss">
@import "../../vars.scss";

.roles {
  .modal {
    max-width: 72%;
    max-height: 100%;
    padding: 10px 20px;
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

.header-action {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 15px;
  border: 1px solid rgba(255, 225, 139, 0.45);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.35);
  color: #ffe9a7;
  cursor: pointer;
  font-family: inherit;
  transition:
    color 160ms ease,
    background 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease;

  svg {
    margin-right: 6px;
  }

  &:hover:not(:disabled) {
    border-color: #ffe18b;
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
  background: linear-gradient(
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
  gap: 2px;
  width: 100%;
}

.roles ul.tokens {
  position: relative;
  padding-left: 5%;

  > li:not(.count) {
    width: 5vw;
    margin: 5px;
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
    width: 5%;
    height: 100%;
    font-weight: bold;
    font-size: 75%;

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

.roles ul.tokens > li.selected .role-count-buttons {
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
  .roles .modal {
    max-width: 96vw;
  }

  .role-config-header,
  .role-config-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .role-config-header {
    padding-right: 62px;
  }

  .header-action,
  .role-config-actions .button-group {
    display: flex;
    width: 100%;
  }

  .role-config-actions .button-group {
    flex-wrap: wrap;
    gap: 6px;
  }

  .role-config-actions button.button {
    flex: 1 1 auto;
  }

  .roles ul.tokens {
    padding-left: 40px;

    > li:not(.count) {
      width: clamp(44px, 11vw, 64px);
    }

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

  .roles ul.tokens {
    min-height: 42px;

    > li:not(.count) {
      width: clamp(36px, 6.5vh, 48px);
      margin-top: 1px;
      margin-bottom: 1px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .header-action,
  .seat-ribbon button,
  .roles ul.tokens > li:not(.count) {
    transition: none;
  }
}
</style>
