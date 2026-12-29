<template>
  <Modal class="roles" v-if="modals.roles && players.length" @close="close">
    <div
      class="role-config-content"
      :class="{ 'compact-script': isCompactScript }"
    >
      <header class="role-config-header">
        <h3 v-if="step === 1">
          确定角色
          <span class="title-count" :class="step1CountClass">
            {{ selectedRoleTotal }} / {{ nonTravelers }}
          </span>
        </h3>
        <h3 v-else>
          确定顺序
          <span class="title-count" :class="{ ready: entryComplete }">
            {{ entrySelectedCount }} / {{ targetCount }}
          </span>
        </h3>
      </header>

      <section
        v-if="step === 1 && activeVariableOffsetRoles.length"
        class="role-offset-bar"
        aria-label="外来者数量调整"
      >
        <div
          v-for="item in activeVariableOffsetRoles"
          :key="item.role.id"
          class="role-offset-item"
          :class="{ fabled: item.isFabled }"
        >
          <span
            v-if="item.isFabled"
            class="role-offset-star"
            aria-hidden="true"
          >
            ✦
          </span>
          <span class="role-offset-name" :class="item.role.team">
            {{ item.role.name }}
          </span>
          <div class="role-offset-options">
            <button
              v-for="delta in item.options"
              :key="delta"
              type="button"
              class="role-offset-option"
              :class="{ active: item.current === delta }"
              :disabled="!item.legalOptions.includes(delta)"
              @click="setRoleOffset(item.role.id, delta)"
            >
              {{ formatOffsetDelta(delta) }}
            </button>
          </div>
        </div>
      </section>

      <section v-if="showSeatRibbon" class="seat-ribbon" aria-label="玩家座位">
        <button
          v-for="(player, index) in players"
          :key="player.storytellerId || player.id || index"
          :ref="`seat-${index}`"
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
          <li
            class="count"
            :class="[
              group.team,
              {
                over: isTeamOverComposition(group.team),
                matched: isTeamMatchedComposition(group.team),
              },
            ]"
          >
            <span class="count-current">{{ activeTeamCount(group.team) }}</span>
            <template v-if="hasStandardComposition">
              &nbsp;/&nbsp;{{ composition[group.team] || 0 }}
            </template>
          </li>
          <li
            v-for="role in group.roles"
            :key="role.id"
            :ref="`role-${role.id}`"
            role="button"
            :tabindex="isRoleDisabled(role.id) ? -1 : 0"
            :aria-label="role.name"
            :aria-disabled="isRoleDisabled(role.id)"
            :class="[
              role.team,
              {
                selected: isRoleSelected(role.id),
                'locked-out': isRoleLockedOut(role.id),
                'assigned-complete': isRoleAssignedComplete(role.id),
                unavailable: isRoleUnavailable(role.id),
                swappable: isRoleSwappable(role.id),
              },
            ]"
            @click="selectRole(role, $event)"
            @keyup.enter="selectRole(role, $event)"
            @keyup.space.prevent="selectRole(role, $event)"
          >
            <Token :role="role" />
            <font-awesome-icon icon="exclamation-triangle" v-if="role.setup" />
            <span
              v-if="showAssignedBadges && assignedSeatNumbers(role.id).length"
              class="assigned-seats"
            >
              {{ assignedSeatNumbers(role.id).join("、") }}
            </span>
            <div class="role-count-buttons" v-if="step === 1 && allowMultiple">
              <font-awesome-icon
                icon="minus-circle"
                @click.stop="adjustSelectedRole(role.id, -1, $event)"
              />
              <span>{{ selectedRoleCount(role.id) || "" }}</span>
              <font-awesome-icon
                icon="plus-circle"
                @click.stop="adjustSelectedRole(role.id, 1, $event)"
              />
            </div>
          </li>
        </ul>
      </section>

      <footer class="role-config-actions">
        <div v-if="step === 1" class="role-config-toggles">
          <label class="multiple" :class="{ checked: syncSeat }">
            <input
              type="checkbox"
              :checked="syncSeat"
              @change="setSyncSeat($event.target.checked)"
            />
            <font-awesome-icon :icon="syncSeat ? 'check-square' : 'square'" />
            同步入座
          </label>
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
        </div>
        <button v-else class="button" type="button" @click="goToStep1">
          <font-awesome-icon icon="undo" />
          上一步
        </button>

        <div v-if="step === 1" class="button-group">
          <button
            class="button"
            type="button"
            :disabled="!canUseRandom"
            :title="canUseRandom ? '' : '至少需要 5 名非旅行者'"
            @click="rollSelectedRoles"
          >
            <font-awesome-icon icon="random" />
            随机选角
          </button>
          <button
            v-if="syncSeat"
            class="button"
            type="button"
            :disabled="!selectedRoleTotal"
            @click="shuffleSeatsFromSelected"
          >
            <font-awesome-icon icon="people-arrows" />
            随机排座
          </button>
          <button class="button" type="button" @click="clearSelectedRoles">
            <font-awesome-icon icon="trash-alt" />
            清空
          </button>
          <button
            class="button"
            type="button"
            :disabled="!canProceedToStep2"
            @click="openBlindDrawBag"
          >
            <font-awesome-icon icon="user-secret" />
            盲抽袋
          </button>
          <button
            v-if="syncSeat"
            class="button primary-action"
            type="button"
            :disabled="!canSaveSyncEntry"
            @click="saveEntry"
          >
            <font-awesome-icon icon="check" />
            保存配置
          </button>
          <button
            v-else
            class="button primary-action"
            type="button"
            :disabled="!canProceedToStep2"
            @click="goToStep2"
          >
            <font-awesome-icon icon="forward" />
            下一步
          </button>
        </div>

        <div v-else class="button-group">
          <button
            class="button"
            type="button"
            :disabled="!nonTravelers"
            @click="shuffleSeatsFromSelected"
          >
            <font-awesome-icon icon="people-arrows" />
            随机排座
          </button>
          <button class="button" type="button" @click="clearSeatOrder">
            <font-awesome-icon icon="trash-alt" />
            清空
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
      </footer>
    </div>

    <div
      v-if="flyingTokens.length"
      class="flying-token-layer"
      aria-hidden="true"
    >
      <div
        v-for="flight in flyingTokens"
        :key="flight.id"
        class="flying-token"
        :class="flight.role.team"
        :style="flight.style"
      >
        <Token :role="flight.role" />
      </div>
    </div>
    <BlindDrawBagOverlay
      :visible="blindDrawOpen"
      :players="players"
      :target-player-indexes="targetPlayerIndexes"
      :selected-role-ids="selectedRoleIdList"
      :roles="roles"
      @close="closeBlindDrawBag"
      @complete="completeBlindDrawBag"
    />
  </Modal>
