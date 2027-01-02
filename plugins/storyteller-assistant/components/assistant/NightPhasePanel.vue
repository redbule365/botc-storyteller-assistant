<template>
  <div class="phase-content night">
    <template v-if="isArbitraryDeathPanelActive">
      <div class="step-hero">
        <div class="role-medallion demon">
          <div class="system-sigil">
            <font-awesome-icon icon="bolt" />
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
        <SeatText :text="arbitraryDeathRecommendationText" />
      </div>

      <div
        v-if="arbitraryDeathWindowInfo.windowExpired"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("arbitraryDeathsWindowExpired") }}</span>
      </div>
      <div
        v-else-if="arbitraryDeathWindowInfo.closingReminder"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("arbitraryDeathsWindowClosing") }}</span>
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
            <span>全部撤销</span>
          </button>
        </div>
        <div class="arbitrary-killed-list">
          <span
            v-for="item in arbitraryDeathWindowInfo.killedPlayers"
            :key="item.playerKey"
            class="arbitrary-killed-chip"
          >
            <span class="arbitrary-killed-name">
              <SeatText :text="formatPlayerLabel(item.playerIndex)" />
            </span>
            <button
              type="button"
              class="arbitrary-chip-undo"
              :title="`撤销 ${formatPlayerLabel(item.playerIndex)} 死亡`"
              :aria-label="`撤销 ${formatPlayerLabel(item.playerIndex)} 死亡`"
              @click="undoArbitraryDeathPlayer(item.playerKey)"
            >
              <font-awesome-icon icon="times" />
            </button>
          </span>
        </div>
      </div>

      <div
        v-if="!arbitraryDeathWindowInfo.windowExpired"
        class="interactive-zone arbitrary-death-zone"
      >
        <div class="inline-prompt arbitrary-prompt">
          <font-awesome-icon icon="bolt" />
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
                <SeatText :text="formatPlayerLabel(idx)" />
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
        v-if="!arbitraryDeathWindowInfo.windowExpired"
        class="hub-actions night-bar"
      >
        <div class="night-bar-right eviltwin-actions arbitrary-death-actions">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="closeArbitraryDeathPanel"
          >
            <span>{{ arbitraryDeathWindowInfo.handled ? "返回" : "稍后处理" }}</span>
          </button>
          <button
            v-if="arbitraryDeathWindowInfo.pendingIndexes.length"
            type="button"
            class="hub-btn danger grow"
            @click="confirmArbitraryDeathPanel"
          >
            <font-awesome-icon icon="bolt" />
            <span>
              确认判死（{{ arbitraryDeathWindowInfo.pendingIndexes.length }}人）
            </span>
          </button>
          <button
            v-else-if="!arbitraryDeathWindowInfo.killedPlayers.length"
            type="button"
            class="hub-btn safe grow"
            :disabled="arbitraryDeathWindowInfo.noDeathConfirmed"
            @click="confirmArbitraryNoDeath"
          >
            <span>
              {{
                arbitraryDeathWindowInfo.noDeathConfirmed
                  ? "已标记平安夜"
                  : "平安夜"
              }}
            </span>
          </button>
        </div>
      </div>

      <div v-else class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions arbitrary-death-actions">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="closeArbitraryDeathPanel"
          >
            <span>返回</span>
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="currentStep">
      <div class="step-hero">
        <div class="role-medallion" :class="[displayStepMedallionTone]">
          <Token
            v-if="currentStepRole"
            :role="currentStepRole"
            :alignment="currentStepAlignment"
          />
          <div v-else class="system-sigil">
            <font-awesome-icon
              :icon="
                displayStepTeam === 'demon'
                  ? 'demon-sigil'
                  : currentStep.roleId === 'teensyville-info'
                  ? 'book-open'
                  : 'minion-sigil'
              "
            />
          </div>
          <span
            v-if="currentStepPerceivedRole && currentStepPerceivedIconUrl"
            class="step-perceived-badge"
            :title="`认知覆盖：${currentStepPerceivedRole.name}`"
            aria-hidden="true"
          >
            <span
              class="step-perceived-badge-icon"
              :style="{ backgroundImage: `url(${currentStepPerceivedIconUrl})` }"
            ></span>
          </span>
        </div>
        <div class="step-identity">
          <div class="step-title-row fitted-title-row">
            <h2 v-fit-role-title class="role-title fitted-role-title">
              <span>{{ displayStepTitle }}</span>
            </h2>
            <span :class="['team-pill', displayStepTeam]">
              {{ teamLabel(displayStepTeam) }}
            </span>
            <span
              v-if="
                !followUpNotify &&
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
            <SeatText :text="actorSeatSummary" />
          </div>
        </div>
      </div>

      <!-- Concise Status Badges -->
      <template v-if="snakeCopy">
        <div v-if="snakeCopy.alert" class="alert-pill compact" :class="arbitraryInfoTone">
          <font-awesome-icon icon="exclamation-triangle" />
          <SeatText :text="snakeCopy.alert" />
        </div>
      </template>
      <div
        v-else-if="currentStep.informationPolicy === 'false'"
        class="alert-pill danger compact"
      >
        <font-awesome-icon icon="vortox-cyclone" />
        <span>{{ copyText("vortoxAlert") }}</span>
      </div>
      <div
        v-else-if="
          currentStep.informationPolicy === 'arbitrary' &&
          !['drunk', 'marionette'].includes(currentStep.sourceRoleId)
        "
        class="alert-pill compact"
        :class="arbitraryInfoTone"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText('abnormalStatusAlert') }}</span>
      </div>
      <div
        v-else-if="currentStep.abilityActive === false"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("inactiveAbilityAlert") }}</span>
      </div>

      <div
        v-if="
          votingInfo &&
          (votingInfo.headline ||
            votingInfo.details.length ||
            votingInfo.warnings.length)
        "
        class="tb-info-helper"
      >
        <div v-if="votingInfo.headline" class="tb-info-headline">
          <SeatText :text="votingInfo.headline" />
        </div>
        <div
          v-for="line in votingInfo.details"
          :key="line"
          class="tb-info-detail"
        >
          <SeatText :text="line" />
        </div>
        <div
          v-for="warning in votingInfo.warnings"
          :key="warning"
          class="tb-info-warning"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <SeatText :text="warning" />
        </div>
      </div>

      <!-- Xaan Status Info -->
      <div
        v-if="currentStep.roleId === 'xaan'"
        class="alert-pill compact"
        :class="xaanTonightTriggered ? 'danger' : 'info'"
      >
        <font-awesome-icon
          :icon="xaanTonightTriggered ? 'skull-crossbones' : 'info-circle'"
        />
        <span>
          {{
            xaanTonightTriggered
              ? `第 ${storyteller.night} 晚 · 大限将至（全镇民中毒至下个黄昏）`
              : `第 ${storyteller.night} 晚 · 初始外来者 ${storyteller.initialOutsiderCount} 名`
          }}
        </span>
      </div>

      <!-- Lord of Typhon First-Night Conversion -->
      <div
        v-if="currentStep.type === 'typhon-setup'"
        class="tb-info-helper"
      >
        <div class="tb-info-headline">
          <font-awesome-icon
            :icon="currentStep.typhonReady ? 'check-circle' : 'exclamation-triangle'"
          />
          <span>
            {{
              currentStep.typhonReady
                ? "两侧邻座邪恶爪牙已就位，确认继续"
                : "将堤丰之首两侧邻座转化为邪恶爪牙"
            }}
          </span>
        </div>
        <template v-if="!currentStep.typhonReady">
          <div class="typhon-convert-list">
            <div
              v-for="(seatIdx, idx) in typhonActiveSeats"
              :key="seatIdx"
              class="typhon-select-row"
            >
              <span class="typhon-seat-label">
                <SeatText :text="formatPlayerLabel(seatIdx)" />
              </span>
              <select
                class="typhon-minion-select"
                :value="typhonMinionIds[idx] || ''"
                @change="setTyphonMinionId(idx, $event.target.value)"
              >
                <option value="">选择爪牙</option>
                <option
                  v-for="role in scriptMinionRoles"
                  :key="role.id"
                  :value="role.id"
                >
                  {{ role.name }}
                </option>
              </select>
            </div>
          </div>
          <div class="hub-actions compact">
            <button
              v-if="typhonCanToggleReverse"
              type="button"
              class="hub-btn secondary"
              @click="toggleTyphonReverse"
            >
              <span>切换偏侧</span>
            </button>
            <button
              type="button"
              class="hub-btn primary grow"
              :disabled="!canSubmitTyphonConvert"
              @click="applyTyphonConvert"
            >
              <span>执行转化</span>
            </button>
          </div>
        </template>
      </div>

      <!-- Bounty Hunter Candidate Quick Pick -->
      <div
        v-if="
          currentStep.type === 'bountyhunter-known' &&
          Array.isArray(currentStep.candidateIndexes) &&
          currentStep.candidateIndexes.length
        "
        class="tb-info-helper"
      >
        <div class="tb-info-headline">
          <font-awesome-icon icon="crosshairs" />
          <span>可选邪恶目标</span>
        </div>
        <div class="tb-choice-chips">
          <button
            v-for="idx in currentStep.candidateIndexes"
            :key="idx"
            type="button"
            class="tb-choice-chip"
            :class="{ active: currentSelection.playerIndexes.includes(idx) }"
            @click="selectSingleNightPlayer(idx)"
          >
            <SeatText :text="formatPlayerLabel(idx)" />
          </button>
        </div>
      </div>

      <!-- Role Night Reminder (kept as user-configured in locales / overrides.json) -->
      <SeatText
        v-if="displayStepReminder"
        tag="p"
        class="step-reminder"
        :text="displayStepReminder"
      />

      <SeatText v-if="snakeCopy && snakeCopy.hint" tag="p" class="tb-info-detail" :text="snakeCopy.hint" />
      <SeatText v-else-if="customStepHint" tag="p" class="tb-info-detail" :text="customStepHint" />

      <!-- Teensyville (NGJ & LUF) Night Helper -->
      <div v-if="teensyNightHelper" class="tb-info-helper">
        <div v-if="teensyNightHelper.headline" class="tb-info-headline">
          <SeatText :text="teensyNightHelper.headline" />
        </div>
        <div v-if="teensyNightHelper.detail" class="tb-info-detail">
          <SeatText :text="teensyNightHelper.detail" />
        </div>
        <div
          v-for="(warn, wIdx) in teensyNightHelper.warnings || []"
          :key="'tw-' + wIdx"
          class="tb-info-warning"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <SeatText :text="warn" />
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
          v-if="
            teensyNightHelper.kind === 'lunatic' &&
            teensyNightHelper.canAdjustFakeInfo
          "
          class="teensy-inline-box lunatic-fn-adjust"
        >
          <div v-if="teensyNightHelper.maxMinions" class="lunatic-adjust-row">
            <span class="lunatic-adjust-label">爪牙</span>
            <span
              class="lunatic-adjust-value"
              :class="{
                'is-picking': storyteller.selectingLunaticMinions === true,
                'is-empty':
                  storyteller.selectingLunaticMinions !== true &&
                  !teensyNightHelper.fakeMinionLabels.length,
              }"
            >
              <SeatText
                :text="
                  storyteller.selectingLunaticMinions === true
                    ? `点圆桌 ${teensyNightHelper.fakeMinionLabels.length}/${teensyNightHelper.maxMinions}`
                    : teensyNightHelper.fakeMinionLabels.length
                    ? teensyNightHelper.fakeMinionLabels.join('、')
                    : '未选'
                "
              />
            </span>
            <button
              type="button"
              class="lunatic-adjust-btn"
              :class="{ active: storyteller.selectingLunaticMinions === true }"
              @click="toggleLunaticMinionsConfiguration(true)"
            >
              <font-awesome-icon
                :icon="
                  storyteller.selectingLunaticMinions === true
                    ? 'check'
                    : 'hand-point-right'
                "
              />
              <span>{{
                storyteller.selectingLunaticMinions === true ? "完成" : "调整"
              }}</span>
            </button>
          </div>
          <div v-if="teensyNightHelper.showPuppet" class="lunatic-adjust-row">
            <span class="lunatic-adjust-label">提线木偶</span>
            <span class="lunatic-adjust-value" :class="{ 'is-picking': teensyNightHelper.pickingPuppet }">
              <SeatText :text="teensyNightHelper.puppetLabel || (teensyNightHelper.pickingPuppet ? '点邻座' : '未选')" />
            </span>
            <button
              type="button"
              class="lunatic-adjust-btn"
              :class="{ active: teensyNightHelper.pickingPuppet }"
              @click="toggleLunaticMinionsConfiguration('marionette')"
            >
              <font-awesome-icon :icon="teensyNightHelper.pickingPuppet ? 'check' : 'hand-point-right'" />
              <span>{{ teensyNightHelper.pickingPuppet ? "完成" : "调整" }}</span>
            </button>
          </div>
          <div class="lunatic-adjust-row">
            <span class="lunatic-adjust-label">伪装</span>
            <span
              class="lunatic-adjust-value"
              :class="{
                'is-empty': !teensyNightHelper.fakeBluffNames.length,
              }"
            >
              {{
                teensyNightHelper.fakeBluffNames.length
                  ? teensyNightHelper.fakeBluffNames.join(" / ")
                  : "未选"
              }}
            </span>
            <button
              type="button"
              class="lunatic-adjust-btn"
              @click="$emit('open-lunatic-bluffs')"
            >
              <font-awesome-icon icon="theater-masks" />
              <span>调整</span>
            </button>
          </div>
        </div>
      </div>

      <!-- BMR Night Helper & Alerts -->
      <div v-if="bmrNightHelper" class="tb-info-helper">
        <div v-if="bmrNightHelper.headline" class="tb-info-headline">
          <SeatText :text="bmrNightHelper.headline" />
        </div>
        <div v-if="bmrNightHelper.detail" class="tb-info-detail">
          <SeatText :text="bmrNightHelper.detail" />
        </div>
        <div
          v-for="(warn, wIdx) in bmrNightHelper.warnings || []"
          :key="'bmr-' + wIdx"
          class="tb-info-warning"
        >
          <font-awesome-icon icon="exclamation-triangle" />
          <SeatText :text="warn" />
        </div>
      </div>

      <!-- Interactive Target / Ability Controls -->
      <div
        v-if="showInteractiveCard"
        class="interactive-zone"
        :class="{ 'is-frameless': !hasInteractiveTarget }"
      >
        <template
          v-if="
            currentStep.roleId === 'philosopher' ||
            currentStep.roleId === 'courtier'
          "
        >
          <div class="inline-prompt">
            {{
              currentStep.roleId === "philosopher"
                ? copyText("philosopherPrompt")
                : copyText("oncePerGamePrompt")
            }}
          </div>
          <div class="hub-actions compact">
            <button
              type="button"
              class="hub-btn grow"
              :class="isAbilitySkipSelected ? 'primary' : 'secondary'"
              :aria-pressed="isAbilitySkipSelected"
              @click="$emit('select-philosopher-skip')"
            >
              <font-awesome-icon v-if="isAbilitySkipSelected" icon="check" />
              <span>本夜不用</span>
            </button>
            <button
              v-if="currentStep.roleId === 'philosopher'"
              type="button"
              class="hub-btn secondary grow char-slot-btn slot-good"
              :class="{ 'is-selected': Boolean(selectedActionCharacterName) }"
              :aria-pressed="Boolean(selectedActionCharacterName)"
              @click="$emit('open-philosopher-choice')"
            >
              <font-awesome-icon icon="id-badge" />
              <span>{{ selectedActionCharacterName || "选择角色" }}</span>
            </button>
            <button
              v-else
              type="button"
              class="hub-btn grow"
              :class="selectedActionCharacterName ? 'primary' : 'secondary'"
              :aria-pressed="Boolean(selectedActionCharacterName)"
              @click="$emit('open-philosopher-choice')"
            >
              <font-awesome-icon icon="id-badge" />
              <span>
                {{ selectedActionCharacterName || "选择角色" }}
              </span>
            </button>
          </div>
        </template>

        <template v-else>
          <template v-if="hasUseConfirmation">
            <div class="confirm-header-row">
              <div class="inline-prompt">
                {{ confirmPromptText }}
              </div>
              <div
                v-if="!requiresUseConfirmation && currentStep.action.players"
                class="confirm-target-inline"
              >
                <span
                  class="target-counter"
                  :class="{
                    ready:
                      displayedTargetIndexes.length === requiredTargetCount,
                  }"
                >
                  目标 {{ displayedTargetIndexes.length }}/{{
                    requiredTargetCount
                  }}
                </span>
                <div v-if="displayedTargetIndexes.length" class="target-chips">
                  <span
                    v-for="idx in displayedTargetIndexes"
                    :key="idx"
                    class="target-chip"
                  >
                    <SeatText :text="formatPlayerLabel(idx)" />
                  </span>
                </div>
                <span v-else-if="requiredTargetCount === 0" class="target-empty">
                  {{ copyText("nightNoTargetNeeded") }}
                </span>
              </div>
            </div>
            <div class="hub-actions compact">
              <button
                type="button"
                class="hub-btn grow"
                :class="isAbilitySkipSelected ? 'primary' : 'secondary'"
                :aria-pressed="isAbilitySkipSelected"
                @click="$emit('select-current-ability-skip')"
              >
                <font-awesome-icon v-if="isAbilitySkipSelected" icon="check" />
                <span>{{ confirmSkipLabel }}</span>
              </button>
              <button
                type="button"
                class="hub-btn grow"
                :class="isAbilityUseConfirmed ? 'primary' : 'secondary'"
                :aria-pressed="isAbilityUseConfirmed"
                @click="$emit('confirm-current-ability-use')"
              >
                <font-awesome-icon
                  v-if="confirmUseIcon || isAbilityUseConfirmed"
                  :icon="confirmUseIcon || 'check'"
                />
                <span>{{ confirmUseLabel }}</span>
              </button>
            </div>
          </template>

          <template v-if="!requiresUseConfirmation">
            <div
              v-if="currentStep.roleId === 'shugenja'"
              class="hub-actions compact"
            >
              <button
                v-for="direction in shugenjaDirections"
                :key="direction"
                type="button"
                class="hub-btn grow"
                :class="
                  selectedShugenjaDirection === direction
                    ? 'primary'
                    : 'secondary'
                "
                :aria-pressed="selectedShugenjaDirection === direction"
                @click="setNightWord(direction)"
              >
                {{ direction }}
              </button>
            </div>
            <div
              v-if="currentStep.roleId === 'general'"
              class="hub-actions compact"
            >
              <button
                v-for="signal in generalSignals"
                :key="signal"
                type="button"
                class="hub-btn grow"
                :class="
                  selectedGeneralSignal === signal ? 'primary' : 'secondary'
                "
                :aria-pressed="selectedGeneralSignal === signal"
                @click="setNightWord(signal)"
              >
                {{ signal }}
              </button>
            </div>
            <div
              v-if="fearmongerAnnounceNotice"
              class="alert-pill compact"
              :class="fearmongerAnnounceNotice.changed ? 'warning' : 'info'"
            >
              <font-awesome-icon
                :icon="
                  fearmongerAnnounceNotice.changed
                    ? 'bullhorn'
                    : 'info-circle'
                "
              />
              <span>{{ fearmongerAnnounceNotice.text }}</span>
            </div>
            <div
              v-for="choice in roleChoices"
              :key="choice.key"
              class="inline-prompt"
            >
              <span>{{ choice.label }}</span>
              <select
                class="ybkh-text-input"
                :value="currentSelection.characterSlots[choice.key] || ''"
                @change="setRoleChoice(choice.key, $event.target.value)"
              >
                <option value="">
                  {{ choice.key === "awaken" ? "选择镇民" : "保持不变" }}
                </option>
                <option
                  v-for="role in choice.roles"
                  :key="role.id"
                  :value="role.id"
                >
                  {{ role.name }}
                </option>
              </select>
            </div>
            <div v-if="isSageStep" class="sage-helper-bar">
              <div v-if="sageKillerSummary" class="sage-killer-row">
                <span class="sage-killer-label">
                  <font-awesome-icon icon="skull" />
                  杀手恶魔
                </span>
                <strong class="sage-killer-name">
                  <SeatText :text="sageKillerSummary" />
                </strong>
              </div>
              <div class="sage-guide-text">
                <SeatText :text="sageGuidanceText" />
              </div>
            </div>
            <div
              v-if="
                !hasUseConfirmation &&
                currentStep.action.players &&
                !(
                  (currentStep.action.selectionMode === 'po' ||
                    currentStep.action.poMode) &&
                  !currentStep.action.poCharged &&
                  currentSelection.bmrOption === 'charge'
                )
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
                  目标 {{ displayedTargetIndexes.length }}/{{
                    requiredTargetCount
                  }}
                </span>
                <div v-if="displayedTargetIndexes.length" class="target-chips">
                  <span
                    v-for="(idx, orderIdx) in displayedTargetIndexes"
                    :key="idx"
                    class="target-chip"
                    :class="{
                      danger: isSageStep && isSageDemonChip(idx),
                      'is-selectable': innkeeperDrunkChoiceVisible,
                      'is-drunk-picked':
                        innkeeperDrunkChoiceVisible &&
                        effectiveInnkeeperDrunkIndex === idx,
                    }"
                    :role="innkeeperDrunkChoiceVisible ? 'button' : null"
                    :tabindex="innkeeperDrunkChoiceVisible ? 0 : null"
                    :aria-pressed="
                      innkeeperDrunkChoiceVisible
                        ? effectiveInnkeeperDrunkIndex === idx
                        : null
                    "
                    @click.stop="
                      innkeeperDrunkChoiceVisible && setBmrSecondaryIndex(idx)
                    "
                    @keydown.enter.prevent="
                      innkeeperDrunkChoiceVisible && setBmrSecondaryIndex(idx)
                    "
                    @keydown.space.prevent="
                      innkeeperDrunkChoiceVisible && setBmrSecondaryIndex(idx)
                    "
                  >
                    <span
                      v-if="isAlHadikhiaStep"
                      class="alhadikhia-order-badge"
                    >
                      {{ orderIdx + 1 }}
                    </span>
                    <font-awesome-icon
                      v-if="
                        innkeeperDrunkChoiceVisible &&
                        effectiveInnkeeperDrunkIndex === idx
                      "
                      icon="beer"
                      class="target-chip-icon"
                    />
                    <font-awesome-icon
                      v-else-if="isSageStep"
                      :icon="
                        isSageLockedChip(idx)
                          ? 'lock'
                          : isSageDemonChip(idx)
                          ? 'skull'
                          : 'user'
                      "
                      class="target-chip-icon"
                    />
                    <SeatText :text="formatPlayerLabel(idx)" />
                    <span v-if="isSageStep" class="target-chip-role">
                      {{ isSageDemonChip(idx) ? "恶魔" : "干扰" }}
                    </span>
                  </span>
                </div>
                <span v-else-if="requiredTargetCount === 0" class="target-empty">
                  {{ copyText("nightNoTargetNeeded") }}
                </span>
              </div>
            </div>

            <div
              v-if="currentStep.roleId === 'langzhong'"
              class="tb-imp-branch ybkh-branch"
            >
              <input
                class="ybkh-text-input"
                placeholder="能力相关词语"
                :value="currentSelection.secretWord"
                @input="setNightWord($event.target.value)"
              />
            </div>

            <div
              v-if="
                (currentStep.action.selectionMode === 'po' ||
                  currentStep.action.poMode) &&
                !currentStep.action.poCharged
              "
              class="tb-zero-outsiders-row"
            >
              <button
                type="button"
                class="hub-btn full"
                :class="
                  currentSelection.bmrOption === 'charge'
                    ? 'primary'
                    : 'secondary'
                "
                @click="togglePoCharge"
              >
                <span>憋刀</span>
              </button>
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
                      <SeatText
                        :text="formatPlayerLabel(vigormortisPoisonTargetIndex)"
                      />
                    </span>
                  </div>
                  <span v-else class="target-empty">
                    {{ copyText("nightVigormortisPoisonHint") }}
                  </span>
                </div>
              </div>
            </div>

            <!-- YBKH: Al-Hadikhia two-stage life/death choices -->
            <div
              v-if="isAlHadikhiaStep && displayedTargetIndexes.length === 3"
              class="tb-imp-branch ybkh-branch"
            >
              <div class="inline-prompt">
                <font-awesome-icon icon="balance-scale" />
                <span>{{ copyText("nightAlHadikhiaPrompt") }}</span>
              </div>
              <div class="alhadikhia-choice-list">
                <div
                  v-for="(playerIdx, slotIdx) in displayedTargetIndexes"
                  :key="'ah-' + playerIdx"
                  class="alhadikhia-choice-row"
                >
                  <span class="alhadikhia-player-tag">
                    <span class="alhadikhia-order-badge">{{
                      slotIdx + 1
                    }}</span>
                    <SeatText :text="formatPlayerLabel(playerIdx)" />
                    <span
                      v-if="players[playerIdx] && players[playerIdx].isDead"
                      class="ybkh-sub-tag"
                    >
                      已死
                    </span>
                  </span>
                  <div class="alhadikhia-choice-btns">
                    <button
                      type="button"
                      class="ybkh-choice-btn"
                      :class="{
                        active: currentAlHadikhiaChoices[slotIdx] === 'live',
                      }"
                      @click="setAlHadikhiaChoice(slotIdx, 'live')"
                    >
                      {{
                        players[playerIdx] && players[playerIdx].isDead
                          ? "生（复活）"
                          : "生"
                      }}
                    </button>
                    <button
                      type="button"
                      class="ybkh-choice-btn danger"
                      :class="{
                        active: currentAlHadikhiaChoices[slotIdx] === 'die',
                      }"
                      @click="setAlHadikhiaChoice(slotIdx, 'die')"
                    >
                      死
                    </button>
                  </div>
                </div>
              </div>
              <div
                v-if="alhadikhiaPreview && alhadikhiaPreview.valid"
                class="ybkh-preview-banner"
                :class="{ 'is-all-dead': alhadikhiaPreview.allLiveKillsAll }"
              >
                <span v-if="alhadikhiaPreview.allLiveKillsAll">
                  {{ copyText("nightAlHadikhiaAllLiveWarning") }}
                </span>
                <span v-else>
                  {{
                    copyText("nightAlHadikhiaPreview", {
                      deaths: alhadikhiaPreview.deaths.length,
                      revivals: alhadikhiaPreview.revivals.length,
                    })
                  }}
                </span>
              </div>
            </div>

            <!-- YBKH: Engineer mode -->
            <div v-if="isEngineerStep" class="tb-imp-branch ybkh-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="cogs" />
                <span>{{ copyText("nightEngineerPrompt") }}</span>
              </div>
              <div class="hub-actions compact">
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    !currentSelection.engineerTargetTeam
                      ? 'primary'
                      : 'secondary'
                  "
                  @click="setEngineerTargetTeam('')"
                >
                  <span>不使用</span>
                </button>
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    currentSelection.engineerTargetTeam === 'demon'
                      ? 'primary'
                      : 'secondary'
                  "
                  @click="setEngineerTargetTeam('demon')"
                >
                  <span>改恶魔</span>
                </button>
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    currentSelection.engineerTargetTeam === 'minion'
                      ? 'primary'
                      : 'secondary'
                  "
                  :disabled="!engineerMinionCount"
                  @click="setEngineerTargetTeam('minion')"
                >
                  <span>改爪牙（{{ engineerMinionCount }}）</span>
                </button>
              </div>
              <div
                v-if="currentSelection.engineerTargetTeam === 'demon'"
                class="ybkh-role-select-list"
              >
                <button
                  type="button"
                  class="hub-btn full"
                  :class="selectedActionCharacterName ? 'primary' : 'secondary'"
                  @click="$emit('open-character-choice')"
                >
                  <font-awesome-icon icon="id-badge" />
                  <span>{{ selectedActionCharacterName || "选择恶魔" }}</span>
                </button>
              </div>
              <div
                v-if="currentSelection.engineerTargetTeam === 'minion'"
                class="ybkh-role-select-list"
              >
                <button
                  v-for="(seat, idx) in engineerMinionSlots"
                  :key="seat"
                  type="button"
                  class="hub-btn full"
                  :class="engineerMinionName(idx) ? 'primary' : 'secondary'"
                  @click="$emit('open-character-choice', idx)"
                >
                  <font-awesome-icon icon="id-badge" />
                  <SeatText
                    :text="`${formatPlayerLabel(seat)} · ${
                      engineerMinionName(idx) || '选择爪牙'
                    }`"
                  />
                </button>
              </div>
            </div>

            <!-- YBKH: Huntsman hit Damsel -> choose not-in-play Townsfolk -->
            <div v-if="huntsmanHitDamsel" class="tb-imp-branch ybkh-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="star" />
                <span>{{ copyText("nightHuntsmanHitDamselPrompt") }}</span>
              </div>
              <button
                type="button"
                class="hub-btn full"
                :class="selectedActionCharacterName ? 'primary' : 'secondary'"
                @click="$emit('open-character-choice')"
              >
                <font-awesome-icon icon="id-badge" />
                <span>{{ selectedActionCharacterName || "选择镇民" }}</span>
              </button>
            </div>

            <!-- YBKH: Mezepheles secret word / conversion -->
            <div v-if="isMezephelesStep" class="tb-imp-branch ybkh-branch">
              <template v-if="storyteller.phase === 'firstNight'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="key" />
                  <span>{{ copyText("nightMezephelesFirstPrompt") }}</span>
                </div>
                <input
                  type="text"
                  class="ybkh-text-input"
                  placeholder="输入告知灵言师的关键词…"
                  :value="currentSelection.secretWord"
                  @input="setNightWord($event.target.value)"
                />
              </template>
              <template v-else>
                <div class="inline-prompt">
                  <font-awesome-icon icon="key" />
                  <span>
                    {{
                      copyText("nightMezephelesOtherPrompt", {
                        word: mezephelesSavedWord || "未记录",
                      })
                    }}
                  </span>
                </div>
              </template>
            </div>

            <!-- YBKH: Pit-Hag + Damsel Djinn jinx target override -->
            <div v-if="isPitHagDamselJinx" class="tb-imp-branch ybkh-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="magic" />
                <span>{{ copyText("nightPitHagDamselJinxPrompt") }}</span>
              </div>
              <select
                class="ybkh-select"
                :value="
                  currentSelection.damselTargetIndex >= 0
                    ? currentSelection.damselTargetIndex
                    : ''
                "
                @change="setPitHagDamselTarget($event.target.value)"
              >
                <option value="">默认使用麻脸巫婆原目标</option>
                <option
                  v-for="(p, pIdx) in players"
                  :key="'jinx-' + pIdx"
                  :value="pIdx"
                >
                  {{ formatPlayerLabel(pIdx) }}
                </option>
              </select>
            </div>

            <!-- BMR Interactive Branches: Sailor / Innkeeper / Shabaloth -->
            <div v-if="sailorDrunkChoiceVisible" class="tb-imp-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="beer" />
                <span>{{ copyText("nightSailorDrunkPrompt") }}</span>
              </div>
              <div class="hub-actions compact">
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    effectiveSailorDrunkMode === 'target'
                      ? 'primary'
                      : 'secondary'
                  "
                  @click="setBmrOption('target')"
                >
                  <span>令目标醉酒</span>
                </button>
                <button
                  type="button"
                  class="hub-btn grow"
                  :class="
                    effectiveSailorDrunkMode === 'self'
                      ? 'primary'
                      : 'secondary'
                  "
                  @click="setBmrOption('self')"
                >
                  <span>令水手醉酒</span>
                </button>
              </div>
            </div>

            <div
              v-if="innkeeperDrunkChoiceVisible"
              class="tb-imp-branch innkeeper-hint-row"
            >
              <div class="inline-prompt is-subtle">
                <font-awesome-icon icon="beer" />
                <span>{{ copyText("nightInnkeeperDrunkHint") }}</span>
              </div>
            </div>

            <div
              v-if="shabalothRegurgitateCandidates.length"
              class="tb-imp-branch is-inline-row"
            >
              <span class="inline-prompt">反刍</span>
              <div class="tb-choice-chips is-single-row">
                <button
                  type="button"
                  class="tb-choice-chip"
                  :class="{ active: currentSelection.bmrSecondaryIndex < 0 }"
                  @click="setBmrSecondaryIndex(-1)"
                >
                  不反刍
                </button>
                <button
                  v-for="cand in shabalothRegurgitateCandidates"
                  :key="'shab-' + cand.playerIndex"
                  type="button"
                  class="tb-choice-chip"
                  :class="{
                    active:
                      currentSelection.bmrSecondaryIndex === cand.playerIndex,
                  }"
                  @click="setBmrSecondaryIndex(cand.playerIndex)"
                >
                  <SeatText :text="cand.label" />
                </button>
              </div>
            </div>

            <!-- Imp Special Branches: Protection / Starpass / Mayor Bounce -->
            <div v-if="impSpecialState" class="tb-imp-branch">
              <div
                v-if="impSpecialState.kind === 'protected'"
                class="alert-pill warning compact"
              >
                <font-awesome-icon icon="shield-alt" />
                <SeatText :text="impSpecialState.message" />
              </div>

              <template v-else-if="impSpecialState.kind === 'starpass'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="crown" />
                  <span>{{ copyText("nightImpStarpassPrompt") }}</span>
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
                    <SeatText
                      :text="`${formatPlayerLabel(idx)}（${
                        players[idx] && players[idx].role
                          ? players[idx].role.name
                          : ''
                      }）`"
                    />
                  </button>
                </div>
                <div v-else class="alert-pill warning compact">
                  <span>{{ copyText("nightImpNoMinionWarning") }}</span>
                </div>
              </template>

              <template v-else-if="impSpecialState.kind === 'mayor'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="shield-alt" />
                  <span>{{ copyText("nightImpMayorPrompt") }}</span>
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
                  v-if="(currentSelection.impDecision || 'bounce') === 'bounce'"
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
                    <SeatText :text="formatPlayerLabel(idx)" />
                  </button>
                </div>
              </template>
            </div>

            <div
              v-if="isCurrentArbitraryDemonKillStep"
              class="arbitrary-demon-decision"
            >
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
              :class="{ 'four-slots': currentStep.roleId === 'yinyangshi' }"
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
                <font-awesome-icon icon="id-badge" />
                <span>
                  {{
                    selectedSlotCharacterName(slot.key) || `选择${slot.label}`
                  }}
                </span>
              </button>
            </div>

            <div
              v-else-if="currentStep.roleId === 'alchemist'"
              class="hub-actions compact"
            >
              <button
                v-for="role in alchemistChoices"
                :key="role.id"
                type="button"
                class="hub-btn grow"
                :class="currentSelection.characterId === role.id ? 'primary' : 'secondary'"
                @click="$store.commit('storyteller/setSelectionCharacter', { stepId: currentStep.id, characterId: role.id })"
              >
                <font-awesome-icon icon="id-badge" />
                <span>{{ role.name }}</span>
              </button>
            </div>
            <div v-else-if="currentStep.action.characters"
              class="char-pick-row"
              :class="{
                'hub-actions compact': currentStep.action.allowZeroOutsiders,
              }"
            >
              <button
                v-if="currentStep.action.allowZeroOutsiders"
                type="button"
                class="hub-btn grow"
                :class="
                  currentSelection.librarianZeroOutsiders
                    ? 'primary'
                    : 'secondary'
                "
                @click="toggleLibrarianZeroOutsiders"
              >
                <span>无外来者</span>
              </button>
              <button
                type="button"
                class="hub-btn secondary"
                :class="currentStep.action.allowZeroOutsiders ? 'grow' : 'full'"
                :disabled="
                  currentStep.action.allowZeroOutsiders &&
                  currentSelection.librarianZeroOutsiders
                "
                @click="$emit('open-character-choice')"
              >
                <font-awesome-icon icon="id-badge" />
                <span>{{ characterChoiceLabel }}</span>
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
            :disabled="isCurrentStepSkipDisabled"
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
      <div class="hub-actions night-complete-actions">
        <button
          type="button"
          class="hub-btn secondary"
          :title="undoTooltip"
          @click="$emit('previous')"
          :disabled="!canUndo"
        >
          <font-awesome-icon icon="undo" />
          <span>返回</span>
        </button>
        <button
          type="button"
          class="hub-btn dawn-btn"
          @click="$emit('begin-day')"
        >
          <font-awesome-icon icon="sun" />
          <span>黎明</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { awakeningTarget, awakeningRoles } from "../../engine/roles/wudaozhe";
import { absentMinions } from "../../engine/roles/alchemist";
import { SHUGENJA_DIRECTIONS, directions } from "../../engine/roles/shugenja";
import { GENERAL_SIGNALS } from "../../engine/roles/general";
import { isFearmongerTargetChanged } from "../../engine/roles/fearmonger";
import { teaGuests } from "../../engine/roles/hatter";
import { mapGetters, mapState } from "vuex";
import Token from "@/components/Token";
import SeatText from "../SeatText";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isZombuulFakeDead,
} from "../../engine/rules";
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
import {
  didLunaticChooseNoTargetTonight,
  evaluateLunaticNight,
  getLunaticAttackIndexes,
} from "../../engine/roles/lunatic";
import {
  evaluateNightKillProtection,
  findActiveGoonTrigger,
} from "../../engine/roles/bmrProtection";
import {
  defaultSailorDrunkMode,
  evaluateGamblerGuess,
} from "../../engine/roles/bmrTownsfolk";
import { resolveAlHadikhiaOutcome } from "../../engine/roles/alhadikhia";
import {
  getPukkaPoisonedIndexes,
  getShabalothRegurgitateCandidates,
} from "../../engine/roles/bmrDemons";
import { getWidowKnowsPlayerIndex } from "../../engine/roles/widow";
import { liveSnakeCopy } from "../../copy/nightScreens";
import { resolveStepHint, resolveUiCopy } from "../../copy/storage";

const teamLabels = {
  townsfolk: "镇",
  outsider: "外",
  minion: "爪",
  demon: "魔",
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
    SeatText,
    Token,
  },
  directives: {
    fitRoleTitle: {
      inserted(el) {
        const fit = () => {
          const text = el.firstElementChild;
          if (!text || !el.isConnected) return;
          text.style.fontSize = "1em";
          text.style.whiteSpace = "nowrap";
          text.style.display = "inline-block";
          const availableWidth = el.clientWidth;
          if (!availableWidth) return;
          const naturalWidth = text.getBoundingClientRect().width;
          const scale = Math.max(
            0.8,
            Math.min(1, availableWidth / (naturalWidth || 1)),
          );
          text.style.fontSize = `${scale}em`;
          text.style.whiteSpace =
            scale * naturalWidth > availableWidth ? "normal" : "nowrap";
          text.style.display = "inline";
        };
        const schedule = () => {
          cancelAnimationFrame(el._roleTitleFrame);
          el._roleTitleFrame = requestAnimationFrame(fit);
        };
        el._fitRoleTitle = schedule;
        el._roleTitleObserver = new ResizeObserver(schedule);
        el._roleTitleObserver.observe(el);
        if (el.parentElement) {
          el._roleTitleObserver.observe(el.parentElement);
        }
        document.fonts?.addEventListener?.("loadingdone", schedule);
        schedule();
      },
      componentUpdated(el) {
        el._fitRoleTitle?.();
      },
      unbind(el) {
        el._roleTitleObserver?.disconnect();
        cancelAnimationFrame(el._roleTitleFrame);
        document.fonts?.removeEventListener?.("loadingdone", el._fitRoleTitle);
      },
    },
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
  data() {
    return {
      typhonReverse: false,
      typhonMinionIds: [],
    };
  },
  watch: {
    "currentStep.id"() {
      this.typhonReverse = false;
      this.syncTyphonMinionDefaults();
    },
  },
  computed: {
    ...mapState(["edition", "roles", "grimoire"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "votingInfo",
      "currentSelection",
      "isCurrentArbitraryDemonKillStep",
      "vigormortisPoisonStepActive",
      "isArbitraryDeathPanelActive",
      "arbitraryDeathWindowInfo",
      "canUndo",
      "wokeTonightPlayerIndexes",
      "leviathanStatus",
    ]),
    followUpNotify() {
      return this.currentSelection?.followUpNotify || null;
    },
    widowNotifyTargetIndex() {
      if (this.followUpNotify?.kind !== "widow") return -1;
      const selected = this.currentSelection?.playerIndexes || [];
      if (selected.length === 1 && Number.isInteger(selected[0])) {
        return selected[0];
      }
      return getWidowKnowsPlayerIndex(this.players, this.roles);
    },
    snakeCopy() {
      return liveSnakeCopy(this.currentStep, this.followUpNotify, this.storyteller,
        this.players, this.roles, this.formatPlayerLabel);
    },
    customStepHint() {
      if (this.snakeCopy || this.followUpNotify || !this.currentStep?.roleId) {
        return "";
      }
      const actorIdx = this.currentStep.actorIndexes?.[0];
      const actor =
        Number.isInteger(actorIdx) && this.players[actorIdx]
          ? this.formatPlayerLabel(actorIdx)
          : "";
      return resolveStepHint(
        this.storyteller.copyOverrides,
        this.currentStep.roleId,
        this.storyteller.phase,
        actor ? { actor } : undefined,
      );
    },
    displayStepTitle() {
      if (this.followUpNotify?.kind === "exorcist") {
        return this.copyText("nightFollowUpExorcistTitle");
      }
      if (this.snakeCopy) return this.snakeCopy.title;
      if (this.followUpNotify?.kind === "cerenovus") {
        return this.copyText("nightFollowUpCerenovusTitle");
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        return this.copyText("nightFollowUpNightwatchmanTitle");
      }
      if (this.followUpNotify?.kind === "widow") {
        return this.copyText("nightFollowUpWidowTitle");
      }
      if (this.followUpNotify?.kind === "fanggu") {
        return this.copyText("nightFollowUpFangguTitle");
      }
      return this.currentStep?.roleName || "";
    },
    displayStepTeam() {
      if (this.followUpNotify?.kind === "exorcist") return "demon";
      if (this.followUpNotify?.kind === "snakecharmer") {
        if (this.followUpNotify.stage === "newDemon") {
          const demonRole =
            this.roles.get(this.followUpNotify.newDemonRoleId) ||
            this.players[this.followUpNotify.actorIndex]?.role;
          return demonRole?.team || "demon";
        }
        const charmerRole =
          this.roles.get(this.followUpNotify.newCharmerRoleId) ||
          this.players[this.followUpNotify.targetIndex]?.role;
        return charmerRole?.team || "townsfolk";
      }
      if (this.followUpNotify?.kind === "cerenovus") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role?.team ||
          "townsfolk"
        );
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role?.team ||
          "townsfolk"
        );
      }
      if (this.followUpNotify?.kind === "widow") {
        const knowsIndex = this.widowNotifyTargetIndex;
        return (
          (knowsIndex >= 0 && this.players[knowsIndex]?.role?.team) ||
          "townsfolk"
        );
      }
      if (this.followUpNotify?.kind === "fanggu") return "demon";
      return this.currentStep?.team || "";
    },
    displayStepMedallionTone() {
      if (this.followUpNotify) return this.displayStepTeam || "system";
      return this.currentStepMedallionTone;
    },
    displayStepReminder() {
      if (this.followUpNotify?.kind === "exorcist") {
        const targetLabel = this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        );
        const actorLabel = this.formatPlayerLabel(
          this.followUpNotify.actorIndex,
        );
        return this.copyText("nightFollowUpExorcistReminder", {
          target: targetLabel,
          actor: actorLabel,
        });
      }
      if (this.snakeCopy) return this.snakeCopy.guide;
      if (this.followUpNotify?.kind === "cerenovus") {
        const targetLabel = this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        );
        const actorLabel = this.formatPlayerLabel(
          this.followUpNotify.actorIndex,
        );
        const roleName =
          this.roles.get(this.followUpNotify.characterId)?.name ||
          this.selectedActionCharacterName ||
          "";
        return this.copyText("nightFollowUpCerenovusReminder", {
          target: targetLabel,
          actor: actorLabel,
          roleName,
        });
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        const targetLabel = this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        );
        const actorLabel = this.formatPlayerLabel(
          this.followUpNotify.actorIndex,
        );
        return this.copyText("nightFollowUpNightwatchmanReminder", {
          target: targetLabel,
          actor: actorLabel,
        });
      }
      if (this.followUpNotify?.kind === "widow") {
        const knowsIndex = this.widowNotifyTargetIndex;
        if (knowsIndex >= 0) {
          return this.copyText("nightFollowUpWidowReminderChosen", {
            target: this.formatPlayerLabel(knowsIndex),
          });
        }
        return this.copyText("nightFollowUpWidowReminderPending");
      }
      if (this.followUpNotify?.kind === "fanggu") {
        return this.copyText("nightFollowUpFangguReminder", {
          target: this.formatPlayerLabel(this.followUpNotify.targetIndex),
        });
      }
      if (this.lunaticOtherNightHeadline) {
        return this.lunaticOtherNightHeadline;
      }
      return this.currentStep?.reminder || "";
    },
    lunaticOtherNightHeadline() {
      const step = this.currentStep;
      if (
        !step ||
        step.roleId !== "lunatic" ||
        this.storyteller.phase !== "otherNight"
      ) {
        return "";
      }
      const nonTravelers = this.players.filter(
        (p) => p.role?.team !== "traveler",
      ).length;
      const evalInfo = evaluateLunaticNight({
        players: this.players,
        night: this.storyteller.night || 1,
        nonTravelers,
        edition: this.edition,
        roles: this.roles,
      });
      const perceivedText = evalInfo.perceivedDemonName
        ? `（${evalInfo.perceivedDemonName}）`
        : "";
      if (step.action?.poMode) {
        return step.action.poCharged
          ? this.copyText("helperLunaticPoChargedHeadline", {
              perceived: perceivedText,
            })
          : this.copyText("helperLunaticPoNormalHeadline", {
              perceived: perceivedText,
            });
      }
      if (step.action?.players) {
        return this.copyText("helperLunaticSelectHeadline", {
          perceived: perceivedText,
          count: step.action.players,
        });
      }
      return this.copyText("helperLunaticNoTargetHeadline", {
        perceived: perceivedText,
      });
    },
    currentStepRole() {
      if (!this.currentStep || !this.currentStep.roleId) return null;
      if (this.followUpNotify?.kind === "exorcist") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role ||
          this.roles.get(this.followUpNotify.demonRoleId) ||
          null
        );
      }
      if (this.followUpNotify?.kind === "snakecharmer") {
        if (this.followUpNotify.stage === "newDemon") {
          return (
            this.roles.get(this.followUpNotify.newDemonRoleId) ||
            this.players[this.followUpNotify.actorIndex]?.role ||
            null
          );
        }
        return (
          this.roles.get(this.followUpNotify.newCharmerRoleId) ||
          this.players[this.followUpNotify.targetIndex]?.role ||
          null
        );
      }
      if (this.followUpNotify?.kind === "cerenovus") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role ||
          this.roles.get("cerenovus") ||
          null
        );
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role ||
          this.roles.get("nightwatchman") ||
          null
        );
      }
      if (this.followUpNotify?.kind === "widow") {
        const knowsIndex = this.widowNotifyTargetIndex;
        return (
          (knowsIndex >= 0 && this.players[knowsIndex]?.role) ||
          this.roles.get("widow") ||
          null
        );
      }
      if (this.followUpNotify?.kind === "fanggu") {
        return (
          this.roles.get("fanggu") ||
          this.players[this.followUpNotify.targetIndex]?.role ||
          null
        );
      }
      if (this.currentStep.isRoleChangeNotify) {
        return this.players[this.currentStep.sourcePlayerIndex]?.role || null;
      }
      if (["drunk", "marionette"].includes(this.currentStep.sourceRoleId)) {
        return (
          this.roles.get(this.currentStep.sourceRoleId) ||
          this.roles.get(this.currentStep.roleId) ||
          null
        );
      }
      return this.roles.get(this.currentStep.roleId) || null;
    },
    currentStepPerceivedRole() {
      if (
        !this.currentStep ||
        this.followUpNotify ||
        this.currentStep.isRoleChangeNotify
      ) {
        return null;
      }
      const sourceRoleId = this.currentStep.sourceRoleId;
      if (["drunk", "marionette"].includes(sourceRoleId)) {
        if (
          this.currentStep.roleId &&
          this.currentStep.roleId !== sourceRoleId
        ) {
          return this.roles.get(this.currentStep.roleId) || null;
        }
        return null;
      }
      if (["lunatic", "wudaozhe"].includes(sourceRoleId)) {
        const player = this.players[this.currentStep.sourcePlayerIndex];
        const perceived = player?.gainedRole;
        if (perceived?.id && perceived.id !== sourceRoleId) {
          return this.roles.get(perceived.id) || perceived;
        }
      }
      return null;
    },
    currentStepPerceivedIconUrl() {
      const role = this.currentStepPerceivedRole;
      if (!role || !role.id) return "";
      if (role.image && this.grimoire?.isImageOptIn) {
        return role.image;
      }
      try {
        return require(`@/assets/icons/${role.imageAlt || role.id}.png`);
      } catch (e) {
        return "";
      }
    },
    currentStepAlignment() {
      if (!this.currentStep) return "";
      if (this.followUpNotify) {
        if (this.followUpNotify.kind === "widow") {
          const knowsIndex = this.widowNotifyTargetIndex;
          if (knowsIndex >= 0 && this.players[knowsIndex]) {
            return getPlayerAlignment(this.players[knowsIndex]);
          }
          return "evil";
        }
        if (
          this.followUpNotify.kind === "snakecharmer" &&
          this.followUpNotify.stage === "newDemon"
        ) {
          const actorPlayer = this.players[this.followUpNotify.actorIndex];
          if (actorPlayer) return getPlayerAlignment(actorPlayer);
          return this.followUpNotify.newDemonAlignment || "evil";
        }
        const targetPlayer = this.players[this.followUpNotify.targetIndex];
        if (targetPlayer) return getPlayerAlignment(targetPlayer);
        if (this.followUpNotify.kind === "snakecharmer") {
          return this.followUpNotify.newCharmerAlignment || "good";
        }
        return "evil";
      }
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
      if (this.followUpNotify?.kind === "exorcist") {
        return this.formatPlayerLabel(this.followUpNotify.targetIndex);
      }
      if (this.followUpNotify?.kind === "snakecharmer") {
        const index =
          this.followUpNotify.stage === "newDemon"
            ? this.followUpNotify.actorIndex
            : this.followUpNotify.targetIndex;
        return this.formatPlayerLabel(index);
      }
      if (
        this.followUpNotify?.kind === "cerenovus" ||
        this.followUpNotify?.kind === "nightwatchman" ||
        this.followUpNotify?.kind === "fanggu"
      ) {
        return this.formatPlayerLabel(this.followUpNotify.targetIndex);
      }
      if (this.followUpNotify?.kind === "widow") {
        const knowsIndex = this.widowNotifyTargetIndex;
        return knowsIndex >= 0 ? this.formatPlayerLabel(knowsIndex) : "";
      }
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
        return this.copyText("nightSageVortoxGuide");
      }
      if (this.currentStep.informationPolicy === "arbitrary") {
        return this.copyText("nightSageArbitraryGuide");
      }
      if (this.sageKillerIndex >= 0) {
        return this.displayedTargetIndexes.length >= 2
          ? this.copyText("nightSageReadyGuide")
          : this.copyText("nightSageNeedDecoyGuide");
      }
      return this.copyText("nightSageDefaultGuide");
    },
    currentDemonKillDecision() {
      return this.currentSelection.demonKillDecision === "allow"
        ? "allow"
        : "block";
    },
    requiredTargetCount() {
      const action = this.currentStep?.action;
      if (!action || !action.players) return 0;
      if (
        action.allowZeroOutsiders &&
        this.currentSelection.librarianZeroOutsiders
      ) {
        return 0;
      }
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
      if (this.currentStep?.action?.soloOffer) return "今晚是否照看小怪宝？";
      if (this.currentStep?.roleId === "gossip") {
        const note = (this.storyteller.gossipNote || "").trim();
        return note || this.copyText("gossipPrompt");
      }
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
      return this.currentStep?.action?.confirmUseIcon || "";
    },
    arbitraryInfoTone() {
      return ["poisoned", "both"].includes(this.currentStep?.healthStatus)
        ? "danger"
        : "warning";
    },
    shugenjaDirections() {
      return SHUGENJA_DIRECTIONS;
    },
    generalSignals() {
      return GENERAL_SIGNALS;
    },
    selectedGeneralSignal() {
      const chosen = this.currentSelection.secretWord;
      return GENERAL_SIGNALS.includes(chosen) ? chosen : "";
    },
    fearmongerAnnounceNotice() {
      if (this.currentStep?.roleId !== "fearmonger") return null;
      const targetIndex = this.currentSelection.playerIndexes[0];
      const target = this.players[targetIndex];
      if (!target) return null;
      const sourceIndex =
        this.currentStep.sourcePlayerIndex ??
        this.currentStep.actorIndexes?.[0];
      const source = this.players[sourceIndex];
      const sourceKey = source?.storytellerId || source?.id || String(sourceIndex);
      const targetKey = target.storytellerId || target.id || String(targetIndex);
      const changed = isFearmongerTargetChanged(
        this.roleStates?.[sourceKey],
        targetKey,
      );
      return {
        changed,
        text: changed
          ? "目标已变更，请公开宣布恐惧之灵选择了新玩家"
          : "与上次目标相同，无需公开宣布",
      };
    },
    directionOptions() {
      const step = this.currentStep;
      return directions(
        this.players,
        step.sourcePlayerIndex,
        step.informationPolicy,
        this.roles,
      );
    },
    selectedShugenjaDirection() {
      const chosen = this.currentSelection.secretWord;
      if (SHUGENJA_DIRECTIONS.includes(chosen)) return chosen;
      return this.directionOptions.length === 1
        ? this.directionOptions[0]
        : "";
    },
    roleChoices() {
      const step = this.currentStep;
      const selection = this.currentSelection;
      if (step.roleId === "hatter") {
        return teaGuests(this.players, this.roles).map(({ index, team }) => ({
          key: String(index),
          label: index + 1 + "号 " + this.players[index].role.name,
          roles: Array.from(this.roles.values()).filter(
            (role) =>
              role.team === team &&
              !this.players.some((p) => p.role.id === role.id) &&
              !Object.entries(selection.characterSlots).some(
                ([key, id]) => key !== String(index) && id === role.id,
              ),
          ),
        }));
      }
      const i = awakeningTarget(
        step,
        selection.playerIndexes,
        this.players,
        this.roles,
      );
      return i < 0
        ? []
        : [
            {
              key: "awaken",
              label: i + 1 + "号 悟道者",
              roles: awakeningRoles(this.players, this.roles),
            },
          ];
    },
    alchemistChoices() {
      return absentMinions(this.players, this.roles);
    },
    showInteractiveCard() {
      if (!this.currentStep) return false;
      if (this.currentStep.action?.soloOffer) return true;
      if (this.followUpNotify) {
        return this.followUpNotify.kind === "widow";
      }
      return Boolean(
        ["shugenja", "general", "hatter", "wudaozhe"].includes(this.currentStep.roleId) ||
          this.currentStep.roleId === "philosopher" ||
          this.currentStep.roleId === "courtier" ||
          this.isEngineerStep ||
          this.requiresUseConfirmation ||
          (this.currentStep.action &&
            (this.currentStep.action.players ||
              this.currentStep.action.characters)),
      );
    },
    hasInteractiveTarget() {
      if (!this.currentStep) return false;
      if (
        this.vigormortisPoisonStepActive ||
        this.hasUseConfirmation ||
        this.currentStep.roleId === "philosopher" ||
        this.currentStep.roleId === "courtier"
      ) {
        return true;
      }
      return Boolean(
        this.currentStep.action && this.currentStep.action.players,
      );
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
          return null;
        }
        return {
          kind: "chambermaid",
          headline: this.copyText("helperChambermaidHeadline", {
            count: info.count,
          }),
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
        if (!info.lastSeen) {
          return null;
        }
        const availableText = info.availableTeams.length
          ? info.availableTeams
              .map((t) => BALLOONIST_TEAM_LABELS[t] || t)
              .join("、")
          : "无";
        const lastTeamLabel =
          info.lastSeen.teamLabel ||
          BALLOONIST_TEAM_LABELS[info.lastSeenTeam] ||
          "未知类型";
        return {
          kind: "balloonist",
          headline: this.copyText("helperBalloonistOtherHeadline", {
            lastTeam: lastTeamLabel,
            lastPlayer: info.lastSeen.label,
            teams: availableText,
          }),
          detail: "",
          warnings: [],
        };
      }
      if (step.roleId === "amnesiac") {
        return {
          kind: "amnesiac",
          headline: this.copyText("helperAmnesiacHeadline"),
          detail: this.storyteller.amnesiacNote
            ? this.copyText("helperAmnesiacDetailWithNote", {
                note: this.storyteller.amnesiacNote,
              })
            : this.copyText("helperAmnesiacDetailEmpty"),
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
          roles: this.roles,
        });
        const perceivedText = evalInfo.perceivedDemonName
          ? `（${evalInfo.perceivedDemonName}）`
          : "";
        const { minions, limit, puppet, neighbors } =
          this.$store.getters["storyteller/lunaticTeam"];
        const fakeMinionLabels = minions.map((i) => this.formatPlayerLabel(i));
        const fakeBluffNames = (this.storyteller.setup?.lunaticBluffIds || [])
          .map((id) => this.roles.get(id)?.name)
          .filter(Boolean);
        const canAdjustFakeInfo =
          this.storyteller.phase === "firstNight" && !evalInfo.isTeensyville;
        const detailParts = [
          evalInfo.demonLabel
            ? this.copyText("helperLunaticInformDemon", {
                demon: evalInfo.demonLabel,
                lunatic: evalInfo.lunaticLabel,
              })
            : this.copyText("helperLunaticSeatDetail", {
                lunatic: evalInfo.lunaticLabel,
              }),
        ];
        const isOtherNight = this.storyteller.phase === "otherNight";
        const headline =
          !isOtherNight && evalInfo.isTeensyville
            ? this.copyText("helperLunaticTeensyHeadline", {
                perceived: perceivedText,
              })
            : "";
        const detail =
          isOtherNight || canAdjustFakeInfo ? "" : detailParts.join("；");
        const warnings = evalInfo.isNonNightKillingPerceived
          ? [this.copyText("helperLunaticNonKillingWarning")]
          : evalInfo.needsFirstNightAttackChoice
          ? [this.copyText("helperLunaticFirstNightAttackWarning")]
          : [];
        if (!canAdjustFakeInfo && !headline && !detail && !warnings.length) {
          return null;
        }
        return {
          kind: "lunatic",
          canAdjustFakeInfo,
          fakeMinionLabels,
          fakeBluffNames,
          maxMinions: limit,
          showPuppet: neighbors.length > 0,
          puppetLabel: puppet >= 0 ? this.formatPlayerLabel(puppet) : "",
          pickingPuppet: this.storyteller.selectingLunaticMinions === "marionette",
          headline,
          detail,
          warnings,
        };
      }
      if (step.roleId === "leviathan") {
        const nextDay = Math.min(Math.max(1, this.storyteller.night || 1), 5);
        return {
          kind: "leviathan",
          headline: this.copyText("helperLeviathanHeadline", {
            day: nextDay,
            goodExecutions: this.leviathanStatus.goodExecutions,
          }),
          detail: this.copyText("helperLeviathanDetail", { day: nextDay }),
          warnings:
            nextDay >= 5 ? [this.copyText("helperLeviathanDay5Warning")] : [],
        };
      }
      return null;
    },
    bmrNightHelper() {
      const step = this.currentStep;
      if (!step) return null;
      const selected = this.currentSelection.playerIndexes || [];
      const warnings = [];
      let headline = "";
      let detail = "";

      // Global Goon trigger alert on any player-choosing step
      const goonTrigger = findActiveGoonTrigger({
        players: this.players,
        roles: this.roles,
        step,
        selectedPlayerIndexes: selected,
        night: this.storyteller.night || 1,
      });
      if (goonTrigger) {
        const isAssassin = step.roleId === "assassin";
        warnings.push(
          this.copyText("helperGoonTriggerWarning", {
            goon: goonTrigger.goonLabel,
            actor: goonTrigger.actorLabel,
            alignment: goonTrigger.newAlignment === "evil" ? "邪恶" : "善良",
            outcome: isAssassin ? "，但刺客仍会击杀莽夫！" : "，本次能力失效！",
          }),
        );
      }

      // Real Demon step: show Lunatic identity on demon-info and attack targets if any
      if (step.roleId === "demon-info") {
        const lunaticIdx = this.players.findIndex(
          (p) => getPlayerRealRoleId(p, this.roles) === "lunatic",
        );
        if (lunaticIdx >= 0) {
          warnings.push(
            this.copyText("helperDemonInfoLunaticWarning", {
              lunatic: this.formatPlayerLabel(lunaticIdx),
            }),
          );
        }
      }
      if (step.team === "demon" && step.roleId !== "lunatic") {
        const lunaticAttacks = getLunaticAttackIndexes(
          this.players,
          this.roles,
        );
        if (lunaticAttacks.length) {
          const labels = lunaticAttacks
            .map((idx) => this.formatPlayerLabel(idx))
            .join("、");
          warnings.push(
            this.copyText("helperDemonLunaticAttacksWarning", {
              targets: labels,
            }),
          );
        } else if (
          didLunaticChooseNoTargetTonight({
            players: this.players,
            roles: this.roles,
            roleStates: this.storyteller?.roleStates,
            night: this.storyteller?.night || 1,
          })
        ) {
          warnings.push("疯子今晚没有选择目标");
        }
      }

      // Role-specific concise guidance
      if (step.roleId === "exorcist") {
        if (this.followUpNotify?.kind === "exorcist") return null;
        if (step.lastTargetKey) {
          const prevIdx = this.players.findIndex(
            (p, idx) =>
              (p.storytellerId || p.id || String(idx)) === step.lastTargetKey,
          );
          if (prevIdx >= 0) {
            detail = this.copyText("helperPrevNightNoRepeatDetail", {
              player: this.formatPlayerLabel(prevIdx),
            });
          }
        }
        if (selected.length) {
          const target = this.players[selected[0]];
          if (!step.abilityActive) {
            headline = this.copyText("helperExorcistInactiveHeadline");
          } else if (target?.role?.team === "demon") {
            headline = this.copyText("helperExorcistHitHeadline", {
              target: this.formatPlayerLabel(selected[0]),
            });
            warnings.push(this.copyText("helperExorcistHitWarning"));
          }
        }
      } else if (step.roleId === "devilsadvocate") {
        if (step.lastTargetKey) {
          const prevIdx = this.players.findIndex(
            (p, idx) =>
              (p.storytellerId || p.id || String(idx)) === step.lastTargetKey,
          );
          if (prevIdx >= 0) {
            detail = this.copyText("helperPrevNightNoRepeatDetail", {
              player: this.formatPlayerLabel(prevIdx),
            });
          }
        }
      } else if (step.roleId === "gambler") {
        if (selected.length && this.currentSelection.characterId) {
          const gamblerIndex =
            step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
          const ev = evaluateGamblerGuess({
            gambler: this.players[gamblerIndex],
            gamblerIndex,
            target: this.players[selected[0]],
            targetIndex: selected[0],
            guessedRoleId: this.currentSelection.characterId,
            roles: this.roles,
            roleStates: this.storyteller.roleStates,
          });
          if (ev) {
            headline = ev.correct
              ? this.copyText("helperGamblerCorrectHeadline", {
                  target: ev.targetLabel,
                  roleName: ev.realRoleName,
                })
              : this.copyText("helperGamblerWrongHeadline", {
                  target: ev.targetLabel,
                  roleName: ev.realRoleName,
                });
            if (!ev.correct) {
              warnings.push(
                ev.gamblerDies
                  ? this.copyText("helperGamblerDiesWarning")
                  : this.copyText("helperGamblerProtectedWarning", {
                      reason: ev.protection?.reason || "保护",
                    }),
              );
            }
          }
        }
      } else if (step.roleId === "professor") {
        if (selected.length) {
          const target = this.players[selected[0]];
          const isTownsfolk =
            getPlayerRealTeam(target, this.roles) === "townsfolk";
          headline = isTownsfolk
            ? this.copyText("helperProfessorSuccessHeadline", {
                target: this.formatPlayerLabel(selected[0]),
                roleName: target?.role?.name || "",
              })
            : this.copyText("helperProfessorFailHeadline", {
                target: this.formatPlayerLabel(selected[0]),
                roleName: target?.role?.name || "",
              });
        }
      } else if (step.roleId === "moonchild") {
        const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
        const actor = actorIdx >= 0 ? this.players[actorIdx] : null;
        const key = actor?.storytellerId || actor?.id || String(actorIdx);
        const runtime = this.storyteller.roleStates?.[key] || {};
        const targetIdx = this.players.findIndex(
          (p, idx) =>
            (p.storytellerId || p.id || String(idx)) ===
            runtime.moonchildTargetKey,
        );
        if (targetIdx >= 0) {
          const isGood = getPlayerAlignment(this.players[targetIdx]) === "good";
          headline = this.copyText("helperMoonchildHeadline", {
            target: this.formatPlayerLabel(targetIdx),
            alignment: isGood ? "善良" : "邪恶",
          });
          detail = isGood
            ? this.copyText("helperMoonchildGoodDetail")
            : this.copyText("helperMoonchildEvilDetail");
        }
      } else if (step.roleId === "zombuul") {
        const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
        if (
          actorIdx >= 0 &&
          isZombuulFakeDead(this.players[actorIdx], this.roles)
        ) {
          headline = this.copyText("helperZombuulFakeDeadHeadline");
        }
      } else if (step.roleId === "pukka") {
        if (this.storyteller.phase === "otherNight") {
          const prevPoisoned = getPukkaPoisonedIndexes(
            this.players,
            this.roles,
          );
          if (prevPoisoned.length) {
            const labels = prevPoisoned
              .map((idx) => this.formatPlayerLabel(idx))
              .join("、");
            headline = this.copyText("helperPukkaPoisonedHeadline", {
              targets: labels,
            });
            prevPoisoned.forEach((idx) => {
              const prot = evaluateNightKillProtection({
                target: this.players[idx],
                targetIndex: idx,
                roles: this.roles,
                roleStates: this.storyteller.roleStates,
                isDemonKill: true,
              });
              if (!prot.dies && prot.reason) {
                warnings.push(`${this.formatPlayerLabel(idx)}：${prot.reason}`);
              }
            });
          }
        }
      } else if (step.roleId === "po") {
        headline = step.poCharged
          ? this.copyText("helperPoChargedHeadline")
          : this.copyText("helperPoNormalHeadline");
      }

      // Kill-protection preview for night killing roles
      if (
        ["zombuul", "shabaloth", "po", "gossip", "godfather"].includes(
          step.roleId,
        ) &&
        step.abilityActive &&
        selected.length
      ) {
        const isDemonKill = ["zombuul", "shabaloth", "po"].includes(
          step.roleId,
        );
        selected.forEach((idx) => {
          const prot = evaluateNightKillProtection({
            target: this.players[idx],
            targetIndex: idx,
            roles: this.roles,
            roleStates: this.storyteller.roleStates,
            isDemonKill,
          });
          if ((!prot.dies || prot.killsFakeDeadZombuul) && prot.reason) {
            warnings.push(`${this.formatPlayerLabel(idx)}：${prot.reason}`);
          }
        });
      }

      if (!headline && !detail && !warnings.length) return null;
      return { headline, detail, warnings };
    },
    sailorDrunkChoiceVisible() {
      if (
        !this.currentStep ||
        this.currentStep.action?.selectionMode !== "sailor"
      ) {
        return false;
      }
      const selected = this.currentSelection.playerIndexes || [];
      if (!selected.length) return false;
      const sailorIndex =
        this.currentStep.sourcePlayerIndex ??
        this.currentStep.actorIndexes?.[0];
      return selected[0] !== sailorIndex;
    },
    effectiveSailorDrunkMode() {
      if (this.currentSelection.bmrOption) {
        return this.currentSelection.bmrOption;
      }
      const sailorIndex =
        this.currentStep?.sourcePlayerIndex ??
        this.currentStep?.actorIndexes?.[0];
      return defaultSailorDrunkMode({
        sailorIndex,
        targetIndex: this.currentSelection.playerIndexes?.[0],
        players: this.players,
      });
    },
    innkeeperDrunkChoiceVisible() {
      return Boolean(
        (this.currentStep?.action?.selectionMode === "innkeeper" ||
          this.currentStep?.roleId === "dianxiaoer") &&
          (this.currentSelection.playerIndexes || []).length === 2,
      );
    },
    effectiveInnkeeperDrunkIndex() {
      const selected = this.currentSelection.playerIndexes || [];
      if (selected.includes(this.currentSelection.bmrSecondaryIndex)) {
        return this.currentSelection.bmrSecondaryIndex;
      }
      return selected[0] ?? -1;
    },
    shabalothRegurgitateCandidates() {
      if (
        !this.currentStep ||
        this.currentStep.action?.selectionMode !== "shabaloth"
      ) {
        return [];
      }
      const actorIdx =
        this.currentStep.sourcePlayerIndex ??
        this.currentStep.actorIndexes?.[0] ??
        -1;
      const actor = actorIdx >= 0 ? this.players[actorIdx] : null;
      const key = actor?.storytellerId || actor?.id || String(actorIdx);
      return getShabalothRegurgitateCandidates({
        players: this.players,
        roles: this.roles,
        runtime: this.storyteller.roleStates?.[key] || {},
        night: this.storyteller.night || 2,
      });
    },
    isAlHadikhiaStep() {
      return (
        this.currentStep?.action?.selectionMode === "alhadikhia" &&
        this.currentStep?.roleId === "alhadikhia"
      );
    },
    currentAlHadikhiaChoices() {
      const choices = this.currentSelection.alhadikhiaChoices;
      return Array.isArray(choices) && choices.length === 3
        ? choices
        : ["", "", ""];
    },
    alhadikhiaPreview() {
      if (!this.isAlHadikhiaStep) return null;
      return resolveAlHadikhiaOutcome({
        players: this.players,
        selectedPlayerIndexes: this.currentSelection.playerIndexes,
        choices: this.currentAlHadikhiaChoices,
        roles: this.roles,
      });
    },
    isEngineerStep() {
      return Boolean(this.currentStep?.action?.engineerMode);
    },
    engineerMinionSlots() {
      return this.players
        .map((p, idx) => (p.role?.team === "minion" ? idx : -1))
        .filter((idx) => idx >= 0);
    },
    engineerMinionCount() {
      return this.engineerMinionSlots.length;
    },
    huntsmanHitDamsel() {
      if (
        this.currentStep?.action?.characterOnHitRoleId !== "damsel" ||
        !this.currentStep?.abilityActive
      ) {
        return false;
      }
      const idx = this.currentSelection.playerIndexes?.[0];
      return idx !== undefined && this.players[idx]?.role?.id === "damsel";
    },
    isMezephelesStep() {
      return Boolean(this.currentStep?.action?.mezephelesMode);
    },
    mezephelesSavedWord() {
      const idx =
        this.currentStep?.sourcePlayerIndex ??
        this.currentStep?.actorIndexes?.[0] ??
        -1;
      const actor = idx >= 0 ? this.players[idx] : null;
      const key = actor?.storytellerId || actor?.id || String(idx);
      return this.storyteller.roleStates?.[key]?.secretWord || "";
    },
    isPitHagDamselJinx() {
      return Boolean(
        this.currentStep?.roleId === "pithag" &&
          this.currentSelection.characterId === "damsel",
      );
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
    characterChoiceLabel() {
      const name = this.selectedActionCharacterName;
      if (name) return name;
      return this.currentStep.roleId === "pithag" ||
        this.currentStep.roleId === "cerenovus"
        ? "选择角色"
        : "选择目标角色";
    },
    isCurrentStepSkipDisabled() {
      return ["lilmonsta-hold", "bountyhunter-evil"].includes(
        this.currentStep?.type,
      );
    },
    xaanTonightTriggered() {
      return (
        this.currentStep?.roleId === "xaan" &&
        this.storyteller.night > 0 &&
        this.storyteller.night === this.storyteller.initialOutsiderCount &&
        this.currentStep?.abilityActive !== false
      );
    },
    scriptMinionRoles() {
      return Array.from(this.roles.values()).filter(
        (role) => role && role.team === "minion",
      );
    },
    typhonActiveSeats() {
      if (this.currentStep?.type !== "typhon-setup") return [];
      const base = Array.isArray(this.currentStep.targetIndexes)
        ? this.currentStep.targetIndexes
        : [];
      if (!this.typhonReverse || !base.length) return base;
      const demonIndex = this.players.findIndex(
        (p) => p.role?.id === "lordoftyphon",
      );
      if (demonIndex < 0) return base;
      const n = this.players.length;
      const seats = [];
      for (let i = 0; i < base.length; i += 1) {
        const dist = Math.floor(i / 2) + 1;
        const dir = i % 2 === 0 ? -1 : 1;
        seats.push((demonIndex + dir * dist + n) % n);
      }
      return seats;
    },
    typhonCanToggleReverse() {
      return (
        this.currentStep?.type === "typhon-setup" &&
        this.typhonActiveSeats.length % 2 === 1
      );
    },
    canSubmitTyphonConvert() {
      const seats = this.typhonActiveSeats;
      if (!seats.length || this.typhonMinionIds.length !== seats.length) {
        return false;
      }
      if (this.typhonMinionIds.some((id) => !id)) return false;
      return new Set(this.typhonMinionIds).size === seats.length;
    },
  },
  methods: {
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    selectSingleNightPlayer(index) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionPlayers", [index]);
    },
    syncTyphonMinionDefaults() {
      const seats = this.typhonActiveSeats;
      if (!seats.length) {
        this.typhonMinionIds = [];
        return;
      }
      const minions = this.scriptMinionRoles.map((r) => r.id);
      this.typhonMinionIds = seats.map((seatIdx, idx) => {
        const currentRole = this.players[seatIdx]?.role;
        if (currentRole?.team === "minion") return currentRole.id;
        return minions[idx] || "";
      });
    },
    setTyphonMinionId(idx, roleId) {
      const next = [...this.typhonMinionIds];
      next[idx] = roleId;
      this.typhonMinionIds = next;
    },
    toggleTyphonReverse() {
      this.typhonReverse = !this.typhonReverse;
      this.syncTyphonMinionDefaults();
    },
    applyTyphonConvert() {
      if (!this.canSubmitTyphonConvert || !this.currentStep) return;
      this.$store.dispatch("storyteller/convertTyphon", {
        step: this.currentStep,
        minionIds: [...this.typhonMinionIds],
        reverse: this.typhonReverse,
      });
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
    setBmrOption(option) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionBmrOption", {
        stepId: this.currentStep.id,
        option,
      });
    },
    setBmrSecondaryIndex(playerIndex) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionBmrSecondaryIndex", {
        stepId: this.currentStep.id,
        playerIndex,
        playerIndexes:
          this.currentSelection?.stepId === this.currentStep.id
            ? this.currentSelection.playerIndexes
            : undefined,
      });
    },
    togglePoCharge() {
      if (!this.currentStep) return;
      const next = this.currentSelection.bmrOption === "charge" ? "" : "charge";
      this.$store.commit("storyteller/setSelectionBmrOption", {
        stepId: this.currentStep.id,
        option: next,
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
    closeArbitraryDeathPanel() {
      this.$store.dispatch("storyteller/closeArbitraryDeathPanel");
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
    undoArbitraryDeathPlayer(playerKey) {
      this.$store.dispatch("storyteller/undoArbitraryDeathPlayer", playerKey);
    },
    setWidowKnowsPlayer(playerIndex) {
      this.$store.dispatch("storyteller/setWidowKnowsPlayer", playerIndex);
    },
    toggleLunaticMinionsConfiguration(mode) {
      if (this.storyteller.selectingLunaticMinions === mode) {
        this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginLunaticMinionsConfiguration", mode);
      }
    },
    onAmnesiacNoteInput(value) {
      this.$store.dispatch("storyteller/updateAmnesiacNote", value);
    },
    setAlHadikhiaChoice(slotIndex, choice) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionAlhadikhiaChoice", {
        stepId: this.currentStep.id,
        slotIndex,
        choice,
      });
    },
    setEngineerTargetTeam(team) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionEngineerTargetTeam", {
        stepId: this.currentStep.id,
        team,
      });
    },
    engineerMinionName(idx) {
      return this.roles.get(this.currentSelection.engineerCharacterIds?.[idx])
        ?.name;
    },
    setRoleChoice(slotKey, characterId) {
      this.$store.commit("storyteller/setSelectionCharacterSlot", {
        stepId: this.currentStep.id,
        slotKey,
        characterId,
      });
    },
    setNightWord(secretWord) {
      if (!this.currentStep) return;
      this.$store.commit("storyteller/setSelectionSecretWord", {
        stepId: this.currentStep.id,
        secretWord,
      });
    },
    setPitHagDamselTarget(rawValue) {
      if (!this.currentStep) return;
      const idx = rawValue === "" ? -1 : Number(rawValue);
      this.$store.commit("storyteller/setSelectionDamselTargetIndex", {
        stepId: this.currentStep.id,
        playerIndex: Number.isInteger(idx) ? idx : -1,
      });
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.fitted-title-row {
  flex-wrap: nowrap;

  .team-pill {
    flex-shrink: 0;
    white-space: nowrap;
  }
}

.fitted-role-title {
  min-width: 0;
  flex: 0 1 auto;
  overflow-wrap: anywhere;
}

/* =========================================================
   NIGHT: Hero + Badges + Reminder + Target Picker
   ========================================================= */
.step-perceived-badge {
  position: absolute;
  top: -8%;
  right: -10%;
  width: 48%;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  box-sizing: border-box;
  background: radial-gradient(
    circle at 35% 28%,
    rgba(49, 41, 72, 0.96) 0%,
    rgba(24, 20, 38, 0.96) 70%,
    rgba(14, 12, 24, 0.98) 100%
  );
  border: 1.5px solid #c4b5e8;
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.8),
    0 0 0 1.5px rgba(18, 14, 28, 0.92),
    0 0 10px rgba(167, 139, 250, 0.48),
    inset 0 1px 1px rgba(236, 228, 255, 0.45);
  z-index: 2;
  pointer-events: none;

  &:after {
    content: "";
    position: absolute;
    inset: 1.5px;
    border-radius: 50%;
    border: 1px solid rgba(196, 181, 232, 0.45);
    pointer-events: none;
  }
}

.step-perceived-badge-icon {
  position: absolute;
  inset: 10%;
  background-position: center center;
  background-repeat: no-repeat;
  background-size: contain;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
}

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

  &.innkeeper-hint-row {
    margin-top: 4px;
  }

  &.is-inline-row {
    flex-direction: row;
    align-items: center;
    gap: 8px;

    .inline-prompt {
      flex-shrink: 0;
      white-space: nowrap;
    }

    .tb-choice-chips.is-single-row {
      min-width: 0;
    }
  }
}

.inline-prompt.is-subtle {
  gap: 4px;
  font-size: 62%;
}

.confirm-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 5px 10px;
}

.confirm-target-inline {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 100%;
}

.tb-choice-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;

  &.is-single-row {
    flex-wrap: nowrap;
    overflow-x: auto;

    .tb-choice-chip {
      flex-shrink: 0;
      white-space: nowrap;
    }
  }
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

.char-pick-slots.four-slots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.target-chip {
  &.is-selectable {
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

  &.is-drunk-picked {
    border-color: #e4b566;
    background: rgba(216, 162, 74, 0.28);
    color: #fff6e0;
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

.hub-actions.night-complete-actions {
  justify-content: center;
  gap: 10px;

  .hub-btn {
    flex: 0 0 96px;
    width: 96px;
  }

  .hub-btn.dawn-btn {
    border-color: #fff2cf;
    background: linear-gradient(
      180deg,
      rgba(#f3dca8, 0.94),
      rgba(#c4984c, 0.94)
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 252, 240, 0.65),
      0 3px 12px rgba(0, 0, 0, 0.55);
    color: #241608;
    text-shadow: 0 1px 0 rgba(255, 245, 220, 0.45);

    &:hover:not(:disabled) {
      border-color: #ffffff;
      background: linear-gradient(
        180deg,
        rgba(#fae8bc, 0.98),
        rgba(#d4a858, 0.98)
      );
      color: #180e04;
    }
  }
}

.alhadikhia-order-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(236, 192, 98, 0.24);
  border: 1px solid rgba(247, 215, 136, 0.65);
  color: #f7d788;
  font-size: 11px;
  font-weight: 700;
  margin-right: 4px;
}

.alhadikhia-choice-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}

.alhadikhia-choice-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(20, 16, 28, 0.6);
  border: 1px solid rgba(247, 215, 136, 0.16);
}

.alhadikhia-player-tag {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: #f1ead8;
}

.ybkh-sub-tag {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: #aaa;
}

.alhadikhia-choice-btns {
  display: flex;
  gap: 6px;
}

.ybkh-choice-btn {
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid rgba(247, 215, 136, 0.25);
  background: rgba(255, 255, 255, 0.05);
  color: #dcdcdc;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-color: rgba(247, 215, 136, 0.6);
    color: #f7d788;
  }

  &.active {
    border-color: rgba(247, 215, 136, 0.9);
    background: rgba(236, 192, 98, 0.24);
    color: #f7d788;
  }

  &.danger.active {
    border-color: rgba(224, 118, 108, 0.85);
    background: rgba(160, 42, 42, 0.35);
    color: #ffd4ce;
  }
}

.ybkh-preview-banner {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 7px;
  font-size: 12px;
  background: rgba(236, 192, 98, 0.12);
  border: 1px solid rgba(247, 215, 136, 0.32);
  color: #f3d999;

  &.is-all-dead {
    background: rgba(160, 42, 42, 0.28);
    border-color: rgba(232, 128, 118, 0.6);
    color: #ffe0da;
    font-weight: 600;
  }
}

.ybkh-role-select-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}

.ybkh-select,
.ybkh-text-input {
  width: 100%;
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid rgba(247, 215, 136, 0.28);
  background: rgba(16, 12, 24, 0.86);
  color: #f2ead8;
  font-size: 12.5px;

  &:focus {
    outline: none;
    border-color: rgba(247, 215, 136, 0.72);
  }
}

.lunatic-fn-adjust {
  gap: 5px;
  margin-top: 0;

  &:not(:first-child) {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid rgba(216, 178, 110, 0.18);
  }
}

.lunatic-adjust-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
}

.lunatic-adjust-label {
  flex: 0 0 auto;
  font-size: 11.5px;
  font-weight: 700;
  color: #f7d788;
  letter-spacing: 0.04em;
}

.lunatic-adjust-value {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  color: #f2e8d2;
  line-height: 1.35;
  word-break: break-word;

  &.is-picking {
    color: #ffe399;
    font-weight: 600;
  }

  &.is-empty {
    color: rgba(242, 232, 210, 0.56);
  }
}

.lunatic-adjust-btn {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgba(216, 178, 110, 0.44);
  background: rgba(34, 30, 42, 0.86);
  color: #f3e4c3;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    color 140ms ease,
    box-shadow 140ms ease;

  &:hover {
    border-color: rgba(247, 215, 136, 0.82);
    background: rgba(58, 48, 36, 0.92);
    color: #fff6dc;
  }

  &.active {
    border-color: #ffe299;
    background: linear-gradient(
      180deg,
      rgba(235, 188, 92, 0.92),
      rgba(168, 118, 34, 0.96)
    );
    color: #1f1407;
    box-shadow: 0 0 10px rgba(235, 182, 74, 0.42);

    &:hover {
      border-color: #fff3cb;
      background: linear-gradient(
        180deg,
        rgba(248, 204, 108, 0.96),
        rgba(182, 128, 38, 0.98)
      );
      color: #1a1004;
    }
  }
}

.typhon-convert-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 6px 0 8px;
}

.typhon-select-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.typhon-seat-label {
  font-size: 12px;
  color: #f3dca8;
  white-space: nowrap;
}

.typhon-minion-select {
  flex: 1;
  min-width: 0;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid rgba(216, 178, 110, 0.4);
  background: rgba(24, 20, 18, 0.92);
  color: #f5ebd6;
  font-size: 12px;
}
</style>
