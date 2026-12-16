<template>
  <div class="phase-content day">
    <template v-if="isExecutingDay">
      <div class="interactive-zone execution-select">
        <div class="inline-prompt execution-prompt">
          <span class="execution-prompt-main">
            <font-awesome-icon icon="hand-point-right" />
            <span>执行处决 · 点选圆桌玩家</span>
          </span>
          <span class="execution-prompt-meta">非旅行者可选</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中被处决的玩家
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              {{ formatPlayerLabel(idx)
              }}{{
                players[idx] && players[idx].isDead
                  ? "（已死亡 · 补记处决）"
                  : ""
              }}
            </span>
          </div>
        </div>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="cancelDayExecution"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn cue grow"
            :disabled="!isActionComplete"
            @click="confirmDayExecution"
          >
            <font-awesome-icon icon="check" />
            <span>确认处决</span>
          </button>
        </div>
      </div>
    </template>

    <template
      v-else-if="
        storyteller.manualStep && storyteller.manualStep.kind === 'virgin'
      "
    >
      <div class="interactive-zone">
        <div class="inline-prompt">
          <font-awesome-icon icon="shield-alt" />
          <span>贞洁者能力 · 点选提名者</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中提名贞洁者的玩家
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              {{ formatPlayerLabel(idx) }}
            </span>
          </div>
        </div>
        <div v-if="virginEvalPreview" class="tb-info-helper">
          <div class="tb-info-headline">
            {{ virginEvalPreview.reason }}
          </div>
          <label
            v-if="virginEvalPreview.isSpyCandidate"
            class="tb-confirm-check"
          >
            <input v-model="virginRegisterSpy" type="checkbox" />
            <span>将间谍当作镇民触发处决</span>
          </label>
        </div>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="cancelManualRole"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="!isActionComplete"
            @click="confirmDayVirgin"
          >
            <font-awesome-icon icon="check" />
            <span>确认结算</span>
          </button>
        </div>
      </div>
    </template>

    <template
      v-else-if="
        storyteller.manualStep && storyteller.manualStep.kind === 'slayer'
      "
    >
      <div class="interactive-zone">
        <div class="inline-prompt">
          <font-awesome-icon icon="crosshairs" />
          <span>猎手开枪 · 点选目标玩家</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中猎手射杀的存活玩家
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              {{ formatPlayerLabel(idx) }}
            </span>
          </div>
        </div>
        <div v-if="slayerEvalPreview" class="tb-info-helper">
          <div class="tb-info-headline">
            {{ slayerEvalPreview.reason }}
          </div>
          <label
            v-if="slayerEvalPreview.isRecluseCandidate"
            class="tb-confirm-check"
          >
            <input v-model="slayerRegisterRecluse" type="checkbox" />
            <span>将陌客当作恶魔击杀</span>
          </label>
        </div>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="cancelManualRole"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn danger grow"
            :disabled="!isActionComplete"
            @click="confirmDaySlayer"
          >
            <font-awesome-icon icon="crosshairs" />
            <span>确认开枪</span>
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="storyteller.manualStep">
      <div class="interactive-zone">
        <div class="inline-prompt">
          <font-awesome-icon icon="hand-point-right" />
          <span>{{ storyteller.manualStep.roleName }} · 公开选择</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中的目标玩家
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              {{ formatPlayerLabel(idx) }}
            </span>
          </div>
        </div>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="cancelManualRole"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="!isActionComplete"
            @click="completeManualRole"
          >
            <font-awesome-icon icon="check" />
            <span>确认选择</span>
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <!-- Dawn Announcement -->
      <div
        v-if="!dayExecutionEntries.length"
        class="dawn-banner"
        :class="lastNightDeaths.length ? 'deaths' : 'peaceful'"
      >
        <font-awesome-icon :icon="lastNightDeaths.length ? 'skull' : 'sun'" />
        <div class="dawn-content">
          <template v-if="lastNightDeaths.length">
            <span class="dawn-label">昨夜死亡</span>
            <div class="death-chips">
              <span
                v-for="item in lastNightDeaths"
                :key="item.index"
                class="death-chip"
              >
                {{ item.label }}
              </span>
            </div>
          </template>
          <span v-else class="dawn-label">昨夜平安夜，无人死亡</span>
        </div>
      </div>

      <div v-if="potentialEnd" class="alert-pill warning">
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ potentialEnd }}</span>
      </div>

      <div v-if="allDayStatusBadges.length" class="tb-day-badges">
        <span
          v-for="badge in allDayStatusBadges"
          :key="badge.id"
          class="tb-day-badge"
          :class="`tone-${badge.tone}`"
        >
          {{ badge.text }}
        </span>
      </div>

      <div
        v-if="
          availableVirgin ||
          availableSlayer ||
          aliveGoblin ||
          availableFisherman ||
          availableArtist
        "
        class="tb-day-skills"
      >
        <button
          v-if="availableVirgin"
          type="button"
          class="hub-btn secondary grow"
          @click="beginDayVirgin"
        >
          <font-awesome-icon icon="shield-alt" />
          <span>触发贞洁者</span>
        </button>
        <button
          v-if="availableSlayer"
          type="button"
          class="hub-btn secondary grow"
          @click="beginDaySlayer"
        >
          <font-awesome-icon icon="crosshairs" />
          <span>猎手开枪</span>
        </button>
        <button
          v-if="aliveGoblin"
          type="button"
          class="hub-btn grow"
          :class="aliveGoblin.claimed ? 'danger' : 'secondary'"
          @click="toggleGoblinClaim"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <span>{{
            aliveGoblin.claimed ? "取消哥布林宣称" : "标记哥布林已宣称"
          }}</span>
        </button>
        <button
          v-if="availableFisherman"
          type="button"
          class="hub-btn secondary grow"
          @click="useFishermanAbility"
        >
          <font-awesome-icon icon="check-circle" />
          <span>渔夫已用建议</span>
        </button>
        <button
          v-if="availableArtist"
          type="button"
          class="hub-btn secondary grow"
          @click="useArtistAbility"
        >
          <font-awesome-icon icon="check-circle" />
          <span>艺术家已提问</span>
        </button>
      </div>

      <div v-if="aliveAmnesiac" class="tb-info-helper">
        <div class="tb-info-headline">
          失忆者（{{ aliveAmnesiac.label }}）白天猜测
        </div>
        <input
          :value="storyteller.amnesiacNote"
          type="text"
          class="teensy-note-input"
          placeholder="失忆者能力备忘（仅说书人可见）…"
          @input="onAmnesiacNoteInput($event.target.value)"
        />
        <div class="teensy-chip-row">
          <button
            v-for="rating in amnesiacGuessRatings"
            :key="rating.id"
            type="button"
            class="teensy-chip-btn"
            @click="recordAmnesiacGuess(rating.label)"
          >
            {{ rating.short }}
          </button>
        </div>
      </div>

      <button
        v-if="deadKlutz"
        type="button"
        class="hub-btn cue full"
        @click="triggerKlutz"
      >
        <font-awesome-icon icon="hand-point-right" />
        <span>触发呆瓜公开选择</span>
      </button>

      <!-- Today's Execution Zone -->
      <div v-if="dayNominationEntries.length" class="nomination-card">
        <div class="nomination-card-head">
          <span class="nomination-card-title">
            <font-awesome-icon icon="hand-point-right" />
            <span>今日提名（{{ dayNominationEntries.length }}）</span>
          </span>
        </div>
        <ul class="nomination-list">
          <li
            v-for="(item, idx) in dayNominationEntries"
            :key="item.id"
            class="nomination-item"
            :class="{
              'is-latest': idx === dayNominationEntries.length - 1,
              'is-marked': item.isMarked,
            }"
          >
            <div class="nomination-item-main">
              <span class="nomination-seq">#{{ idx + 1 }}</span>
              <span class="nomination-pair">
                <template v-if="item.isSelf">
                  {{ formatPlayerLabel(item.resolvedNominatorIndex) }} · 自提
                </template>
                <template v-else>
                  {{ formatPlayerLabel(item.resolvedNominatorIndex) }}
                  <span class="nomination-arrow-glyph">→</span>
                  {{ formatPlayerLabel(item.resolvedNomineeIndex) }}
                </template>
              </span>
            </div>
            <div
              v-if="
                (item.warnings && item.warnings.length) || item.witchKilled
              "
              class="nomination-tags"
            >
              <span
                v-for="warn in item.warnings"
                :key="warn"
                class="nomination-tag warn"
              >
                {{ warn }}
              </span>
              <span v-if="item.witchKilled" class="nomination-tag danger">
                女巫诅咒死亡
              </span>
            </div>
            <div class="nomination-item-actions">
              <button
                v-if="item.nominee.role.team !== 'traveler'"
                type="button"
                class="mini-action nomination-mark-btn"
                :class="{ 'is-active': item.isMarked }"
                @click="
                  toggleMarkNomineeForExecution(item.resolvedNomineeIndex)
                "
                :title="
                  item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'
                "
              >
                <font-awesome-icon icon="skull" />
                <span>{{ item.isMarked ? "已标待处决" : "标记待处决" }}</span>
              </button>
              <button
                type="button"
                class="mini-action icon-only"
                @click="removeDayNomination(item.id)"
                title="撤销此提名"
                aria-label="撤销此提名"
              >
                <font-awesome-icon icon="times" />
              </button>
            </div>
          </li>
        </ul>
      </div>

      <div v-if="dayExecutionEntries.length" class="execution-card">
        <div class="execution-card-head">
          <span class="execution-card-title">
            <font-awesome-icon icon="skull" />
            <span>今日已处决</span>
          </span>
          <div class="execution-card-tools">
            <button
              type="button"
              class="mini-action icon-only"
              @click="undoLastDayExecution"
              title="撤销最近一次处决记录"
              aria-label="撤销最近一次处决记录"
            >
              <font-awesome-icon icon="undo" />
            </button>
            <button
              v-if="canExecuteAgain"
              type="button"
              class="mini-action"
              :class="{ 'is-active': isNominatingDay }"
              @click="toggleNominationMode"
              :title="
                isNominatingDay ? '退出拖拽提名模式' : '开启拖拽提名模式'
              "
            >
              <font-awesome-icon
                :icon="isNominatingDay ? 'times' : 'hand-point-right'"
              />
              <span>{{ isNominatingDay ? "结束提名" : "开始提名" }}</span>
            </button>
            <button
              v-if="canExecuteAgain"
              type="button"
              class="mini-action"
              @click="beginDayExecution"
              title="追加记录一次处决"
            >
              <font-awesome-icon icon="plus-circle" />
              <span>再次处决</span>
            </button>
          </div>
        </div>
        <div class="death-chips">
          <span
            v-for="item in dayExecutionEntries"
            :key="item.id"
            class="death-chip"
          >
            {{ formatPlayerLabel(item.resolvedIndex)
            }}{{ item.sourceLabel ? `（${item.sourceLabel}）` : "" }}
          </span>
        </div>
      </div>

      <div v-else class="execution-action-wrap">
        <div v-if="markedExecutionCandidate" class="marked-exec-hint">
          当前待处决标记：<strong>{{
            formatPlayerLabel(markedExecutionCandidate.index)
          }}</strong
          >（点击将自动预选）
        </div>
        <div class="execution-pill-row">
          <button
            type="button"
            class="execution-pill nomination-pill"
            :class="{ 'is-active': isNominatingDay }"
            @click="toggleNominationMode"
          >
            <font-awesome-icon
              :icon="isNominatingDay ? 'times' : 'hand-point-right'"
            />
            <span>{{ isNominatingDay ? "结束提名" : "开始提名" }}</span>
          </button>
          <button
            type="button"
            class="execution-pill"
            @click="beginDayExecution"
          >
            <span>执行处决</span>
          </button>
        </div>
      </div>

      <!-- Inline Peaceful Night Guard (Vortox / Unresolved Mark) -->
      <div v-if="confirmPeacefulNight" class="peaceful-confirm" role="alert">
        <div class="peaceful-confirm-head">
          <font-awesome-icon icon="exclamation-triangle" />
          <span>{{ peacefulNightConfirmTitle }}</span>
        </div>
        <p class="peaceful-confirm-desc">
          {{ peacefulNightConfirmDesc }}
        </p>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="confirmPeacefulNight = false"
          >
            <span>返回处决</span>
          </button>
          <button
            type="button"
            class="hub-btn danger grow"
            @click="confirmBeginNight"
          >
            <font-awesome-icon icon="cloud-moon" />
            <span>确认入夜</span>
          </button>
        </div>
      </div>

      <!-- Inline Finish Game Form -->
      <div v-if="showFinish" class="finish-form">
        <div class="finish-row">
          <select v-model="winner" aria-label="选择获胜阵营">
            <option value="">获胜阵营</option>
            <option value="善良">善良阵营</option>
            <option value="邪恶">邪恶阵营</option>
          </select>
          <input
            v-model.trim="resultReason"
            placeholder="获胜原因"
            @keyup.enter="finishGame"
          />
        </div>
        <button
          type="button"
          class="hub-btn danger full"
          :disabled="!winner || !resultReason"
          @click="finishGame"
        >
          <font-awesome-icon icon="book-dead" />
          <span>确认结束对局</span>
        </button>
      </div>

      <!-- Day Actions -->
      <div v-if="!confirmPeacefulNight" class="hub-actions">
        <button
          type="button"
          class="hub-btn secondary icon-compact"
          :title="undoTooltip"
          aria-label="撤销上一步"
          :disabled="!canUndo"
          @click="$emit('previous')"
        >
          <font-awesome-icon icon="undo" />
        </button>
        <button
          type="button"
          class="hub-btn secondary"
          :class="{ active: showFinish }"
          @click="toggleFinishForm"
        >
          <font-awesome-icon :icon="showFinish ? 'times' : 'book-dead'" />
          <span>{{ showFinish ? "取消" : "结束" }}</span>
        </button>
        <button
          type="button"
          class="hub-btn primary grow"
          @click="requestBeginNight"
        >
          <font-awesome-icon icon="cloud-moon" />
          <span>入夜</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import { formatPlayerLabel, isPlayerPoisoned } from "../../engine/rules";