</template>

<script>
import { seatMarionetteNextToDemon } from "@/marionette";
import Modal from "./Modal";
import BlindDrawBagOverlay from "./BlindDrawBagOverlay";
import gameJSON from "./../../game";
import Token from "./../Token";
import { mapMutations, mapState } from "vuex";
import {
  adjustCompositionForRoles,
  COMPOSITION_ROLE_IDS,
  getLegalRoleOffsets,
  getRoleOffsetOptions,
  isOffSeatRole,
  resolveRoleOffset,
  VARIABLE_OUTSIDER_ROLE_IDS,
} from "../../roleComposition";

const TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon"];
const FLIGHT_DURATION_MS = 240;
const randomElement = (items) =>
  items[Math.floor(Math.random() * items.length)];

export default {
  components: { Token, Modal, BlindDrawBagOverlay },
  data() {
    return {
      step: 1,
      activePlayerIndex: -1,
      draftRoleIds: [],
      selectedRoleCounts: {},
      roleOffsets: {},
      allowMultiple: false,
      syncSeat: true,
      flyingTokens: [],
      blindDrawOpen: false,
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
    selectedRoleTotal() {
      return Object.entries(this.selectedRoleCounts).reduce(
        (total, [roleId, count]) =>
          total + (isOffSeatRole(roleId) ? 0 : count),
        0,
      );
    },
    hasLilMonstaSelected() {
      return this.selectedRoleCount("lilmonsta") > 0;
    },
    selectedRoleIdList() {
      return this.roleGroups.flatMap(({ roles }) =>
        roles.flatMap((role) =>
          Array(this.selectedRoleCount(role.id)).fill(role.id),
        ),
      );
    },
    totalAvailableRoles() {
      return this.roleGroups.reduce(
        (total, group) => total + group.roles.length,
        0,
      );
    },
    isCompactScript() {
      return this.totalAvailableRoles > 0 && this.totalAvailableRoles <= 14;
    },
    isSyncMode() {
      return this.step === 1 && this.syncSeat;
    },
    showSeatRibbon() {
      return this.step === 2 || this.isSyncMode;
    },
    showAssignedBadges() {
      return this.step === 2 || this.isSyncMode;
    },
    canSaveSyncEntry() {
      return this.entryComplete && this.selectedRoleTotal === this.nonTravelers;
    },
    canProceedToStep2() {
      return (
        this.nonTravelers > 0 && this.selectedRoleTotal === this.nonTravelers
      );
    },
    step1CountClass() {
      if (this.selectedRoleTotal > this.nonTravelers) return "over";
      if (this.canProceedToStep2) return "ready";
      return "";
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
    baseComposition() {
      if (!this.hasStandardComposition) return {};
      return this.game[Math.min(this.nonTravelers, 15) - 5] || {};
    },
    hasSentinelFabled() {
      return this.fabled.some((role) => role?.id === "sentinel");
    },
    sentinelRole() {
      return (
        this.fabled.find((role) => role?.id === "sentinel") || {
          id: "sentinel",
          name: "哨兵",
          team: "fabled",
        }
      );
    },
    compositionRoleCounts() {
      if (!this.hasSentinelFabled) return this.selectedRoleCounts;
      return {
        ...this.selectedRoleCounts,
        sentinel: 1,
      };
    },
    composition() {
      return adjustCompositionForRoles(
        this.baseComposition,
        this.compositionRoleCounts,
        this.roleOffsets,
      );
    },
    activeVariableOffsetRoles() {
      if (!this.hasStandardComposition) return [];
      const items = [];
      if (this.hasSentinelFabled) {
        items.push({
          role: this.sentinelRole,
          isFabled: true,
          options: getRoleOffsetOptions("sentinel"),
          legalOptions: getLegalRoleOffsets(
            "sentinel",
            this.baseComposition,
            this.compositionRoleCounts,
            this.roleOffsets,
          ),
          current: resolveRoleOffset(
            "sentinel",
            this.baseComposition,
            this.compositionRoleCounts,
            this.roleOffsets,
          ),
        });
      }
      VARIABLE_OUTSIDER_ROLE_IDS.filter(
        (roleId) =>
          roleId !== "sentinel" &&
          this.selectedRoleCount(roleId) > 0 &&
          this.roles.has(roleId),
      ).forEach((roleId) => {
        items.push({
          role: this.roles.get(roleId),
          isFabled: false,
          options: getRoleOffsetOptions(roleId),
          legalOptions: getLegalRoleOffsets(
            roleId,
            this.baseComposition,
            this.compositionRoleCounts,
            this.roleOffsets,
          ),
          current: resolveRoleOffset(
            roleId,
            this.baseComposition,
            this.compositionRoleCounts,
            this.roleOffsets,
          ),
        });
      });
      return items;
    },
    hasStandardComposition() {
      return this.nonTravelers >= 5;
    },
    canUseRandom() {
      return this.nonTravelers >= 5;
    },
    activeSeatRoleId() {
      if (this.activePlayerIndex < 0) return "";
      return this.draftRoleIds[this.activePlayerIndex] || "";
    },
    isGameInProgress() {
      return this.$plugins
        ? this.$plugins.isGameInProgress(this.$store.state)
        : false;
    },
    ...mapState(["roles", "modals"]),
    ...mapState("players", ["players", "fabled"]),
  },
  methods: {
    resetModalDraft() {
      this.clearFlights();
      this.step = 1;
      this.draftRoleIds = this.players.map((player) => player.role?.id || "");
      const initialCounts = {};
      this.targetPlayerIndexes.forEach((index) => {
        const roleId = this.draftRoleIds[index];
        if (roleId && this.roles.has(roleId)) {
          initialCounts[roleId] = (initialCounts[roleId] || 0) + 1;
        }
      });
      const hasSeatedDemon = Object.keys(initialCounts).some(
        (roleId) => this.roles.get(roleId)?.team === "demon",
      );
      if (
        !hasSeatedDemon &&
        this.$store.state.storyteller?.lilMonstaInPlay &&
        this.roles.has("lilmonsta")
      ) {
        initialCounts.lilmonsta = 1;
      }
      this.selectedRoleCounts = initialCounts;
      this.roleOffsets = this.inferInitialRoleOffsets(initialCounts);
      this.allowMultiple = Object.values(initialCounts).some(
        (count) => count > 1,
      );
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
    },
    goToStep1() {
      this.clearFlights();
      this.step = 1;
    },
    goToStep2() {
      if (!this.canProceedToStep2) return;
      this.reconcileDraftWithSelection();
      this.step = 2;
    },
    reconcileDraftWithSelection() {
      const remaining = {};
      Object.entries(this.selectedRoleCounts).forEach(([roleId, count]) => {
        if (count > 0 && !isOffSeatRole(roleId)) remaining[roleId] = count;
      });
      this.targetPlayerIndexes.forEach((index) => {
        const roleId = this.draftRoleIds[index];
        if (roleId && remaining[roleId] > 0) {
          remaining[roleId] -= 1;
        } else {
          this.$set(this.draftRoleIds, index, "");
        }
      });
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
    },
    selectedRoleCount(roleId) {
      return this.selectedRoleCounts[roleId] || 0;
    },
    selectedTeamCount(team) {
      const group = this.roleGroups.find(
        (candidate) => candidate.team === team,
      );
      return group
        ? group.roles.reduce(
            (total, role) =>
              total +
              (isOffSeatRole(role.id) ? 0 : this.selectedRoleCount(role.id)),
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
      return this.step === 1
        ? this.selectedTeamCount(team)
        : this.entryTeamCount(team);
    },
    isTeamOverComposition(team) {
      if (!this.hasStandardComposition) return false;
      return this.activeTeamCount(team) > (this.composition[team] || 0);
    },
    isTeamMatchedComposition(team) {
      if (!this.hasStandardComposition) return false;
      const target = this.composition[team] || 0;
      return target > 0 && this.activeTeamCount(team) === target;
    },
    remainingRoleQuota(roleId) {
      if (isOffSeatRole(roleId)) return 0;
      const assigned = this.assignedSeatNumbers(roleId).length;
      return Math.max(0, this.selectedRoleCount(roleId) - assigned);
    },
    isRoleLockedOut(roleId) {
      return this.step === 2 && this.selectedRoleCount(roleId) === 0;
    },
    isRoleAssignedComplete(roleId) {
      return (
        this.step === 2 &&
        this.selectedRoleCount(roleId) > 0 &&
        this.remainingRoleQuota(roleId) === 0
      );
    },
    isRoleSwappable(roleId) {
      if (!this.isRoleAssignedComplete(roleId)) return false;
      if (!this.activeSeatRoleId || this.activeSeatRoleId === roleId) {
        return false;
      }
      return this.targetPlayerIndexes.some(
        (index) =>
          index !== this.activePlayerIndex &&
          this.draftRoleIds[index] === roleId,
      );
    },
    isRoleUnavailable(roleId) {
      if (this.step !== 2) return false;
      if (this.isRoleLockedOut(roleId)) return true;
      if (this.remainingRoleQuota(roleId) > 0) return false;
      return !this.isRoleSwappable(roleId);
    },
    isRoleDisabled(roleId) {
      return this.step === 2 && this.isRoleUnavailable(roleId);
    },
    isRoleSelected(roleId) {
      if (this.step === 1) {
        return this.selectedRoleCount(roleId) > 0;
      }
      return (
        this.selectedRoleCount(roleId) > 0 &&
        this.remainingRoleQuota(roleId) > 0
      );
    },
    selectRole(role, event) {
      if (this.step === 1) {
        if (this.isSyncMode) {
          this.selectSyncRole(role, event);
        } else {
          this.toggleSelectedRole(role.id);
        }
      } else {
        this.selectStep2Role(role, event);
      }
    },
    syncDraftWithSelection() {
      this.reconcileDraftWithSelection();
      const remaining = {};
      Object.entries(this.selectedRoleCounts).forEach(([roleId, count]) => {
        if (count > 0 && !isOffSeatRole(roleId)) remaining[roleId] = count;
      });
      this.targetPlayerIndexes.forEach((index) => {
        const roleId = this.draftRoleIds[index];
        if (roleId && remaining[roleId] > 0) {
          remaining[roleId] -= 1;
        }
      });
      Object.entries(remaining).forEach(([roleId, count]) => {
        for (let i = 0; i < count; i += 1) {
          const emptyIndex = this.targetPlayerIndexes.find(
            (index) => !this.draftRoleIds[index],
          );
          if (emptyIndex === undefined) return;
          this.$set(this.draftRoleIds, emptyIndex, roleId);
        }
      });
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
    },
    preferredEmptySeatIndex() {
      if (
        this.activePlayerIndex >= 0 &&
        !this.isTraveler(this.activePlayerIndex) &&
        !this.draftRoleIds[this.activePlayerIndex]
      ) {
        return this.activePlayerIndex;
      }
      const firstEmpty = this.targetPlayerIndexes.find(
        (index) => !this.draftRoleIds[index],
      );
      return firstEmpty === undefined ? -1 : firstEmpty;
    },
    assignRoleToNextEmptySeat(role, event = null) {
      if (!role || !role.id) return -1;
      const targetIndex = this.preferredEmptySeatIndex();
      if (targetIndex < 0) return -1;
      this.launchTokenFlight(role, targetIndex, event);
      this.$set(this.draftRoleIds, targetIndex, role.id);
      const nextIndex = this.nextEmptyPlayerIndex(targetIndex);
      if (nextIndex >= 0) this.activePlayerIndex = nextIndex;
      return targetIndex;
    },
    selectSyncRole(role, event) {
      if (this.allowMultiple) {
        this.adjustSyncRole(role.id, 1, event);
        return;
      }
      if (this.selectedRoleCount(role.id) > 0) {
        this.$set(this.selectedRoleCounts, role.id, 0);
        if (role.id in this.roleOffsets) {
          this.$delete(this.roleOffsets, role.id);
        }
        const removedSeat = this.targetPlayerIndexes.find(
          (index) => this.draftRoleIds[index] === role.id,
        );
        if (removedSeat !== undefined) {
          this.$set(this.draftRoleIds, removedSeat, "");
          this.activePlayerIndex = removedSeat;
        }
        return;
      }
      this.$set(this.selectedRoleCounts, role.id, 1);
      if (!isOffSeatRole(role.id)) {
        this.assignRoleToNextEmptySeat(role, event);
      }
      if (role.id === "huntsman") {
        this.syncHuntsmanDamsel(true);
      }
    },
    adjustSyncRole(roleId, amount, event = null) {
      const previousCount = this.selectedRoleCount(roleId);
      const nextCount = Math.max(0, previousCount + amount);
      if (nextCount === previousCount) return;
      this.$set(this.selectedRoleCounts, roleId, nextCount);
      if (amount > 0) {
        const role = this.roles.get(roleId);
        if (!isOffSeatRole(roleId)) {
          this.assignRoleToNextEmptySeat(role, event);
        }
        if (previousCount === 0 && roleId === "huntsman") {
          this.syncHuntsmanDamsel(true);
        }
      } else {
        if (nextCount === 0 && roleId in this.roleOffsets) {
          this.$delete(this.roleOffsets, roleId);
        }
        const reversed = [...this.targetPlayerIndexes].reverse();
        const removedSeat = reversed.find(
          (index) => this.draftRoleIds[index] === roleId,
        );
        if (removedSeat !== undefined) {
          this.$set(this.draftRoleIds, removedSeat, "");
          this.activePlayerIndex = removedSeat;
        }
      }
    },
    inferInitialRoleOffsets(roleCounts) {
      if (!this.hasStandardComposition) return {};
      const effectiveCounts = this.hasSentinelFabled
        ? { ...roleCounts, sentinel: 1 }
        : roleCounts;
      const activeIds = VARIABLE_OUTSIDER_ROLE_IDS.filter(
        (roleId) => (effectiveCounts[roleId] || 0) > 0,
      );
      if (!activeIds.length) return {};
      const actualOutsiders = Object.entries(roleCounts).reduce(
        (total, [roleId, count]) =>
          total + (this.roles.get(roleId)?.team === "outsider" ? count : 0),
        0,
      );
      const combos = [{}];
      const orderedIds = ["balloonist", "sentinel", "godfather"].filter((id) =>
        activeIds.includes(id),
      );
      let candidates = combos;
      orderedIds.forEach((roleId) => {
        const next = [];
        candidates.forEach((combo) => {
          const legal = getLegalRoleOffsets(
            roleId,
            this.baseComposition,
            effectiveCounts,
            combo,
          );
          legal.forEach((delta) => {
            next.push({ ...combo, [roleId]: delta });
          });
        });
        if (next.length) candidates = next;
      });
      const matched = candidates.find(
        (combo) =>
          adjustCompositionForRoles(
            this.baseComposition,
            effectiveCounts,
            combo,
          ).outsider === actualOutsiders,
      );
      return matched || {};
    },
    formatOffsetDelta(delta) {
      if (delta > 0) return `+${delta}`;
      if (delta === 0) return "+0";
      return `${delta}`;
    },
    setRoleOffset(roleId, delta) {
      const legal = getLegalRoleOffsets(
        roleId,
        this.baseComposition,
        this.compositionRoleCounts,
        this.roleOffsets,
      );
      if (!legal.includes(delta)) return;
      this.$set(this.roleOffsets, roleId, delta);
    },
    syncHuntsmanDamsel(seatDamsel = false) {
      if (
        this.selectedRoleCount("huntsman") > 0 &&
        this.roles.has("damsel") &&
        this.selectedRoleCount("damsel") === 0
      ) {
        this.$set(this.selectedRoleCounts, "damsel", 1);
        if (seatDamsel) {
          this.assignRoleToNextEmptySeat(this.roles.get("damsel"));
        }
      }
    },
    randomizeVariableOffsets(onlyMissing = false) {
      const orderedIds = ["balloonist", "sentinel", "godfather"];
      orderedIds.forEach((roleId) => {
        if (!(this.compositionRoleCounts[roleId] || 0)) return;
        if (onlyMissing && typeof this.roleOffsets[roleId] === "number") return;
        const legal = getLegalRoleOffsets(
          roleId,
          this.baseComposition,
          this.compositionRoleCounts,
          this.roleOffsets,
        );
        if (legal.length) {
          this.$set(this.roleOffsets, roleId, randomElement(legal));
        }
      });
    },
    toggleSelectedRole(roleId) {
      const nextCount = this.selectedRoleCount(roleId) ? 0 : 1;
      this.$set(this.selectedRoleCounts, roleId, nextCount);
      if (nextCount > 0 && roleId === "huntsman") {
        this.syncHuntsmanDamsel();
      } else if (nextCount === 0 && roleId in this.roleOffsets) {
        this.$delete(this.roleOffsets, roleId);
      }
    },
    adjustSelectedRole(roleId, amount, event = null) {
      if (this.isSyncMode) {
        this.adjustSyncRole(roleId, amount, event);
        return;
      }
      const previousCount = this.selectedRoleCount(roleId);
      const nextCount = Math.max(0, previousCount + amount);
      this.$set(this.selectedRoleCounts, roleId, nextCount);
      if (previousCount === 0 && nextCount > 0 && roleId === "huntsman") {
        this.syncHuntsmanDamsel();
      } else if (nextCount === 0 && roleId in this.roleOffsets) {
        this.$delete(this.roleOffsets, roleId);
      }
    },
    rollSelectedRoles() {
      if (!this.canUseRandom) return;
      this.selectedRoleCounts = {};
      this.roleOffsets = {};
      Object.entries(this.baseComposition).forEach(([team, count]) => {
        const group = this.roleGroups.find(
          (candidate) => candidate.team === team,
        );
        const available = group ? group.roles : [];
        for (let index = 0; index < count; index += 1) {
          const candidates = available.filter(
            (role) => !this.selectedRoleCount(role.id),
          );
          if (!candidates.length) break;
          this.$set(this.selectedRoleCounts, randomElement(candidates).id, 1);
        }
      });
      this.syncHuntsmanDamsel();
      this.randomizeVariableOffsets(false);
      this.balanceSelectedRoles();
      if (this.isSyncMode) {
        this.shuffleSeatsFromSelected();
      }
    },
    balanceSelectedRoles() {
      for (let pass = 0; pass < 12; pass += 1) {
        let changed = false;
        if (
          this.selectedRoleCount("huntsman") > 0 &&
          this.roles.has("damsel") &&
          this.selectedRoleCount("damsel") === 0
        ) {
          this.$set(this.selectedRoleCounts, "damsel", 1);
          changed = true;
        }
        TEAM_ORDER.forEach((team) => {
          const group = this.roleGroups.find(
            (candidate) => candidate.team === team,
          );
          if (!group) return;
          const target = this.composition[team] || 0;
          while (this.selectedTeamCount(team) > target) {
            const selected = group.roles.filter(
              (role) =>
                !isOffSeatRole(role.id) && this.selectedRoleCount(role.id) > 0,
            );
            const nonComposition = selected.filter(
              (role) =>
                !COMPOSITION_ROLE_IDS.has(role.id) &&
                !(
                  role.id === "damsel" && this.selectedRoleCount("huntsman") > 0
                ),
            );
            const removable = nonComposition.length
              ? randomElement(nonComposition)
              : randomElement(selected);
            if (!removable) break;
            this.$set(this.selectedRoleCounts, removable.id, 0);
            if (removable.id in this.roleOffsets) {
              this.$delete(this.roleOffsets, removable.id);
            }
            changed = true;
          }
          while (this.selectedTeamCount(team) < target) {
            const available = group.roles.filter(
              (role) => !this.selectedRoleCount(role.id),
            );
            if (!available.length) break;
            const picked = randomElement(available);
            this.$set(this.selectedRoleCounts, picked.id, 1);
            if (picked.id === "huntsman") {
              this.syncHuntsmanDamsel();
            }
            if (VARIABLE_OUTSIDER_ROLE_IDS.includes(picked.id)) {
              this.randomizeVariableOffsets(true);
            }
            changed = true;
          }
        });
        if (!changed) break;
      }
      if (
        this.selectedRoleCount("atheist") > 0 &&
        this.selectedRoleTotal < this.nonTravelers
      ) {
        const outsiderGroup = this.roleGroups.find(
          (candidate) => candidate.team === "outsider",
        );
        while (outsiderGroup && this.selectedRoleTotal < this.nonTravelers) {
          const available = outsiderGroup.roles.filter(
            (role) => !this.selectedRoleCount(role.id),
          );
          if (!available.length) break;
          this.$set(this.selectedRoleCounts, randomElement(available).id, 1);
        }
      }
    },
    selectStep2Role(role, event) {
      if (
        this.activePlayerIndex < 0 ||
        this.isTraveler(this.activePlayerIndex) ||
        this.isRoleLockedOut(role.id)
      ) {
        return;
      }

      const targetIndex = this.activePlayerIndex;
      if (this.remainingRoleQuota(role.id) > 0) {
        this.launchTokenFlight(role, targetIndex, event);
        this.$set(this.draftRoleIds, targetIndex, role.id);
        const nextIndex = this.nextEmptyPlayerIndex(targetIndex);
        if (nextIndex >= 0) this.activePlayerIndex = nextIndex;
        return;
      }

      if (this.isRoleSwappable(role.id)) {
        const otherSeatIndex = this.targetPlayerIndexes.find(
          (index) =>
            index !== targetIndex && this.draftRoleIds[index] === role.id,
        );
        if (otherSeatIndex === undefined) return;
        const previousRoleId = this.draftRoleIds[targetIndex];
        this.launchTokenFlight(role, targetIndex, event);
        this.$set(this.draftRoleIds, targetIndex, role.id);
        this.$set(this.draftRoleIds, otherSeatIndex, previousRoleId);
      }
    },
    launchTokenFlight(role, targetSeatIndex, event) {
      if (
        typeof window === "undefined" ||
        (window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      ) {
        return;
      }
      const sourceRef = this.$refs[`role-${role.id}`];
      const sourceEl =
        event?.currentTarget ||
        (Array.isArray(sourceRef) ? sourceRef[0] : sourceRef);
      const seatRef = this.$refs[`seat-${targetSeatIndex}`];
      const seatEl = Array.isArray(seatRef) ? seatRef[0] : seatRef;
      if (!sourceEl || !seatEl) return;

      const fromRect = sourceEl.getBoundingClientRect();
      const toRect = seatEl.getBoundingClientRect();
      if (!fromRect.width || !toRect.width) return;

      const dx =
        toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
      const dy =
        toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
      const scale = Math.max(0.35, toRect.width / fromRect.width);

      this._flightSeed = (this._flightSeed || 0) + 1;
      const flight = {
        id: this._flightSeed,
        role,
        style: {
          left: `${fromRect.left}px`,
          top: `${fromRect.top}px`,
          width: `${fromRect.width}px`,
          height: `${fromRect.height}px`,
          transform: "translate3d(0, 0, 0) scale(1)",
          opacity: 1,
        },
      };
      this.flyingTokens.push(flight);

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          flight.style = {
            ...flight.style,
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
            opacity: 0.92,
          };
        });
      });

      this._flightTimers = this._flightTimers || [];
      const timerId = window.setTimeout(() => {
        this.flyingTokens = this.flyingTokens.filter(
          (item) => item.id !== flight.id,
        );
        this._flightTimers = (this._flightTimers || []).filter(
          (id) => id !== timerId,
        );
      }, FLIGHT_DURATION_MS + 30);
      this._flightTimers.push(timerId);
    },
    clearFlights() {
      (this._flightTimers || []).forEach((timerId) =>
        window.clearTimeout(timerId),
      );
      this._flightTimers = [];
      this.flyingTokens = [];
    },
    shuffleSeatsFromSelected() {
      if (!this.nonTravelers) return;
      this.clearFlights();
      const shuffledRoleIds = this.roleGroups
        .flatMap(({ roles }) =>
          roles.flatMap((role) =>
            isOffSeatRole(role.id)
              ? []
              : Array(this.selectedRoleCount(role.id)).fill(role.id),
          ),
        )
        .map((roleId) => [Math.random(), roleId])
        .sort((first, second) => first[0] - second[0])
        .map(([, roleId]) => roleId);

      seatMarionetteNextToDemon(
        shuffledRoleIds,
        this.targetPlayerIndexes,
        this.players.length,
        this.roles,
        Math.random,
        { lilMonstaInPlay: this.hasLilMonstaSelected },
      );
      this.targetPlayerIndexes.forEach((playerIndex, index) => {
        this.$set(this.draftRoleIds, playerIndex, shuffledRoleIds[index] || "");
      });
      this.activePlayerIndex =
        this.targetPlayerIndexes.find((index) => !this.draftRoleIds[index]) ??
        this.targetPlayerIndexes[0] ??
        -1;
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
    setSyncSeat(value) {
      this.syncSeat = value;
      if (value && this.step === 1) {
        this.syncDraftWithSelection();
      }
    },
    setAllowMultiple(value) {
      this.allowMultiple = value;
      if (value) return;
      Object.keys(this.selectedRoleCounts).forEach((roleId) => {
        if (this.selectedRoleCounts[roleId] > 1) {
          this.$set(this.selectedRoleCounts, roleId, 1);
        }
      });
      if (this.isSyncMode) {
        this.reconcileDraftWithSelection();
      }
    },
    clearSelectedRoles() {
      this.selectedRoleCounts = {};
      this.roleOffsets = {};
      if (this.syncSeat) {
        this.clearSeatOrder();
      }
    },
    clearSeatOrder() {
      this.clearFlights();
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
      const canSave = this.isSyncMode
        ? this.canSaveSyncEntry
        : this.entryComplete;
      if (!canSave || !this.confirmBulkChange()) return;
      const assignments = this.targetPlayerIndexes.map((playerIndex) => ({
        playerIndex,
        roleId: this.draftRoleIds[playerIndex],
      }));
      await this.$store.dispatch("bulkAssignPlayerRoles", {
        assignments,
        lilMonstaInPlay: this.hasLilMonstaSelected,
      });
      this.clearFlights();
      this.toggleModal("roles");
    },
    openBlindDrawBag() {
      if (!this.canProceedToStep2 || !this.confirmBulkChange()) return;
      this.clearFlights();
      this.blindDrawOpen = true;
    },
    closeBlindDrawBag() {
      this.blindDrawOpen = false;
    },
    async completeBlindDrawBag({ assignments = [], playerNames = {} }) {
      Object.entries(playerNames).forEach(([indexKey, name]) => {
        const player = this.players[Number(indexKey)];
        const trimmed = (name || "").trim();
        if (player && trimmed && trimmed !== player.name) {
          this.$store.commit("players/update", {
            player,
            property: "name",
            value: trimmed,
          });
        }
      });
      await this.$store.dispatch("bulkAssignPlayerRoles", {
        assignments,
        lilMonstaInPlay: this.hasLilMonstaSelected,
      });
      this.blindDrawOpen = false;
      this.clearFlights();
      this.toggleModal("roles");
    },
    close() {
      if (this.blindDrawOpen) return;
      this.resetModalDraft();
      this.toggleModal("roles");
    },
    ...mapMutations(["toggleModal"]),
  },
  mounted() {
    this.resetModalDraft();
  },
  beforeDestroy() {
    this.clearFlights();
  },
  watch: {
    "modals.roles"(isOpen) {
      if (!isOpen) {
        this.blindDrawOpen = false;
        this.clearFlights();
        return;
      }
      this.blindDrawOpen = false;
      this.resetModalDraft();
    },
    roles(nextRoles, prevRoles) {
      if (!this.modals.roles) return;
      const nextKeys = Array.from(nextRoles?.keys() || []).join(",");
      const prevKeys = Array.from(prevRoles?.keys() || []).join(",");
      if (nextKeys === prevKeys) return;
      this.resetModalDraft();
    },
    hasSentinelFabled(active) {
      if (!active && "sentinel" in this.roleOffsets) {
        this.$delete(this.roleOffsets, "sentinel");
      }
    },
  },
};
</script>

<style lang="scss">
@import "../../vars.scss";

.roles {
  .modal {
    width: min(72vw, 960px);
    min-width: min(720px, 92vw);
    max-width: 72%;
    max-height: 100%;
    padding: 14px 24px;
  }

  .modal.maximized {
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }

  .modal > .slot {
    overflow-y: auto;
    overflow-x: hidden;
  }
}

.role-config-content {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.6vh, 16px);
  width: 100%;

  &.compact-script {
    gap: clamp(14px, 2vh, 20px);

    ul.tokens > li:not(.count) {
      width: clamp(68px, 6.4vw, 90px);
      margin: 8px;
    }
  }
}

