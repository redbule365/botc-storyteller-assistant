<template>
  <div class="phase-content night">
    <template v-if="isArbitraryDeathPanelActive">
      <div class="step-hero">
        <div class="role-medallion demon">
          <div class="system-sigil">
            <font-awesome-icon icon="skull" />
          </div>
        </div>
        <div class="step-identity">
          <div class="step-title-row">
            <h2 class="role-title">
              {{ copyText("arbitraryDeathsTitle") }}
            </h2>
            <span class="team-pill demon">死亡裁定</span>
          </div>
        </div>
      </div>

      <div
        v-if="arbitraryDeathRecommendationText"
        class="alert-pill danger compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ arbitraryDeathRecommendationText }}</span>
      </div>

      <div
        v-if="!arbitraryDeathWindowInfo.killedPlayers.length"
        class="interactive-zone"
      >
        <div class="inline-prompt arbitrary-prompt">
          <font-awesome-icon icon="skull" />
          <span>{{ copyText("arbitraryDeathsPanelPrompt") }}</span>
        </div>
        <div class="target-row has-action">
          <div class="target-row-main">
            <div
              v-if="arbitraryDeathWindowInfo.pendingIndexes.length"
              class="target-chips"
            >
              <span
                v-for="idx in arbitraryDeathWindowInfo.pendingIndexes"
                :key="idx"
                class="target-chip danger"
              >
                {{ formatPlayerLabel(idx) }}
              </span>
            </div>
            <span v-else class="target-empty">
              {{ copyText("selectTargetEmptyHint") }}
            </span>
          </div>
          <button
            v-if="arbitraryDeathWindowInfo.pendingIndexes.length"
            type="button"
            class="hub-btn secondary target-undo-btn"
            title="清空待判死名单"
            aria-label="清空待判死名单"
            @click="clearArbitraryDeathSelection"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>
      </div>

      <div
        v-if="arbitraryDeathWindowInfo.killedPlayers.length"
        class="arbitrary-killed-section"
      >
        <div class="arbitrary-killed-head">
          <span
            >本夜已判死（{{
              arbitraryDeathWindowInfo.killedPlayers.length
            }}人）</span
          >
          <button
            type="button"
            class="arbitrary-undo-btn"
            title="撤销本夜全部判死并重选"
            aria-label="撤销本夜全部判死并重选"
            @click="undoAllArbitraryDeaths"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>
        <div class="arbitrary-killed-list">
          <span
            v-for="item in arbitraryDeathWindowInfo.killedPlayers"
            :key="item.playerKey"
            class="arbitrary-killed-chip"
          >
            <span class="arbitrary-killed-name">
              {{ formatPlayerLabel(item.playerIndex) }}
            </span>
          </span>
        </div>
      </div>

      <div
        v-if="!arbitraryDeathWindowInfo.killedPlayers.length"
        class="hub-actions night-bar"
      >
        <div class="night-bar-right eviltwin-actions arbitrary-death-actions">
          <button
            v-if="!arbitraryDeathWindowInfo.pendingIndexes.length"
            type="button"
            class="hub-btn secondary grow"
            :disabled="arbitraryDeathWindowInfo.noDeathConfirmed"
            @click="confirmArbitraryNoDeath"
          >
            <font-awesome-icon icon="check" />
            <span>
              {{
                arbitraryDeathWindowInfo.noDeathConfirmed
                  ? "已标记平安夜"
                  : "平安夜"
              }}
            </span>
          </button>
          <button
            type="button"
            class="hub-btn danger grow"
            :disabled="!arbitraryDeathWindowInfo.pendingIndexes.length"
            @click="confirmArbitraryDeathPanel"
          >
            <font-awesome-icon icon="skull" />
            <span>
              {{
                arbitraryDeathWindowInfo.pendingIndexes.length
                  ? `确认判死（${arbitraryDeathWindowInfo.pendingIndexes.length}人）`
                  : "请先点选座位"
              }}
            </span>
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="currentStep">
      <div class="step-hero">
        <div class="role-medallion" :class="[currentStepMedallionTone]">
          <Token
            v-if="currentStepRole"
            :role="currentStepRole"
            :alignment="currentStepAlignment"
          />
          <div v-else class="system-sigil">
            <font-awesome-icon
              :icon="
                currentStep.team === 'demon'
                  ? 'skull'
                  : currentStep.roleId === 'teensyville-info'
                  ? 'book-open'
                  : 'user-friends'
              "
            />
          </div>
        </div>
        <div class="step-identity">
          <div class="step-title-row">
            <h2 class="role-title">{{ currentStep.roleName }}</h2>
            <span :class="['team-pill', currentStep.team]">
              {{ teamLabel(currentStep.team) }}
            </span>
            <span
              v-if="
                currentStep.healthStatus &&
                currentStep.healthStatus !== 'healthy'
              "
              class="step-health-badge"
              :class="[`is-${currentStep.healthStatus}`]"
              :title="healthStatusLabel(currentStep.healthStatus)"
              :aria-label="healthStatusLabel(currentStep.healthStatus)"
            >
              <template v-if="currentStep.healthStatus === 'both'">
                <span class="step-health-half is-tl">
                  <font-awesome-icon icon="flask" />
                </span>
                <span class="step-health-half is-br">
                  <font-awesome-icon icon="beer" />
                </span>
                <span class="step-health-seam" aria-hidden="true"></span>
              </template>
              <font-awesome-icon
                v-else
                :icon="
                  currentStep.healthStatus === 'poisoned' ? 'flask' : 'beer'
                "
              />
            </span>
          </div>
          <div v-if="actorSeatSummary" class="actor-seat">
            {{ actorSeatSummary }}
          </div>
        </div>
      </div>

      <!-- Concise Status Badges -->
      <div
        v-if="currentStep.informationPolicy === 'false'"
        class="alert-pill danger compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("vortoxAlert") }}</span>
      </div>
      <div
        v-else-if="
          currentStep.informationPolicy === 'arbitrary' &&
          currentStep.sourceRoleId !== 'drunk'
        "
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("drunkPoisonAlert") }}</span>
      </div>
      <div
        v-else-if="currentStep.abilityActive === false"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("inactiveAbilityAlert") }}</span>
      </div>

      <!-- Role Night Reminder (kept as user-configured in locales / overrides.json) -->
      <p v-if="currentStep.reminder" class="step-reminder">
        {{ currentStep.reminder }}
      </p>

      <!-- TB Information Intelligence & Interference Helper -->
      <div
        v-if="
          tbInfoHelper &&
          (tbInfoHelper.headline ||
            tbInfoHelper.detail ||
            (tbInfoHelper.interferences && tbInfoHelper.interferences.length))
        "
        class="tb-info-helper"
      >
        <div v-if="tbInfoHelper.headline" class="tb-info-headline">
          {{ tbInfoHelper.headline }}
        </div>
        <div v-if="tbInfoHelper.detail" class="tb-info-detail">
          {{ tbInfoHelper.detail }}
        </div>
        <div
          v-for="(warn, wIdx) in tbInfoHelper.interferences"
          :key="wIdx"
          class="tb-info-warning"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <span>{{ warn }}</span>
        </div>
      </div>

      <!-- Teensyville (NGJ & LUF) Night Helper -->
      <div v-if="teensyNightHelper" class="tb-info-helper">
        <div class="tb-info-headline">
          {{ teensyNightHelper.headline }}
        </div>
        <div v-if="teensyNightHelper.detail" class="tb-info-detail">
          {{ teensyNightHelper.detail }}
        </div>
        <div
          v-for="(warn, wIdx) in teensyNightHelper.warnings || []"
          :key="'tw-' + wIdx"
          class="tb-info-warning"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <span>{{ warn }}</span>
        </div>
        <div
          v-if="teensyNightHelper.kind === 'amnesiac'"
          class="teensy-inline-box"
        >
          <input
            :value="storyteller.amnesiacNote"
            type="text"
            class="teensy-note-input"
            placeholder="记录失忆者自定义能力（仅说书人可见）…"
            @input="onAmnesiacNoteInput($event.target.value)"
          />
        </div>
        <div
          v-if="teensyNightHelper.kind === 'widow'"
          class="teensy-inline-box"
        >
          <div class="teensy-sub-label">
            指定知情善良玩家（通知其寡妇在场）：
          </div>
          <div class="teensy-chip-row">
            <button
              v-for="cand in teensyNightHelper.goodCandidates"
              :key="cand.playerIndex"
              type="button"
              class="teensy-chip-btn"
              :class="{
                active: teensyNightHelper.knowsIndex === cand.playerIndex,
              }"
              @click="setWidowKnowsPlayer(cand.playerIndex)"
            >
              {{ cand.label }}
            </button>
          </div>
        </div>
      </div>

      <!-- Interactive Target / Ability Controls -->
      <div v-if="showInteractiveCard" class="interactive-zone">
        <template v-if="currentStep.roleId === 'philosopher'">
          <div class="inline-prompt">
            {{ copyText("philosopherPrompt") }}
          </div>
          <div class="hub-actions compact">
            <button
              type="button"
              class="hub-btn grow"
              :class="isAbilitySkipSelected ? 'primary' : 'secondary'"
              :aria-pressed="isAbilitySkipSelected"
              @click="$emit('select-philosopher-skip')"
            >
              <font-awesome-icon
                v-if="isAbilitySkipSelected"
                icon="check"
              />
              <span>本夜不用</span>
            </button>
            <button
              type="button"
              class="hub-btn grow"
              :class="selectedActionCharacterName ? 'primary' : 'secondary'"
              :aria-pressed="Boolean(selectedActionCharacterName)"
              @click="$emit('open-philosopher-choice')"
            >
              <font-awesome-icon icon="theater-masks" />
              <span>
                {{
                  selectedActionCharacterName
                    ? `角色：${selectedActionCharacterName}`
                    : "选择善良角色"
                }}
              </span>
            </button>
          </div>
        </template>

        <template v-else>
          <template v-if="hasUseConfirmation">
            <div class="inline-prompt">
              {{ confirmPromptText }}
            </div>
            <div class="hub-actions compact">
              <button
                type="button"
                class="hub-btn grow"
                :class="isAbilitySkipSelected ? 'primary' : 'secondary'"
                :aria-pressed="isAbilitySkipSelected"
                @click="$emit('select-current-ability-skip')"
              >
                <font-awesome-icon
                  v-if="isAbilitySkipSelected"
                  icon="check"
                />
                <span>{{ confirmSkipLabel }}</span>
              </button>
              <button
                type="button"
                class="hub-btn grow"
                :class="isAbilityUseConfirmed ? 'primary' : 'secondary'"
                :aria-pressed="isAbilityUseConfirmed"
                @click="$emit('confirm-current-ability-use')"
              >
                <font-awesome-icon :icon="confirmUseIcon" />
                <span>{{ confirmUseLabel }}</span>
              </button>
            </div>
          </template>

          <template v-if="!requiresUseConfirmation">
            <div v-if="isSageStep" class="sage-helper-bar">
              <div v-if="sageKillerSummary" class="sage-killer-row">
                <span class="sage-killer-label">
                  <font-awesome-icon icon="skull" />
                  杀手恶魔
                </span>
                <strong class="sage-killer-name">
                  {{ sageKillerSummary }}
                </strong>
              </div>
              <div class="sage-guide-text">{{ sageGuidanceText }}</div>
            </div>
            <div
              v-if="currentStep.action.allowZeroOutsiders"
              class="tb-zero-outsiders-row"
            >
              <button
                type="button"
                class="hub-btn full"
                :class="
                  currentSelection.librarianZeroOutsiders
                    ? 'primary'
                    : 'secondary'
                "
                @click="toggleLibrarianZeroOutsiders"
              >
                <font-awesome-icon
                  :icon="
                    currentSelection.librarianZeroOutsiders
                      ? 'check-square'
                      : 'square'
                  "
                />
                <span>无外来者在场（展示 0）</span>
              </button>
            </div>

            <div
              v-if="
                currentStep.action.players &&
                !currentSelection.librarianZeroOutsiders
              "
              class="target-row"
            >
              <div class="target-row-main">
                <span
                  class="target-counter"
                  :class="{
                    ready:
                      displayedTargetIndexes.length === requiredTargetCount,
                  }"
                >
                  <font-awesome-icon icon="hand-point-right" />
                  目标 {{ displayedTargetIndexes.length }}/{{
                    requiredTargetCount
                  }}
                </span>
                <div v-if="displayedTargetIndexes.length" class="target-chips">
                  <span
                    v-for="idx in displayedTargetIndexes"
                    :key="idx"
                    class="target-chip"
                    :class="{
                      danger: isSageStep && isSageDemonChip(idx),
                    }"
                  >
                    <font-awesome-icon
                      v-if="isSageStep"
                      :icon="
                        isSageLockedChip(idx)
                          ? 'lock'
                          : isSageDemonChip(idx)
                          ? 'skull'
                          : 'user'
                      "
                      class="target-chip-icon"
                    />
                    {{ formatPlayerLabel(idx) }}
                    <span v-if="isSageStep" class="target-chip-role">
                      {{ isSageDemonChip(idx) ? "恶魔" : "干扰" }}
                    </span>
                  </span>
                </div>
                <span v-else class="target-empty">点选玩家座位</span>
              </div>
            </div>

            <div
              v-if="vigormortisPoisonStepActive"
              class="vigormortis-poison-step"
            >
              <div class="target-row">
                <div class="target-row-main">
                  <span
                    class="target-counter"
                    :class="{
                      ready: vigormortisPoisonTargetIndex !== undefined,
                    }"
                  >
                    <font-awesome-icon icon="flask" />
                    中毒
                    {{ vigormortisPoisonTargetIndex !== undefined ? 1 : 0 }}/1
                  </span>
                  <div
                    v-if="vigormortisPoisonTargetIndex !== undefined"
                    class="target-chips"
                  >
                    <span class="target-chip poison">
                      {{ formatPlayerLabel(vigormortisPoisonTargetIndex) }}
                    </span>
                  </div>
                  <span v-else class="target-empty">
                    请选择一名邻近镇民中毒
                  </span>
                </div>
              </div>
            </div>

            <!-- Imp Special Branches: Protection / Starpass / Mayor Bounce -->
            <div v-if="impSpecialState" class="tb-imp-branch">
              <div
                v-if="impSpecialState.kind === 'protected'"
                class="alert-pill warning compact"
              >
                <font-awesome-icon icon="shield-alt" />
                <span>{{ impSpecialState.message }}</span>
              </div>

              <template v-else-if="impSpecialState.kind === 'starpass'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="skull" />
                  <span>自杀传位 · 选择接班爪牙</span>
                </div>
                <div
                  v-if="impSpecialState.candidates.length"
                  class="tb-choice-chips"
                >
                  <button
                    v-for="idx in impSpecialState.candidates"
                    :key="idx"
                    type="button"
                    class="tb-choice-chip"
                    :class="{
                      active: currentSelection.impSecondaryIndex === idx,
                    }"
                    @click="setImpSecondaryIndex(idx)"
                  >
                    {{ formatPlayerLabel(idx) }}（{{
                      players[idx] && players[idx].role
                        ? players[idx].role.name
                        : ""
                    }}）
                  </button>
                </div>
                <div v-else class="alert-pill warning compact">
                  <span>场上无存活爪牙可传位，原小恶魔将直接死亡</span>
                </div>
              </template>

              <template v-else-if="impSpecialState.kind === 'mayor'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="shield-alt" />
                  <span>目标为健康镇长 · 选择裁定</span>
                </div>
                <div class="hub-actions compact">
                  <button
                    type="button"
                    class="hub-btn grow"
                    :class="
                      (currentSelection.impDecision || 'bounce') === 'bounce'
                        ? 'primary'
                        : 'secondary'
                    "
                    @click="setImpDecision('bounce')"
                  >
                    <span>弹刀改杀</span>
                  </button>
                  <button
                    type="button"
                    class="hub-btn grow"
                    :class="
                      currentSelection.impDecision === 'killMayor'
                        ? 'danger'
                        : 'secondary'
                    "
                    @click="setImpDecision('killMayor')"
                  >
                    <span>镇长死亡</span>
                  </button>
                  <button
                    type="button"
                    class="hub-btn grow"
                    :class="
                      currentSelection.impDecision === 'noDeath'
                        ? 'safe'
                        : 'secondary'
                    "
                    @click="setImpDecision('noDeath')"
                  >
                    <span>无人死亡</span>
                  </button>
                </div>
                <div
                  v-if="
                    (currentSelection.impDecision || 'bounce') === 'bounce'
                  "
                  class="tb-choice-chips"
                >
                  <button
                    v-for="idx in impSpecialState.bounceCandidates"
                    :key="idx"
                    type="button"
                    class="tb-choice-chip"
                    :class="{
                      active: currentSelection.impSecondaryIndex === idx,
                    }"
                    @click="setImpSecondaryIndex(idx)"
                  >
                    {{ formatPlayerLabel(idx) }}
                  </button>
                </div>
              </template>
            </div>

            <div
              v-if="isCurrentArbitraryDemonKillStep"
              class="arbitrary-demon-decision"
            >
              <div class="inline-prompt arbitrary-prompt">
                <font-awesome-icon icon="skull" />
                <span>生死无常裁定</span>
              </div>
              <div class="hub-actions compact">
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    currentDemonKillDecision === 'block' ? 'safe' : 'secondary'
                  "
                  :aria-pressed="currentDemonKillDecision === 'block'"
                  @click="setDemonKillDecision('block')"
                >
                  <font-awesome-icon
                    v-if="currentDemonKillDecision === 'block'"
                    icon="check"
                  />
                  <span>阻止死亡</span>
                </button>
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    currentDemonKillDecision === 'allow'
                      ? 'danger'
                      : 'secondary'
                  "
                  :aria-pressed="currentDemonKillDecision === 'allow'"
                  @click="setDemonKillDecision('allow')"
                >
                  <font-awesome-icon
                    v-if="currentDemonKillDecision === 'allow'"
                    icon="skull"
                  />
                  <span>放行击杀</span>
                </button>
              </div>
            </div>

            <div
              v-if="
                currentStep.action.characterSlots &&
                currentStep.action.characterSlots.length
              "
              class="char-pick-slots"
            >
              <button
                v-for="slot in currentStep.action.characterSlots"
                :key="slot.key"
                type="button"
                class="hub-btn secondary grow char-slot-btn"
                :class="[
                  `slot-${slot.key}`,
                  {
                    'is-selected': Boolean(selectedSlotCharacterName(slot.key)),
                  },
                ]"
                @click="$emit('open-character-slot-choice', slot)"
              >
                <font-awesome-icon icon="theater-masks" />
                <span>
                  {{
                    selectedSlotCharacterName(slot.key) || `选择${slot.label}`
                  }}
                </span>
              </button>
            </div>

            <div
              v-else-if="
                currentStep.action.characters &&
                !currentSelection.librarianZeroOutsiders
              "
              class="char-pick-row"
            >
              <button
                type="button"
                class="hub-btn secondary full"
                @click="$emit('open-character-choice')"
              >
                <font-awesome-icon icon="theater-masks" />
                <span>
                  {{
                    selectedActionCharacterName
                      ? `角色：${selectedActionCharacterName}`
                      : "选择目标角色"
                  }}
                </span>
              </button>
            </div>
          </template>
        </template>
      </div>

      <!-- Night Step Actions (with integrated Cue Card button) -->
      <div class="hub-actions night-bar">
        <button
          v-if="stepCueSummary"
          type="button"
          class="hub-btn cue icon-compact"
          :title="`防窥全屏亮牌：${stepCueSummary.tooltip}`"
          aria-label="防窥全屏亮牌"
          @click="$emit('launch-step-cue')"
        >
          <font-awesome-icon icon="clone" />
        </button>
        <div class="night-bar-right">
          <button
            type="button"
            class="hub-btn secondary icon-compact"
            :title="undoTooltip"
            aria-label="撤销上一步"
            @click="$emit('previous')"
            :disabled="!canUndo"
          >
            <font-awesome-icon icon="undo" />
          </button>
          <button
            type="button"
            class="hub-btn secondary icon-compact"
            title="跳过当前步骤"
            aria-label="跳过当前步骤"
            @click="$emit('skip-current')"
          >
            <font-awesome-icon icon="forward" />
          </button>
          <button
            type="button"
            class="hub-btn primary icon-compact"
            title="完成当前步骤"
            aria-label="完成当前步骤"
            :disabled="!canCompleteCurrent"
            @click="$emit('complete-current')"
          >
            <font-awesome-icon icon="check" />
          </button>
        </div>
      </div>
    </template>

    <!-- Night Complete -->
    <template v-else>
      <div class="night-complete">
        <span class="complete-crest">
          <font-awesome-icon icon="sun" />
        </span>
        <h2>{{ copyText("nightCompleteTitle") }}</h2>
        <p>{{ copyText("nightCompleteDesc") }}</p>
      </div>
      <div class="hub-actions">
        <button
          type="button"
          class="hub-btn secondary"
          :title="undoTooltip"
          @click="$emit('previous')"
          :disabled="!canUndo"
        >
          <font-awesome-icon icon="undo" />
          <span>返回检查</span>
        </button>
        <button
          type="button"
          class="hub-btn primary grow"
          @click="$emit('begin-day')"
        >
          <font-awesome-icon icon="sun" />
          <span>进入黎明</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import Token from "@/components/Token";
