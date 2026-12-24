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
        v-if="!arbitraryDeathWindowInfo.killedPlayers.length"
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
              <SeatText :text="formatPlayerLabel(item.playerIndex)" />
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
            <font-awesome-icon icon="bolt" />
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
        </div>
        <div class="step-identity">
          <div class="step-title-row">
            <h2 class="role-title">{{ displayStepTitle }}</h2>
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

      <div v-if="votingInfo" class="tb-info-helper">
        <div class="tb-info-headline">
          {{ currentStep.roleId === "flowergirl" ? "恶魔投票" : "爪牙提名" }} ·
          客观结果 {{ votingInfo.result }}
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
      <!-- Concise Status Badges -->
      <div
        v-else-if="currentStep.informationPolicy === 'false'"
        class="alert-pill danger compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>{{ copyText("vortoxAlert") }}</span>
      </div>
      <div
        v-else-if="
          currentStep.informationPolicy === 'arbitrary' &&
          !['drunk', 'marionette'].includes(currentStep.sourceRoleId)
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
      <SeatText
        v-if="displayStepReminder"
        tag="p"
        class="step-reminder"
        :text="displayStepReminder"
      />
      <div
        v-if="snakeCharmerScreen1Hint"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <SeatText :text="snakeCharmerScreen1Hint" />
      </div>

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
          <div class="lunatic-adjust-row">
            <span class="lunatic-adjust-label">爪牙</span>
            <span
              class="lunatic-adjust-value"
              :class="{
                'is-picking': storyteller.selectingLunaticMinions,
                'is-empty':
                  !storyteller.selectingLunaticMinions &&
                  !teensyNightHelper.fakeMinionLabels.length,
              }"
            >
              <SeatText
                :text="
                  storyteller.selectingLunaticMinions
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
              :class="{ active: storyteller.selectingLunaticMinions }"
              @click="toggleLunaticMinionsConfiguration"
            >
              <font-awesome-icon
                :icon="
                  storyteller.selectingLunaticMinions
                    ? 'check'
                    : 'hand-point-right'
                "
              />
              <span>{{
                storyteller.selectingLunaticMinions ? "完成" : "调整"
              }}</span>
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
              <SeatText :text="cand.label" />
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
              type="button"
              class="hub-btn grow"
              :class="selectedActionCharacterName ? 'primary' : 'secondary'"
              :aria-pressed="Boolean(selectedActionCharacterName)"
              @click="$emit('open-philosopher-choice')"
            >
              <font-awesome-icon icon="id-badge" />
              <span>
                {{
                  selectedActionCharacterName
                    ? `角色：${selectedActionCharacterName}`
                    : currentStep.roleId === "philosopher"
                    ? "选择善良角色"
                    : "选择角色"
                }}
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
                  无需选择目标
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
              v-if="currentStep.roleId === 'dianxiaoer'"
              class="inline-prompt"
            >
              先选熟客，再选醉酒玩家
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
                    @click="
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
                  无需选择目标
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
                    请选择一名邻近镇民中毒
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
                <span>依次为 1 / 2 / 3 号目标选择生死</span>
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
                  三人皆存活 → 触发规则：三名目标全部死亡
                </span>
                <span v-else>
                  结算预览：死亡 {{ alhadikhiaPreview.deaths.length }} 人，复活
                  {{ alhadikhiaPreview.revivals.length }} 人
                </span>
              </div>
            </div>

            <!-- YBKH: Engineer mode -->
            <div v-if="isEngineerStep" class="tb-imp-branch ybkh-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="cogs" />
                <span>工程师能力（每局限一次）</span>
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
                  {{ selectedActionCharacterName || "选择恶魔" }}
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
                <span>命中落难少女</span>
              </div>
              <button
                type="button"
                class="hub-btn full"
                :class="selectedActionCharacterName ? 'primary' : 'secondary'"
                @click="$emit('open-character-choice')"
              >
                {{ selectedActionCharacterName || "选择镇民" }}
              </button>
            </div>

            <!-- YBKH: Mezepheles secret word / conversion -->
            <div v-if="isMezephelesStep" class="tb-imp-branch ybkh-branch">
              <template v-if="storyteller.phase === 'firstNight'">
                <div class="inline-prompt">
                  <font-awesome-icon icon="key" />
                  <span>灵言师秘密关键词</span>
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
                    关键词：{{ mezephelesSavedWord || "未记录" }} ·
                    点选说出关键词的善良玩家（无则直接完成）
                  </span>
                </div>
              </template>
            </div>

            <!-- YBKH: Pit-Hag + Damsel Djinn jinx target override -->
            <div v-if="isPitHagDamselJinx" class="tb-imp-branch ybkh-branch">
              <div class="inline-prompt">
                <font-awesome-icon icon="magic" />
                <span>灯神相克：由说书人指定变为落难少女的玩家</span>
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
                <span>选择醉酒对象</span>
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
                <span>点击上方目标选择醉酒玩家</span>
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
              <div class="inline-prompt arbitrary-prompt">
                <font-awesome-icon icon="bolt" />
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
                class="hub-btn grow"
                :class="currentSelection.characterId === role.id ? 'primary' : 'secondary'"
                @click="$store.commit('storyteller/setSelectionCharacter', { stepId: currentStep.id, characterId: role.id })"
              >{{ role.name }}</button>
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
    SeatText,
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
    displayStepTitle() {
      if (this.followUpNotify?.kind === "exorcist") return "唤醒恶魔";
      if (this.followUpNotify?.kind === "snakecharmer") return "唤醒原恶魔";
      if (this.followUpNotify?.kind === "nightwatchman") return "唤醒玩家";
      return this.currentStep?.roleName || "";
    },
    displayStepTeam() {
      if (this.followUpNotify?.kind === "exorcist") return "demon";
      if (this.followUpNotify?.kind === "snakecharmer") {
        const charmerRole =
          this.roles.get(this.followUpNotify.newCharmerRoleId) ||
          this.players[this.followUpNotify.targetIndex]?.role;
        return charmerRole?.team || "townsfolk";
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        return (
          this.players[this.followUpNotify.targetIndex]?.role?.team ||
          "townsfolk"
        );
      }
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
        return `唤醒 ${targetLabel}，展示驱魔人标记并指向 ${actorLabel}，恶魔今晚不再行动`;
      }
      if (this.followUpNotify?.kind === "snakecharmer") {
        const targetLabel = this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        );
        const alignText =
          this.followUpNotify.newCharmerAlignment === "evil" ? "邪恶" : "善良";
        const charmerRole =
          this.roles.get(this.followUpNotify.newCharmerRoleId) ||
          this.players[this.followUpNotify.targetIndex]?.role;
        const roleName = charmerRole?.name || "舞蛇人";
        return `唤醒 ${targetLabel}，告知其现在是${alignText}且中毒的${roleName}`;
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        const targetLabel = this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        );
        const actorLabel = this.formatPlayerLabel(
          this.followUpNotify.actorIndex,
        );
        return `唤醒 ${targetLabel}，展示守夜人标记并指向 ${actorLabel}`;
      }
      return this.currentStep?.reminder || "";
    },
    snakeCharmerScreen1Hint() {
      if (
        this.currentStep?.roleId !== "snakecharmer" ||
        this.followUpNotify ||
        !this.currentSelection?.snakeCharmerResolved
      ) {
        return "";
      }
      const resolved = this.currentSelection.snakeCharmerResolved;
      const actorLabel = this.formatPlayerLabel(resolved.actorIndex);
      const demonRole =
        this.roles.get(resolved.newDemonRoleId) ||
        this.players[resolved.actorIndex]?.role;
      const alignText = resolved.newDemonAlignment === "good" ? "善良" : "邪恶";
      return `已交换角色：请先告知 ${actorLabel} 成为${alignText}的${
        demonRole?.name || "恶魔"
      }，确认后唤醒原恶魔`;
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
        return (
          this.roles.get(this.followUpNotify.newCharmerRoleId) ||
          this.players[this.followUpNotify.targetIndex]?.role ||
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
    currentStepAlignment() {
      if (!this.currentStep) return "";
      if (this.followUpNotify) {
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
        return `唤醒恶魔：${this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        )}`;
      }
      if (this.followUpNotify?.kind === "snakecharmer") {
        return `唤醒原恶魔：${this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        )}`;
      }
      if (this.followUpNotify?.kind === "nightwatchman") {
        return `唤醒玩家：${this.formatPlayerLabel(
          this.followUpNotify.targetIndex,
        )}`;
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
      if (this.currentStep?.roleId === "gossip") {
        const note = (this.storyteller.gossipNote || "").trim();
        return note || "声明是否为真";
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
    shugenjaDirections() {
      return SHUGENJA_DIRECTIONS;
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
      if (!this.currentStep || this.followUpNotify) return false;
      return Boolean(
        ["shugenja", "hatter", "wudaozhe"].includes(this.currentStep.roleId) ||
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
        const availableText = info.availableTeams.length
          ? info.availableTeams
              .map((t) => BALLOONIST_TEAM_LABELS[t] || t)
              .join("、")
          : "无";
        if (!info.lastSeen) {
          return {
            kind: "balloonist",
            headline: `可选类型：${availableText}`,
            detail: "首夜可任选一名玩家，并在其旁放置“得知”标记",
            warnings: [],
          };
        }
        const lastTeamLabel =
          info.lastSeen.teamLabel ||
          BALLOONIST_TEAM_LABELS[info.lastSeenTeam] ||
          "未知类型";
        return {
          kind: "balloonist",
          headline: `今晚须选非${lastTeamLabel}（${availableText}）`,
          detail: `上晚得知：${info.lastSeen.label}（${lastTeamLabel}）`,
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
          roles: this.roles,
        });
        const perceivedText = evalInfo.perceivedDemonName
          ? `（认知为${evalInfo.perceivedDemonName}）`
          : "";
        const fakeMinionLabels = (
          this.storyteller.setup?.lunaticMinionIndexes || []
        )
          .filter(
            (idx) =>
              Number.isInteger(idx) &&
              idx >= 0 &&
              idx < this.players.length &&
              idx !== evalInfo.lunaticIndex &&
              this.players[idx]?.role?.team !== "traveler",
          )
          .map((idx) => this.formatPlayerLabel(idx));
        const fakeBluffNames = (this.storyteller.setup?.lunaticBluffIds || [])
          .map((id) => this.roles.get(id)?.name)
          .filter(Boolean);
        const canAdjustFakeInfo =
          this.storyteller.phase === "firstNight" && !evalInfo.isTeensyville;
        const realMinionCount = this.players.filter(
          (p) => getPlayerRealTeam(p, this.roles) === "minion",
        ).length;
        const maxMinions =
          realMinionCount > 0
            ? realMinionCount
            : nonTravelers >= 13
            ? 3
            : nonTravelers >= 10
            ? 2
            : 1;
        const detailParts = [
          evalInfo.demonLabel
            ? `告知真恶魔（${evalInfo.demonLabel}）：疯子是 ${evalInfo.lunaticLabel}`
            : `疯子座位：${evalInfo.lunaticLabel}`,
        ];
        const lunaticOtherNightHeadline = (() => {
          if (step.action?.poMode) {
            return step.action.poCharged
              ? `疯子${perceivedText}：已憋刀，点选 3 名目标（不会产生真实效果）`
              : `疯子${perceivedText}：点选 1 名目标或憋刀（不会产生真实效果）`;
          }
          if (step.action?.players) {
            return `疯子${perceivedText}：点选 ${step.action.players} 名目标（不会产生真实效果）`;
          }
          return `疯子${perceivedText}：本夜无需选择目标`;
        })();
        return {
          kind: "lunatic",
          canAdjustFakeInfo,
          fakeMinionLabels,
          fakeBluffNames,
          maxMinions,
          headline:
            this.storyteller.phase === "otherNight"
              ? lunaticOtherNightHeadline
              : evalInfo.isTeensyville
              ? `疯子${perceivedText}（6人及以下）：无需展示假爪牙与伪装`
              : "",
          detail: canAdjustFakeInfo ? "" : detailParts.join("；"),
          warnings: evalInfo.isNonNightKillingPerceived
            ? ["疯子认知的恶魔夜晚不杀人，他夜无需再唤醒疯子选择击杀目标。"]
            : evalInfo.needsFirstNightAttackChoice
            ? [
                "疯子认知为首夜行动恶魔（如普卡），可点选 1 名目标并告知真恶魔。",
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
          `选中莽夫（${goonTrigger.goonLabel}）：确认后 ${
            goonTrigger.actorLabel
          } 将醉酒至黄昏，莽夫转为${
            goonTrigger.newAlignment === "evil" ? "邪恶" : "善良"
          }阵营${isAssassin ? "，但刺客仍会击杀莽夫！" : "，本次能力失效！"}`,
        );
      }

      // Real Demon step: show Lunatic identity on demon-info and attack targets if any
      if (step.roleId === "demon-info") {
        const lunaticIdx = this.players.findIndex(
          (p) => getPlayerRealRoleId(p, this.roles) === "lunatic",
        );
        if (lunaticIdx >= 0) {
          warnings.push(`疯子在场：${this.formatPlayerLabel(lunaticIdx)}`);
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
          warnings.push(`疯子今晚选择了：${labels}`);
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
            detail = `上夜目标：${this.formatPlayerLabel(
              prevIdx,
            )}（今晚不可重复选）`;
          }
        }
        if (selected.length) {
          const target = this.players[selected[0]];
          if (!step.abilityActive) {
            headline = "驱魔无效";
          } else if (target?.role?.team === "demon") {
            headline = `命中恶魔 ${this.formatPlayerLabel(selected[0])}！`;
            warnings.push("确认后进入唤醒恶魔告知界面，恶魔今晚不再行动");
          }
        }
      } else if (step.roleId === "devilsadvocate") {
        if (step.lastTargetKey) {
          const prevIdx = this.players.findIndex(
            (p, idx) =>
              (p.storytellerId || p.id || String(idx)) === step.lastTargetKey,
          );
          if (prevIdx >= 0) {
            detail = `上夜目标：${this.formatPlayerLabel(
              prevIdx,
            )}（今晚不可重复选）`;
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
              ? `猜对：${ev.targetLabel} 确实是「${ev.realRoleName}」（赌徒存活）`
              : `猜错：${ev.targetLabel} 实际为「${ev.realRoleName}」`;
            if (!ev.correct) {
              warnings.push(
                ev.gamblerDies
                  ? "确认后赌徒将死亡"
                  : `赌徒因${ev.protection?.reason || "保护"}不会死亡`,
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
            ? `${this.formatPlayerLabel(selected[0])} 是镇民（${
                target?.role?.name || ""
              }），确认后复活`
            : `${this.formatPlayerLabel(selected[0])} 非镇民（${
                target?.role?.name || ""
              }），复活将失败`;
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
          headline = `月之子选择了 ${this.formatPlayerLabel(targetIdx)}（${
            isGood ? "善良" : "邪恶"
          }）`;
          detail = isGood
            ? "确认后该善良玩家将死亡（受保护除外）"
            : "目标为邪恶阵营，今晚无人死亡";
        }
      } else if (step.roleId === "zombuul") {
        const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
        if (
          actorIdx >= 0 &&
          isZombuulFakeDead(this.players[actorIdx], this.roles)
        ) {
          headline = "僵怖当前处于假死状态（仍存活）";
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
            headline = `上夜中毒：${labels}（确认后毒发死亡并恢复健康）`;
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
          ? "珀已憋刀 · 今晚必须选择 3 名玩家死亡"
          : "选 1 名玩家击杀，或选择憋刀（下夜 3 杀）";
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
        this.currentStep?.action?.selectionMode === "innkeeper" &&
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
    toggleLunaticMinionsConfiguration() {
      if (this.storyteller.selectingLunaticMinions) {
        this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginLunaticMinionsConfiguration");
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

.arbitrary-death-zone {
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
}
</style>