.role-config-header {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px 64px 0;
  text-align: center;

  h3 {
    display: inline-flex;
    align-items: baseline;
    gap: 10px;
    margin: 0;
    font-family: PiratesBay, sans-serif;
    letter-spacing: 1px;
  }

  .title-count {
    color: rgba(255, 255, 255, 0.68);
    font-family: inherit;
    font-size: 78%;
    letter-spacing: 0;

    &.ready {
      color: #ffe18b;
    }

    &.over {
      color: #ff695e;
    }
  }
}

.role-config-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.role-offset-bar {
  display: inline-flex;
  flex-wrap: wrap;
  align-self: center;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  gap: 6px 14px;
  margin-top: -4px;
}

.role-offset-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &.fabled {
    padding: 3px 6px 3px 10px;
    border: 1px solid rgba(255, 225, 139, 0.34);
    border-radius: 999px;
    background: rgba(255, 215, 110, 0.08);
    box-shadow: inset 0 1px 0 rgba(255, 235, 175, 0.14);

    .role-offset-options {
      border-color: rgba(255, 225, 139, 0.32);
      border-radius: 999px;
      background: rgba(34, 25, 12, 0.62);
    }

    .role-offset-option.active {
      background: rgba(255, 225, 139, 0.28);
      color: #fff2c2;
    }
  }

  & + .role-offset-item {
    padding-left: 14px;
    border-left: 1px solid rgba(255, 225, 139, 0.16);
  }
}