import { formatPlayerLabel, getPlayerAlignment } from "../../engine/rules";
import { computeTbInfoHelper } from "../../engine/roles/tbInfo";
import {
  getImpMayorBounceCandidates,
  getImpStarpassCandidates,
  getImpTargetProtectionReason,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../../engine/roles/imp";
import { calculateChambermaidInfo } from "../../engine/roles/chambermaid";
import {
  BALLOONIST_TEAM_LABELS,
  getBalloonistCandidates,
} from "../../engine/roles/balloonist";
import { evaluateLunaticNight } from "../../engine/roles/lunatic";
import {
  getWidowGoodCandidates,
  getWidowKnowsPlayerIndex,
} from "../../engine/roles/widow";
import { resolveUiCopy } from "../../copy/storage";

const teamLabels = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
  traveler: "旅行者",
  fabled: "传奇",
};

const healthStatusLabels = {
  poisoned: "中毒",
  drunk: "醉酒",
  both: "中毒 + 醉酒",
};

export default {
  name: "NightPhasePanel",
  components: {
    Token,
  },
  props: {
    currentStepMedallionTone: {
      type: String,
      default: "system",
    },
    stepCueSummary: {
      type: Object,
      default: null,
    },
    undoTooltip: {
      type: String,
      default: "",
    },
    isAbilitySkipSelected: {
      type: Boolean,
      default: false,
    },
    canCompleteCurrent: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapState(["edition", "roles"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "currentSelection",
      "isCurrentArbitraryDemonKillStep",
      "vigormortisPoisonStepActive",
      "isArbitraryDeathPanelActive",
      "arbitraryDeathWindowInfo",
      "canUndo",
      "wokeTonightPlayerIndexes",
      "leviathanStatus",
    ]),
    currentStepRole() {
      if (!this.currentStep || !this.currentStep.roleId) return null;
      return this.roles.get(this.currentStep.roleId) || null;
    },
    currentStepAlignment() {
      if (!this.currentStep) return "";
      const sourceIndex = this.currentStep.sourcePlayerIndex;
      const indexes =
        Number.isInteger(sourceIndex) &&
        sourceIndex >= 0 &&
        this.players[sourceIndex]
          ? [sourceIndex]
          : this.currentStep.actorIndexes &&
            this.currentStep.actorIndexes.length
          ? this.currentStep.actorIndexes
          : this.currentStep.playerIndexes || [];
      const alignments = [
        ...new Set(
          indexes
            .map((index) => this.players[index])
            .filter(Boolean)
            .map((player) => getPlayerAlignment(player))
            .filter(
              (alignment) => alignment === "good" || alignment === "evil",
            ),
        ),
      ];
      return alignments.length === 1 ? alignments[0] : "";
    },
    actorSeatSummary() {
      if (!this.currentStep) return "";
      const indexes =
        this.currentStep.actorIndexes && this.currentStep.actorIndexes.length
          ? this.currentStep.actorIndexes
          : this.currentStep.playerIndexes || [];
      if (!indexes.length) return "";
      const summary = indexes
        .filter((index) => this.players[index])
        .map((index) => this.formatPlayerLabel(index))
        .join("、");
      if (!summary) return "";
      if (this.currentStep.roleId === "barber") {
        return `唤醒恶魔：${summary}`;
      }
      return summary;
    },
    hasUseConfirmation() {
      return Boolean(this.currentStep?.action?.confirmBeforeUse);
    },
    isAbilityUseConfirmed() {
      return Boolean(
        this.hasUseConfirmation && this.currentSelection.abilityConfirmed,
      );
    },
    requiresUseConfirmation() {
      return Boolean(
        this.hasUseConfirmation && !this.currentSelection.abilityConfirmed,
      );
    },
    isSageStep() {
      return this.currentStep?.action?.selectionMode === "sage";
    },
    sageKillerIndex() {
      if (!this.isSageStep) return -1;
      const idx = this.currentStep.killerIndex;
      return typeof idx === "number" && idx >= 0 && this.players[idx]
        ? idx
        : -1;
    },
    sageKillerSummary() {
      if (this.sageKillerIndex < 0) return "";
      const killer = this.players[this.sageKillerIndex];
      const roleName = killer?.role?.name || "";
      return `${this.formatPlayerLabel(this.sageKillerIndex)}${
        roleName ? `（${roleName}）` : ""
      }`;
    },
    sageGuidanceText() {
      if (!this.isSageStep) return "";
      if (this.currentStep.informationPolicy === "false") {
        return "涡流在场：请选择 2 名非恶魔玩家";
      }
      if (this.currentStep.informationPolicy === "arbitrary") {
        return "醉酒/中毒：可任意选择 2 名玩家";
      }
      if (this.sageKillerIndex >= 0) {
        return this.displayedTargetIndexes.length >= 2
          ? "已选定恶魔与干扰项，可亮牌或点其他座位替换干扰项"
          : "已锁定恶魔，请再点选 1 名干扰项";
      }
      return "请点选 2 名玩家展示给贤者";
    },
    currentDemonKillDecision() {
      return this.currentSelection.demonKillDecision === "allow"
        ? "allow"
        : "block";
    },
    requiredTargetCount() {
      const action = this.currentStep?.action;
      if (!action || !action.players) return 0;
      if (action.selectionMode === "vigormortis") {
        return 1;
      }
      return action.players;
    },
    displayedTargetIndexes() {
      const selected = this.currentSelection.playerIndexes || [];
      if (this.currentStep?.action?.selectionMode === "vigormortis") {
        return selected.slice(0, 1);
      }
      return selected;
    },
    vigormortisPoisonTargetIndex() {
      if (!this.vigormortisPoisonStepActive) return undefined;
      return this.currentSelection.playerIndexes?.[1];
    },
    arbitraryDeathRecommendationText() {
      const info = this.arbitraryDeathWindowInfo;
      if (!info.active) return "";
      const scenarioKeyMap = {
        demonChanged: "arbitraryDeathsRecDemonChanged",
        evilDemonCreated: "arbitraryDeathsRecEvilDemon",
        goodDemonCreated: "arbitraryDeathsRecGoodDemon",
      };
      const copyKey = scenarioKeyMap[info.scenario];
      if (copyKey) return this.copyText(copyKey);
      return info.recommendation || "";
    },
    confirmPromptText() {
      const promptKey =
        this.currentStep?.action?.confirmPromptKey || "oncePerGamePrompt";
      return this.copyText(promptKey);
    },
    confirmSkipLabel() {
      return this.currentStep?.action?.confirmSkipLabel || "本夜不用";
    },
    confirmUseLabel() {
      return this.currentStep?.action?.confirmUseLabel || "确认发动";
    },
    confirmUseIcon() {
      return this.currentStep?.action?.confirmUseIcon || "check";
    },
    showInteractiveCard() {
      if (!this.currentStep) return false;
      return Boolean(
        this.currentStep.roleId === "philosopher" ||
          this.requiresUseConfirmation ||
          (this.currentStep.action &&
            (this.currentStep.action.players ||
              this.currentStep.action.characters)),
      );
    },
    tbInfoHelper() {
      if (!this.currentStep) return null;
      return computeTbInfoHelper({
        step: this.currentStep,
        players: this.players,
        roles: this.roles,
        selection: this.currentSelection,
      });
    },
    teensyNightHelper() {
      const step = this.currentStep;
      if (!step) return null;
      if (step.roleId === "chambermaid") {
        const info = calculateChambermaidInfo({
          players: this.players,
          targetIndexes: this.currentSelection.playerIndexes || [],
          wokePlayerIndexes: this.wokeTonightPlayerIndexes || [],
          roles: this.roles,
        });
        if (!info.targets.length) {
          return {
            kind: "chambermaid",
            headline: "侍女：请点选除自己外的两名存活玩家",
            detail: `今晚目前已因自身能力唤醒 ${
              (this.wokeTonightPlayerIndexes || []).length
            } 人`,
            warnings: [],
          };
        }
        return {
          kind: "chambermaid",
          headline: `参考唤醒人数：${info.count} 人`,
          detail: info.targets
            .map(
              (t) =>
                `${t.label}（${t.roleName}：${t.woke ? "已唤醒" : "未唤醒"}）`,
            )
            .join(" · "),
          warnings: info.notes,
        };
      }
      if (step.roleId === "balloonist") {
        const info = getBalloonistCandidates({
          players: this.players,
          roles: this.roles,
        });
        const seenText = info.seenTeams.length
          ? info.seenTeams.map((t) => BALLOONIST_TEAM_LABELS[t] || t).join("、")
          : "无";
        const unseenText = info.unseenTeams.length
          ? info.unseenTeams
              .map((t) => BALLOONIST_TEAM_LABELS[t] || t)
              .join("、")
          : "已全部得知";
        return {
          kind: "balloonist",
          headline: info.exhausted
            ? "气球驾驶员：场上所有角色类型已全部得知"
            : `尚未得知的类型：${unseenText}`,
          detail: `已得知：${seenText}`,
          warnings: [],
        };
      }
      if (step.roleId === "amnesiac") {
        return {
          kind: "amnesiac",
          headline: "失忆者：按自定义能力决定是否唤醒与给出信息",
          detail: this.storyteller.amnesiacNote
            ? `当前能力：${this.storyteller.amnesiacNote}`
            : "可在下方记录本局设定的失忆者能力",
          warnings: [],
        };
      }
      if (step.roleId === "lunatic") {
        const nonTravelers = this.players.filter(
          (p) => p.role?.team !== "traveler",
        ).length;
        const evalInfo = evaluateLunaticNight({
          players: this.players,
          night: this.storyteller.night || 1,
          nonTravelers,
          edition: this.edition,
        });
        return {
          kind: "lunatic",
          headline: evalInfo.isTeensyville
            ? "疯子（汀西维尔/6人及以下）：无需展示假爪牙与伪装"
            : "疯子（7人+局）：向疯子展示假爪牙与3个善良伪装",
          detail: evalInfo.demonLabel
            ? `请唤醒真恶魔（${evalInfo.demonLabel}），告知其疯子是 ${evalInfo.lunaticLabel}`
            : `疯子座位：${evalInfo.lunaticLabel}`,
          warnings: evalInfo.isLeviathanGame
            ? [
                "本局恶魔为利维坦（夜晚不杀人），他夜无需再唤醒疯子选择击杀目标。",
              ]
            : [],
        };
      }
      if (step.roleId === "widow") {
        const knowsIndex = getWidowKnowsPlayerIndex(this.players, this.roles);
        const goodCandidates = getWidowGoodCandidates(this.players).map(
          ({ player, playerIndex }) => ({
            playerIndex,
            label: formatPlayerLabel(player, playerIndex),
          }),
        );
        return {
          kind: "widow",
          headline: "寡妇：展示魔典并点选一名玩家永久中毒",
          detail:
            knowsIndex >= 0
              ? `已指定知情善良玩家：${formatPlayerLabel(
                  this.players[knowsIndex],
                  knowsIndex,
                )}`
              : "随后从下方选定一名善良玩家，告知其寡妇在场",
          warnings: [],
          knowsIndex,
          goodCandidates,
        };
      }
      if (step.roleId === "leviathan") {
        const nextDay = Math.min(Math.max(1, this.storyteller.night || 1), 5);
        return {
          kind: "leviathan",
          headline: `利维坦：第 ${nextDay} / 5 天（已处决善良 ${this.leviathanStatus.goodExecutions} / 1）`,
          detail: `完成本步将自动更新“第${nextDay}天”标记；天亮时向所有玩家宣布：“利维坦在场，今天是第 ${nextDay} 天。”`,
          warnings:
            nextDay >= 5
              ? ["第 5 天结束时若利维坦仍存活，邪恶阵营将直接获胜！"]
              : [],
        };
      }
      return null;
    },
    impSpecialState() {
      if (
        !this.currentStep ||
        this.currentStep.action?.selectionMode !== "imp" ||
        !this.currentStep.abilityActive
      ) {
        return null;
      }
      const targetIndex = this.currentSelection.playerIndexes?.[0];
      if (targetIndex === undefined || !this.players[targetIndex]) return null;
      const target = this.players[targetIndex];
      if (isImpSelfTarget(this.currentStep, targetIndex)) {
        const sourceIndex =
          this.currentStep.sourcePlayerIndex ??
          this.currentStep.actorIndexes?.[0];
        return {
          kind: "starpass",
          candidates: getImpStarpassCandidates(
            this.players,
            sourceIndex,
            this.roles,
          ),
        };
      }
      const protection = getImpTargetProtectionReason(target, this.roles);
      if (protection === "monk") {
        return {
          kind: "protected",
          message: "目标正受僧侣保护，小恶魔攻击不会使其死亡",
        };
      }
      if (protection === "soldier") {
        return {
          kind: "protected",
          message: "目标为健康士兵，免疫恶魔杀害",
        };
      }
      if (isImpTargetActiveMayor(target, this.roles)) {
        return {
          kind: "mayor",
          bounceCandidates: getImpMayorBounceCandidates(
            this.players,
            targetIndex,
          ),
        };
      }
      return null;
    },
    selectedActionCharacterName() {
      const role = this.roles.get(this.currentSelection.characterId);
      return role ? role.name : "";
    },
  },
  methods: {
    copyText(key) {
      return resolveUiCopy(this.storyteller.copyOverrides, key);
    },
    teamLabel(team) {
      return teamLabels[team] || "系统";
    },
    healthStatusLabel(status) {
      return healthStatusLabels[status] || "";
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    isSageDemonChip(index) {
      if (!this.isSageStep) return false;
      return (
        index === this.sageKillerIndex ||
        this.players[index]?.role?.team === "demon"
      );
    },
    isSageLockedChip(index) {
      return (
        this.isSageStep &&
        this.currentStep?.informationPolicy === "true" &&
        index === this.sageKillerIndex
      );
    },
    toggleLibrarianZeroOutsiders() {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionLibrarianZeroOutsiders", {
        stepId: this.currentStep.id,
        enabled: !this.currentSelection.librarianZeroOutsiders,
      });
    },
    setImpDecision(decision) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionImpDecision", {
        stepId: this.currentStep.id,
        decision,
      });
    },
    setImpSecondaryIndex(playerIndex) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionImpSecondaryIndex", {
        stepId: this.currentStep.id,
        playerIndex,
      });
    },
    selectedSlotCharacterName(slotKey) {
      const roleId = this.currentSelection.characterSlots?.[slotKey];
      const role = roleId ? this.roles.get(roleId) : null;
      return role ? role.name : "";
    },
    setDemonKillDecision(decision) {
      if (!this.currentStep || !this.isCurrentArbitraryDemonKillStep) return;
      this.$store.commit("storyteller/setSelectionDemonKillDecision", {
        stepId: this.currentStep.id,
        decision,
      });
    },
    clearArbitraryDeathSelection() {
      this.$store.dispatch("storyteller/clearArbitraryDeathSelection");
    },
    confirmArbitraryDeathPanel() {
      this.$store.dispatch("storyteller/confirmArbitraryDeathPanel");
    },
    confirmArbitraryNoDeath() {
      this.$store.dispatch("storyteller/confirmArbitraryNoDeath");
    },
    undoAllArbitraryDeaths() {
      this.$store.dispatch("storyteller/undoAllArbitraryDeaths");
    },
    setWidowKnowsPlayer(playerIndex) {
      this.$store.dispatch("storyteller/setWidowKnowsPlayer", playerIndex);
    },
    onAmnesiacNoteInput(value) {
      this.$store.dispatch("storyteller/updateAmnesiacNote", value);
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

/* =========================================================
   NIGHT: Hero + Badges + Reminder + Target Picker
   ========================================================= */
.step-health-badge {
  position: relative;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
  font-size: 11px;
  line-height: 1;

  &.is-poisoned {
    color: #ff9c9c;
    border: 1px solid rgba(206, 1, 0, 0.8);
    background: rgba(140, 12, 16, 0.44);
    box-shadow: 0 0 8px rgba(206, 1, 0, 0.28);
  }

  &.is-drunk {
    color: #fde68a;
    border: 1px solid rgba(245, 158, 11, 0.78);
    background: rgba(146, 64, 14, 0.42);
    box-shadow: 0 0 8px rgba(245, 158, 11, 0.24);
  }

  &.is-both {
    border: 1px solid rgba(235, 140, 80, 0.82);
    background: rgba(110, 32, 14, 0.55);
    box-shadow: 0 0 8px rgba(220, 80, 30, 0.3);

    .step-health-half {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;

      &.is-tl {
        clip-path: polygon(0 0, 100% 0, 0 100%);
        background: rgba(150, 14, 18, 0.82);
        color: #ff9c9c;
      }

      &.is-br {
        clip-path: polygon(100% 0, 100% 100%, 0 100%);
        background: rgba(162, 74, 10, 0.84);
        color: #fde68a;
      }
    }

    .step-health-seam {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(
        135deg,
        transparent 0%,
        transparent 48.2%,
        rgba(255, 244, 214, 0.34) 48.2%,
        rgba(255, 244, 214, 0.34) 51.8%,
        transparent 51.8%,
        transparent 100%
      );
    }
  }
}

.tb-imp-branch {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}

.tb-choice-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tb-choice-chip {
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid rgba(216, 178, 110, 0.35);
  background: rgba(26, 22, 34, 0.72);
  color: #f1e6d2;
  font-size: 11.5px;
  cursor: pointer;

  &.active {
    border-color: #e4b566;
    background: rgba(216, 162, 74, 0.28);
    color: #fff6e0;
    font-weight: 600;
  }
}

.char-pick-slots {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.char-slot-btn {
  min-width: 0;
  padding: 6px 8px;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.slot-good.is-selected {
    border-color: rgba(110, 178, 255, 0.6);
    background: linear-gradient(
      180deg,
      rgba(56, 108, 172, 0.34),
      rgba(30, 58, 96, 0.44)
    );
    color: #dbeeff;
  }

  &.slot-evil.is-selected {
    border-color: rgba(235, 102, 102, 0.6);
    background: linear-gradient(
      180deg,
      rgba(168, 48, 56, 0.34),
      rgba(94, 24, 30, 0.44)
    );
    color: #ffe0e0;
  }
}

.target-chip-icon {
  font-size: 90%;
  opacity: 0.9;
}

.target-chip-role {
  font-size: 85%;
  font-weight: 600;
  opacity: 0.85;
  padding-left: 3px;
  border-left: 1px solid rgba(255, 255, 255, 0.25);
}

.sage-helper-bar {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 9px;
  border-radius: 8px;
  border: 1px solid rgba($gold, 0.28);
  background: rgba(16, 13, 24, 0.56);
  text-align: left;
}

.sage-killer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 68%;
  line-height: 1.3;
}

.sage-killer-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #ffb8b8;
  font-weight: 700;
  flex-shrink: 0;
}

