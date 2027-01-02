<template>
  <div class="phase-content setup">
    <template v-if="!isSupportedEdition">
      <div class="alert-pill warning">
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("unsupportedEditionTitle") }}</span>
      </div>
      <div class="hub-actions">
        <button
          v-for="item in supportedEditions"
          :key="item.id"
          type="button"
          class="hub-btn primary grow"
          @click="selectEdition(item.id)"
        >
          <font-awesome-icon icon="exchange-alt" />
          <span>切换《{{ item.name }}》</span>
        </button>
      </div>
    </template>

    <template v-else>
      <ul class="setup-checklist">
        <li
          :class="{
            done: players.length >= minPlayers && players.length <= maxPlayers,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="
                players.length >= minPlayers && players.length <= maxPlayers
                  ? 'check-square'
                  : 'square'
              "
            />
          </span>
          <span class="check-title">入座玩家</span>
          <div class="seat-stepper">
            <button
              type="button"
              class="mini-action icon-only"
              :disabled="players.length === 0"
              title="减少一位玩家"
              aria-label="减少一位玩家"
              @click="$emit('remove-player')"
            >
              <font-awesome-icon icon="minus-circle" />
            </button>
            <span class="check-meta">{{ players.length }} 人</span>
            <button
              type="button"
              class="mini-action icon-only"
              :disabled="players.length >= maxPlayers"
              title="增加一位玩家"
              aria-label="增加一位玩家"
              @click="$emit('add-player')"
            >
              <font-awesome-icon icon="plus-circle" />
            </button>
          </div>
        </li>

        <li
          :class="{
            done:
              players.length >= minPlayers && assignedCount === players.length,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="
                players.length >= minPlayers && assignedCount === players.length
                  ? 'check-square'
                  : 'square'
              "
            />
          </span>
          <span class="check-title">分配角色</span>
          <button
            v-if="players.length >= minPlayers"
            type="button"
            class="mini-action"
            @click="openRolesModal"
          >
            <font-awesome-icon icon="id-badge" />
            <span>发牌</span>
          </button>
        </li>

        <li
          v-if="showLilMonstaToggle"
          class="soft-item"
          :class="{ done: storyteller.lilMonstaInPlay }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="storyteller.lilMonstaInPlay ? 'check-square' : 'square'"
            />
          </span>
          <span class="check-title">小怪宝局</span>
          <button
            type="button"
            class="mini-action"
            @click="toggleLilMonstaInPlay"
          >
            <font-awesome-icon icon="demon-sigil" />
            <span>{{ storyteller.lilMonstaInPlay ? "已启用" : "启用" }}</span>
          </button>
        </li>

        <li
          v-if="showDemonBluffs"
          class="soft-item"
          :class="{ done: validBluffsCount === 3 }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="validBluffsCount === 3 ? 'check-square' : 'square'"
            />
          </span>
          <span class="check-title">恶魔伪装</span>
          <button
            type="button"
            class="mini-action"
            @click="$emit('open-bluffs')"
          >
            <font-awesome-icon icon="mask" />
            <span>{{ validBluffsCount === 3 ? "改选" : "选伪装" }}</span>
          </button>
        </li>

        <li
          v-if="hasEvilTwin"
          :class="{
            done: isEvilTwinConfigured,
            active: isSelectingEvilTwinInSetup,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="
                isEvilTwinConfigured ? 'check-square' : 'exclamation-triangle'
              "
            />
          </span>
          <span class="check-title">镜像双子</span>
          <span
            v-if="
              isSelectingEvilTwinInSetup ||
              isEvilTwinConfigured ||
              !evilTwinCandidates.length
            "
            class="check-meta"
          >
            <template v-if="isSelectingEvilTwinInSetup">
              {{
                copyText("setupEvilTwinPickPrompt", {
                  alignment: evilTwinSetupTargetAlignmentLabel,
                })
              }}
            </template>
            <template v-else-if="isEvilTwinConfigured">
              <SeatText
                :text="formatPlayerLabel(effectiveEvilTwinPlayerIndex)"
              />
            </template>
            <template v-else>
              {{
                copyText("setupEvilTwinNoAlignment", {
                  alignment: evilTwinSetupTargetAlignmentLabel,
                })
              }}
            </template>
          </span>
          <button
            v-if="evilTwinCandidates.length"
            type="button"
            class="mini-action"
            :class="{ active: isSelectingEvilTwinInSetup }"
            @click="beginEvilTwinConfiguration"
          >
            <font-awesome-icon icon="user-friends" />
            <span>对立双子</span>
          </button>
        </li>

        <SetupExpandableItem
          v-if="wudaozheIndex >= 0"
          title="悟道者"
          :meta="wudaozheIndex + 1 + '号'"
          :done="!needsWudaozheRole"
          :active="needsWudaozheRole"
        >
          <template #main-action>
            <button
              class="mini-action"
              type="button"
              @click="$emit('open-drunk-disguise', wudaozheIndex)"
            >
              {{ (players[wudaozheIndex].gainedRole || {}).name || "外来者" }}
            </button>
          </template>
        </SetupExpandableItem>
        <SetupExpandableItem
          v-if="marionetteIndex >= 0"
          title="提线木偶"
          :meta="marionetteLabel"
          :done="!needsMarionetteRole"
          :active="needsMarionetteRole || marionetteActive"
          :subrows="marionetteRows"
          :expanded="marionetteExpanded"
          toggle-title="提线木偶附属配置"
          @toggle-expand="toggleMarionetteExtras"
          @subrow-action="handleDrunkSubrowAction($event, true)"
        >
          <template #main-action>
            <button
              v-if="marionettePlayer.role.id === 'marionette'"
              class="mini-action"
              type="button"
              :class="{ active: needsMarionetteRole }"
              @click="$emit('open-drunk-disguise', marionetteIndex)"
            >
              {{ (marionettePlayer.gainedRole || {}).name || "认知覆盖" }}
            </button>
            <span v-else>{{ marionettePlayer.role.name }}</span>
          </template>
        </SetupExpandableItem>

        <SetupExpandableItem
          v-if="hasDrunkSetupItem"
          :done="!hasUnconfiguredDrunk"
          :active="hasUnconfiguredDrunk || hasActiveDrunkSubrow"
          title="酒鬼"
          :meta="drunkSeatLabel"
          :subrows="drunkSubrows"
          :expanded="drunkExtrasExpanded"
          :toggle-title="
            isDrunkExtrasVisible ? '收起酒鬼附属配置' : '展开酒鬼附属配置'
          "
          @toggle-expand="toggleDrunkExtrasExpanded"
          @subrow-action="handleDrunkSubrowAction"
        >
          <template #main-action>
            <button
              v-if="canEditDrunkDisguise"
              type="button"
              class="mini-action"
              :class="{ active: hasUnconfiguredDrunk }"
              @click="requestDrunkDisguiseChoice"
            >
              <svg
                class="svg-inline--fa"
                viewBox="0 0 24 24"
                width="1em"
                height="1em"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path
                  d="M10.5 12.75a1.5 1.5 0 0 1 3 0a3 3 0 0 1 -6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1 -12 0a7.5 7.5 0 0 1 15 0"
                />
              </svg>
              <span>{{
                hasUnconfiguredDrunk
                  ? "认知覆盖"
                  : configuredDrunkRoleName || "认知覆盖"
              }}</span>
            </button>
          </template>
        </SetupExpandableItem>

        <SetupExpandableItem
          v-if="hasLunaticSetupItem"
          :done="!hasUnconfiguredLunatic"
          :active="
            hasUnconfiguredLunatic || !!storyteller.selectingLunaticMinions
          "
          title="疯子"
          :meta="lunaticSeatLabel"
          :subrows="lunaticSubrows"
          :expanded="lunaticExtrasExpanded"
          :toggle-title="
            isLunaticExtrasVisible ? '收起爪牙与伪装' : '展开爪牙与伪装'
          "
          @toggle-expand="toggleLunaticExtrasExpanded"
          @subrow-action="handleLunaticSubrowAction"
        >
          <template #main-action>
            <button
              type="button"
              class="mini-action"
              :class="{ active: hasUnconfiguredLunatic }"
              @click="requestLunaticDemonChoice"
            >
              <svg
                class="svg-inline--fa"
                viewBox="0 0 24 24"
                width="1em"
                height="1em"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path
                  d="M10.5 12.75a1.5 1.5 0 0 1 3 0a3 3 0 0 1 -6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1 -12 0a7.5 7.5 0 0 1 15 0"
                />
              </svg>
              <span>{{
                hasUnconfiguredLunatic
                  ? "认知覆盖"
                  : configuredLunaticDemonName || "认知覆盖"
              }}</span>
            </button>
          </template>
        </SetupExpandableItem>

        <li
          v-for="item in realTbIntroSetupItems"
          :key="`${item.playerKey}-${item.roleId}`"
          :class="{
            done: item.configured,
            active: item.isActive,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="item.configured ? 'check-square' : 'exclamation-triangle'"
            />
          </span>
          <span class="check-title">{{ item.roleName }}</span>
          <span class="check-meta">
            <SeatText
              v-if="item.configured"
              :text="formatTbIntroConfigSummary(item)"
            />
            <SeatText
              v-else
              :text="formatPlayerLabel(item.playerIndex)"
            />
          </span>
          <button
            type="button"
            class="mini-action"
            :class="{ active: item.isActive }"
            @click="toggleTbIntroConfiguration(item)"
          >
            <font-awesome-icon icon="eye" />
            <span>{{
              item.isActive ? "收起" : getTbIntroButtonText(item)
            }}</span>
          </button>
        </li>

        <li
          v-if="hasFortuneTeller && !isFortuneTellerDrunkDisguise"
          :class="{
            done: hasValidRedHerring,
            active: storyteller.selectingRedHerring,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="
                hasValidRedHerring ? 'check-square' : 'exclamation-triangle'
              "
            />
          </span>
          <span class="check-title">占卜师</span>
          <span
            v-if="storyteller.selectingRedHerring || hasValidRedHerring"
            class="check-meta"
          >
            <template v-if="storyteller.selectingRedHerring">
              {{ copyText("setupRedHerringPickPrompt") }}
            </template>
            <template v-else>
              <SeatText :text="formatPlayerLabel(redHerringPlayerIndex)" />
            </template>
          </span>
          <button
            type="button"
            class="mini-action"
            :class="{ active: storyteller.selectingRedHerring }"
            @click="toggleRedHerringConfiguration"
          >
            <font-awesome-icon icon="user-secret" />
            <span>{{ storyteller.selectingRedHerring ? "取消" : "宿敌" }}</span>
          </button>
        </li>

        <li
          v-if="hasGrandmother && !isGrandmotherDrunkDisguise"
          :class="{
            done: hasValidGrandchild,
            active: storyteller.selectingGrandchild,
          }"
        >
          <span class="check-icon">
            <font-awesome-icon
              :icon="
                hasValidGrandchild ? 'check-square' : 'exclamation-triangle'
              "
            />
          </span>
          <span class="check-title">祖母</span>
          <span
            v-if="storyteller.selectingGrandchild || hasValidGrandchild"
            class="check-meta"
          >
            <template v-if="storyteller.selectingGrandchild">
              {{ copyText("setupRedHerringPickPrompt") }}
            </template>
            <template v-else>
              <SeatText :text="formatPlayerLabel(grandchildPlayerIndex)" />
            </template>
          </span>
          <button
            type="button"
            class="mini-action"
            :class="{ active: storyteller.selectingGrandchild }"
            @click="toggleGrandchildConfiguration"
          >
            <font-awesome-icon icon="heart" />
            <span>{{
              storyteller.selectingGrandchild ? "取消" : grandchildButtonText
            }}</span>
          </button>
        </li>

        <SetupExpandableItem
          v-if="hasBountyHunter"
          title="赏金猎人"
          :meta="bountyMainMeta"
          :done="isBountyHunterConfigured"
          :active="
            storyteller.selectingBountyEvil || storyteller.selectingBountyKnown
          "
          :subrows="bountySubrows"
          :expanded="isBountyExtrasVisible"
          :toggle-title="
            isBountyExtrasVisible
              ? '收起赏金猎人得知配置'
              : '展开赏金猎人得知配置'
          "
          @toggle-expand="toggleBountyExtrasExpanded"
          @subrow-action="handleBountySubrowAction"
        >
          <template #main-action>
            <button
              v-if="hasValidBountyEvil || bountyEvilCandidates.length"
              type="button"
              class="mini-action"
              :class="{ active: storyteller.selectingBountyEvil }"
              @click="toggleBountyEvilConfiguration"
            >
              <font-awesome-icon icon="crosshairs" />
              <span>{{
                storyteller.selectingBountyEvil ? "取消" : "邪恶镇民"
              }}</span>
            </button>
          </template>
        </SetupExpandableItem>
      </ul>

      <div v-if="activeTbIntroDraft" class="setup-intro-drawer">
        <div class="setup-intro-header">
          <strong>
            {{ activeTbIntroDraftTitle }}
            <span v-if="activeTbIntroDraft.isDrunkDisguise" class="drunk-tag">
              认知覆盖·可选
            </span>
          </strong>
          <SeatText
            class="setup-intro-seat"
            :text="formatPlayerLabel(activeTbIntroDraft.playerIndex)"
          />
        </div>

        <div class="target-row">
          <div class="target-row-main">
            <span
              class="target-counter"
              :class="{
                ready:
                  activeTbIntroDraft.playerIndexes.length === introTargetCount,
              }"
            >
              <font-awesome-icon icon="hand-point-right" />
              目标 {{ activeTbIntroDraft.playerIndexes.length }}/{{
                introTargetCount
              }}
            </span>
            <div
              v-if="activeTbIntroDraft.playerIndexes.length"
              class="target-chips"
            >
              <span
                v-for="idx in activeTbIntroDraft.playerIndexes"
                :key="idx"
                class="target-chip"
                :class="{
                  'is-selectable': dianxiaoerDrunkChoiceVisible,
                  'is-drunk-picked':
                    dianxiaoerDrunkChoiceVisible &&
                    effectiveDianxiaoerDrunkIndex === idx,
                }"
                :role="dianxiaoerDrunkChoiceVisible ? 'button' : null"
                :tabindex="dianxiaoerDrunkChoiceVisible ? 0 : null"
                :aria-pressed="
                  dianxiaoerDrunkChoiceVisible
                    ? effectiveDianxiaoerDrunkIndex === idx
                    : null
                "
                @click="
                  dianxiaoerDrunkChoiceVisible &&
                    setTbIntroDraftDrunkPlayer(idx)
                "
                @keydown.enter.prevent="
                  dianxiaoerDrunkChoiceVisible &&
                    setTbIntroDraftDrunkPlayer(idx)
                "
                @keydown.space.prevent="
                  dianxiaoerDrunkChoiceVisible &&
                    setTbIntroDraftDrunkPlayer(idx)
                "
              >
                <font-awesome-icon
                  v-if="
                    dianxiaoerDrunkChoiceVisible &&
                    effectiveDianxiaoerDrunkIndex === idx
                  "
                  icon="beer"
                  class="target-chip-icon"
                />
                <SeatText :text="formatPlayerLabel(idx)" />
              </span>
            </div>
            <span v-else class="target-empty">{{
              introTargetCount === 0
                ? "无需选择目标"
                : `请点选圆桌 ${introTargetCount} 名玩家`
            }}</span>
          </div>
          <div v-if="dianxiaoerDrunkChoiceVisible" class="target-row-hint">
            点选醉酒玩家
          </div>
        </div>

        <div
          v-if="
            !['noble', 'dianxiaoer', 'steward'].includes(
              activeTbIntroDraft.roleId,
            )
          "
          class="hub-actions compact"
        >
          <button
            v-if="activeTbIntroDraft.roleId === 'librarian'"
            type="button"
            class="hub-btn grow"
            :class="activeTbIntroDraft.zeroOutsiders ? 'primary' : 'secondary'"
            @click="toggleTbIntroDraftZeroOutsiders"
          >
            <font-awesome-icon
              :icon="
                activeTbIntroDraft.zeroOutsiders ? 'check-square' : 'square'
              "
            />
            <span>无外来者</span>
          </button>
          <button
            type="button"
            class="hub-btn grow"
            :class="activeTbIntroDraftRoleName ? 'primary' : 'secondary'"
            :disabled="
              activeTbIntroDraft.roleId === 'librarian' &&
              activeTbIntroDraft.zeroOutsiders
            "
            @click="$emit('open-tb-intro-choice')"
          >
            <font-awesome-icon icon="id-badge" />
            <span>
              {{
                activeTbIntroDraftRoleName ||
                `选择${activeTbIntroDraftTeamLabel}角色`
              }}
            </span>
          </button>
        </div>

        <div v-if="tbIntroDraftMismatchHint" class="setup-intro-soft-warning">
          <font-awesome-icon icon="info-circle" />
          <SeatText :text="tbIntroDraftMismatchHint" />
        </div>

        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary"
            @click="cancelTbIntroConfiguration"
          >
            <span>取消</span>
          </button>
          <button
            v-if="
              (activeTbIntroDraft.isDrunkDisguise ||
                ['noble', 'dianxiaoer', 'steward'].includes(
                  activeTbIntroDraft.roleId,
                )) &&
              isActiveTbIntroDraftSaved
            "
            type="button"
            class="hub-btn secondary"
            @click="clearTbIntroConfiguration"
          >
            <span>清除</span>
          </button>
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="!canConfirmTbIntroDraft"
            @click="confirmTbIntroConfiguration"
          >
            <font-awesome-icon icon="check" />
            <span>确认并贴标记</span>
          </button>
        </div>
      </div>

      <div class="hub-actions">
        <button
          type="button"
          class="hub-btn start-night-btn grow"
          :disabled="!canStart"
          @click="startGame"
        >
          <font-awesome-icon icon="play" />
          <span>{{ canStart ? "天黑请闭眼" : startHint }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import {
  getEvilTwinPlayerIndex,
  getRedHerringPlayerIndex,
} from "../../engine/grimoire";
import {
  canRegisterAsEvil,
  canRegisterAsGood,
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  hasFalseGoodRole,
  findMarionetteIndex,
  isPlayerTheDrunk,
} from "../../engine/rules";
import { canShowNobleInfo } from "../../engine/roles/noble";
import { TB_INTRO_META } from "../../engine/roles/tbInfo";
import { findGrandchildIndex } from "../../engine/roles/bmrTownsfolk";
import {
  findBountyEvilIndex,
  findBountyHunterSeat,
  findBountyHunterSetupSeat,
  getBountyEvilCandidateIndexes,
  getBountyKnownCandidateIndexes,
  knownIndex as findBountyKnownIndex,
} from "../../engine/roles/bountyhunter";
import { resolveUiCopy } from "../../copy/storage";
import { SUPPORTED_EDITIONS, isSupportedEdition } from "../../editions";
import {
  getEditionMaxPlayers,
  getEditionMinPlayers,
  hasDemonBluffs,
} from "@/teensyville";
import SeatText from "../SeatText";
import SetupExpandableItem from "./SetupExpandableItem";

export default {
  name: "SetupPhasePanel",
  components: {
    SeatText,
    SetupExpandableItem,
  },
  data() {
    return {
      marionetteExpanded: false,
      drunkExtrasExpanded: false,
      lunaticExtrasExpanded: false,
      bountyExtrasExpanded: false,
    };
  },
  computed: {
    ...mapState(["edition", "roles"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "activeEvilTwinTask",
      "tbIntroSetupItems",
      "isTbIntroConfigured",
    ]),
    wudaozheIndex() {
      return this.players.findIndex((p) => p.role.id === "wudaozhe");
    },
    isSupportedEdition() {
      return isSupportedEdition(this.edition);
    },
    supportedEditions() {
      return SUPPORTED_EDITIONS;
    },
    isSelectingEvilTwinInSetup() {
      return Boolean(
        this.storyteller.phase === "setup" &&
          this.activeEvilTwinTask?.stage === "reconfigure",
      );
    },
    assignedCount() {
      return this.players.filter((player) => player.role && player.role.id)
        .length;
    },
    validBluffsCount() {
      return (this.bluffs || []).filter((role) => role && role.id).length;
    },
    showLilMonstaToggle() {
      if (!this.roles || !this.roles.has("lilmonsta")) return false;
      const hasOtherDemon = this.players.some(
        (p) => p.role?.team === "demon" && p.role?.id !== "lilmonsta",
      );
      return !hasOtherDemon;
    },
    showDemonBluffs() {
      if (this.storyteller.lilMonstaInPlay) return false;
      const hasAtheist = this.players.some((p) => p.role?.id === "atheist");
      const hasDemon = this.players.some((p) => p.role?.team === "demon");
      if (hasAtheist && !hasDemon) return false;
      return hasDemonBluffs({
        players: this.players,
        edition: this.edition,
      });
    },
    minPlayers() {
      return getEditionMinPlayers(this.edition);
    },
    maxPlayers() {
      return getEditionMaxPlayers(this.edition);
    },
    canStart() {
      return (
        this.players.length >= this.minPlayers &&
        this.players.length <= this.maxPlayers &&
        this.assignedCount === this.players.length &&
        this.isEvilTwinConfigured &&
        !this.needsWudaozheRole &&
        !this.needsMarionetteRole &&
        !this.hasUnconfiguredDrunk &&
        !this.hasUnconfiguredLunatic &&
        this.isTbIntroConfigured &&
        this.isRedHerringConfigured &&
        this.isGrandmotherConfigured
      );
    },
    marionetteIndex() {
      return findMarionetteIndex(this.players, this.roles);
    },
    marionettePlayer() {
      return this.players[this.marionetteIndex];
    },
    needsWudaozheRole() {
      return (
        this.wudaozheIndex >= 0 &&
        !this.players[this.wudaozheIndex].gainedRole?.id
      );
    },
    needsMarionetteRole() {
      return (
        this.marionettePlayer?.role.id === "marionette" &&
        !this.marionettePlayer.gainedRole?.id
      );
    },
    marionetteLabel() {
      const i = this.marionetteIndex;
      const n = this.players.length;
      const targetTeam = this.storyteller.lilMonstaInPlay ? "minion" : "demon";
      const adjacent = [1, -1].some(
        (d) => this.players[(i + d + n) % n]?.role?.team === targetTeam,
      );
      const hint = this.storyteller.lilMonstaInPlay
        ? " · 未与爪牙邻座"
        : " · 未与恶魔邻座";
      return this.formatPlayerLabel(i) + (adjacent ? "" : hint);
    },
    marionetteRows() {
      return this.disguiseRows.filter(
        (row) => row.seat === this.marionetteIndex,
      );
    },
    marionetteActive() {
      return this.marionetteRows.some((row) => row.active);
    },
    unconfiguredDrunkSeatIndex() {
      return this.players.findIndex(
        (player) => player.role?.id === "drunk" && !player.gainedRole?.id,
      );
    },
    hasUnconfiguredDrunk() {
      return this.unconfiguredDrunkSeatIndex >= 0;
    },
    configuredDrunkSeatIndex() {
      return this.players.findIndex(
        (player) =>
          (player.role?.id === "drunk" && Boolean(player.gainedRole?.id)) ||
          (player.role?.id !== "drunk" && isPlayerTheDrunk(player, this.roles)),
      );
    },
    configuredDrunkRoleName() {
      const idx = this.configuredDrunkSeatIndex;
      if (idx < 0) return "";
      const player = this.players[idx];
      if (!player) return "";
      return player.role?.id === "drunk"
        ? player.gainedRole?.name || ""
        : player.role?.name || "";
    },
    canEditDrunkDisguise() {
      if (this.hasUnconfiguredDrunk) return true;
      const idx = this.configuredDrunkSeatIndex;
      return idx >= 0 && this.players[idx]?.role?.id === "drunk";
    },
    hasDrunkSetupItem() {
      return this.hasUnconfiguredDrunk || this.configuredDrunkSeatIndex >= 0;
    },
    drunkSeatLabel() {
      const idx = this.hasUnconfiguredDrunk
        ? this.unconfiguredDrunkSeatIndex
        : this.configuredDrunkSeatIndex;
      return idx >= 0 ? this.formatPlayerLabel(idx) : "";
    },
    realTbIntroSetupItems() {
      return (this.tbIntroSetupItems || []).filter(
        (item) => !item.isDrunkDisguise,
      );
    },
    drunkTbIntroSetupItems() {
      return (this.tbIntroSetupItems || []).filter(
        (item) => item.isDrunkDisguise,
      );
    },
    drunkSubrows() {
      return this.disguiseRows.filter(
        (row) => row.seat !== this.marionetteIndex,
      );
    },
    disguiseRows() {
      const rows = [];
      this.drunkTbIntroSetupItems.forEach((item) => {
        rows.push({
          key: `tb-intro-${item.playerKey}-${item.roleId}`,
          kind: "tb-intro",
          seat: item.playerIndex,
          tbIntroItem: item,
          label: item.roleId === "noble" ? "贵族" : "信息",
          meta: item.configured ? this.formatTbIntroConfigSummary(item) : "",
          buttonText: item.isActive
            ? "收起"
            : this.getTbIntroButtonText(item),
          icon: "hand-point-right",
          active: Boolean(item.isActive),
          configured: Boolean(item.configured),
        });
      });
      if (this.hasFortuneTeller && this.isFortuneTellerDrunkDisguise) {
        rows.push({
          seat: this.fortuneTellerSeatIndex,
          key: "drunk-red-herring",
          kind: "red-herring",
          label: "宿敌",
          meta: this.storyteller.selectingRedHerring
            ? this.hasValidRedHerring
              ? "点圆桌改选，再点清除"
              : "点圆桌玩家"
            : this.hasValidRedHerring
            ? this.formatPlayerLabel(this.redHerringPlayerIndex)
            : "",
          buttonText: this.storyteller.selectingRedHerring ? "取消" : "宿敌",
          icon: "hand-point-right",
          active: Boolean(this.storyteller.selectingRedHerring),
          configured: Boolean(this.hasValidRedHerring),
        });
      }
      if (this.hasGrandmother && this.isGrandmotherDrunkDisguise) {
        rows.push({
          seat: this.grandmotherSeatIndex,
          key: "drunk-grandchild",
          kind: "grandchild",
          label: "孙子",
          meta: this.storyteller.selectingGrandchild
            ? this.hasValidGrandchild
              ? "点圆桌改选，再点清除"
              : "点圆桌玩家"
            : this.hasValidGrandchild
            ? this.formatPlayerLabel(this.grandchildPlayerIndex)
            : "",
          buttonText: this.storyteller.selectingGrandchild
            ? "取消"
            : this.grandchildButtonText,
          icon: "hand-point-right",
          active: Boolean(this.storyteller.selectingGrandchild),
          configured: Boolean(this.hasValidGrandchild),
        });
      }
      if (this.hasBountyHunterSetupSeat && this.isBountyHunterDrunkDisguise) {
        rows.push({
          seat: this.bountyHunterSetupInfo.seatIndex,
          key: "drunk-bounty-known",
          kind: "bounty-known",
          label: "得知邪恶",
          meta: this.storyteller.selectingBountyKnown
            ? this.hasValidBountyKnown
              ? "点圆桌改选，再点清除"
              : "点圆桌玩家"
            : this.hasValidBountyKnown
            ? this.formatPlayerLabel(this.bountyKnownPlayerIndex)
            : "",
          buttonText: this.storyteller.selectingBountyKnown
            ? "取消"
            : "得知邪恶",
          icon: "eye",
          active: Boolean(this.storyteller.selectingBountyKnown),
          configured: Boolean(this.hasValidBountyKnown),
        });
      }
      return rows;
    },
    hasActiveDrunkSubrow() {
      return this.drunkSubrows.some((row) => row.active);
    },
    isDrunkExtrasVisible() {
      return Boolean(
        this.drunkSubrows.length > 0 &&
          (this.drunkExtrasExpanded || this.hasActiveDrunkSubrow),
      );
    },
    unconfiguredLunaticSeatIndex() {
      return this.players.findIndex(
        (player) =>
          getPlayerRealRoleId(player, this.roles) === "lunatic" &&
          player.gainedRole?.team !== "demon",
      );
    },
    hasUnconfiguredLunatic() {
      return this.unconfiguredLunaticSeatIndex >= 0;
    },
    configuredLunaticSeatIndex() {
      return this.players.findIndex(
        (player) =>
          getPlayerRealRoleId(player, this.roles) === "lunatic" &&
          player.gainedRole?.team === "demon",
      );
    },
    configuredLunaticDemonName() {
      const idx = this.configuredLunaticSeatIndex;
      if (idx < 0) return "";
      return this.players[idx]?.gainedRole?.name || "";
    },
    hasLunaticSetupItem() {
      return (
        this.hasUnconfiguredLunatic || this.configuredLunaticSeatIndex >= 0
      );
    },
    lunaticSeatLabel() {
      const idx = this.hasUnconfiguredLunatic
        ? this.unconfiguredLunaticSeatIndex
        : this.configuredLunaticSeatIndex;
      return idx >= 0 ? this.formatPlayerLabel(idx) : "";
    },
    lunaticSeatIndex() {
      return this.players.findIndex(
        (player) => getPlayerRealRoleId(player, this.roles) === "lunatic",
      );
    },
    lunaticTeam() {
      return this.$store.getters["storyteller/lunaticTeam"];
    },
    lunaticBluffRoles() {
      return (this.storyteller.setup?.lunaticBluffIds || [])
        .map((id) => this.roles.get(id))
        .filter((role) => role && role.id);
    },
    lunaticBluffSummary() {
      return this.lunaticBluffRoles.map((role) => role.name).join(" / ");
    },
    isLunaticExtrasVisible() {
      return Boolean(
        this.showDemonBluffs &&
          (this.lunaticExtrasExpanded ||
            this.storyteller.selectingLunaticMinions),
      );
    },
    lunaticSubrows() {
      if (!this.showDemonBluffs) return [];
      const { limit, minions, neighbors, puppet } = this.lunaticTeam;
      const mode = this.storyteller.selectingLunaticMinions;
      const rows = [];
      if (limit) {
        rows.push({
          key: "lunatic-minions",
          kind: "lunatic-minions",
          label: "爪牙",
          meta: mode === true
            ? `点圆桌 ${minions.length}/${limit}`
            : minions.map((i) => this.formatPlayerLabel(i)).join("、"),
          buttonText: mode === true ? "完成" : "队友",
          icon: "hand-point-right",
          active: mode === true,
          configured: minions.length > 0,
        });
      }
      if (neighbors.length) {
        const active = mode === "marionette";
        rows.push({
          key: "lunatic-marionette",
          kind: "lunatic-marionette",
          label: "提线木偶",
          meta: puppet >= 0 ? this.formatPlayerLabel(puppet) : active ? "点邻座" : "",
          buttonText: active ? "完成" : "选择",
          icon: "hand-point-right",
          active,
          configured: puppet >= 0,
        });
      }
      return [
        ...rows,
        {
          key: "lunatic-bluffs",
          kind: "lunatic-bluffs",
          label: "伪装",
          meta:
            this.lunaticBluffRoles.length > 0 ? this.lunaticBluffSummary : "",
          buttonText: this.lunaticBluffRoles.length === 3 ? "改选" : "伪装",
          icon: "mask",
          active: false,
          configured: this.lunaticBluffRoles.length > 0,
        },
      ];
    },
    activeTbIntroDraft() {
      if (this.storyteller.phase !== "setup") return null;
      return this.storyteller.tbIntroDraft || null;
    },
    isActiveTbIntroDraftSaved() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return false;
      const item = this.tbIntroSetupItems.find(
        (entry) =>
          entry.playerKey === draft.playerKey && entry.roleId === draft.roleId,
      );
      return Boolean(item?.configured);
    },
    activeTbIntroDraftTitle() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return "";
      const roleName = this.roles.get(draft.roleId)?.name || draft.roleId;
      return `${roleName}信息配置`;
    },
    activeTbIntroDraftTeamLabel() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return "";
      return TB_INTRO_META[draft.roleId]?.teamLabel || "";
    },
    activeTbIntroDraftRoleName() {
      const draft = this.activeTbIntroDraft;
      if (!draft || !draft.characterId) return "";
      return this.roles.get(draft.characterId)?.name || "";
    },
    introTargetCount() {
      if (
        this.activeTbIntroDraft?.roleId === "librarian" &&
        this.activeTbIntroDraft?.zeroOutsiders
      ) {
        return 0;
      }
      return TB_INTRO_META[this.activeTbIntroDraft?.roleId]?.targetCount || 2;
    },
    dianxiaoerDrunkChoiceVisible() {
      return Boolean(
        this.activeTbIntroDraft?.roleId === "dianxiaoer" &&
          (this.activeTbIntroDraft.playerIndexes || []).length === 2,
      );
    },
    effectiveDianxiaoerDrunkIndex() {
      const selected = this.activeTbIntroDraft?.playerIndexes || [];
      if (selected.includes(this.activeTbIntroDraft?.drunkPlayerIndex)) {
        return this.activeTbIntroDraft.drunkPlayerIndex;
      }
      return selected[0] ?? -1;
    },
    canConfirmTbIntroDraft() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return false;
      if (draft.roleId === "librarian" && draft.zeroOutsiders) return true;
      return (
        Array.isArray(draft.playerIndexes) &&
        draft.playerIndexes.length === this.introTargetCount &&
        (["noble", "dianxiaoer", "steward"].includes(draft.roleId) ||
          Boolean(draft.characterId))
      );
    },
    tbIntroDraftMismatchHint() {
      const draft = this.activeTbIntroDraft;
      if (draft?.roleId === "noble" && draft.playerIndexes.length === 3) {
        const targets = draft.playerIndexes.map((i) => this.players[i]);
        return canShowNobleInfo(targets, this.roles)
          ? ""
          : "所选三人中应恰有一名邪恶玩家";
      }
      if (
        draft?.roleId === "steward" &&
        !draft.isDrunkDisguise &&
        draft.playerIndexes.length === 1
      ) {
        const p = this.players[draft.playerIndexes[0]];
        const isGood =
          p &&
          (getPlayerAlignment(p, this.roles) === "good" ||
            canRegisterAsGood(p, this.roles));
        return isGood ? "" : "所选玩家应为善良玩家";
      }
      if (
        draft?.roleId === "dianxiaoer" &&
        !draft.isDrunkDisguise &&
        draft.playerIndexes.length === 2
      ) {
        const allGood = draft.playerIndexes.every((i) => {
          const p = this.players[i];
          return (
            p &&
            (getPlayerAlignment(p, this.roles) === "good" ||
              canRegisterAsGood(p, this.roles))
          );
        });
        return allGood ? "" : "所选两人应均为善良玩家";
      }
      if (
        !draft ||
        draft.isDrunkDisguise ||
        draft.zeroOutsiders ||
        !draft.characterId ||
        (draft.playerIndexes || []).length !== 2
      ) {
        return "";
      }
      const meta = TB_INTRO_META[draft.roleId];
      if (!meta) return "";
      const hasMatch = draft.playerIndexes.some((idx) => {
        const p = this.players[idx];
        if (!p) return false;
        if (getPlayerRealRoleId(p, this.roles) === draft.characterId) {
          return true;
        }
        if (
          (meta.teamTarget === "townsfolk" || meta.teamTarget === "outsider") &&
          canRegisterAsGood(p, this.roles)
        ) {
          return true;
        }
        if (meta.teamTarget === "minion" && canRegisterAsEvil(p, this.roles)) {
          return true;
        }
        return false;
      });
      if (hasMatch) return "";
      const targetName = this.roles.get(draft.characterId)?.name || "";
      return `提示：所选两名玩家真实身份均非「${targetName}」（如确需误导或预留假信息，仍可直接确认）`;
    },
    fortuneTellerSeatIndex() {
      const realIdx = this.players.findIndex(
        (player) =>
          player.role?.id === "fortuneteller" &&
          !hasFalseGoodRole(player, this.roles),
      );
      if (realIdx >= 0) return realIdx;
      return this.players.findIndex(
        (player) =>
          (player.role?.id === "fortuneteller" &&
            hasFalseGoodRole(player, this.roles)) ||
          (["drunk", "marionette"].includes(player.role?.id) &&
            player.gainedRole?.id === "fortuneteller"),
      );
    },
    hasFortuneTeller() {
      return this.fortuneTellerSeatIndex >= 0;
    },
    isFortuneTellerDrunkDisguise() {
      return (
        this.hasFortuneTeller &&
        hasFalseGoodRole(this.players[this.fortuneTellerSeatIndex], this.roles)
      );
    },
    redHerringPlayerIndex() {
      return getRedHerringPlayerIndex(this.players, this.roles);
    },
    hasValidRedHerring() {
      const idx = this.redHerringPlayerIndex;
      if (idx < 0 || idx >= this.players.length) return false;
      if (this.players[idx]?.role?.team === "traveler") return false;
      return (
        this.isFortuneTellerDrunkDisguise ||
        getPlayerAlignment(this.players[idx], this.roles) === "good"
      );
    },
    isRedHerringConfigured() {
      if (!this.hasFortuneTeller || this.isFortuneTellerDrunkDisguise) {
        return true;
      }
      return this.hasValidRedHerring;
    },
    grandmotherSeatIndex() {
      const realIdx = this.players.findIndex(
        (player) =>
          player.role?.id === "grandmother" &&
          !hasFalseGoodRole(player, this.roles),
      );
      if (realIdx >= 0) return realIdx;
      return this.players.findIndex(
        (player) =>
          (player.role?.id === "grandmother" &&
            hasFalseGoodRole(player, this.roles)) ||
          (["drunk", "marionette"].includes(player.role?.id) &&
            player.gainedRole?.id === "grandmother"),
      );
    },
    hasGrandmother() {
      return this.grandmotherSeatIndex >= 0;
    },
    isGrandmotherDrunkDisguise() {
      return (
        this.hasGrandmother &&
        hasFalseGoodRole(this.players[this.grandmotherSeatIndex], this.roles)
      );
    },
    grandchildPlayerIndex() {
      return findGrandchildIndex(this.players, this.roles);
    },
    hasValidGrandchild() {
      const idx = this.grandchildPlayerIndex;
      if (
        idx < 0 ||
        idx >= this.players.length ||
        idx === this.grandmotherSeatIndex ||
        this.players[idx]?.role?.team === "traveler"
      ) {
        return false;
      }
      return (
        this.isGrandmotherDrunkDisguise ||
        getPlayerAlignment(this.players[idx], this.roles) === "good"
      );
    },
    isGrandmotherConfigured() {
      if (!this.hasGrandmother || this.isGrandmotherDrunkDisguise) {
        return true;
      }
      return this.hasValidGrandchild;
    },
    grandchildButtonText() {
      if (!this.hasValidGrandchild) return "孙子";
      const grandchild = this.players[this.grandchildPlayerIndex];
      if (!grandchild) return "孙子";
      const realRoleId = getPlayerRealRoleId(grandchild, this.roles);
      return (
        this.roles.get(realRoleId)?.name || grandchild.role?.name || "孙子"
      );
    },
    bountyHunterSeatIndex() {
      return findBountyHunterSeat(this.players, this.roles);
    },
    hasBountyHunter() {
      return this.bountyHunterSeatIndex >= 0;
    },
    bountyHunterSetupInfo() {
      return findBountyHunterSetupSeat(this.players, this.roles);
    },
    hasBountyHunterSetupSeat() {
      return this.bountyHunterSetupInfo.seatIndex >= 0;
    },
    isBountyHunterDrunkDisguise() {
      return (
        this.hasBountyHunterSetupSeat &&
        this.bountyHunterSetupInfo.isDrunkDisguise
      );
    },
    bountyEvilPlayerIndex() {
      return findBountyEvilIndex(this.players, this.roles);
    },
    bountyEvilCandidates() {
      return getBountyEvilCandidateIndexes({
        players: this.players,
        roles: this.roles,
        fabled: this.$store.state.players.fabled || [],
      });
    },
    hasValidBountyEvil() {
      return this.bountyEvilPlayerIndex >= 0;
    },
    bountyKnownPlayerIndex() {
      return findBountyKnownIndex(this.players, this.roles);
    },
    bountyKnownCandidates() {
      return getBountyKnownCandidateIndexes({
        players: this.players,
        roles: this.roles,
      });
    },
    hasValidBountyKnown() {
      return (
        this.bountyKnownPlayerIndex >= 0 &&
        this.bountyKnownCandidates.includes(this.bountyKnownPlayerIndex)
      );
    },
    isBountyEvilConfigured() {
      if (!this.hasBountyHunter) return true;
      if (this.hasValidBountyEvil) return true;
      return this.bountyEvilCandidates.length === 0;
    },
    isBountyKnownConfigured() {
      if (!this.hasBountyHunter) return true;
      if (this.hasValidBountyKnown) return true;
      return this.bountyKnownCandidates.length === 0;
    },
    isBountyHunterConfigured() {
      return this.isBountyEvilConfigured && this.isBountyKnownConfigured;
    },
    bountyMainMeta() {
      if (this.storyteller.selectingBountyEvil) {
        return this.copyText("setupRedHerringPickPrompt");
      }
      if (this.hasValidBountyEvil) {
        return this.formatPlayerLabel(this.bountyEvilPlayerIndex);
      }
      return "";
    },
    bountySubrows() {
      if (!this.hasBountyHunter || !this.bountyKnownCandidates.length) {
        return [];
      }
      return [
        {
          key: "bounty-known",
          kind: "bounty-known",
          label: "得知邪恶",
          meta: this.storyteller.selectingBountyKnown
            ? this.copyText("setupRedHerringPickPrompt")
            : this.hasValidBountyKnown
            ? this.formatPlayerLabel(this.bountyKnownPlayerIndex)
            : "",
          buttonText: this.storyteller.selectingBountyKnown
            ? "取消"
            : "得知邪恶",
          icon: "eye",
          active: Boolean(this.storyteller.selectingBountyKnown),
          configured: Boolean(this.hasValidBountyKnown),
        },
      ];
    },
    isBountyExtrasVisible() {
      return Boolean(
        this.bountyExtrasExpanded ||
          this.storyteller.selectingBountyKnown ||
          !this.hasValidBountyKnown,
      );
    },
    hasEvilTwin() {
      return this.players.some((player) => player.role.id === "eviltwin");
    },
    evilTwinSetupTargetAlignmentLabel() {
      const evilTwin = this.players.find(
        (player) => player.role.id === "eviltwin",
      );
      if (!evilTwin) return "善良";
      return getPlayerAlignment(evilTwin) === "good" ? "邪恶" : "善良";
    },
    evilTwinCandidates() {
      const evilTwin = this.players.find(
        (player) => player.role.id === "eviltwin",
      );
      if (!evilTwin) return [];
      const evilTwinAlignment = getPlayerAlignment(evilTwin);
      if (!["good", "evil"].includes(evilTwinAlignment)) return [];
      return this.players
        .map((player, index) => ({ player, index }))
        .filter(({ player }) => {
          if (player === evilTwin || player.role?.team === "traveler") {
            return false;
          }
          const alignment = getPlayerAlignment(player);
          return (
            ["good", "evil"].includes(alignment) &&
            alignment !== evilTwinAlignment
          );
        });
    },
    effectiveEvilTwinPlayerIndex() {
      return getEvilTwinPlayerIndex(this.players);
    },
    isEvilTwinConfigured() {
      if (!this.hasEvilTwin) return true;
      return this.evilTwinCandidates.some(
        ({ index }) => index === this.effectiveEvilTwinPlayerIndex,
      );
    },
    startHint() {
      if (this.players.length < this.minPlayers) {
        return this.minPlayers > 5
          ? `至少需要 ${this.minPlayers} 名玩家`
          : this.copyText("setupMinPlayersHint");
      }
      if (this.players.length > this.maxPlayers) {
        return `当前剧本最多支持 ${this.maxPlayers} 名玩家`;
      }
      if (this.assignedCount !== this.players.length)
        return this.copyText("setupUnassignedHint");
      if (!this.isEvilTwinConfigured) return this.copyText("setupEvilTwinHint");
      if (this.needsWudaozheRole) return "请为悟道者配置外来者";
      if (this.needsMarionetteRole) return "请为提线木偶配置认知覆盖";
      if (this.hasUnconfiguredDrunk) return "请为酒鬼配置认知覆盖";
      if (this.hasUnconfiguredLunatic) return "请为疯子配置认知覆盖";
      if (!this.isTbIntroConfigured) {
        const missing = this.tbIntroSetupItems.find(
          (item) =>
            (!item.isDrunkDisguise || item.roleId === "noble") &&
            !item.configured,
        );
        if (missing) {
          return `请先配置${missing.roleName}信息`;
        }
      }
      if (!this.isRedHerringConfigured) return "请指定占卜师的宿敌";
      if (!this.isGrandmotherConfigured) return "请指定祖母的孙子";
      if (!this.isBountyEvilConfigured) return "请指定赏金猎人的邪恶镇民";
      if (!this.isBountyKnownConfigured) return "请指定赏金猎人得知的邪恶玩家";
      return "";
    },
  },
  methods: {
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    openRolesModal() {
      this.$store.commit("toggleModal", "roles");
    },
    toggleLilMonstaInPlay() {
      this.$store.commit(
        "storyteller/setLilMonstaInPlay",
        !this.storyteller.lilMonstaInPlay,
      );
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    selectEdition(editionId) {
      this.$store.dispatch("switchEdition", { id: editionId });
    },
    beginEvilTwinConfiguration() {
      this.$store.dispatch("storyteller/cancelTbIntroConfiguration");
      this.$store.dispatch("storyteller/beginEvilTwinConfiguration", {
        reason: "setup",
      });
    },
    requestDrunkDisguiseChoice() {
      const seatIdx = this.hasUnconfiguredDrunk
        ? this.unconfiguredDrunkSeatIndex
        : this.configuredDrunkSeatIndex;
      this.$emit("open-drunk-disguise", seatIdx);
    },
    requestLunaticDemonChoice() {
      const seatIdx = this.hasUnconfiguredLunatic
        ? this.unconfiguredLunaticSeatIndex
        : this.configuredLunaticSeatIndex;
      if (seatIdx < 0) return;
      this.$emit("open-lunatic-demon", seatIdx);
    },
    toggleDrunkExtrasExpanded() {
      if (this.isDrunkExtrasVisible) {
        this.drunkExtrasExpanded = false;
        if (this.activeTbIntroDraft?.isDrunkDisguise) {
          this.$store.dispatch("storyteller/cancelTbIntroConfiguration");
        }
        if (
          this.isFortuneTellerDrunkDisguise &&
          this.storyteller.selectingRedHerring
        ) {
          this.$store.dispatch("storyteller/cancelRedHerringConfiguration");
        }
        if (
          this.isGrandmotherDrunkDisguise &&
          this.storyteller.selectingGrandchild
        ) {
          this.$store.dispatch("storyteller/cancelGrandchildConfiguration");
        }
        if (
          this.isBountyHunterDrunkDisguise &&
          this.storyteller.selectingBountyKnown
        ) {
          this.$store.dispatch("storyteller/cancelBountyKnownConfiguration");
        }
      } else {
        this.drunkExtrasExpanded = true;
      }
    },
    toggleMarionetteExtras() {
      const active = this.marionetteRows.find((row) => row.active);
      if (active) this.handleDrunkSubrowAction(active, true);
      this.marionetteExpanded = !active && !this.marionetteExpanded;
    },
    handleDrunkSubrowAction(row, puppet = false) {
      if (!row) return;
      if (puppet) this.marionetteExpanded = true;
      else this.drunkExtrasExpanded = true;
      if (row.kind === "tb-intro" && row.tbIntroItem) {
        this.toggleTbIntroConfiguration(row.tbIntroItem);
      } else if (row.kind === "red-herring") {
        this.toggleRedHerringConfiguration();
      } else if (row.kind === "grandchild") {
        this.toggleGrandchildConfiguration();
      } else if (row.kind === "bounty-known") {
        this.toggleBountyKnownConfiguration();
      }
    },
    toggleLunaticExtrasExpanded() {
      if (this.isLunaticExtrasVisible) {
        this.lunaticExtrasExpanded = false;
        if (this.storyteller.selectingLunaticMinions) {
          this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
        }
      } else {
        this.lunaticExtrasExpanded = true;
      }
    },
    handleLunaticSubrowAction(row) {
      if (!row) return;
      if (row.kind === "lunatic-minions") {
        this.toggleLunaticMinionsConfiguration(true);
      } else if (row.kind === "lunatic-marionette") {
        this.toggleLunaticMinionsConfiguration("marionette");
      } else if (row.kind === "lunatic-bluffs") {
        this.$emit("open-lunatic-bluffs");
      }
    },
    toggleLunaticMinionsConfiguration(mode) {
      if (this.storyteller.selectingLunaticMinions === mode) {
        this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      } else {
        this.lunaticExtrasExpanded = true;
        this.$store.dispatch("storyteller/beginLunaticMinionsConfiguration", mode);
      }
    },
    toggleTbIntroConfiguration(item) {
      if (!item) return;
      if (item.isActive) {
        this.$store.dispatch("storyteller/cancelTbIntroConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginTbIntroConfiguration", {
          playerIndex: item.playerIndex,
        });
      }
    },
    cancelTbIntroConfiguration() {
      this.$store.dispatch("storyteller/cancelTbIntroConfiguration");
    },
    toggleTbIntroDraftZeroOutsiders() {
      this.$store.dispatch("storyteller/toggleTbIntroDraftZeroOutsiders");
    },
    setTbIntroDraftDrunkPlayer(playerIndex) {
      this.$store.dispatch(
        "storyteller/setTbIntroDraftDrunkPlayer",
        playerIndex,
      );
    },
    confirmTbIntroConfiguration() {
      this.$store.dispatch("storyteller/confirmTbIntroConfiguration");
    },
    clearTbIntroConfiguration() {
      this.$store.dispatch("storyteller/clearTbIntroConfiguration");
    },
    getTbIntroButtonText(item) {
      if (!item?.configured || !item?.config) return "信息";
      if (item.config.zeroOutsiders) return "无外来者";
      const roleName =
        this.roles.get(item.config.characterId)?.name ||
        item.config.characterId ||
        "";
      return roleName || "信息";
    },
    formatTbIntroConfigSummary(item) {
      if (!item?.config) return "";
      if (item.config.zeroOutsiders) return "";
      if (
        item.roleId === "dianxiaoer" &&
        (item.config.playerIndexes || []).length === 2
      ) {
        const drunkIdx = item.config.playerIndexes.includes(
          item.config.drunkPlayerIndex,
        )
          ? item.config.drunkPlayerIndex
          : item.config.playerIndexes[1];
        const guestIdx = item.config.playerIndexes.find(
          (idx) => idx !== drunkIdx,
        );
        return `${this.formatPlayerLabel(guestIdx)}熟客 · ${this.formatPlayerLabel(drunkIdx)}醉酒`;
      }
      return (item.config.playerIndexes || [])
        .map((idx) => this.formatPlayerLabel(idx))
        .join("、");
    },
    toggleRedHerringConfiguration() {
      if (this.storyteller.selectingRedHerring) {
        this.$store.dispatch("storyteller/cancelRedHerringConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginRedHerringConfiguration");
      }
    },
    toggleGrandchildConfiguration() {
      if (this.storyteller.selectingGrandchild) {
        this.$store.dispatch("storyteller/cancelGrandchildConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginGrandchildConfiguration");
      }
    },
    toggleBountyEvilConfiguration() {
      if (this.storyteller.selectingBountyEvil) {
        this.$store.dispatch("storyteller/cancelBountyEvilConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginBountyEvilConfiguration");
      }
    },
    toggleBountyKnownConfiguration() {
      if (this.storyteller.selectingBountyKnown) {
        this.$store.dispatch("storyteller/cancelBountyKnownConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginBountyKnownConfiguration");
      }
    },
    toggleBountyExtrasExpanded() {
      if (this.isBountyExtrasVisible) {
        this.bountyExtrasExpanded = false;
        if (this.storyteller.selectingBountyKnown) {
          this.$store.dispatch("storyteller/cancelBountyKnownConfiguration");
        }
      } else {
        this.bountyExtrasExpanded = true;
      }
    },
    handleBountySubrowAction(row) {
      if (!row) return;
      this.bountyExtrasExpanded = true;
      if (row.kind === "bounty-known") {
        this.toggleBountyKnownConfiguration();
      }
    },
    startGame() {
      if (!this.canStart) return;
      const payload = {
        evilTwinPlayerIndex: this.effectiveEvilTwinPlayerIndex,
      };
      if (this.$listeners && this.$listeners["start-game"]) {
        this.$emit("start-game", payload);
        return;
      }
      this.$store.dispatch("storyteller/startGame", payload);
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

/* =========================================================
   SETUP: Interactive Beginner Checklist
   ========================================================= */
.setup-checklist {
  display: flex;
  flex-direction: column;
  gap: 6px;

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 8px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.28);
    border: 1px solid rgba($gold, 0.16);
    transition:
      border-color 160ms ease,
      background-color 160ms ease;

    &.done {
      border-color: rgba(#6ee7b7, 0.3);
      background: rgba(#0a3d2b, 0.24);

      .check-icon {
        color: #7ee8b2;
      }

      &:not(.active) {
        .mini-action:not(.active) {
          border-color: rgba(#6ee7b7, 0.28);
          background: rgba(#0a3d2b, 0.42);
          color: rgba(#a7f3d0, 0.82);

          &:hover:not(:disabled) {
            border-color: rgba(#6ee7b7, 0.65);
            background: rgba(#10b981, 0.28);
            color: #fff;
          }
        }

        .seat-stepper {
          border-color: rgba(#6ee7b7, 0.28);
          background: rgba(#0a3d2b, 0.42);

          .mini-action.icon-only {
            border: none;
            background: transparent;
            color: rgba(#a7f3d0, 0.78);

            &:hover:not(:disabled),
            &.active {
              border: none;
              background: rgba(#6ee7b7, 0.24);
              color: #fff;
            }
          }

          .check-meta {
            color: rgba(#d1fae5, 0.9);
          }
        }
      }
    }

    &.soft-item:not(.done) {
      opacity: 0.85;
    }

    &.active {
      border-color: rgba($gold-bright, 0.72);
      background: rgba($gold, 0.16);
    }
  }

  .check-icon {
    font-size: 72%;
    color: $gold;
    flex-shrink: 0;
  }

  .check-title {
    font-size: 74%;
    font-weight: 700;
    color: #fff6e4;
    white-space: nowrap;
  }

  .check-meta {
    margin-left: auto;
    font-size: 64%;
    line-height: 1.45;
    color: $ink-muted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .check-title + .mini-action {
    margin-left: auto;
  }

  .seat-stepper {
    margin-left: auto;
    min-height: 28px;
    padding: 0 3px;
    border-radius: 999px;
    border: 1px solid rgba($gold, 0.45);
    background: rgba($gold, 0.16);
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;

    .mini-action.icon-only {
      width: 24px;
      height: 24px;
      min-height: 24px;
      border: none;
      background: transparent;

      &:hover:not(:disabled),
      &.active {
        border: none;
        background: rgba($gold, 0.28);
        color: #fff;
      }
    }

    .check-meta {
      margin-left: 0;
      min-width: 2.6em;
      text-align: center;
      color: #fff6e4;
      font-variant-numeric: tabular-nums;
    }
  }

  .drunk-tag {
    display: inline-block;
    margin-left: 4px;
    padding: 1px 5px;
    border-radius: 6px;
    background: rgba(#a855f7, 0.25);
    border: 1px solid rgba(#c084fc, 0.45);
    color: #e9d5ff;
    font-size: 80%;
    font-weight: 600;
    vertical-align: middle;
  }
}

.setup-intro-drawer {
  margin-top: 8px;
  padding: 10px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.36);
  border: 1px solid rgba($gold-bright, 0.45);
  display: flex;
  flex-direction: column;
  gap: 8px;

  .setup-intro-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 76%;
    color: #fff6e4;

    .drunk-tag {
      display: inline-block;
      margin-left: 4px;
      padding: 1px 5px;
      border-radius: 6px;
      background: rgba(#a855f7, 0.25);
      border: 1px solid rgba(#c084fc, 0.45);
      color: #e9d5ff;
      font-size: 82%;
      font-weight: 600;
    }

    .setup-intro-seat {
      font-size: 88%;
      color: $gold-bright;
    }
  }

  .setup-intro-helper {
    padding: 6px 8px;
    border-radius: 8px;
    background: rgba($gold, 0.09);
    border: 1px solid rgba($gold, 0.2);
    font-size: 66%;
    color: #f3e8d2;
    line-height: 1.45;

    .setup-intro-headline {
      font-weight: 600;
    }

    .setup-intro-hint {
      margin-top: 2px;
      color: #fcd34d;
    }
  }

  .setup-intro-soft-warning {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 8px;
    background: rgba(#f59e0b, 0.14);
    border: 1px solid rgba(#fbbf24, 0.35);
    color: #fde68a;
    font-size: 64%;
    line-height: 1.4;
  }

  .target-row-hint {
    margin-top: 4px;
    font-size: 62%;
    color: #e4c58a;
  }

  .target-chip.is-selectable {
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      background 0.15s ease,
      color 0.15s ease;

    &:hover {
      border-color: rgba(#e4b566, 0.78);
      color: #fff3d6;
    }

    &:focus-visible {
      outline: 2px solid rgba(#e4b566, 0.8);
      outline-offset: 1px;
    }
  }

  .target-chip.is-drunk-picked {
    border-color: #e4b566;
    background: rgba(216, 162, 74, 0.28);
    color: #fff6e0;
  }

  .target-chip-icon {
    font-size: 90%;
    opacity: 0.9;
  }
}

.hub-btn.start-night-btn {
  border-color: rgba($gold-bright, 0.78);
  background: linear-gradient(
    180deg,
    rgba($gold, 0.42),
    rgba(56, 39, 20, 0.92)
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 245, 220, 0.28),
    0 3px 12px rgba(0, 0, 0, 0.55);
  color: #fff8e7;

  &:hover:not(:disabled) {
    border-color: #fff3d1;
    background: linear-gradient(
      180deg,
      rgba($gold, 0.56),
      rgba(72, 50, 24, 0.96)
    );
    color: #fff;
  }
}
</style>