.role-offset-star {
  color: #ffe18b;
  font-size: 68%;
  line-height: 1;
  user-select: none;
}

.role-offset-name {
  font-size: 76%;
  letter-spacing: 0.3px;
  color: rgba(243, 229, 200, 0.84);

  &.fabled {
    color: #ffe8a3;
    font-weight: bold;
  }
}

.role-offset-options {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  border: 1px solid rgba(255, 225, 139, 0.24);
  border-radius: 6px;
  background: rgba(14, 12, 18, 0.52);
}

.role-offset-option {
  min-width: 28px;
  padding: 2px 7px;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  font-family: inherit;
  font-size: 72%;
  font-weight: bold;
  line-height: 1.3;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;

  & + .role-offset-option {
    border-left: 1px solid rgba(255, 225, 139, 0.16);
  }

  &:hover:not(:disabled) {
    background: rgba(255, 225, 139, 0.08);
    color: #ffe18b;
  }

  &.active {
    background: rgba(255, 225, 139, 0.2);
    color: #ffe18b;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.28;
  }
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
    transition: all 220ms;

    &.selected {
      opacity: 1;
    }

    &.assigned-complete {
      opacity: 0.55;
    }

    &.locked-out {
      cursor: not-allowed;
      filter: grayscale(0.85);
      opacity: 0.2;
    }

    &.unavailable {
      cursor: not-allowed;
    }

    &:not(.unavailable):hover {
      z-index: 10;
      opacity: 1;
      outline: none;
      transform: scale(1.2);
    }

    &:not(.unavailable):focus-visible {
      z-index: 10;
      opacity: 1;
      outline: 2px solid rgba(255, 255, 255, 0.75);
      outline-offset: 1px;
      transform: scale(1.2);
    }

    &.swappable:hover {
      opacity: 0.95;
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
      left: -4px;
      top: 3px;
      z-index: 4;
      display: none;
      color: #ff4b3e;
      filter: drop-shadow(0 0 3px #000);
      font-size: 135%;
      pointer-events: none;
    }

    &.selected > .fa-exclamation-triangle,
    &.assigned-complete > .fa-exclamation-triangle {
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

    &.over .count-current {
      color: #ffe18b;
      text-shadow: 0 0 8px rgba(255, 225, 139, 0.45);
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

.role-config-actions {
  padding-top: 4px;
  border-top: 1px solid rgba(255, 225, 139, 0.2);

  .role-config-toggles {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 14px;
  }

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

  > button.button {
    margin: 5px 0;
  }

  button.button {
    min-height: 38px;
    font-family: inherit;
    font-size: inherit;

    &:before,
    &:after {
      width: 14px;
    }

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

.flying-token-layer {
  position: fixed;
  inset: 0;
  z-index: 200;
  pointer-events: none;
}

.flying-token {
  position: fixed;
  border-radius: 50%;
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 240ms ease;
  will-change: transform, opacity;

  &.townsfolk {
    box-shadow: 0 0 14px $townsfolk;
  }
  &.outsider {
    box-shadow: 0 0 14px $outsider;
  }
  &.minion {
    box-shadow: 0 0 14px $minion;
  }
  &.demon {
    box-shadow: 0 0 14px $demon;
  }
}

@media (max-width: 760px) {
  .roles .modal {
    width: 96vw;
    min-width: 0;
    max-width: 96vw;
    padding: 12px 14px;
  }

  .role-config-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .role-config-header {
    padding: 0 56px;
  }

  .role-config-actions .button-group {
    display: flex;
    width: 100%;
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

  .role-config-content.compact-script ul.tokens > li:not(.count) {
    width: clamp(54px, 14vw, 72px);
    margin: 6px;
  }
}

@media (max-height: 650px) {
  .role-config-content {
    gap: 5px;
  }

  .role-offset-bar {
    gap: 4px 10px;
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

  .role-config-content.compact-script ul.tokens > li:not(.count) {
    width: clamp(48px, 8.2vh, 66px);
    margin: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .seat-ribbon button,
  .roles ul.tokens > li:not(.count),
  .flying-token {
    transition: none;
  }
}
</style>