.sage-killer-name {
  color: #ffe7e7;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sage-guide-text {
  font-size: 64%;
  line-height: 1.35;
  color: rgba(#f5e9d4, 0.86);
}

.arbitrary-prompt {
  color: #ffb8b8;
}

.arbitrary-demon-decision {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px dashed rgba($gold, 0.25);
}

.vigormortis-poison-step {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 6px;
  border-top: 1px dashed rgba(#7be0b4, 0.32);
}

.target-chip.poison {
  color: #d6ffea;
  border-color: rgba(#7be0b4, 0.65);
  background: rgba(#1f7a55, 0.34);
}

/* Night Complete */
.night-complete {
  text-align: center;
  padding: 4px 0;

  .complete-crest {
    width: 40px;
    height: 40px;
    margin: 0 auto 6px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: $gold-bright;
    border: 1px solid rgba($gold, 0.55);
    background: radial-gradient(
      circle at 35% 30%,
      rgba($gold, 0.3),
      rgba(0, 0, 0, 0.62)
    );
  }

  h2 {
    font-size: 102%;
    color: #fff6e0;
    margin-bottom: 4px;
  }

  p {
    margin: 0;
    font-size: 68%;
    color: $ink-muted;
  }
}

.hub-actions.night-bar .arbitrary-death-actions .hub-btn {
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  padding: 0 12px;
}
</style>