import {
  checkMayorPeacefulDayWin,
  computeTbDayStatusBadges,
  evaluateSlayerShot,
  evaluateVirginNomination,
  findAvailableSlayerSeat,
  findAvailableVirginSeat,
  isAbilitySpentForSeat,
} from "../../engine/roles/tbDay";
import { AMNESIAC_GUESS_RATINGS } from "../../engine/roles/amnesiac";
import { hasGoblinClaimed } from "../../engine/roles/goblin";

export default {
  name: "DayPhasePanel",
  props: {
    undoTooltip: {
      type: String,
      default: "撤销上一步 (Ctrl+Z)",
    },
  },
  data() {
    return {
      showFinish: false,
      confirmPeacefulNight: false,
      winner: "",
      resultReason: "",
      virginRegisterSpy: false,
      slayerRegisterRecluse: false,
    };
  },
  computed: {
    ...mapState(["edition", "roles"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentSelection",
      "isActionComplete",
      "potentialEnd",
      "isActiveVortox",
      "dayExecutionEntries",
      "dayNominationEntries",
      "canExecuteAgain",
      "isExecutingDay",
      "isNominatingDay",
      "markedExecutionCandidate",
      "canUndo",
      "leviathanStatus",
    ]),
    selectedPlayersLabel() {
      if (!this.currentSelection.playerIndexes.length) return "尚未选择";
      return this.currentSelection.playerIndexes
        .map((index) => this.formatPlayerLabel(index))
        .join("、");
    },
    lastNightDeaths() {
      const indexes = this.storyteller.lastNightDeathIndexes || [];
      return indexes
        .filter((idx) => this.players[idx])
        .map((index) => ({
          index,
          label: this.formatPlayerLabel(index),
        }));
    },
    deadKlutz() {
      const index = this.players.findIndex((player, playerIndex) => {
        const key = player.storytellerId || player.id || String(playerIndex);
        return (
          player.role.id === "klutz" &&
          player.isDead &&
          !this.storyteller.roleStates[key]?.deathHandled
        );
      });
      return index < 0 ? null : { player: this.players[index], index };
    },
    availableVirgin() {
      if (this.storyteller.phase !== "day") return null;
      return findAvailableVirginSeat(
        this.players,
        this.roles,
        this.storyteller.roleStates,
      );
    },
    availableSlayer() {
      if (this.storyteller.phase !== "day") return null;
      return findAvailableSlayerSeat(
        this.players,
        this.roles,
        this.storyteller.roleStates,
      );
    },
    virginEvalPreview() {
      if (this.storyteller.manualStep?.kind !== "virgin") return null;
      const virginIdx = this.storyteller.manualStep.actorIndexes?.[0];
      const nominatorIdx = this.currentSelection.playerIndexes?.[0];
      if (virginIdx === undefined || nominatorIdx === undefined) return null;
      return evaluateVirginNomination({
        virgin: this.players[virginIdx],
        nominator: this.players[nominatorIdx],
        roles: this.roles,
        registerSpyAsTownsfolk: this.virginRegisterSpy,
      });
    },
    slayerEvalPreview() {
      if (this.storyteller.manualStep?.kind !== "slayer") return null;
      const slayerIdx = this.storyteller.manualStep.actorIndexes?.[0];
      const targetIdx = this.currentSelection.playerIndexes?.[0];
      if (slayerIdx === undefined || targetIdx === undefined) return null;
      return evaluateSlayerShot({
        slayer: this.players[slayerIdx],
        target: this.players[targetIdx],
        roles: this.roles,
        registerRecluseAsDemon: this.slayerRegisterRecluse,
      });
    },
    tbDayStatusBadges() {
      if (this.storyteller.phase !== "day") return [];
      return computeTbDayStatusBadges({
        players: this.players,
        roles: this.roles,
        hasExecutionToday: this.dayExecutionEntries.length > 0,
      });
    },
    allDayStatusBadges() {
      const badges = [...this.tbDayStatusBadges];
      if (this.storyteller.phase !== "day") return badges;
      if (this.leviathanStatus.inPlay) {
        const dayNum =
          this.storyteller.day || this.leviathanStatus.currentDay || 1;
        const goodExec = this.leviathanStatus.goodExecutions;
        badges.push({
          id: "leviathan-status",
          tone: goodExec >= 1 || dayNum >= 5 ? "danger" : "info",
          text: `利维坦：第 ${dayNum}/5 天 · 善良处决 ${goodExec}/1`,
        });
      }
      const cannibal = this.players.find(
        (p) => p.role?.id === "cannibal" && !p.isDead,
      );
      if (cannibal) {
        if (isPlayerPoisoned(cannibal, this.roles)) {
          badges.push({
            id: "cannibal-poisoned",
            tone: "warning",
            text: "食人族当前中毒（上次处决了邪恶玩家）",
          });
        } else if (cannibal.gainedRole?.name) {
          badges.push({
            id: "cannibal-gained",
            tone: "info",
            text: `食人族当前能力：${cannibal.gainedRole.name}`,
          });
        }
      }
      if (this.aliveGoblin?.claimed) {
        badges.push({
          id: "goblin-claimed",
          tone: "danger",
          text: "哥布林已公开宣称！今日处决将直接判邪恶胜",
        });
      }
      return badges;
    },
    aliveGoblin() {
      if (this.storyteller.phase !== "day") return null;
      const index = this.players.findIndex(
        (p) => p.role?.id === "goblin" && !p.isDead,
      );
      if (index < 0) return null;
      const player = this.players[index];
      return {
        index,
        player,
        claimed: hasGoblinClaimed(player, this.roles),
      };
    },
    availableFisherman() {
      if (this.storyteller.phase !== "day") return null;
      const index = this.players.findIndex(
        (player, idx) =>
          player.role?.id === "fisherman" &&
          !player.isDead &&
          !isAbilitySpentForSeat({
            player,
            playerIndex: idx,
            roleId: "fisherman",
            roles: this.roles,
            roleStates: this.storyteller.roleStates,
          }),
      );
      return index >= 0 ? { index, player: this.players[index] } : null;
    },
    availableArtist() {
      if (this.storyteller.phase !== "day") return null;
      const index = this.players.findIndex(
        (player, idx) =>
          player.role?.id === "artist" &&
          !player.isDead &&
          !isAbilitySpentForSeat({
            player,
            playerIndex: idx,
            roleId: "artist",
            roles: this.roles,
            roleStates: this.storyteller.roleStates,
          }),
      );
      return index >= 0 ? { index, player: this.players[index] } : null;
    },
    aliveAmnesiac() {
      if (this.storyteller.phase !== "day") return null;
      const index = this.players.findIndex(
        (p) => p.role?.id === "amnesiac" && !p.isDead,
      );
      if (index < 0) return null;
      return {
        index,
        player: this.players[index],
        label: formatPlayerLabel(this.players[index], index),
      };
    },
    amnesiacGuessRatings() {
      return AMNESIAC_GUESS_RATINGS;
    },
    isMayorPeacefulWinPending() {
      if (this.storyteller.phase !== "day") return false;
      return Boolean(
        checkMayorPeacefulDayWin({
          players: this.players,
          hasExecutionToday: this.dayExecutionEntries.length > 0,
          roles: this.roles,
        }),
      );
    },
    needsPeacefulNightConfirm() {
      return (
        !this.dayExecutionEntries.length &&
        (this.isActiveVortox ||
          this.isMayorPeacefulWinPending ||
          Boolean(this.markedExecutionCandidate))
      );
    },
    peacefulNightConfirmTitle() {
      if (this.isMayorPeacefulWinPending) {
        return "镇长在场且仅剩 3 人存活";
      }
      if (this.isActiveVortox && this.markedExecutionCandidate) {
        return "涡流在场且存在待处决标记";
      }
      if (this.isActiveVortox) {
        return "涡流在场且今日尚未处决";
      }
      return "存在未执行的待处决标记";
    },
    peacefulNightConfirmDesc() {
      if (this.isMayorPeacefulWinPending) {
        return "今日无人被处决且场上仅剩 3 名非旅行者存活，确认按平安日入夜将触发镇长能力判定善良阵营获胜！";
      }
      const markedLabel = this.markedExecutionCandidate
        ? this.formatPlayerLabel(this.markedExecutionCandidate.index)
        : "";
      if (this.isActiveVortox && markedLabel) {
        return `当前挂有待处决标记（${markedLabel}），按平安日直接入夜将立刻判定邪恶阵营获胜，确认继续吗？`;
      }
      if (this.isActiveVortox) {
        return "按平安日直接入夜将立刻判定邪恶阵营获胜，确认继续吗？";
      }
      return `当前挂有待处决标记（${markedLabel}）但尚未执行处决，确认按平安日入夜吗？`;
    },
  },
  methods: {
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    resetTransientState() {
      this.confirmPeacefulNight = false;
      this.showFinish = false;
    },
    resetLocalUiState() {
      this.showFinish = false;
      this.confirmPeacefulNight = false;
      this.winner = "";
      this.resultReason = "";
      this.virginRegisterSpy = false;
      this.slayerRegisterRecluse = false;
    },
    triggerKlutz() {
      if (!this.deadKlutz) return;
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.$store.commit("storyteller/triggerManualRole", {
        role: this.deadKlutz.player.role,
        playerIndex: this.deadKlutz.index,
      });
    },
    beginDayExecution() {
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.$store.dispatch("storyteller/beginDayExecution");
    },
    toggleNominationMode() {
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.$store.dispatch("storyteller/toggleNominationMode");
    },
    toggleMarkNomineeForExecution(playerIndex) {
      this.$store.dispatch(
        "storyteller/toggleMarkNomineeForExecution",
        playerIndex,
      );
    },
    removeDayNomination(entryId) {
      this.$store.dispatch("storyteller/removeDayNomination", entryId);
    },
    beginDayVirgin() {
      if (!this.availableVirgin) return;
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.virginRegisterSpy = false;
      this.$store.dispatch(
        "storyteller/beginDayVirgin",
        this.availableVirgin.index,
      );
    },
    confirmDayVirgin() {
      if (!this.isActionComplete) return;
      this.$store.dispatch("storyteller/confirmDayVirgin", {
        registerSpyAsTownsfolk: this.virginRegisterSpy,
      });
      this.virginRegisterSpy = false;
    },
    beginDaySlayer() {
      if (!this.availableSlayer) return;
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.slayerRegisterRecluse = false;
      this.$store.dispatch(
        "storyteller/beginDaySlayer",
        this.availableSlayer.index,
      );
    },
    confirmDaySlayer() {
      if (!this.isActionComplete) return;
      this.$store.dispatch("storyteller/confirmDaySlayer", {
        registerRecluseAsDemon: this.slayerRegisterRecluse,
      });
      this.slayerRegisterRecluse = false;
    },
    toggleGoblinClaim() {
      if (!this.aliveGoblin) return;
      this.$store.dispatch(
        "storyteller/toggleGoblinClaim",
        this.aliveGoblin.index,
      );
    },
    useFishermanAbility() {
      if (!this.availableFisherman) return;
      this.$store.dispatch(
        "storyteller/useFishermanAbility",
        this.availableFisherman.index,
      );
    },
    useArtistAbility() {
      if (!this.availableArtist) return;
      this.$store.dispatch(
        "storyteller/useArtistAbility",
        this.availableArtist.index,
      );
    },
    onAmnesiacNoteInput(value) {
      this.$store.dispatch("storyteller/updateAmnesiacNote", value);
    },
    recordAmnesiacGuess(ratingLabel) {
      if (!this.aliveAmnesiac) return;
      this.$store.dispatch("storyteller/recordAmnesiacGuess", {
        playerIndex: this.aliveAmnesiac.index,
        ratingLabel,
      });
    },
    cancelDayExecution() {
      this.$store.dispatch("storyteller/cancelDayExecution");
    },
    confirmDayExecution() {
      if (!this.isExecutingDay || !this.isActionComplete) return;
      this.$store.dispatch("storyteller/confirmDayExecution");
    },
    undoLastDayExecution() {
      this.confirmPeacefulNight = false;
      this.$store.dispatch("storyteller/undoLastDayExecution");
    },
    toggleFinishForm() {
      this.confirmPeacefulNight = false;
      this.showFinish = !this.showFinish;
    },
    cancelManualRole() {
      this.$store.commit("storyteller/finishManualRole");
    },
    completeManualRole() {
      if (!this.storyteller.manualStep || !this.isActionComplete) return;
      this.$store.commit("storyteller/addEvent", {
        type: "day",
        text: `${this.storyteller.manualStep.roleName}选择了${this.selectedPlayersLabel}`,
      });
      this.$store.dispatch("storyteller/completeManualRole");
    },
    requestBeginNight() {
      if (this.needsPeacefulNightConfirm) {
        this.showFinish = false;
        this.confirmPeacefulNight = true;
        return;
      }
      this.beginNight();
    },
    confirmBeginNight() {
      this.confirmPeacefulNight = false;
      this.beginNight();
    },
    beginNight() {
      this.confirmPeacefulNight = false;
      this.$store.dispatch("setNight", {
        isNight: true,
        deadPlayerIndexes: this.players
          .map((player, index) => (player.isDead ? index : -1))
          .filter((index) => index >= 0),
      });
    },
    finishGame() {
      if (!this.winner || !this.resultReason) return;
      this.$store.dispatch("storyteller/finishGame", {
        winner: this.winner,
        reason: this.resultReason,
      });
      this.showFinish = false;
    },
  },
  watch: {
    edition() {
      this.resetLocalUiState();
    },
    "storyteller.day"() {
      this.confirmPeacefulNight = false;
    },
    "dayExecutionEntries.length"(count) {
      if (count > 0) {
        this.confirmPeacefulNight = false;
      }
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.tb-day-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tb-day-badge {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid rgba(216, 178, 110, 0.32);
  background: rgba(24, 22, 32, 0.72);
  color: #f0dfb8;

  &.tone-good {
    border-color: rgba(112, 168, 255, 0.45);
    background: rgba(34, 62, 110, 0.48);
    color: #b7d3ff;
  }

  &.tone-warning {
    border-color: rgba(242, 181, 78, 0.45);
    background: rgba(112, 74, 18, 0.48);
    color: #ffd88a;
  }

  &.tone-evil,
  &.tone-danger {
    border-color: rgba(235, 95, 95, 0.45);
    background: rgba(115, 28, 32, 0.48);
    color: #ffb3b3;
  }
}

.tb-day-skills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tb-confirm-check {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #f7c777;
  font-size: 12px;
  cursor: pointer;
}

/* =========================================================
   DAY: Dawn Banner + Execution Zone + Peaceful Night Guard
   ========================================================= */
.dawn-banner {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 11px;
  border-radius: 10px;
  font-size: 72%;

  > svg {
    flex-shrink: 0;
    font-size: 95%;
  }

  &.peaceful {
    border: 1px solid rgba($gold, 0.34);
    background: rgba($gold, 0.12);
    color: $gold-bright;
  }

  &.deaths {
    border: 1px solid rgba(#ff7a7a, 0.45);
    background: rgba(#6e0e14, 0.34);
    color: #ffd5d5;
  }
}

.dawn-content {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.dawn-label {
  font-weight: 700;
}

.death-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.death-chip {
  padding: 1px 8px;
  border-radius: 99px;
  font-size: 88%;
  font-weight: 700;
  background: rgba(#a81212, 0.55);
  border: 1px solid rgba(#ff9494, 0.55);
  color: #fff;
  text-shadow: none;
}

.execution-select {
  .target-row {
    justify-content: center;
  }

  .target-empty {
    text-align: center;
  }

  .target-chips {
    justify-content: center;
  }
}

.execution-prompt {
  justify-content: space-between;
  flex-wrap: wrap;
}

.execution-prompt-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.execution-prompt-meta {
  font-size: 86%;
  font-weight: 600;
  color: $ink-muted;
}

.execution-action-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.execution-pill-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.execution-pill {
  min-height: 32px;
  padding: 4px 18px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.24);
  background: rgba(0, 0, 0, 0.28);
  color: $ink-muted;
  font-size: 62%;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    color 150ms ease,
    box-shadow 150ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.55);
    color: $ink;
  }

  &:active {
    background: rgba($gold, 0.12);
  }

  &.nomination-pill.is-active {
    border-color: rgba($gold-bright, 0.82);
    background: rgba($gold, 0.2);
    color: #fff4d2;
    box-shadow: 0 0 12px rgba($gold, 0.32);
  }
}

.nomination-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.28);
  background: rgba(10, 12, 20, 0.42);
}

.nomination-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.nomination-card-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 68%;
  font-weight: 700;
  color: #f5dfb0;
}

.nomination-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 148px;
  overflow-y: auto;
}

.nomination-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.04);

  &.is-latest {
    border-color: rgba($gold, 0.36);
    background: rgba($gold, 0.08);
  }

  &.is-marked {
    border-color: rgba(#ff8484, 0.5);
    background: rgba(#5a0f14, 0.28);
  }
}

.nomination-item-main {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 68%;
  font-weight: 600;
  color: $ink;
  line-height: 1.3;
}

.nomination-seq {
  font-size: 88%;
  color: $ink-muted;
  flex-shrink: 0;
}

.nomination-pair {
  word-break: break-word;
}

.nomination-arrow-glyph {
  color: #f5cf74;
  margin: 0 3px;
}

.nomination-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.nomination-tag {
  font-size: 58%;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;

  &.warn {
    background: rgba(#f59e0b, 0.2);
    border: 1px solid rgba(#fbbf24, 0.45);
    color: #fde68a;
  }

  &.danger {
    background: rgba(#dc2626, 0.25);
    border: 1px solid rgba(#f87171, 0.55);
    color: #fecaca;
  }
}

.nomination-item-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
}

.mini-action.is-active {
  border-color: rgba($gold-bright, 0.75);
  background: rgba($gold, 0.22);
  color: #fff4d2;
}

.nomination-mark-btn.is-active {
  border-color: rgba(#ff8484, 0.72);
  background: rgba(#8b1d24, 0.55);
  color: #ffe1e1;
}

.marked-exec-hint {
  font-size: 64%;
  line-height: 1.35;
  color: #ffe3ab;
  padding: 0 2px;
  text-align: center;

  strong {
    color: #fff6dc;
  }
}

.execution-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(#ff8484, 0.38);
  background: rgba(#5a0f14, 0.32);

  .death-chips {
    justify-content: center;
  }
}

.execution-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.execution-card-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 70%;
  font-weight: 700;
  color: #ffd5d5;
}

.execution-card-tools {
  display: inline-flex;
  align-items: center;
  gap: 5px;

  .mini-action {
    min-height: 24px;
    padding: 2px 8px;
    font-size: 58%;

    &.icon-only {
      width: 24px;
      height: 24px;
      padding: 0;
      justify-content: center;
    }
  }
}

.peaceful-confirm {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(#ff6e6e, 0.58);
  background: rgba(#7c0d0d, 0.44);
  color: #ffd5d5;
}

.peaceful-confirm-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 70%;
  font-weight: 700;
  color: #ffe4e4;
}

.peaceful-confirm-desc {
  margin: 0;
  font-size: 64%;
  line-height: 1.42;
  color: rgba(255, 224, 224, 0.9);
}

/* Inline Finish Form */
.finish-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.finish-row {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  gap: 6px;
}

input,
select {
  width: 100%;
  min-height: 34px;
  padding: 5px 9px;
  color: $ink;
  font-size: 68%;
  border: 1px solid rgba($gold, 0.34);
  border-radius: 8px;
  background: rgba(8, 6, 11, 0.82);

  &::placeholder {
    color: rgba(246, 239, 224, 0.44);
  }

  &:focus {
    outline: none;
    border-color: $gold-bright;
  }
}
</style>
