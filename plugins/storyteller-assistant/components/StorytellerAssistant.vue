<template>
  <div class="storyteller-assistant-root">
    <CueDockOverlay
      ref="cueDock"
      v-if="!session.isSpectator"
      @step-cue-change="stepCueSummary = $event"
    />

    <!-- Collapsed Capsule (clears the center & restores full script cover) -->
    <div
      v-if="
        storyteller.enabled &&
        !session.isSpectator &&
        !isVoting &&
        !isPhaseMotionBusy &&
        storyteller.collapsed
      "
      class="assistant-capsule"
      :class="[
        `phase-${storyteller.phase}`,
        hubThemeClass,
        `corner-${capsuleCorner}`,
        { 'is-dragging': capsuleDragTop !== null },
      ]"
      :style="capsuleDragStyle"
      @pointerdown="handleCapsulePointerDown"
      @click="handleCapsuleClick"
      role="button"
      tabindex="0"
      title="展开说书助手（可上下拖动至右上/右下角）"
      @keyup.enter="setCollapsed(false)"
    >
      <span class="capsule-emblem" aria-hidden="true">
        <font-awesome-icon :icon="phaseIcon" />
      </span>
      <SeatText class="capsule-text" :text="collapsedSummary" />
      <button
        type="button"
        class="capsule-close"
        @click.stop="toggle(false)"
        title="关闭说书助手"
        aria-label="关闭说书助手"
      >
        <font-awesome-icon icon="times" />
      </button>
    </div>

    <InstantEventsDock
      v-show="!isPhaseMotionBusy"
      :hub-theme-class="hubThemeClass"
      :is-voting="isVoting"
      :is-night="isNight"
      :show-arbitrary-death-event="showArbitraryDeathEvent"
      :show-sweetheart-event="showSweetheartEvent"
      :show-klutz-event="showKlutzEvent"
      :show-madness-event="showMadnessEvent"
      :show-alsaahir-event="showAlsaahirEvent"
      :show-artist-event="showArtistEvent"
      :show-amnesiac-event="showAmnesiacEvent"
      :show-damsel-event="showDamselEvent"
      :show-slayer-event="showSlayerEvent"
      :show-psychopath-event="showPsychopathEvent"
      :show-bianlianshi-event="showBianlianshiEvent"
      :show-tinker-event="showTinkerEvent"
      :show-moonchild-event="showMoonchildEvent"
      :show-fisherman-event="showFishermanEvent"
      :show-gossip-event="showGossipEvent"
      :show-goblin-event="showGoblinEvent"
      :show-mezepheles-event="showMezephelesEvent"
      :is-bianlianshi-panel-active="isBianlianshiPanelActive"
      @toggle-arbitrary-death="toggleArbitraryDeathPanel"
      @toggle-sweetheart="toggleSweetheartPanel"
      @toggle-klutz="toggleKlutzPanel"
      @toggle-madness="toggleMadnessPanel"
      @toggle-alsaahir="toggleAlsaahirPanel"
      @toggle-artist="toggleArtistPanel"
      @toggle-amnesiac="toggleAmnesiacPanel"
      @toggle-damsel="toggleDamselPanel"
      @toggle-slayer="toggleSlayerPanel"
      @toggle-psychopath="togglePsychopathPanel"
      @toggle-bianlianshi="toggleBianlianshiPanel"
      @toggle-tinker="toggleTinkerPanel"
      @toggle-moonchild="toggleMoonchildPanel"
      @toggle-fisherman="toggleFishermanPanel"
      @toggle-gossip="toggleGossipPanel"
      @toggle-goblin="toggleGoblinPanel"
      @toggle-mezepheles="toggleMezephelesPanel"
    />

    <!-- Centered Grimoire Hub (yields automatically during daytime voting) -->
    <section
      v-if="
        storyteller.enabled &&
        !session.isSpectator &&
        !isVoting &&
        !storyteller.collapsed
      "
      class="grimoire-hub"
      :class="[
        `phase-${storyteller.phase}`,
        hubThemeClass,
        {
          'character-choice-open': showCharacterChoice,
          'is-overview-flipped': isHubFlipped,
          'is-phase-collapsing': phaseTransitionStage === 'collapsing',
          'is-phase-hidden': phaseTransitionStage === 'overlay',
          'is-phase-expanding': phaseTransitionStage === 'expanding',
        },
      ]"
      aria-label="线下说书助手"
    >
      <div class="hub-scrim" aria-hidden="true"></div>

      <div class="hub-flip-stage" :class="{ 'is-flipped': isHubFlipped }">
        <div
          class="hub-face hub-face-front"
          :aria-hidden="isHubFlipped ? 'true' : undefined"
        >
          <!-- Minimal Top Utility Bar -->
          <header class="hub-top">
            <div class="hub-phase">
              <button
                v-if="canToggleDaySummary"
                type="button"
                class="phase-toggle-btn"
                :class="{ 'is-open': daySummaryOpen }"
                :aria-expanded="String(daySummaryOpen)"
                :title="daySummaryOpen ? '收起今日记录' : '查看今日记录'"
                @click="toggleDaySummary"
              >
                <span class="phase-dot" aria-hidden="true">
                  <font-awesome-icon :icon="phaseIcon" />
                </span>
                <strong class="phase-label">{{ phaseTitle }}</strong>
              </button>
              <template v-else>
                <span class="phase-dot" aria-hidden="true">
                  <font-awesome-icon :icon="phaseIcon" />
                </span>
                <strong class="phase-label">{{ phaseTitle }}</strong>
                <button
                  v-if="canToggleNightOverview"
                  type="button"
                  class="phase-count is-interactive"
                  :class="{ 'is-open': isNightOverviewOpen }"
                  :aria-expanded="String(isNightOverviewOpen)"
                  :title="
                    isNightOverviewOpen ? '翻回当前步骤' : '查看夜晚流程总览'
                  "
                  @click="toggleNightOverview"
                >
                  {{ progress.current }}/{{ progress.total }}
                </button>
                <span v-else-if="isNight && progress.total" class="phase-count">
                  {{ progress.current }}/{{ progress.total }}
                </span>
              </template>
              <span
                v-if="storyteller.phase === 'day' && isActiveVortox"
                class="phase-vortox-tag"
                :class="{ 'is-satisfied': dayExecutionEntries.length > 0 }"
                :title="
                  dayExecutionEntries.length
                    ? '涡流在场：今日已满足处决条件'
                    : '涡流在场：今日若无人处决，入夜将判邪恶获胜'
                "
              >
                涡流在场
              </span>
            </div>
            <button
              v-if="setupAutoStatus.canAutoSetup"
              type="button"
              class="hub-top-setup-btn"
              :class="{ 'is-reroll': setupAutoStatus.isFullyConfigured }"
              aria-label="一键配置"
              :title="
                setupAutoStatus.isFullyConfigured
                  ? '一键配置（再次点击重随整局）'
                  : '一键配置'
              "
              @click="runAutoSetup"
            >
              <font-awesome-icon icon="dice" />
            </button>
            <div v-if="hasTopInstantEvents" class="hub-top-instant-events">
              <button
                v-if="
                  isNight &&
                  arbitraryDeathWindowInfo.active &&
                  !isMidgameEvilTwinTask && !isMidgameRedHerringTask
                "
                type="button"
                class="hub-top-arbitrary-btn"
                :class="{
                  active: isArbitraryDeathPanelActive,
                  'needs-attention':
                    !isArbitraryDeathPanelActive &&
                    !arbitraryDeathWindowInfo.handled,
                  'is-handled':
                    !isArbitraryDeathPanelActive &&
                    arbitraryDeathWindowInfo.handled,
                }"
                :title="
                  isArbitraryDeathPanelActive
                    ? currentStep
                      ? '返回步骤'
                      : '返回复核'
                    : arbitraryDeathWindowInfo.handled
                    ? '生死无常（本夜已处理）'
                    : '生死无常（本夜尚未处理）'
                "
                :aria-label="
                  isArbitraryDeathPanelActive
                    ? currentStep
                      ? '返回步骤'
                      : '返回复核'
                    : arbitraryDeathWindowInfo.handled
                    ? '生死无常（本夜已处理）'
                    : '生死无常（本夜尚未处理）'
                "
                @click="toggleArbitraryDeathPanel"
              >
                <font-awesome-icon
                  :icon="isArbitraryDeathPanelActive ? 'undo' : 'skull'"
                />
                <span v-if="!isArbitraryDeathPanelActive">生死无常</span>
                <span
                  v-if="
                    !isArbitraryDeathPanelActive &&
                    !arbitraryDeathWindowInfo.handled
                  "
                  class="arbitrary-alert-dot"
                  aria-hidden="true"
                ></span>
              </button>

              <button
                v-if="
                  sweetheartDeathWindowInfo.active && !isMidgameEvilTwinTask && !isMidgameRedHerringTask
                "
                type="button"
                class="hub-top-arbitrary-btn is-sweetheart"
                :class="{
                  active: isSweetheartPanelActive,
                  'needs-attention':
                    !isSweetheartPanelActive &&
                    !sweetheartDeathWindowInfo.handled,
                  'is-handled':
                    !isSweetheartPanelActive &&
                    sweetheartDeathWindowInfo.handled,
                }"
                :title="
                  isSweetheartPanelActive
                    ? isNight
                      ? currentStep
                        ? '返回步骤'
                        : '返回复核'
                      : '返回白天'
                    : sweetheartDeathWindowInfo.handled
                    ? '心上人死亡（已处理）'
                    : '心上人死亡（待指派醉酒）'
                "
                :aria-label="
                  isSweetheartPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : sweetheartDeathWindowInfo.handled
                    ? '心上人死亡（已处理）'
                    : '心上人死亡（待指派醉酒）'
                "
                @click="toggleSweetheartPanel"
              >
                <font-awesome-icon
                  :icon="isSweetheartPanelActive ? 'undo' : 'beer'"
                />
                <span v-if="!isSweetheartPanelActive">心上人</span>
                <span
                  v-if="
                    !isSweetheartPanelActive &&
                    !sweetheartDeathWindowInfo.handled
                  "
                  class="arbitrary-alert-dot"
                  aria-hidden="true"
                ></span>
              </button>

              <button
                v-if="showKlutzEvent"
                type="button"
                class="hub-top-arbitrary-btn is-sweetheart"
                :class="{
                  active: isKlutzPanelActive,
                  'needs-attention':
                    !isKlutzPanelActive && !klutzDeathWindowInfo.handled,
                  'is-handled':
                    !isKlutzPanelActive && klutzDeathWindowInfo.handled,
                }"
                :title="
                  isKlutzPanelActive
                    ? '返回白天'
                    : klutzDeathWindowInfo.handled
                    ? '呆瓜死亡（已处理）'
                    : '呆瓜死亡（待公开选择）'
                "
                :aria-label="
                  isKlutzPanelActive
                    ? '返回白天'
                    : klutzDeathWindowInfo.handled
                    ? '呆瓜死亡（已处理）'
                    : '呆瓜死亡（待公开选择）'
                "
                @click="toggleKlutzPanel"
              >
                <font-awesome-icon
                  :icon="isKlutzPanelActive ? 'undo' : 'hand-point-right'"
                />
                <span v-if="!isKlutzPanelActive">呆瓜</span>
                <span
                  v-if="!isKlutzPanelActive && !klutzDeathWindowInfo.handled"
                  class="arbitrary-alert-dot"
                  aria-hidden="true"
                ></span>
              </button>

              <button
                v-if="madnessWindowInfo.active && !isMidgameEvilTwinTask && !isMidgameRedHerringTask"
                type="button"
                class="hub-top-arbitrary-btn is-madness"
                :class="{
                  active: isMadnessPanelActive,
                  'is-standby':
                    !isMadnessPanelActive && !madnessWindowInfo.handled,
                  'is-handled':
                    !isMadnessPanelActive && madnessWindowInfo.handled,
                }"
                :title="
                  isMadnessPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : madnessWindowInfo.handled
                    ? '疯狂处决（已触发）'
                    : '疯狂处决（打破疯狂时点击）'
                "
                :aria-label="
                  isMadnessPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : madnessWindowInfo.handled
                    ? '疯狂处决（已触发）'
                    : '疯狂处决（打破疯狂时点击）'
                "
                @click="toggleMadnessPanel"
              >
                <font-awesome-icon
                  :icon="isMadnessPanelActive ? 'undo' : 'theater-masks'"
                />
                <span v-if="!isMadnessPanelActive">疯狂处决</span>
              </button>

              <button
                v-if="showAlsaahirEvent"
                type="button"
                class="hub-top-arbitrary-btn is-artist"
                :class="{ active: isAlsaahirPanelActive, 'is-standby': !isAlsaahirPanelActive }"
                @click="toggleAlsaahirPanel"
              >
                <font-awesome-icon icon="question" />
                <span>戏法师</span>
              </button>
              <button
                v-if="
                  storyteller.phase === 'day' &&
                  artistWindowInfo.active &&
                  !isMidgameEvilTwinTask && !isMidgameRedHerringTask
                "
                type="button"
                class="hub-top-arbitrary-btn is-artist"
                :class="{
                  active: isArtistPanelActive,
                  'is-standby':
                    !isArtistPanelActive && !artistWindowInfo.handled,
                  'is-handled':
                    !isArtistPanelActive && artistWindowInfo.handled,
                }"
                :title="
                  isArtistPanelActive
                    ? '返回白天'
                    : artistWindowInfo.handled
                    ? '艺术家（本局已提问）'
                    : '艺术家（每局一次是非提问）'
                "
                :aria-label="
                  isArtistPanelActive
                    ? '返回白天'
                    : artistWindowInfo.handled
                    ? '艺术家（本局已提问）'
                    : '艺术家（每局一次是非提问）'
                "
                @click="toggleArtistPanel"
              >
                <font-awesome-icon
                  :icon="isArtistPanelActive ? 'undo' : 'question'"
                />
                <span v-if="!isArtistPanelActive">艺术家</span>
              </button>

              <button
                v-if="
                  storyteller.phase === 'day' &&
                  amnesiacWindowInfo.active &&
                  !isMidgameEvilTwinTask && !isMidgameRedHerringTask
                "
                type="button"
                class="hub-top-arbitrary-btn is-artist"
                :class="{
                  active: isAmnesiacPanelActive,
                  'is-standby':
                    !isAmnesiacPanelActive && !amnesiacWindowInfo.handled,
                  'is-handled':
                    !isAmnesiacPanelActive && amnesiacWindowInfo.handled,
                }"
                :title="
                  isAmnesiacPanelActive
                    ? '返回白天'
                    : amnesiacWindowInfo.handled
                    ? '失忆者（今日已询问）'
                    : '失忆者（每日一次能力询问）'
                "
                :aria-label="
                  isAmnesiacPanelActive
                    ? '返回白天'
                    : amnesiacWindowInfo.handled
                    ? '失忆者（今日已询问）'
                    : '失忆者（每日一次能力询问）'
                "
                @click="toggleAmnesiacPanel"
              >
                <font-awesome-icon
                  :icon="isAmnesiacPanelActive ? 'undo' : 'question'"
                />
                <span v-if="!isAmnesiacPanelActive">失忆者</span>
              </button>

              <button
                v-if="showSlayerEvent"
                type="button"
                class="hub-top-arbitrary-btn is-slayer"
                :class="{
                  active: isSlayerPanelActive,
                  'is-standby':
                    !isSlayerPanelActive && !slayerWindowInfo.handled,
                  'is-handled': slayerWindowInfo.handled,
                }"
                title="猎手"
                :aria-pressed="isSlayerPanelActive"
                @click="toggleSlayerPanel"
              >
                <font-awesome-icon icon="crosshairs" />
                <span>猎手</span>
              </button>

              <button
                v-if="showBianlianshiEvent"
                type="button"
                class="hub-top-arbitrary-btn is-sweetheart"
                :class="{
                  active: isBianlianshiPanelActive,
                  'is-standby':
                    !isBianlianshiPanelActive && !bianlianshiWindowInfo.handled,
                  'is-handled':
                    !isBianlianshiPanelActive && bianlianshiWindowInfo.handled,
                }"
                :title="
                  isBianlianshiPanelActive
                    ? '返回白天'
                    : bianlianshiWindowInfo.handled
                    ? '变脸师（已指定今晚能力）'
                    : '变脸师（指定今晚获得的善良能力）'
                "
                :aria-label="
                  isBianlianshiPanelActive
                    ? '返回白天'
                    : bianlianshiWindowInfo.handled
                    ? '变脸师（已指定今晚能力）'
                    : '变脸师（指定今晚获得的善良能力）'
                "
                @click="toggleBianlianshiPanel"
              >
                <font-awesome-icon
                  :icon="isBianlianshiPanelActive ? 'undo' : 'theater-masks'"
                />
                <span v-if="!isBianlianshiPanelActive">变脸师</span>
              </button>

              <button
                v-if="showTinkerEvent"
                type="button"
                class="hub-top-arbitrary-btn is-sweetheart"
                :class="{
                  active: isTinkerPanelActive,
                  'is-standby':
                    !isTinkerPanelActive && !tinkerWindowInfo.handled,
                  'is-handled':
                    !isTinkerPanelActive && tinkerWindowInfo.handled,
                }"
                :title="
                  isTinkerPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : tinkerWindowInfo.handled
                    ? '修补匠（已触发死亡）'
                    : '修补匠（随时可能死亡）'
                "
                :aria-label="
                  isTinkerPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : tinkerWindowInfo.handled
                    ? '修补匠（已触发死亡）'
                    : '修补匠（随时可能死亡）'
                "
                @click="toggleTinkerPanel"
              >
                <font-awesome-icon
                  :icon="isTinkerPanelActive ? 'undo' : 'wrench'"
                />
                <span v-if="!isTinkerPanelActive">修补匠</span>
              </button>

              <button
                v-if="showMoonchildEvent"
                type="button"
                class="hub-top-arbitrary-btn is-sweetheart"
                :class="{
                  active: isMoonchildPanelActive,
                  'needs-attention':
                    !isMoonchildPanelActive && !moonchildWindowInfo.handled,
                  'is-handled':
                    !isMoonchildPanelActive && moonchildWindowInfo.handled,
                }"
                :title="
                  isMoonchildPanelActive
                    ? '返回白天'
                    : moonchildWindowInfo.handled
                    ? '月之子（已公开选择）'
                    : '月之子（待公开选择）'
                "
                @click="toggleMoonchildPanel"
              >
                <font-awesome-icon
                  :icon="isMoonchildPanelActive ? 'undo' : 'moon'"
                />
                <span v-if="!isMoonchildPanelActive">月之子</span>
              </button>

              <button
                v-if="showFishermanEvent"
                type="button"
                class="hub-top-arbitrary-btn is-artist"
                :class="{
                  active: isFishermanPanelActive,
                  'is-standby':
                    !isFishermanPanelActive && !fishermanWindowInfo.handled,
                  'is-handled':
                    !isFishermanPanelActive && fishermanWindowInfo.handled,
                }"
                :title="
                  isFishermanPanelActive
                    ? '返回白天'
                    : fishermanWindowInfo.handled
                    ? '渔夫（本局已使用建议）'
                    : '渔夫（每局一次获取建议）'
                "
                @click="toggleFishermanPanel"
              >
                <font-awesome-icon
                  :icon="isFishermanPanelActive ? 'undo' : 'book-open'"
                />
                <span v-if="!isFishermanPanelActive">渔夫</span>
              </button>

              <button
                v-if="showGossipEvent"
                type="button"
                class="hub-top-arbitrary-btn is-artist"
                :class="{
                  active: isGossipPanelActive,
                  'is-standby':
                    !isGossipPanelActive && !gossipWindowInfo.handled,
                  'is-handled':
                    !isGossipPanelActive && gossipWindowInfo.handled,
                }"
                :title="
                  isGossipPanelActive
                    ? '返回白天'
                    : gossipWindowInfo.handled
                    ? '造谣者（今日声明为真）'
                    : '造谣者（记录公开声明）'
                "
                @click="toggleGossipPanel"
              >
                <font-awesome-icon
                  :icon="isGossipPanelActive ? 'undo' : 'bullhorn'"
                />
                <span v-if="!isGossipPanelActive">造谣者</span>
              </button>

              <button
                v-if="showGoblinEvent"
                type="button"
                class="hub-top-arbitrary-btn is-madness"
                :class="{
                  active: isGoblinPanelActive,
                  'is-standby':
                    !isGoblinPanelActive && !goblinWindowInfo.handled,
                  'is-handled':
                    !isGoblinPanelActive && goblinWindowInfo.handled,
                }"
                :title="
                  isGoblinPanelActive
                    ? '返回白天'
                    : goblinWindowInfo.handled
                    ? '哥布林（已公开宣称）'
                    : '哥布林（标记公开宣称）'
                "
                @click="toggleGoblinPanel"
              >
                <font-awesome-icon
                  :icon="isGoblinPanelActive ? 'undo' : 'mask'"
                />
                <span v-if="!isGoblinPanelActive">哥布林</span>
              </button>

              <button
                v-if="showMezephelesEvent"
                type="button"
                class="hub-top-arbitrary-btn is-madness"
                :class="{
                  active: isMezephelesPanelActive,
                  'is-standby':
                    !isMezephelesPanelActive && !mezephelesWindowInfo.handled,
                  'is-handled':
                    !isMezephelesPanelActive && mezephelesWindowInfo.handled,
                }"
                :title="
                  isMezephelesPanelActive
                    ? isNight
                      ? '返回夜晚'
                      : '返回白天'
                    : mezephelesWindowInfo.used
                    ? '灵言师（已转化邪恶）'
                    : mezephelesWindowInfo.handled
                    ? '灵言师（已标记说出秘密词）'
                    : '灵言师（标记说出秘密词）'
                "
                @click="toggleMezephelesPanel"
              >
                <font-awesome-icon
                  :icon="isMezephelesPanelActive ? 'undo' : 'key'"
                />
                <span v-if="!isMezephelesPanelActive">灵言师</span>
              </button>
            </div>
            <button
              v-if="hasCloseableInstantEventPanel"
              type="button"
              class="hub-top-close-btn"
              title="关闭"
              aria-label="关闭"
              @click="closeActiveInstantEventPanel"
            >
              <font-awesome-icon icon="times" />
            </button>
          </header>

          <!-- Night Progress Hairline -->
          <div v-if="isNight && progress.total" class="progress-hairline">
            <div v-if="progress.total <= 18" class="progress-segments">
              <span
                v-for="idx in progress.total"
                :key="idx"
                :class="{
                  done: idx < progress.current,
                  active: idx === progress.current,
                }"
              ></span>
            </div>
            <div v-else class="progress-bar">
              <span
                :style="{
                  width: `${(progress.current / progress.total) * 100}%`,
                }"
              ></span>
            </div>
          </div>

          <div class="hub-ornament top" aria-hidden="true"></div>

          <!-- Main Body -->
          <div class="hub-body">
            <!-- SETUP PHASE: Interactive Beginner Checklist -->
            <SetupPhasePanel
              v-if="storyteller.phase === 'setup'"
              @add-player="$emit('add-player')"
              @remove-player="$emit('remove-player')"
              @open-bluffs="$emit('open-bluffs')"
              @open-drunk-disguise="openDrunkDisguiseChoice"
              @open-lunatic-demon="openLunaticDemonChoice"
              @open-lunatic-bluffs="openLunaticBluffsChoice"
              @open-tb-intro-choice="openTbIntroCharacterChoice"
              @start-game="startGame"
            />

            <InstantEventPanels
              v-else-if="
                pendingDeathEvent ||
                isMidgameEvilTwinTask ||
                isMidgameRedHerringTask ||
                isSweetheartPanelActive ||
                isKlutzPanelActive ||
                isMadnessPanelActive ||
                isAlsaahirPanelActive ||
                isArtistPanelActive ||
                isAmnesiacPanelActive ||
                isDamselPanelActive ||
                isSlayerPanelActive ||
                isPsychopathPanelActive ||
                isTinkerPanelActive ||
                isMoonchildPanelActive ||
                isFishermanPanelActive ||
                isGossipPanelActive ||
                isGoblinPanelActive ||
                isMezephelesPanelActive ||
                isBianlianshiPanelActive
              "
              :is-midgame-evil-twin-task="isMidgameEvilTwinTask"
              :evil-twin-task-alignment="evilTwinTaskAlignment"
              :evil-twin-medallion-tone="evilTwinMedallionTone"
              :evil-twin-task-title="evilTwinTaskTitle"
              :is-midgame-red-herring-task="isMidgameRedHerringTask"
              :red-herring-task-alignment="redHerringTaskAlignment"
              :red-herring-medallion-tone="redHerringMedallionTone"
              :is-night="isNight"
              :step-cue-summary="stepCueSummary"
              :undo-tooltip="undoTooltip"
              :is-bianlianshi-panel-active="isBianlianshiPanelActive"
              @launch-step-cue="launchStepCue"
              @close-bianlianshi="closeBianlianshiPanel"
              @undo-evil-twin-trigger="undoEvilTwinTrigger"
              @undo-red-herring-trigger="undoRedHerringTrigger"
              @undo-last-day-execution="undoLastDayExecution"
            />

            <!-- NIGHT PHASE -->
            <NightPhasePanel
              v-else-if="isNight"
              :current-step-medallion-tone="currentStepMedallionTone"
              :step-cue-summary="stepCueSummary"
              :undo-tooltip="undoTooltip"
              :is-ability-skip-selected="isAbilitySkipSelected"
              :can-complete-current="canCompleteCurrent"
              @launch-step-cue="launchStepCue"
              @previous="previous"
              @skip-current="skipCurrent"
              @complete-current="completeCurrent"
              @begin-day="beginDay"
              @select-philosopher-skip="selectPhilosopherSkip"
              @open-philosopher-choice="openPhilosopherChoice"
              @select-current-ability-skip="selectCurrentAbilitySkip"
              @confirm-current-ability-use="confirmCurrentAbilityUse"
              @open-character-slot-choice="openCharacterSlotChoice"
              @open-character-choice="openCharacterChoice"
              @open-lunatic-bluffs="openLunaticBluffsChoice"
            />

            <!-- DAY PHASE: Dawn Announcement + Execution Flow -->
            <DayPhasePanel
              ref="dayPhasePanel"
              v-else-if="storyteller.phase === 'day'"
              :undo-tooltip="undoTooltip"
              :show-day-summary="false"
              @previous="previous"
              @begin-night="beginNight"
              @peaceful-day="showPeacefulDayAnnouncement"
              @open-finish="openFinishGameModal"
            />

            <!-- ENDED PHASE -->
            <div v-else class="phase-content ended">
              <div
                class="winner-crest"
                :class="storyteller.winner === '善良' ? 'good' : 'evil'"
              >
                <font-awesome-icon
                  :icon="storyteller.winner === '善良' ? 'sun' : 'skull'"
                />
                <h2>{{ storyteller.winner }}阵营获胜</h2>
                <SeatText tag="p" :text="storyteller.resultReason" />
              </div>
              <div class="hub-actions">
                <button
                  v-if="canUndo"
                  type="button"
                  class="hub-btn secondary"
                  :title="undoTooltip"
                  @click="undoGameEnd"
                >
                  <font-awesome-icon icon="undo" />
                  <span>撤销终局</span>
                </button>
                <button
                  type="button"
                  class="hub-btn primary grow"
                  @click="restartGame"
                >
                  <font-awesome-icon icon="redo-alt" />
                  <span>重新开始</span>
                </button>
              </div>
            </div>
          </div>

          <div class="hub-ornament bottom" aria-hidden="true"></div>
        </div>

        <div
          v-if="hasHubBackFace"
          class="hub-face hub-face-back"
          :aria-hidden="!isHubFlipped ? 'true' : undefined"
        >
          <NightOverviewBack
            v-if="canToggleNightOverview"
            :phase-title="phaseTitle"
            :phase-icon="phaseIcon"
            :progress="progress"
            :steps="nightOverviewSteps"
            :visible="isNightOverviewOpen"
            @close="closeNightOverview"
          />
          <DayPhasePanel
            v-else-if="canToggleDaySummary"
            :show-day-summary="true"
            :phase-title="phaseTitle"
            :phase-icon="phaseIcon"
            :visible="isDaySummaryOpen"
            @close-day-summary="closeDaySummary"
          />
        </div>
      </div>
    </section>

    <CharacterChoiceModal
      v-if="storyteller.enabled && showCharacterChoice"
      :title="characterChoiceTitle"
      :roles="availableActionCharacters"
      :role-states="availableActionCharacterStates"
      :selected-id="pendingCharacterId"
      :multi-select="characterChoiceMode === 'lunatic-bluffs-setup'"
      :selected-ids="pendingCharacterIds"
      :max-select="characterChoiceMode === 'lunatic-bluffs-setup' ? 3 : 0"
      @select="onCharacterChoiceSelect"
      @close="closeCharacterChoice"
      @confirm="confirmCharacterChoice"
    />

    <NominationOverlay
      :show-nomination-hint="showNominationHint"
      :show-nomination-guide="showNominationGuide"
      :nomination-notice="nominationNotice"
      :nomination-drag-session="nominationDragSession"
      :dawn-announcement="activeDawnAnnouncement"
    />

    <FinishGameModal
      :visible="
        storyteller.enabled &&
        storyteller.phase === 'day' &&
        showFinishGameModal
      "
      @close="closeFinishGameModal"
      @confirm="confirmFinishGame"
    />

    <PhaseTransitionOverlay
      :transition="activePhaseTransition"
      :fading-out="phaseTransitionStage === 'expanding'"
      @skip="skipPhaseTransition"
    />
  </div>
</template>

<script>
import { canChooseMarionetteRole, getLunaticBluffRoleStates } from "@/bluffs";
import { mapGetters, mapMutations, mapState } from "vuex";
import CharacterChoiceModal from "./CharacterChoiceModal";
import CueDockOverlay from "./CueDockOverlay";
import DayPhasePanel from "./assistant/DayPhasePanel";
import FinishGameModal from "./assistant/FinishGameModal";
import InstantEventPanels from "./assistant/InstantEventPanels";
import InstantEventsDock from "./assistant/InstantEventsDock";
import NightOverviewBack from "./assistant/NightOverviewBack";
import NightPhasePanel from "./assistant/NightPhasePanel";
import NominationOverlay from "./assistant/NominationOverlay";
import PhaseTransitionOverlay from "./assistant/PhaseTransitionOverlay";
import SeatText from "./SeatText";
import SetupPhasePanel from "./assistant/SetupPhasePanel";
import { formatPlayerLabel, getPlayerAlignment } from "../engine/rules";
import { TB_INTRO_META } from "../engine/roles/tbInfo";
import { resolveSystemStepCopy, resolveUiCopy } from "../copy/storage";
import { isTeensyvilleGame } from "@/teensyville";

const HUB_COLLAPSE_MS = 220;
const HUB_EXPAND_MS = 320;
const HUB_EXPAND_OVERLAP_MS = 120;
const FIRST_NIGHT_TRANSITION_MS = 1400;
const TEENSY_BEAT1_MS = 1350;
const TEENSY_BEAT2_MS = 2200;
const TEENSY_BEAT_LEAVE_MS = 200;
const STANDARD_TRANSITION_MS = 850;
const EDITION_REVEAL_HOLD_MS = 650;
const REDUCED_MOTION_TRANSITION_MS = 520;
const DEFAULT_TEENSYVILLE_RULES = ["邪恶阵营不互认", "恶魔无伪装"];

const resolveTeensyvilleTransitionRules = (copyOverrides) => {
  const copy = resolveSystemStepCopy(copyOverrides, "teensyville-info");
  const raw = String(copy?.reminder || "");
  const bulletLines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-•·]\s*/.test(line))
    .map((line) => line.replace(/^[-•·]\s*/, "").trim())
    .filter(Boolean);
  return bulletLines.length ? bulletLines : DEFAULT_TEENSYVILLE_RULES;
};

const phaseNames = {
  setup: "对局准备",
  firstNight: "首夜",
  day: "白天",
  otherNight: "夜晚",
  ended: "对局结束",
};

const resolveAlignmentTone = (team, alignment) => {
  if (alignment === "good") {
    return team === "outsider" ? "outsider" : "townsfolk";
  }
  if (alignment === "evil") {
    return team === "minion" ? "minion" : "demon";
  }
  return team || "system";
};

export default {
  components: {
    CharacterChoiceModal,
    CueDockOverlay,
    DayPhasePanel,
    FinishGameModal,
    InstantEventPanels,
    InstantEventsDock,
    NightOverviewBack,
    NightPhasePanel,
    NominationOverlay,
    PhaseTransitionOverlay,
    SeatText,
    SetupPhasePanel,
  },
  data() {
    let savedCorner = "top";
    try {
      if (
        typeof window !== "undefined" &&
        window.localStorage.getItem("storytellerCapsuleCorner") === "bottom"
      ) {
        savedCorner = "bottom";
      }
    } catch (e) {
      savedCorner = "top";
    }
    return {
      capsuleCorner: savedCorner,
      capsuleDrag: null,
      capsuleDragTop: null,
      capsuleSuppressClick: false,
      showCharacterChoice: false,
      showFinishGameModal: false,
      bianlianshiPanelOpen: false,
      daySummaryOpen: false,
      nightOverviewOpen: false,
      characterChoiceMode: "action",
      drunkSetupSeatIndex: -1,
      activeCharacterSlotKey: "",
      pendingCharacterId: "",
      pendingCharacterIds: [],
      abilitySkipStepId: "",
      stepCueSummary: null,
      blankPointerDown: null,
      showNominationHint: false,
      nominationHintTimer: null,
      showNominationGuide: false,
      nominationGuideDelayTimer: null,
      nominationGuideTimer: null,
      nominationNotice: "",
      nominationNoticeTimer: null,
      nominationSettleTimer: null,
      pendingDawnAnnouncement: null,
      activeDawnAnnouncement: null,
      dawnAnnouncementShownAt: 0,
      activePhaseTransition: null,
      phaseTransitionStage: "idle",
      pendingTransitionKind: "",
      phaseTransitionSeq: 0,
      phaseCollapseTimer: null,
      phaseTransitionTimer: null,
      phaseBeatTimer: null,
      phaseBeatLeaveTimer: null,
      phaseExpandTriggerTimer: null,
      phaseExpandEndTimer: null,
      unsubscribePhaseTransition: null,
      nominationDragSession: {
        active: false,
        settled: false,
        pointerId: null,
        fromIndex: -1,
        overIndex: -1,
        leftOrigin: false,
        hasMoved: false,
        collapsedForDrag: false,
        downX: 0,
        downY: 0,
        startX: 0,
        startY: 0,
        pointerX: 0,
        pointerY: 0,
        targetX: null,
        targetY: null,
      },
    };
  },
  computed: {
    capsuleDragStyle() {
      if (this.capsuleDragTop === null) return null;
      return {
        top: `${this.capsuleDragTop}px`,
        bottom: "auto",
      };
    },
    ...mapState(["edition", "grimoire", "modals", "session", "roles"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    isPhaseMotionBusy() {
      return (
        this.phaseTransitionStage === "collapsing" ||
        this.phaseTransitionStage === "overlay"
      );
    },
    ...mapGetters("storyteller", [
      "currentStep",
      "currentSelection",
      "activeEvilTwinTask",
      "activeRedHerringTask",
      "isActionComplete",
      "progress",
      "nightOverviewSteps",
      "isActiveVortox",
      "dayExecutionEntries",
      "dayNominationEntries",
      "isExecutingDay",
      "isExilingDay",
      "isNominatingDay",
      "isArbitraryDeathPanelActive",
      "arbitraryDeathWindowInfo",
      "isSweetheartPanelActive",
      "sweetheartDeathWindowInfo",
      "isKlutzPanelActive",
      "klutzDeathWindowInfo",
      "isMadnessPanelActive",
      "madnessWindowInfo",
      "isAlsaahirPanelActive",
      "isArtistPanelActive",
      "alsaahirWindowInfo",
      "artistWindowInfo",
      "isAmnesiacPanelActive",
      "amnesiacWindowInfo",
      "isDamselPanelActive",
      "damselGuessWindowInfo",
      "isSlayerPanelActive",
      "slayerWindowInfo",
      "pendingDeathEvent",
      "isPsychopathPanelActive",
      "psychopathKillWindowInfo",
      "isTinkerPanelActive",
      "tinkerWindowInfo",
      "isMoonchildPanelActive",
      "moonchildWindowInfo",
      "isFishermanPanelActive",
      "fishermanWindowInfo",
      "isGossipPanelActive",
      "gossipWindowInfo",
      "isGoblinPanelActive",
      "goblinWindowInfo",
      "isMezephelesPanelActive",
      "mezephelesWindowInfo",
      "bianlianshiWindowInfo",
      "canUndo",
      "nextUndoLabel",
      "setupAutoStatus",
    ]),
    undoTooltip() {
      return this.nextUndoLabel
        ? `撤销：${this.nextUndoLabel}`
        : "撤销上一步";
    },
    isVoting() {
      return Boolean(this.session.nomination);
    },
    canToggleNightOverview() {
      return Boolean(
        this.isNight &&
          this.progress.total &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask &&
          !this.hasOtherInstantPanelActive &&
          !this.isArbitraryDeathPanelActive &&
          !this.isBianlianshiPanelActive,
      );
    },
    isNightOverviewOpen() {
      return Boolean(this.canToggleNightOverview && this.nightOverviewOpen);
    },
    isDaySummaryOpen() {
      return Boolean(this.canToggleDaySummary && this.daySummaryOpen);
    },
    hasHubBackFace() {
      return this.canToggleNightOverview || this.canToggleDaySummary;
    },
    isHubFlipped() {
      return this.isNightOverviewOpen || this.isDaySummaryOpen;
    },
    phaseTitle() {
      if (this.storyteller.phase === "day")
        return `第 ${this.storyteller.day} 天`;
      if (this.storyteller.phase === "otherNight")
        return `第 ${this.storyteller.night} 夜`;
      return phaseNames[this.storyteller.phase];
    },
    phaseIcon() {
      if (this.storyteller.phase === "setup") return "book-open";
      if (this.isNight) return "cloud-moon";
      if (this.storyteller.phase === "day") return "sun";
      return "book-dead";
    },
    collapsedSummary() {
      if (this.isMidgameEvilTwinTask) {
        return `${this.phaseTitle} · 镜像双子：${this.evilTwinTaskTitle}`;
      }
      if (this.isMidgameRedHerringTask) {
        return `${this.phaseTitle} · 占卜师：重配宿敌`;
      }
      if (this.isArbitraryDeathPanelActive) {
        return `${this.phaseTitle} · ${this.copyText("arbitraryDeathsTitle")}`;
      }
      if (this.isSweetheartPanelActive) {
        return `${this.phaseTitle} · 心上人死亡`;
      }
      if (this.isKlutzPanelActive) {
        return `${this.phaseTitle} · 呆瓜死亡`;
      }
      if (this.isMadnessPanelActive) {
        return `${this.phaseTitle} · 疯狂处决`;
      }
      if (this.isAlsaahirPanelActive) return `${this.phaseTitle} · 戏法师`;
      if (this.isArtistPanelActive) {
        return `${this.phaseTitle} · 艺术家`;
      }
      if (this.isAmnesiacPanelActive) {
        return `${this.phaseTitle} · 失忆者`;
      }
      if (this.isDamselPanelActive) {
        return `${this.phaseTitle} · 落难少女`;
      }
      if (this.isSlayerPanelActive) return "猎手";
      if (this.pendingDeathEvent) return this.pendingDeathEvent.name;
      if (this.isPsychopathPanelActive) {
        return `${this.phaseTitle} · 精神病患者`;
      }
      if (this.isTinkerPanelActive) {
        return `${this.phaseTitle} · 修补匠`;
      }
      if (this.isMoonchildPanelActive) {
        return `${this.phaseTitle} · 月之子`;
      }
      if (this.isFishermanPanelActive) {
        return `${this.phaseTitle} · 渔夫`;
      }
      if (this.isGossipPanelActive) {
        return `${this.phaseTitle} · 造谣者`;
      }
      if (this.isGoblinPanelActive) {
        return `${this.phaseTitle} · 哥布林`;
      }
      if (this.isMezephelesPanelActive) {
        return `${this.phaseTitle} · 灵言师`;
      }
      if (this.isBianlianshiPanelActive) {
        return `${this.phaseTitle} · 变脸师`;
      }
      if (this.isNight && this.currentStep) {
        return `${this.phaseTitle} ${this.progress.current}/${this.progress.total} · ${this.currentStep.roleName}`;
      }
      if (this.storyteller.phase === "day") {
        if (this.isExecutingDay) return `${this.phaseTitle} · 执行处决中`;
        if (this.isExilingDay) return `${this.phaseTitle} · 发起流放中`;
        if (this.storyteller.activeVoteEntryId && !this.storyteller.manualStep)
          return this.phaseTitle + " · 计票中";
        if (this.isNominatingDay) return `${this.phaseTitle} · 提名中`;
        if (this.dayExecutionEntries.length) {
          const labels = this.dayExecutionEntries
            .map((item) => this.formatPlayerLabel(item.resolvedIndex))
            .join("、");
          return `${this.phaseTitle} · 已处决 ${labels}`;
        }
      }
      return this.phaseTitle;
    },
    isNight() {
      return ["firstNight", "otherNight"].includes(this.storyteller.phase);
    },
    showArbitraryDeathEvent() {
      return Boolean(
        this.isNight &&
          this.arbitraryDeathWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showSweetheartEvent() {
      return Boolean(
        this.sweetheartDeathWindowInfo.active && !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showKlutzEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.klutzDeathWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showMadnessEvent() {
      return Boolean(
        this.madnessWindowInfo.active && !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showAlsaahirEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.alsaahirWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showArtistEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.artistWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showAmnesiacEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.amnesiacWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showDamselEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.damselGuessWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showSlayerEvent() {
      return this.slayerWindowInfo.active && !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask;
    },
    showPsychopathEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.psychopathKillWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showBianlianshiEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.bianlianshiWindowInfo?.available &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showTinkerEvent() {
      return Boolean(
        this.tinkerWindowInfo.active && !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showMoonchildEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.moonchildWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showFishermanEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.fishermanWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showGossipEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.gossipWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showGoblinEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.goblinWindowInfo.active &&
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    showMezephelesEvent() {
      return Boolean(
        this.mezephelesWindowInfo.active && !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask,
      );
    },
    isBianlianshiPanelActive() {
      return Boolean(
        this.bianlianshiPanelOpen &&
          this.showBianlianshiEvent &&
          !this.hasOtherInstantPanelActive,
      );
    },
    hasOtherInstantPanelActive() {
      return Boolean(
        this.isMidgameEvilTwinTask ||
          this.isMidgameRedHerringTask ||
          this.isArbitraryDeathPanelActive ||
          this.isSweetheartPanelActive ||
          this.isKlutzPanelActive ||
          this.isMadnessPanelActive ||
          this.isAlsaahirPanelActive ||
          this.isArtistPanelActive ||
          this.isAmnesiacPanelActive ||
          this.isDamselPanelActive ||
          this.isSlayerPanelActive ||
          this.pendingDeathEvent ||
          this.isPsychopathPanelActive ||
          this.isTinkerPanelActive ||
          this.isMoonchildPanelActive ||
          this.isFishermanPanelActive ||
          this.isGossipPanelActive ||
          this.isGoblinPanelActive ||
          this.isMezephelesPanelActive,
      );
    },
    canToggleDaySummary() {
      return Boolean(
        this.storyteller.phase === "day" &&
          !this.hasOtherInstantPanelActive &&
          !this.isBianlianshiPanelActive,
      );
    },
    hasTopInstantEvents() {
      return Boolean(
        this.showArbitraryDeathEvent ||
          this.showSweetheartEvent ||
          this.showKlutzEvent ||
          this.showMadnessEvent ||
          this.showAlsaahirEvent ||
          this.showArtistEvent ||
          this.showAmnesiacEvent ||
          this.showDamselEvent ||
          this.showSlayerEvent ||
          this.pendingDeathEvent ||
          this.showPsychopathEvent ||
          this.showBianlianshiEvent ||
          this.showTinkerEvent ||
          this.showMoonchildEvent ||
          this.showFishermanEvent ||
          this.showGossipEvent ||
          this.showGoblinEvent ||
          this.showMezephelesEvent,
      );
    },
    hasCloseableInstantEventPanel() {
      if (
        this.storyteller.phase === "setup" ||
        this.pendingDeathEvent ||
        this.isMidgameEvilTwinTask ||
        this.isMidgameRedHerringTask
      ) {
        return false;
      }
      return Boolean(
        (this.isNight && this.isArbitraryDeathPanelActive) ||
          this.isSweetheartPanelActive ||
          this.isKlutzPanelActive ||
          this.isMadnessPanelActive ||
          this.isAlsaahirPanelActive ||
          this.isArtistPanelActive ||
          this.isAmnesiacPanelActive ||
          this.isDamselPanelActive ||
          this.isSlayerPanelActive ||
          this.isPsychopathPanelActive ||
          this.isTinkerPanelActive ||
          this.isMoonchildPanelActive ||
          this.isFishermanPanelActive ||
          this.isGossipPanelActive ||
          this.isGoblinPanelActive ||
          this.isMezephelesPanelActive ||
          this.isBianlianshiPanelActive,
      );
    },
    isMidgameEvilTwinTask() {
      return Boolean(
        this.activeEvilTwinTask &&
          !["setup", "ended"].includes(this.storyteller.phase),
      );
    },
    evilTwinTaskAlignment() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      const sourcePlayer = this.players[task.sourcePlayerIndex];
      if (sourcePlayer) return getPlayerAlignment(sourcePlayer);
      return task.sourceAlignment || "";
    },
    evilTwinMedallionTone() {
      return resolveAlignmentTone("minion", this.evilTwinTaskAlignment);
    },
    evilTwinTaskTitle() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      if (task.stage === "notifyRoleChange") return "告知镜像双子";
      if (task.stage === "introduce") return "双子互认";
      return task.reason === "created" ? "配置对立双子" : "重配对立双子";
    },
    isMidgameRedHerringTask() {
      return Boolean(
        this.activeRedHerringTask &&
          !["setup", "ended"].includes(this.storyteller.phase),
      );
    },
    redHerringTaskAlignment() {
      const task = this.activeRedHerringTask;
      if (!task) return "";
      const sourcePlayer = this.players[task.sourcePlayerIndex];
      return sourcePlayer ? getPlayerAlignment(sourcePlayer) : "";
    },
    redHerringMedallionTone() {
      return resolveAlignmentTone("townsfolk", this.redHerringTaskAlignment);
    },
    currentStepId() {
      return this.currentStep ? this.currentStep.id : "";
    },
    currentStepSkipDead() {
      return Boolean(this.currentStep && this.currentStep.skipDead);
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
    currentStepMedallionTone() {
      if (!this.currentStep) return "system";
      return resolveAlignmentTone(
        this.currentStep.team,
        this.currentStepAlignment,
      );
    },
    hubThemeClass() {
      if (this.isMidgameEvilTwinTask) {
        return `team-${this.evilTwinMedallionTone}`;
      }
      if (this.isMidgameRedHerringTask) {
        return `team-${this.redHerringMedallionTone}`;
      }
      if (this.isArbitraryDeathPanelActive) {
        return "team-demon";
      }
      if (
        this.currentStep &&
        this.currentStepMedallionTone &&
        this.currentStepMedallionTone !== "system"
      ) {
        return `team-${this.currentStepMedallionTone}`;
      }
      return "";
    },
    isAbilitySkipSelected() {
      const isDirectOnce =
        this.currentStep?.roleId === "philosopher" ||
        this.currentStep?.roleId === "courtier";
      const hasConfirm = Boolean(this.currentStep?.action?.confirmBeforeUse);
      return Boolean(
        (isDirectOnce || hasConfirm) &&
          this.abilitySkipStepId === this.currentStepId,
      );
    },
    canCompleteCurrent() {
      return this.isAbilitySkipSelected || this.isActionComplete;
    },
    actionStep() {
      return this.currentStep || this.storyteller.manualStep;
    },
    activeCharacterSlot() {
      const slots = this.actionStep?.action?.characterSlots;
      if (!this.activeCharacterSlotKey || !Array.isArray(slots)) return null;
      return (
        slots.find((slot) => slot.key === this.activeCharacterSlotKey) || null
      );
    },
    characterChoiceTitle() {
      if (this.characterChoiceMode === "drunk-setup") {
        if (this.players[this.drunkSetupSeatIndex]?.role?.id === "wudaozhe")
          return "悟道者认知覆盖";
        return this.players[this.drunkSetupSeatIndex]?.role?.id === "marionette"
          ? "提线木偶认知覆盖"
          : "酒鬼认知覆盖";
      }
      if (this.characterChoiceMode === "lunatic-setup") {
        return "疯子认知覆盖";
      }
      if (this.characterChoiceMode === "lunatic-bluffs-setup") {
        return "疯子伪装（最多3个善良角色）";
      }
      if (this.characterChoiceMode === "tb-intro-setup") {
        const draft =
          this.storyteller.phase === "setup"
            ? this.storyteller.tbIntroDraft
            : null;
        const roleName = draft
          ? this.roles.get(draft.roleId)?.name || draft.roleId
          : "";
        const teamLabel = draft
          ? TB_INTRO_META[draft.roleId]?.teamLabel || ""
          : "";
        return `${roleName}选择${teamLabel}角色`;
      }
      if (
        this.characterChoiceMode === "philosopher" &&
        this.actionStep?.roleId === "philosopher"
      ) {
        return "哲学家变身角色";
      }
      if (this.activeCharacterSlot) {
        return `${this.actionStep.roleName}选择${this.activeCharacterSlot.label}`;
      }
      return `${this.actionStep.roleName}选择角色`;
    },
    availableActionCharacterStates() {
      if (this.characterChoiceMode !== "lunatic-bluffs-setup") {
        return {};
      }
      return getLunaticBluffRoleStates({
        roles: this.roles,
        players: this.players,
        bluffs: this.bluffs,
      });
    },
    availableActionCharacters() {
      if (this.characterChoiceMode === "drunk-setup") {
        if (this.players[this.drunkSetupSeatIndex]?.role?.id === "wudaozhe") {
          return Array.from(this.roles.values()).filter(
            (role) => role.team === "outsider",
          );
        }
        if (this.players[this.drunkSetupSeatIndex]?.role?.id === "marionette") {
          return Array.from(this.roles.values()).filter((role) =>
            canChooseMarionetteRole(
              role,
              this.players,
              this.drunkSetupSeatIndex,
            ),
          );
        }
        const inPlay = new Set();
        this.players.forEach((player, idx) => {
          if (player.role?.id) inPlay.add(player.role.id);
          if (
            idx !== this.drunkSetupSeatIndex &&
            ["drunk", "marionette"].includes(player.role?.id) &&
            player.gainedRole?.id
          ) {
            inPlay.add(player.gainedRole.id);
          }
        });
        return Array.from(this.roles.values()).filter(
          (role) => role.team === "townsfolk" && !inPlay.has(role.id),
        );
      }
      if (this.characterChoiceMode === "lunatic-setup") {
        return Array.from(this.roles.values()).filter(
          (role) => role.team === "demon",
        );
      }
      if (this.characterChoiceMode === "lunatic-bluffs-setup") {
        return Array.from(this.roles.values()).filter(
          (role) => role.team === "townsfolk" || role.team === "outsider",
        );
      }
      if (this.characterChoiceMode === "tb-intro-setup") {
        const draft =
          this.storyteller.phase === "setup"
            ? this.storyteller.tbIntroDraft
            : null;
        const teamTarget = draft ? TB_INTRO_META[draft.roleId]?.teamTarget : "";
        if (!teamTarget) return [];
        return Array.from(this.roles.values()).filter(
          (role) => role.team === teamTarget,
        );
      }
      const action = this.actionStep && this.actionStep.action;
      if (action?.engineerMode) {
        const { engineerTargetTeam, engineerCharacterIds = [] } =
          this.currentSelection;
        const occupied = engineerCharacterIds.filter(
          (_, i) => String(i) !== this.activeCharacterSlotKey,
        );
        return Array.from(this.roles.values()).filter(
          (role) =>
            role.team === engineerTargetTeam && !occupied.includes(role.id),
        );
      }
      if (!action?.characters && !action?.characterOnHitRoleId) return [];
      const inPlay = new Set(this.players.map((player) => player.role.id));
      const slot = this.activeCharacterSlot;
      const allowedTeams =
        slot?.teams ||
        action.characterTeams ||
        (action.characterTeam && [action.characterTeam]);
      const excludedDreamerRealRoleId =
        this.actionStep.roleId === "dreamer" &&
        this.actionStep.informationPolicy === "false" &&
        this.currentSelection.playerIndexes.length
          ? this.players[this.currentSelection.playerIndexes[0]]?.role?.id || ""
          : "";
      return Array.from(this.roles.values()).filter((role) => {
        if (
          this.actionStep.roleId === "philosopher" &&
          role.id === "philosopher"
        )
          return false;
        if (this.actionStep.roleId === "yinyangshi" &&
            Object.entries(this.currentSelection.characterSlots).some(
              ([key, id]) => key !== slot?.key && id === role.id,
            )) return false;
        if (excludedDreamerRealRoleId && role.id === excludedDreamerRealRoleId)
          return false;
        if (allowedTeams && !allowedTeams.includes(role.team)) return false;
        if (action.characterNotInPlay && inPlay.has(role.id)) return false;
        return !["traveler", "fabled"].includes(role.team);
      });
    },
  },
  methods: {
    ...mapMutations("storyteller", ["toggle", "setCollapsed"]),
    handleCapsulePointerDown(event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target?.closest?.(".capsule-close")) return;
      const el = event.currentTarget;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      this.capsuleDrag = {
        pointerId: event.pointerId,
        startY: event.clientY,
        startTop: rect.top,
        height: rect.height,
        moved: false,
      };
      this.capsuleSuppressClick = false;
      window.addEventListener("pointermove", this.handleCapsulePointerMove);
      window.addEventListener("pointerup", this.handleCapsulePointerUp);
      window.addEventListener("pointercancel", this.handleCapsulePointerUp);
    },
    handleCapsulePointerMove(event) {
      const drag = this.capsuleDrag;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.abs(dy) >= 6) {
        drag.moved = true;
      }
      if (!drag.moved) return;
      const minTop = 52;
      const maxTop = Math.max(minTop, window.innerHeight - drag.height - 12);
      this.capsuleDragTop = Math.min(
        maxTop,
        Math.max(minTop, drag.startTop + dy),
      );
    },
    handleCapsulePointerUp(event) {
      const drag = this.capsuleDrag;
      if (!drag || (event && event.pointerId !== drag.pointerId)) return;
      this.cleanupCapsuleDrag();
      if (drag.moved) {
        const finalTop =
          this.capsuleDragTop !== null ? this.capsuleDragTop : drag.startTop;
        const nextCorner =
          finalTop + drag.height / 2 > window.innerHeight / 2
            ? "bottom"
            : "top";
        this.capsuleCorner = nextCorner;
        try {
          window.localStorage.setItem("storytellerCapsuleCorner", nextCorner);
        } catch (e) {
          // ignore storage errors
        }
        this.capsuleSuppressClick = true;
        setTimeout(() => {
          this.capsuleSuppressClick = false;
        }, 0);
      }
      this.capsuleDrag = null;
      this.capsuleDragTop = null;
    },
    cleanupCapsuleDrag() {
      if (typeof window === "undefined") return;
      window.removeEventListener("pointermove", this.handleCapsulePointerMove);
      window.removeEventListener("pointerup", this.handleCapsulePointerUp);
      window.removeEventListener("pointercancel", this.handleCapsulePointerUp);
    },
    handleCapsuleClick() {
      if (this.capsuleSuppressClick) return;
      this.setCollapsed(false);
    },
    hasBlockingOverlayOpen() {
      if (this.showCharacterChoice || this.showFinishGameModal) return true;
      if (typeof document === "undefined") return false;
      return Boolean(
        document.querySelector(
          ".player .menu, .bluffs-fullscreen-overlay, .cue-board-backdrop, .cue-fullscreen, .modal-backdrop, .finish-modal-backdrop",
        ),
      );
    },
    isBlankBackgroundTarget(target) {
      if (!target || typeof document === "undefined") return false;
      return (
        target === document.body ||
        target === document.documentElement ||
        target.id === "app" ||
        target.id === "townsquare" ||
        target.id === "background" ||
        target.classList?.contains("backdrop") ||
        target.classList?.contains("circle") ||
        target.classList?.contains("town-info-root")
      );
    },
    canMinimizeByBlankClick() {
      return (
        this.storyteller.enabled &&
        !this.storyteller.collapsed &&
        this.phaseTransitionStage === "idle" &&
        !this.session.isSpectator &&
        !this.isVoting &&
        !this.nominationDragSession.active &&
        !this.hasBlockingOverlayOpen()
      );
    },
    handleDocumentPointerDown(event) {
      if (
        this.activeDawnAnnouncement &&
        Date.now() - this.dawnAnnouncementShownAt >= 120
      ) {
        this.dismissDawnAnnouncement();
      }
      const valid =
        (typeof event.button !== "number" || event.button === 0) &&
        this.canMinimizeByBlankClick() &&
        this.isBlankBackgroundTarget(event.target);
      this.blankPointerDown = {
        x: event.clientX,
        y: event.clientY,
        valid,
      };
    },
    handleDocumentClick(event) {
      const down = this.blankPointerDown;
      this.blankPointerDown = null;
      if (down && !down.valid) return;
      if (
        event.defaultPrevented ||
        !this.canMinimizeByBlankClick() ||
        !this.isBlankBackgroundTarget(event.target)
      ) {
        return;
      }
      if (down) {
        const distance = Math.hypot(
          event.clientX - down.x,
          event.clientY - down.y,
        );
        if (distance > 8) return;
      }
      if (this.hasCloseableInstantEventPanel) {
        this.closeActiveInstantEventPanel();
      }
      this.setCollapsed(true);
    },
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    launchStepCue() {
      if (this.storyteller.selectingLunaticMinions) {
        this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      }
      if (this.$refs.cueDock) {
        this.$refs.cueDock.launchStepPresetFullscreen();
      }
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    openDrunkDisguiseChoice(seatIdx) {
      if (
        seatIdx < 0 ||
        !["drunk", "marionette", "wudaozhe"].includes(
          this.players[seatIdx]?.role?.id,
        )
      )
        return;
      this.drunkSetupSeatIndex = seatIdx;
      this.characterChoiceMode = "drunk-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = this.players[seatIdx]?.gainedRole?.id || "";
      this.showCharacterChoice = true;
    },
    openLunaticDemonChoice(seatIdx) {
      if (seatIdx < 0 || this.players[seatIdx]?.role?.id !== "lunatic") return;
      this.drunkSetupSeatIndex = seatIdx;
      this.characterChoiceMode = "lunatic-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = this.players[seatIdx]?.gainedRole?.id || "";
      this.showCharacterChoice = true;
    },
    openLunaticBluffsChoice() {
      this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      this.characterChoiceMode = "lunatic-bluffs-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = "";
      this.pendingCharacterIds = [
        ...(this.storyteller.setup?.lunaticBluffIds || []),
      ].filter((id) => this.roles.has(id));
      this.showCharacterChoice = true;
    },
    onCharacterChoiceSelect(roleId) {
      if (this.characterChoiceMode === "lunatic-bluffs-setup") {
        const next = [...this.pendingCharacterIds];
        const idx = next.indexOf(roleId);
        if (idx >= 0) {
          next.splice(idx, 1);
        } else if (next.length < 3) {
          next.push(roleId);
        }
        this.pendingCharacterIds = next;
        return;
      }
      this.pendingCharacterId = roleId;
    },
    openTbIntroCharacterChoice() {
      const draft =
        this.storyteller.phase === "setup"
          ? this.storyteller.tbIntroDraft
          : null;
      if (!draft) return;
      this.characterChoiceMode = "tb-intro-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = draft.characterId || "";
      this.showCharacterChoice = true;
    },
    undoEvilTwinTrigger() {
      this.abilitySkipStepId = "";
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/undoEvilTwinTrigger");
    },
    undoRedHerringTrigger() {
      this.abilitySkipStepId = "";
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/undoRedHerringTrigger");
    },
    completeCurrent() {
      if (!this.currentStep) return;
      if (this.isAbilitySkipSelected) {
        this.skipCurrent({ woke: true });
        return;
      }
      if (!this.isActionComplete) return;
      this.abilitySkipStepId = "";
      this.$store.dispatch("storyteller/completeNightStep", this.currentStep);
    },
    skipCurrent(options = {}) {
      if (!this.currentStep) return;
      const woke = Boolean(options?.woke);
      this.abilitySkipStepId = "";
      this.$store.dispatch(
        "storyteller/skipNightStep",
        woke ? { step: this.currentStep, woke: true } : this.currentStep,
      );
      this.closeCharacterChoice();
    },
    previous() {
      if (!this.canUndo) return;
      if (this.storyteller.selectingLunaticMinions) {
        this.$store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
      }
      this.abilitySkipStepId = "";
      this.$refs.dayPhasePanel?.resetTransientState?.();
      this.$store.dispatch("storyteller/undoLastAction");
      this.closeCharacterChoice();
    },
    openFinishGameModal() {
      this.daySummaryOpen = false;
      this.showFinishGameModal = true;
    },
    closeFinishGameModal() {
      this.showFinishGameModal = false;
    },
    confirmFinishGame({ winner, reason }) {
      this.showFinishGameModal = false;
      this.$store.dispatch("storyteller/finishGame", {
        winner,
        reason,
      });
    },
    selectActionCharacter(characterId) {
      if (!this.actionStep) return;
      if (
        this.storyteller.selection.stepId !== this.actionStep.id &&
        this.actionStep.action?.selectionMode === "tbIntro" &&
        this.currentSelection.stepId === this.actionStep.id &&
        this.currentSelection.playerIndexes.length
      ) {
        this.$store.commit("storyteller/setSelectionPlayers", {
          stepId: this.actionStep.id,
          playerIndexes: [...this.currentSelection.playerIndexes],
        });
      }
      this.$store.commit("storyteller/setSelectionCharacter", {
        stepId: this.actionStep.id,
        characterId,
      });
    },
    selectActionCharacterSlot(slotKey, characterId) {
      if (!this.actionStep || !slotKey) return;
      this.$store.commit("storyteller/setSelectionCharacterSlot", {
        stepId: this.actionStep.id,
        slotKey,
        characterId,
      });
    },
    toggleArbitraryDeathPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isArbitraryDeathPanelActive) {
          this.openArbitraryDeathPanel();
        }
        return;
      }
      if (this.isArbitraryDeathPanelActive) {
        this.closeArbitraryDeathPanel();
      } else {
        this.openArbitraryDeathPanel();
      }
    },
    openArbitraryDeathPanel() {
      this.$store.dispatch("storyteller/openArbitraryDeathPanel");
    },
    closeArbitraryDeathPanel() {
      this.$store.dispatch("storyteller/closeArbitraryDeathPanel");
    },
    toggleSweetheartPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isSweetheartPanelActive) {
          this.$store.dispatch("storyteller/openSweetheartPanel");
        }
        return;
      }
      if (this.isSweetheartPanelActive) {
        this.$store.dispatch("storyteller/closeSweetheartPanel");
      } else {
        this.$store.dispatch("storyteller/openSweetheartPanel");
      }
    },
    toggleKlutzPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isKlutzPanelActive) {
          this.$store.dispatch("storyteller/openKlutzPanel");
        }
        return;
      }
      if (this.isKlutzPanelActive) {
        this.$store.dispatch("storyteller/closeKlutzPanel");
      } else {
        this.$store.dispatch("storyteller/openKlutzPanel");
      }
    },
    toggleMadnessPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isMadnessPanelActive) {
          this.$store.dispatch("storyteller/openMadnessPanel");
        }
        return;
      }
      if (this.isMadnessPanelActive) {
        this.$store.dispatch("storyteller/closeMadnessPanel");
      } else {
        this.$store.dispatch("storyteller/openMadnessPanel");
      }
    },
    toggleAlsaahirPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isAlsaahirPanelActive) {
          this.$store.dispatch("storyteller/openAlsaahirPanel");
        }
        return;
      }
      if (this.isAlsaahirPanelActive) {
        this.$store.dispatch("storyteller/closeAlsaahirPanel");
      } else {
        this.$store.dispatch("storyteller/openAlsaahirPanel");
      }
    },
    toggleArtistPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isArtistPanelActive) {
          this.$store.dispatch("storyteller/openArtistPanel");
        }
        return;
      }
      if (this.isArtistPanelActive) {
        this.$store.dispatch("storyteller/closeArtistPanel");
      } else {
        this.$store.dispatch("storyteller/openArtistPanel");
      }
    },
    toggleAmnesiacPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isAmnesiacPanelActive) {
          this.$store.dispatch("storyteller/openAmnesiacPanel");
        }
        return;
      }
      if (this.isAmnesiacPanelActive) {
        this.$store.dispatch("storyteller/closeAmnesiacPanel");
      } else {
        this.$store.dispatch("storyteller/openAmnesiacPanel");
      }
    },
    toggleDamselPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isDamselPanelActive) {
          this.$store.dispatch("storyteller/openDamselPanel");
        }
        return;
      }
      if (this.isDamselPanelActive) {
        this.$store.dispatch("storyteller/closeDamselPanel");
      } else {
        this.$store.dispatch("storyteller/openDamselPanel");
      }
    },
    toggleSlayerPanel() {
      this.bianlianshiPanelOpen = false;
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (this.isSlayerPanelActive) return;
      }
      this.$store.dispatch(
        this.isSlayerPanelActive
          ? "storyteller/closeSlayerPanel"
          : "storyteller/openSlayerPanel",
      );
    },
    togglePsychopathPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isPsychopathPanelActive) {
          this.$store.dispatch("storyteller/openPsychopathPanel");
        }
        return;
      }
      if (this.isPsychopathPanelActive) {
        this.$store.dispatch("storyteller/closePsychopathPanel");
      } else {
        this.$store.dispatch("storyteller/openPsychopathPanel");
      }
    },
    toggleTinkerPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isTinkerPanelActive) {
          this.$store.dispatch("storyteller/openTinkerPanel");
        }
        return;
      }
      if (this.isTinkerPanelActive) {
        this.$store.dispatch("storyteller/closeTinkerPanel");
      } else {
        this.$store.dispatch("storyteller/openTinkerPanel");
      }
    },
    toggleMoonchildPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isMoonchildPanelActive) {
          this.$store.dispatch("storyteller/openMoonchildPanel");
        }
        return;
      }
      if (this.isMoonchildPanelActive) {
        this.$store.dispatch("storyteller/closeMoonchildPanel");
      } else {
        this.$store.dispatch("storyteller/openMoonchildPanel");
      }
    },
    toggleFishermanPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isFishermanPanelActive) {
          this.$store.dispatch("storyteller/openFishermanPanel");
        }
        return;
      }
      if (this.isFishermanPanelActive) {
        this.$store.dispatch("storyteller/closeFishermanPanel");
      } else {
        this.$store.dispatch("storyteller/openFishermanPanel");
      }
    },
    toggleGossipPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isGossipPanelActive) {
          this.$store.dispatch("storyteller/openGossipPanel");
        }
        return;
      }
      if (this.isGossipPanelActive) {
        this.$store.dispatch("storyteller/closeGossipPanel");
      } else {
        this.$store.dispatch("storyteller/openGossipPanel");
      }
    },
    toggleGoblinPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isGoblinPanelActive) {
          this.$store.dispatch("storyteller/openGoblinPanel");
        }
        return;
      }
      if (this.isGoblinPanelActive) {
        this.$store.dispatch("storyteller/closeGoblinPanel");
      } else {
        this.$store.dispatch("storyteller/openGoblinPanel");
      }
    },
    toggleMezephelesPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        if (!this.isMezephelesPanelActive) {
          this.$store.dispatch("storyteller/openMezephelesPanel");
        }
        return;
      }
      if (this.isMezephelesPanelActive) {
        this.$store.dispatch("storyteller/closeMezephelesPanel");
      } else {
        this.$store.dispatch("storyteller/openMezephelesPanel");
      }
    },
    closeOtherInstantEventPanelsForBianlianshi() {
      if (this.isArbitraryDeathPanelActive) {
        this.$store.dispatch("storyteller/closeArbitraryDeathPanel");
      }
      if (this.isSweetheartPanelActive) {
        this.$store.dispatch("storyteller/closeSweetheartPanel");
      }
      if (this.isKlutzPanelActive) {
        this.$store.dispatch("storyteller/closeKlutzPanel");
      }
      if (this.isMadnessPanelActive) {
        this.$store.dispatch("storyteller/closeMadnessPanel");
      }
      if (this.isSlayerPanelActive) {
        this.$store.dispatch("storyteller/closeSlayerPanel");
      }
      if (this.isAlsaahirPanelActive) {
        this.$store.dispatch("storyteller/closeAlsaahirPanel");
      }
      if (this.isArtistPanelActive) {
        this.$store.dispatch("storyteller/closeArtistPanel");
      }
      if (this.isAmnesiacPanelActive) {
        this.$store.dispatch("storyteller/closeAmnesiacPanel");
      }
      if (this.isDamselPanelActive) {
        this.$store.dispatch("storyteller/closeDamselPanel");
      }
      if (this.isPsychopathPanelActive) {
        this.$store.dispatch("storyteller/closePsychopathPanel");
      }
      if (this.isTinkerPanelActive) {
        this.$store.dispatch("storyteller/closeTinkerPanel");
      }
      if (this.isMoonchildPanelActive) {
        this.$store.dispatch("storyteller/closeMoonchildPanel");
      }
      if (this.isFishermanPanelActive) {
        this.$store.dispatch("storyteller/closeFishermanPanel");
      }
      if (this.isGossipPanelActive) {
        this.$store.dispatch("storyteller/closeGossipPanel");
      }
      if (this.isGoblinPanelActive) {
        this.$store.dispatch("storyteller/closeGoblinPanel");
      }
      if (this.isMezephelesPanelActive) {
        this.$store.dispatch("storyteller/closeMezephelesPanel");
      }
    },
    toggleBianlianshiPanel() {
      if (this.storyteller.collapsed) {
        this.setCollapsed(false);
        this.closeOtherInstantEventPanelsForBianlianshi();
        this.bianlianshiPanelOpen = true;
        return;
      }
      if (this.isBianlianshiPanelActive) {
        this.bianlianshiPanelOpen = false;
      } else {
        this.closeOtherInstantEventPanelsForBianlianshi();
        this.bianlianshiPanelOpen = true;
      }
    },
    closeBianlianshiPanel() {
      this.bianlianshiPanelOpen = false;
    },
    closeActiveInstantEventPanel() {
      this.closeOtherInstantEventPanelsForBianlianshi();
      if (this.bianlianshiPanelOpen) {
        this.bianlianshiPanelOpen = false;
      }
    },
    selectPhilosopherSkip() {
      if (
        this.currentStep?.roleId !== "philosopher" &&
        this.currentStep?.roleId !== "courtier"
      )
        return;
      this.selectActionCharacter("");
      this.abilitySkipStepId = this.currentStepId;
    },
    selectCurrentAbilitySkip() {
      if (!this.currentStep?.action?.confirmBeforeUse) return;
      if (this.currentSelection.abilityConfirmed) {
        this.$store.commit(
          "storyteller/cancelSelectionAbility",
          this.currentStep.id,
        );
      }
      this.abilitySkipStepId = this.currentStepId;
    },
    openPhilosopherChoice() {
      this.characterChoiceMode = "philosopher";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = this.currentSelection.characterId || "";
      this.showCharacterChoice = true;
    },
    confirmCurrentAbilityUse() {
      if (!this.currentStep?.action?.confirmBeforeUse) return;
      if (this.currentSelection.abilityConfirmed) return;
      this.abilitySkipStepId = "";
      this.$store.commit(
        "storyteller/confirmSelectionAbility",
        this.currentStep.id,
      );
    },
    openCharacterChoice(index) {
      if (Number.isInteger(index) && this.actionStep?.action?.engineerMode) {
        this.characterChoiceMode = "engineer-minion";
        this.activeCharacterSlotKey = String(index);
        this.pendingCharacterId =
          this.currentSelection.engineerCharacterIds?.[index] || "";
        this.showCharacterChoice = true;
        return;
      }
      this.characterChoiceMode = "action";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = this.currentSelection.characterId;
      this.showCharacterChoice = true;
    },
    openCharacterSlotChoice(slot) {
      if (!slot) return;
      this.characterChoiceMode = "slot";
      this.activeCharacterSlotKey = slot.key;
      this.pendingCharacterId =
        this.currentSelection.characterSlots?.[slot.key] || "";
      this.showCharacterChoice = true;
    },
    closeCharacterChoice() {
      this.showCharacterChoice = false;
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = "";
      this.pendingCharacterIds = [];
    },
    confirmCharacterChoice() {
      if (this.characterChoiceMode === "lunatic-bluffs-setup") {
        this.$store.dispatch(
          "storyteller/configureLunaticBluffs",
          this.pendingCharacterIds,
        );
        this.closeCharacterChoice();
        return;
      }
      if (!this.pendingCharacterId) return;
      if (this.characterChoiceMode === "drunk-setup") {
        if (this.drunkSetupSeatIndex >= 0) {
          const puppet =
            this.players[this.drunkSetupSeatIndex]?.role?.id === "marionette";
          this.$store.dispatch(
            puppet
              ? "storyteller/configureMarionettePlayer"
              : "storyteller/configureDrunkPlayer",
            {
              playerIndex: this.drunkSetupSeatIndex,
              disguiseRoleId: this.pendingCharacterId,
            },
          );
        }
        this.drunkSetupSeatIndex = -1;
        this.closeCharacterChoice();
        return;
      }
      if (this.characterChoiceMode === "lunatic-setup") {
        if (this.drunkSetupSeatIndex >= 0) {
          this.$store.dispatch("storyteller/configureLunaticDemon", {
            playerIndex: this.drunkSetupSeatIndex,
            demonRoleId: this.pendingCharacterId,
          });
        }
        this.drunkSetupSeatIndex = -1;
        this.closeCharacterChoice();
        return;
      }
      if (this.characterChoiceMode === "tb-intro-setup") {
        this.$store.dispatch(
          "storyteller/setTbIntroDraftCharacter",
          this.pendingCharacterId,
        );
        this.closeCharacterChoice();
        return;
      }
      if (this.characterChoiceMode === "philosopher") {
        this.confirmPhilosopherChoice(this.pendingCharacterId);
        return;
      }
      if (this.characterChoiceMode === "engineer-minion") {
        const characterIds = [
          ...(this.currentSelection.engineerCharacterIds || []),
        ];
        characterIds[Number(this.activeCharacterSlotKey)] =
          this.pendingCharacterId;
        this.$store.commit("storyteller/setSelectionEngineerCharacterIds", {
          stepId: this.actionStep.id,
          characterIds,
        });
        this.closeCharacterChoice();
        return;
      }
      if (this.characterChoiceMode === "slot" && this.activeCharacterSlotKey) {
        this.selectActionCharacterSlot(
          this.activeCharacterSlotKey,
          this.pendingCharacterId,
        );
        this.closeCharacterChoice();
        return;
      }
      this.selectActionCharacter(this.pendingCharacterId);
      this.closeCharacterChoice();
    },
    confirmPhilosopherChoice(characterId) {
      if (
        !this.currentStep ||
        (this.currentStep.roleId !== "philosopher" &&
          this.currentStep.roleId !== "courtier") ||
        !characterId
      )
        return;
      this.abilitySkipStepId = "";
      this.selectActionCharacter(characterId);
      this.closeCharacterChoice();
    },
    triggerFirstTimeNominationHint() {
      if (typeof window === "undefined") return;
      this.dismissNominationHint();
      this.dismissNominationGuide();
      this.showNominationHint = true;
      this.nominationHintTimer = window.setTimeout(() => {
        this.showNominationHint = false;
        this.nominationHintTimer = null;
      }, 3800);
      this.nominationGuideDelayTimer = window.setTimeout(() => {
        this.nominationGuideDelayTimer = null;
        if (!this.isNominatingDay || this.nominationDragSession.active) return;
        this.showNominationGuide = true;
        this.nominationGuideTimer = window.setTimeout(() => {
          this.showNominationGuide = false;
          this.nominationGuideTimer = null;
        }, 3400);
      }, 360);
    },
    dismissNominationHint() {
      if (this.nominationHintTimer) {
        clearTimeout(this.nominationHintTimer);
        this.nominationHintTimer = null;
      }
      this.showNominationHint = false;
    },
    dismissNominationGuide() {
      if (this.nominationGuideDelayTimer) {
        clearTimeout(this.nominationGuideDelayTimer);
        this.nominationGuideDelayTimer = null;
      }
      if (this.nominationGuideTimer) {
        clearTimeout(this.nominationGuideTimer);
        this.nominationGuideTimer = null;
      }
      this.showNominationGuide = false;
    },
    showNominationBlockedNotice(message) {
      if (!message) return;
      this.dismissNominationHint();
      this.dismissNominationNotice();
      this.nominationNotice = message;
      this.nominationNoticeTimer = window.setTimeout(() => {
        this.nominationNotice = "";
        this.nominationNoticeTimer = null;
      }, 2600);
    },
    dismissNominationNotice() {
      if (this.nominationNoticeTimer) {
        clearTimeout(this.nominationNoticeTimer);
        this.nominationNoticeTimer = null;
      }
      this.nominationNotice = "";
    },
    clearNominationSettleTimer() {
      if (this.nominationSettleTimer) {
        clearTimeout(this.nominationSettleTimer);
        this.nominationSettleTimer = null;
      }
    },
    findNominationTokenAtPoint(clientX, clientY) {
      if (typeof document === "undefined") return null;
      const nodes = document.querySelectorAll(
        "#townsquare .circle:not(.status-fx-layer) .player[data-player-index] .token",
      );
      let best = null;
      nodes.forEach((tokenEl) => {
        const playerEl = tokenEl.closest(".player[data-player-index]");
        if (!playerEl) return;
        const idx = Number(playerEl.dataset.playerIndex);
        if (!Number.isInteger(idx) || idx < 0) return;
        const rect = tokenEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const radius = Math.max(rect.width, rect.height) * 0.62;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        if (dist <= radius && (!best || dist < best.dist)) {
          best = { index: idx, cx, cy, dist };
        }
      });
      return best;
    },
    suppressNominationClick(event) {
      // A pointerup that submits a self-nomination may also emit a token click.
      if (event.target.closest?.(".player .token")) event.stopPropagation();
    },
    handleNominationPointerDown(event) {
      document.removeEventListener("click", this.suppressNominationClick, true);
      if (!this.isNominatingDay || this.storyteller.activeVoteEntryId) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const tokenEl = target.closest(
        "#townsquare .circle:not(.status-fx-layer) .player[data-player-index] .token",
      );
      if (!tokenEl) return;
      const playerEl = tokenEl.closest(".player[data-player-index]");
      const fromIndex = Number(playerEl?.dataset?.playerIndex);
      if (!Number.isInteger(fromIndex) || !this.players[fromIndex]) return;

      if (this.nominationSettleTimer) {
        this.cleanupNominationDrag();
      }
      this.dismissNominationHint();
      this.dismissNominationGuide();
      event.preventDefault();
      document.addEventListener("click", this.suppressNominationClick, {
        capture: true,
        once: true,
      });
      const rect = tokenEl.getBoundingClientRect();
      const startX = rect.left + rect.width / 2;
      const startY = rect.top + rect.height / 2;
      this.nominationDragSession = {
        active: true,
        settled: false,
        pointerId: event.pointerId,
        fromIndex,
        overIndex: fromIndex,
        leftOrigin: false,
        hasMoved: false,
        collapsedForDrag: false,
        downX: event.clientX,
        downY: event.clientY,
        startX,
        startY,
        pointerX: event.clientX,
        pointerY: event.clientY,
        targetX: startX,
        targetY: startY,
      };
      this.$store.commit("storyteller/setNominationDrag", {
        fromIndex,
        overIndex: fromIndex,
        leftOrigin: false,
      });
      window.addEventListener("pointermove", this.handleNominationPointerMove, {
        passive: false,
      });
      window.addEventListener("pointerup", this.handleNominationPointerUp);
      window.addEventListener(
        "pointercancel",
        this.handleNominationPointerCancel,
      );
    },
    handleNominationPointerMove(event) {
      const drag = this.nominationDragSession;
      if (!drag.active) return;
      if (drag.pointerId !== null && event.pointerId !== drag.pointerId) return;
      event.preventDefault();

      const moveDist = Math.hypot(
        event.clientX - drag.downX,
        event.clientY - drag.downY,
      );
      const hasMoved = drag.hasMoved || moveDist > 10;
      let collapsedForDrag = Boolean(drag.collapsedForDrag);
      if (hasMoved && !collapsedForDrag && !this.storyteller.collapsed) {
        collapsedForDrag = true;
        this.dismissNominationHint();
        this.setCollapsed(true);
      }
      const hit = this.findNominationTokenAtPoint(event.clientX, event.clientY);
      const overIndex = hit ? hit.index : -1;
      const leftOrigin = drag.leftOrigin || overIndex !== drag.fromIndex;

      this.nominationDragSession = {
        ...drag,
        hasMoved,
        collapsedForDrag,
        overIndex,
        leftOrigin,
        pointerX: event.clientX,
        pointerY: event.clientY,
        targetX: hit ? hit.cx : null,
        targetY: hit ? hit.cy : null,
      };
      this.$store.commit("storyteller/setNominationDrag", {
        fromIndex: drag.fromIndex,
        overIndex,
        leftOrigin,
      });
    },
    async handleNominationPointerUp(event) {
      const drag = this.nominationDragSession;
      if (!drag.active) return;
      if (drag.pointerId !== null && event.pointerId !== drag.pointerId) return;

      const hit = this.findNominationTokenAtPoint(event.clientX, event.clientY);
      const overIndex = hit ? hit.index : drag.overIndex;
      const { fromIndex, leftOrigin, hasMoved } = drag;

      let nomineeIndex = -1;
      if (overIndex >= 0 && overIndex !== fromIndex) {
        nomineeIndex = overIndex;
      } else if (overIndex === fromIndex && leftOrigin) {
        nomineeIndex = fromIndex;
      } else if (!hasMoved) {
        nomineeIndex = fromIndex;
      }

      if (nomineeIndex < 0) {
        this.cleanupNominationDrag();
        return;
      }

      if (hasMoved) {
        this.detachNominationPointerListeners();
        this.nominationDragSession = {
          ...drag,
          settled: true,
          overIndex: nomineeIndex,
          leftOrigin: leftOrigin || nomineeIndex !== fromIndex,
          targetX: hit ? hit.cx : drag.targetX,
          targetY: hit ? hit.cy : drag.targetY,
        };
        const res = await this.$store.dispatch(
          "storyteller/submitDayNomination",
          {
            nominatorIndex: fromIndex,
            nomineeIndex,
            deferOpen: true,
          },
        );
        if (res?.blocked) {
          this.cleanupNominationDrag();
          this.showNominationBlockedNotice(res.reason);
          return;
        }
        this.showNominationDeathAnnouncement(res, fromIndex, nomineeIndex);
        this.clearNominationSettleTimer();
        this.nominationSettleTimer = window.setTimeout(() => {
          this.nominationSettleTimer = null;
          this.cleanupNominationDrag();
          this.setCollapsed(false);
        }, 680);
        return;
      }

      this.cleanupNominationDrag();
      const res = await this.$store.dispatch(
        "storyteller/submitDayNomination",
        {
          nominatorIndex: fromIndex,
          nomineeIndex,
        },
      );
      if (res?.blocked) {
        this.showNominationBlockedNotice(res.reason);
        return;
      }
      this.showNominationDeathAnnouncement(res, fromIndex, nomineeIndex);
    },
    handleNominationPointerCancel() {
      this.cleanupNominationDrag();
    },
    detachNominationPointerListeners() {
      if (typeof window !== "undefined") {
        window.removeEventListener(
          "pointermove",
          this.handleNominationPointerMove,
        );
        window.removeEventListener("pointerup", this.handleNominationPointerUp);
        window.removeEventListener(
          "pointercancel",
          this.handleNominationPointerCancel,
        );
      }
    },
    cleanupNominationDrag() {
      this.clearNominationSettleTimer();
      this.detachNominationPointerListeners();
      const shouldRestorePanel = Boolean(
        this.nominationDragSession.collapsedForDrag,
      );
      if (this.nominationDragSession.active) {
        this.nominationDragSession = {
          active: false,
          settled: false,
          pointerId: null,
          fromIndex: -1,
          overIndex: -1,
          leftOrigin: false,
          hasMoved: false,
          collapsedForDrag: false,
          downX: 0,
          downY: 0,
          startX: 0,
          startY: 0,
          pointerX: 0,
          pointerY: 0,
          targetX: null,
          targetY: null,
        };
      }
      if (this.storyteller?.nominationDrag) {
        this.$store.commit("storyteller/setNominationDrag", null);
      }
      if (shouldRestorePanel && this.storyteller?.collapsed) {
        this.setCollapsed(false);
      }
    },
    startGame(payload) {
      this.runWithPhaseCollapse(() =>
        this.$store.dispatch("storyteller/startGame", payload),
      );
    },
    beginDay() {
      this.runWithPhaseCollapse(() =>
        this.$store.dispatch("setNight", { isNight: false }),
      );
    },
    beginNight(payload) {
      this.runWithPhaseCollapse(() =>
        this.$store.dispatch("setNight", payload),
      );
    },
    skipDeadCurrentStep() {
      if (
        !this.isNight ||
        this.isMidgameEvilTwinTask ||
        this.isMidgameRedHerringTask ||
        !this.currentStep ||
        !this.currentStep.skipDead
      )
        return;
      const stepId = this.currentStep.id;
      this.$nextTick(() => {
        if (
          !this.isMidgameEvilTwinTask && !this.isMidgameRedHerringTask &&
          this.currentStep &&
          this.currentStep.id === stepId &&
          this.currentStep.skipDead
        ) {
          this.$store.dispatch("storyteller/skipNightStep", {
            step: this.currentStep,
            automatic: true,
          });
        }
      });
    },
    restartGame() {
      this.$store.dispatch("restartGame");
      this.$store.dispatch("setNight", { isNight: false });
      this.resetLocalUiState();
    },
    toggleDaySummary() {
      if (!this.canToggleDaySummary) return;
      this.daySummaryOpen = !this.daySummaryOpen;
      this.resetAssistantScroll();
    },
    closeDaySummary() {
      this.daySummaryOpen = false;
    },
    toggleNightOverview() {
      if (!this.canToggleNightOverview) return;
      this.nightOverviewOpen = !this.nightOverviewOpen;
    },
    closeNightOverview() {
      this.nightOverviewOpen = false;
    },
    isEditionTransitionPendingOrActive() {
      return (
        this.pendingTransitionKind === "edition" ||
        Boolean(this.storyteller?.editionRevealActive)
      );
    },
    setStoreEditionRevealActive(active) {
      const next = Boolean(active);
      if (Boolean(this.storyteller?.editionRevealActive) !== next) {
        this.$store.commit("storyteller/setEditionRevealActive", next);
      }
    },
    resetLocalUiState({ keepEditionTransition = false } = {}) {
      if (
        !keepEditionTransition ||
        !this.isEditionTransitionPendingOrActive()
      ) {
        this.clearPhaseTransition();
      }
      this.bianlianshiPanelOpen = false;
      this.daySummaryOpen = false;
      this.nightOverviewOpen = false;
      this.abilitySkipStepId = "";
      this.$refs.dayPhasePanel?.resetLocalUiState?.();
      this.closeCharacterChoice();
      this.dismissNominationHint();
      this.dismissNominationNotice();
      this.dismissDawnAnnouncement();
      this.cleanupNominationDrag();
      this.resetAssistantScroll();
    },
    buildDawnAnnouncement() {
      const deaths = (this.storyteller.lastNightDeathIndexes || [])
        .filter((idx) => this.players[idx])
        .map((index) => this.formatPlayerLabel(index));
      const revivals = (this.storyteller.lastNightRevivalIndexes || [])
        .filter((idx) => this.players[idx])
        .map((index) => this.formatPlayerLabel(index));
      if (
        !deaths.length &&
        !revivals.length &&
        (this.storyteller.day || 0) <= 1
      ) {
        return null;
      }
      const tone = deaths.length
        ? "deaths"
        : revivals.length
        ? "revivals"
        : "peaceful";
      return { kind: "dawn", tone, deaths, revivals };
    },
    showNominationDeathAnnouncement(res, nominatorIndex, nomineeIndex) {
      if (!res || !this.storyteller.enabled || this.session.isSpectator) {
        return;
      }
      const deadIndexes = [];
      if (res.witchKilled && this.players[nominatorIndex]) {
        deadIndexes.push(nominatorIndex);
      }
      if (
        res.golemKilled &&
        this.players[nomineeIndex] &&
        !deadIndexes.includes(nomineeIndex)
      ) {
        deadIndexes.push(nomineeIndex);
      }
      if (!deadIndexes.length) return;
      this.dismissNominationHint();
      this.dismissNominationNotice();
      this.pendingDawnAnnouncement = null;
      this.activeDawnAnnouncement = {
        kind: "death",
        names: deadIndexes.map((index) => this.formatPlayerLabel(index)),
      };
      this.dawnAnnouncementShownAt = Date.now();
    },
    showExecutionAnnouncement(entry) {
      if (!entry || !this.storyteller.enabled || this.session.isSpectator) {
        return;
      }
      const playerIndex = Number.isInteger(entry.playerIndex)
        ? entry.playerIndex
        : -1;
      if (playerIndex < 0 || !this.players[playerIndex]) return;
      this.pendingDawnAnnouncement = null;
      this.activeDawnAnnouncement = {
        kind: "execution",
        name: this.formatPlayerLabel(playerIndex),
        survived: Boolean(entry.survived),
      };
      this.dawnAnnouncementShownAt = Date.now();
    },
    showPeacefulDayAnnouncement() {
      if (!this.storyteller.enabled || this.session.isSpectator) {
        return;
      }
      this.dismissNominationHint();
      this.dismissNominationNotice();
      this.pendingDawnAnnouncement = null;
      this.activeDawnAnnouncement = {
        kind: "peacefulDay",
      };
      this.dawnAnnouncementShownAt = Date.now();
    },
    flushPendingDawnAnnouncement() {
      if (
        !this.pendingDawnAnnouncement ||
        this.storyteller.phase !== "day" ||
        !this.storyteller.enabled ||
        this.session.isSpectator
      ) {
        return;
      }
      this.activeDawnAnnouncement = this.pendingDawnAnnouncement;
      this.pendingDawnAnnouncement = null;
      this.dawnAnnouncementShownAt = Date.now();
    },
    dismissDawnAnnouncement() {
      this.pendingDawnAnnouncement = null;
      this.activeDawnAnnouncement = null;
      this.dawnAnnouncementShownAt = 0;
    },
    isReducedOrStaticMotion() {
      if (this.grimoire?.isStatic) return true;
      return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    },
    setStorePhaseTransitioning(active) {
      const next = Boolean(active);
      if (Boolean(this.storyteller?.phaseTransitioning) !== next) {
        this.$store.commit("storyteller/setPhaseTransitioning", next);
      }
    },
    clearPhaseTransitionTimers() {
      if (this.phaseCollapseTimer) {
        clearTimeout(this.phaseCollapseTimer);
        this.phaseCollapseTimer = null;
      }
      if (this.phaseTransitionTimer) {
        clearTimeout(this.phaseTransitionTimer);
        this.phaseTransitionTimer = null;
      }
      if (this.phaseBeatTimer) {
        clearTimeout(this.phaseBeatTimer);
        this.phaseBeatTimer = null;
      }
      if (this.phaseBeatLeaveTimer) {
        clearTimeout(this.phaseBeatLeaveTimer);
        this.phaseBeatLeaveTimer = null;
      }
      if (this.phaseExpandTriggerTimer) {
        clearTimeout(this.phaseExpandTriggerTimer);
        this.phaseExpandTriggerTimer = null;
      }
      if (this.phaseExpandEndTimer) {
        clearTimeout(this.phaseExpandEndTimer);
        this.phaseExpandEndTimer = null;
      }
    },
    runWithPhaseCollapse(commitAction) {
      if (typeof commitAction !== "function") return;
      if (this.phaseTransitionStage !== "idle") return;
      const canAnimateCollapse =
        this.storyteller.enabled &&
        !this.session.isSpectator &&
        !this.isVoting &&
        !this.storyteller.collapsed &&
        !this.isReducedOrStaticMotion();
      if (!canAnimateCollapse) {
        commitAction();
        return;
      }
      this.clearPhaseTransitionTimers();
      this.activePhaseTransition = null;
      this.closeCharacterChoice();
      this.phaseTransitionSeq += 1;
      const seq = this.phaseTransitionSeq;
      this.phaseTransitionStage = "collapsing";
      this.setStorePhaseTransitioning(true);
      this.phaseCollapseTimer = setTimeout(async () => {
        this.phaseCollapseTimer = null;
        if (this.phaseTransitionSeq !== seq) return;
        this.phaseTransitionStage = "overlay";
        await commitAction();
        if (
          this.phaseTransitionSeq === seq &&
          !this.activePhaseTransition &&
          this.phaseTransitionStage === "overlay"
        ) {
          if (
            !this.storyteller.collapsed &&
            this.storyteller.enabled &&
            !this.session.isSpectator
          ) {
            this.startHubExpand(seq);
          } else {
            this.clearPhaseTransition();
          }
        }
      }, HUB_COLLAPSE_MS);
    },
    startPhaseTransition(kind) {
      if (!this.storyteller.enabled || this.session.isSpectator) return;
      if (this.grimoire?.isStatic) {
        this.clearPhaseTransition();
        return;
      }
      const reducedMotion = this.isReducedOrStaticMotion();
      const isFirstNight = kind === "firstNight";
      const isTeensyFirstNight =
        isFirstNight &&
        isTeensyvilleGame({
          players: this.players,
          edition: this.edition,
        });
      const teensyRules = isTeensyFirstNight
        ? resolveTeensyvilleTransitionRules(this.storyteller.copyOverrides)
        : [];
      const duration = reducedMotion
        ? REDUCED_MOTION_TRANSITION_MS
        : isFirstNight
        ? FIRST_NIGHT_TRANSITION_MS
        : STANDARD_TRANSITION_MS;
      let kicker = "";
      let title = "";
      let subtitle = "";
      if (isFirstNight) {
        kicker = this.edition?.name || "";
        title = this.copyText("transitionFirstNightTitle");
        subtitle =
          isTeensyFirstNight && reducedMotion
            ? this.copyText("transitionFirstNightTeensySubtitle", {
                rules: teensyRules.join(" · "),
              })
            : this.copyText("transitionFirstNightSubtitle");
      } else if (kind === "otherNight") {
        kicker =
          this.storyteller.night > 1
            ? this.copyText("transitionOtherNightKicker", {
                night: this.storyteller.night,
              })
            : "夜晚";
        title = this.copyText("transitionOtherNightTitle");
      } else if (kind === "day") {
        kicker =
          this.storyteller.day > 0
            ? this.copyText("transitionDayKicker", {
                day: this.storyteller.day,
              })
            : "白天";
        title = this.copyText("transitionDayTitle");
      } else {
        return;
      }
      this.clearPhaseTransitionTimers();
      this.phaseTransitionSeq += 1;
      const seq = this.phaseTransitionSeq;
      this.phaseTransitionStage = "overlay";
      this.setStorePhaseTransitioning(true);

      if (isTeensyFirstNight && !reducedMotion) {
        const beats = [
          {
            crest: "moon",
            kicker,
            title,
            subtitle,
            hint: this.copyText("transitionSkipHint"),
            duration: TEENSY_BEAT1_MS,
          },
          {
            crest: "teensyville",
            kicker,
            title: this.copyText("transitionTeensyTitle"),
            rules: teensyRules,
            manualAdvance: true,
            hint: this.copyText("transitionContinueHint"),
          },
        ];
        this.activePhaseTransition = {
          id: `${kind}-${seq}`,
          kind,
          duration: TEENSY_BEAT1_MS,
          kicker,
          title,
          subtitle,
          beats,
          beatIndex: 0,
          beatLeaving: false,
        };
        this.phaseBeatTimer = setTimeout(() => {
          this.phaseBeatTimer = null;
          this.advancePhaseTransitionBeat(seq);
        }, TEENSY_BEAT1_MS);
      } else {
        this.activePhaseTransition = {
          id: `${kind}-${seq}`,
          kind,
          duration,
          kicker,
          title,
          subtitle,
        };
        if (!reducedMotion) {
          const expandDelay = Math.max(0, duration - HUB_EXPAND_OVERLAP_MS);
          this.phaseExpandTriggerTimer = setTimeout(() => {
            this.phaseExpandTriggerTimer = null;
            if (this.phaseTransitionSeq !== seq) return;
            if (!this.storyteller.collapsed) {
              this.startHubExpand(seq);
            }
          }, expandDelay);
        }
        this.phaseTransitionTimer = setTimeout(() => {
          this.phaseTransitionTimer = null;
          if (this.phaseTransitionSeq !== seq) return;
          this.activePhaseTransition = null;
          if (this.phaseTransitionStage === "overlay") {
            this.phaseTransitionStage = "idle";
            this.setStorePhaseTransitioning(false);
          }
        }, duration);
      }
      this.$nextTick(() => {
        if (this.phaseTransitionSeq !== seq) return;
        if (!this.storyteller.enabled || this.session.isSpectator) {
          this.clearPhaseTransition();
        } else if (this.storyteller.phase === "ended") {
          this.handlePhaseTransitionInterruptedToEnd();
        }
      });
    },
    advancePhaseTransitionBeat(seq = this.phaseTransitionSeq, options = {}) {
      const { immediate = false } = options;
      if (this.phaseTransitionSeq !== seq) return;
      const transition = this.activePhaseTransition;
      if (!transition?.beats?.length) return;
      const nextIndex = (Number(transition.beatIndex) || 0) + 1;
      if (nextIndex >= transition.beats.length) return;
      if (this.phaseBeatTimer) {
        clearTimeout(this.phaseBeatTimer);
        this.phaseBeatTimer = null;
      }
      if (this.phaseBeatLeaveTimer) {
        clearTimeout(this.phaseBeatLeaveTimer);
        this.phaseBeatLeaveTimer = null;
      }
      const enterNextBeat = () => {
        if (this.phaseTransitionSeq !== seq || !this.activePhaseTransition) {
          return;
        }
        const nextBeat = this.activePhaseTransition.beats[nextIndex];
        this.activePhaseTransition = {
          ...this.activePhaseTransition,
          beatIndex: nextIndex,
          beatLeaving: false,
        };
        if (nextBeat?.manualAdvance) {
          return;
        }
        const beatDuration = nextBeat?.duration || TEENSY_BEAT2_MS;
        const isLastBeat =
          nextIndex >= this.activePhaseTransition.beats.length - 1;
        if (isLastBeat) {
          const expandDelay = Math.max(0, beatDuration - HUB_EXPAND_OVERLAP_MS);
          this.phaseExpandTriggerTimer = setTimeout(() => {
            this.phaseExpandTriggerTimer = null;
            if (this.phaseTransitionSeq !== seq) return;
            if (!this.storyteller.collapsed) {
              this.startHubExpand(seq);
            }
          }, expandDelay);
          this.phaseTransitionTimer = setTimeout(() => {
            this.phaseTransitionTimer = null;
            if (this.phaseTransitionSeq !== seq) return;
            this.activePhaseTransition = null;
            if (this.phaseTransitionStage === "overlay") {
              this.phaseTransitionStage = "idle";
              this.setStorePhaseTransitioning(false);
            }
          }, beatDuration);
        } else {
          this.phaseBeatTimer = setTimeout(() => {
            this.phaseBeatTimer = null;
            this.advancePhaseTransitionBeat(seq);
          }, beatDuration);
        }
      };
      if (immediate) {
        enterNextBeat();
      } else {
        this.activePhaseTransition = {
          ...transition,
          beatLeaving: true,
        };
        this.phaseBeatLeaveTimer = setTimeout(() => {
          this.phaseBeatLeaveTimer = null;
          enterNextBeat();
        }, TEENSY_BEAT_LEAVE_MS);
      }
    },
    startHubExpand(seq = this.phaseTransitionSeq) {
      if (this.phaseExpandTriggerTimer) {
        clearTimeout(this.phaseExpandTriggerTimer);
        this.phaseExpandTriggerTimer = null;
      }
      if (this.phaseExpandEndTimer) {
        clearTimeout(this.phaseExpandEndTimer);
        this.phaseExpandEndTimer = null;
      }
      this.setStorePhaseTransitioning(false);
      if (
        this.storyteller.collapsed ||
        !this.storyteller.enabled ||
        this.session.isSpectator ||
        this.isReducedOrStaticMotion()
      ) {
        this.phaseTransitionStage = "idle";
        return;
      }
      this.phaseTransitionStage = "expanding";
      this.phaseExpandEndTimer = setTimeout(() => {
        this.phaseExpandEndTimer = null;
        if (this.phaseTransitionSeq === seq) {
          this.phaseTransitionStage = "idle";
        }
      }, HUB_EXPAND_MS);
    },
    handlePhaseTransitionInterruptedToEnd() {
      this.clearPhaseTransitionTimers();
      this.activePhaseTransition = null;
      this.phaseTransitionSeq += 1;
      this.startHubExpand(this.phaseTransitionSeq);
    },
    skipPhaseTransition() {
      if (!this.activePhaseTransition) return;
      if (
        Array.isArray(this.activePhaseTransition.beats) &&
        (Number(this.activePhaseTransition.beatIndex) || 0) <
          this.activePhaseTransition.beats.length - 1
      ) {
        this.advancePhaseTransitionBeat(this.phaseTransitionSeq, {
          immediate: true,
        });
        return;
      }
      if (this.phaseTransitionTimer) {
        clearTimeout(this.phaseTransitionTimer);
        this.phaseTransitionTimer = null;
      }
      if (this.phaseBeatTimer) {
        clearTimeout(this.phaseBeatTimer);
        this.phaseBeatTimer = null;
      }
      if (this.phaseBeatLeaveTimer) {
        clearTimeout(this.phaseBeatLeaveTimer);
        this.phaseBeatLeaveTimer = null;
      }
      if (this.phaseExpandTriggerTimer) {
        clearTimeout(this.phaseExpandTriggerTimer);
        this.phaseExpandTriggerTimer = null;
      }
      this.activePhaseTransition = null;
      this.pendingTransitionKind = "";
      if (this.phaseTransitionStage === "expanding") {
        return;
      }
      if (!this.storyteller.collapsed) {
        this.phaseTransitionSeq += 1;
        this.startHubExpand(this.phaseTransitionSeq);
      } else {
        this.phaseTransitionStage = "idle";
        this.setStorePhaseTransitioning(false);
      }
    },
    clearPhaseTransition() {
      this.phaseTransitionSeq += 1;
      this.clearPhaseTransitionTimers();
      this.activePhaseTransition = null;
      this.pendingTransitionKind = "";
      this.phaseTransitionStage = "idle";
      this.setStoreEditionRevealActive(false);
      this.setStorePhaseTransitioning(false);
    },
    startEditionTransition(edition) {
      if (this.session.isSpectator) return;
      const targetEdition = edition || this.edition;
      if (!targetEdition) return;
      const hasOpenHub =
        this.storyteller.enabled &&
        !this.storyteller.collapsed &&
        !this.isVoting;
      if (this.isReducedOrStaticMotion()) {
        if (hasOpenHub) {
          this.setCollapsed(true);
        }
        this.clearPhaseTransition();
        return;
      }

      this.clearPhaseTransitionTimers();
      this.activePhaseTransition = null;
      this.closeCharacterChoice();
      this.phaseTransitionSeq += 1;
      const seq = this.phaseTransitionSeq;
      this.pendingTransitionKind = "edition";
      this.setStoreEditionRevealActive(false);
      this.setStorePhaseTransitioning(true);

      const revealEditionCover = () => {
        if (this.phaseTransitionSeq !== seq) return;
        if (
          hasOpenHub &&
          this.storyteller.enabled &&
          !this.storyteller.collapsed
        ) {
          this.setCollapsed(true);
        }
        this.phaseTransitionStage = "overlay";
        this.setStoreEditionRevealActive(true);

        this.phaseTransitionTimer = setTimeout(() => {
          this.phaseTransitionTimer = null;
          if (this.phaseTransitionSeq !== seq) return;
          this.setStoreEditionRevealActive(false);
          this.pendingTransitionKind = "";
          this.phaseTransitionStage = "idle";
          this.setStorePhaseTransitioning(false);
        }, EDITION_REVEAL_HOLD_MS);
      };

      if (hasOpenHub) {
        this.phaseTransitionStage = "collapsing";
        this.phaseCollapseTimer = setTimeout(() => {
          this.phaseCollapseTimer = null;
          revealEditionCover();
        }, HUB_COLLAPSE_MS);
      } else {
        revealEditionCover();
      }
    },
    undoGameEnd() {
      this.abilitySkipStepId = "";
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/undoGameEnd");
    },
    runAutoSetup() {
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/autoConfigureSetup");
    },
    resetAssistantScroll() {
      this.$nextTick(() => {
        const body = this.$el.querySelector(".hub-body");
        if (body) body.scrollTop = 0;
      });
    },
  },
  watch: {
    edition() {
      this.resetLocalUiState({ keepEditionTransition: true });
    },
    "storyteller.phase"(phase) {
      if (phase !== "day") {
        this.bianlianshiPanelOpen = false;
        this.daySummaryOpen = false;
        this.showFinishGameModal = false;
      }
      if (!["firstNight", "otherNight"].includes(phase)) {
        this.nightOverviewOpen = false;
      }
      this.resetAssistantScroll();
    },
    "storyteller.collapsed"(collapsed) {
      if (collapsed) {
        this.nightOverviewOpen = false;
        this.daySummaryOpen = false;
      }
    },
    hasOtherInstantPanelActive(active) {
      if (active) {
        this.bianlianshiPanelOpen = false;
        this.daySummaryOpen = false;
        this.nightOverviewOpen = false;
      }
    },
    isArbitraryDeathPanelActive(active) {
      if (active) {
        this.nightOverviewOpen = false;
      }
    },
    isBianlianshiPanelActive(active) {
      if (active) {
        this.daySummaryOpen = false;
        this.nightOverviewOpen = false;
      }
    },
    showCharacterChoice(open) {
      if (open) {
        this.nightOverviewOpen = false;
        this.daySummaryOpen = false;
      }
    },
    "storyteller.activeVoteEntryId"(entryId) {
      if (entryId) {
        this.daySummaryOpen = false;
      }
    },
    isExecutingDay(active) {
      if (active) {
        this.daySummaryOpen = false;
      }
    },
    isExilingDay(active) {
      if (active) {
        this.daySummaryOpen = false;
      }
    },
    "storyteller.manualStep"(step) {
      if (step) {
        this.daySummaryOpen = false;
      }
    },
    "storyteller.stepIndex": "resetAssistantScroll",
    isMidgameEvilTwinTask(active) {
      this.resetAssistantScroll();
      if (!active) {
        this.skipDeadCurrentStep();
      }
    },
    isMidgameRedHerringTask(active) {
      this.resetAssistantScroll();
      if (!active) {
        this.skipDeadCurrentStep();
      }
    },
    currentStepId: {
      handler: "skipDeadCurrentStep",
      immediate: true,
    },
    currentStepSkipDead: "skipDeadCurrentStep",
    phaseTransitionStage(stage) {
      if (stage === "expanding" || stage === "idle") {
        this.flushPendingDawnAnnouncement();
      }
    },
    isNominatingDay(active) {
      if (active) {
        this.daySummaryOpen = false;
        this.triggerFirstTimeNominationHint();
      } else {
        this.dismissNominationHint();
        this.dismissNominationGuide();
        this.cleanupNominationDrag();
      }
    },
  },
  mounted() {
    if (this.$store && typeof this.$store.subscribe === "function") {
      this.unsubscribePhaseTransition = this.$store.subscribe((mutation) => {
        if (mutation.type === "storyteller/start") {
          this.dismissDawnAnnouncement();
          this.startPhaseTransition("firstNight");
        } else if (mutation.type === "storyteller/beginNight") {
          this.dismissDawnAnnouncement();
          this.startPhaseTransition("otherNight");
        } else if (mutation.type === "storyteller/beginDay") {
          this.activeDawnAnnouncement = null;
          this.pendingDawnAnnouncement = this.buildDawnAnnouncement();
          this.startPhaseTransition("day");
          if (this.phaseTransitionStage === "idle") {
            this.flushPendingDawnAnnouncement();
          }
        } else if (mutation.type === "storyteller/addDayExecution") {
          this.showExecutionAnnouncement(mutation.payload);
        } else if (mutation.type === "storyteller/finish") {
          if (this.activeDawnAnnouncement?.kind !== "execution") {
            this.dismissDawnAnnouncement();
          }
          if (
            this.phaseTransitionStage === "collapsing" ||
            this.phaseTransitionStage === "overlay" ||
            Boolean(this.activePhaseTransition)
          ) {
            this.handlePhaseTransitionInterruptedToEnd();
          } else {
            this.clearPhaseTransition();
          }
        } else if (
          mutation.type === "storyteller/toggle" &&
          !this.storyteller.enabled
        ) {
          this.dismissDawnAnnouncement();
          this.clearPhaseTransition();
        } else if (mutation.type === "storyteller/notifyEditionSwitched") {
          this.dismissDawnAnnouncement();
          this.startEditionTransition(mutation.payload || this.edition);
        } else if (
          mutation.type === "storyteller/restore" ||
          mutation.type === "storyteller/restoreUndoSnapshot" ||
          mutation.type === "storyteller/restoreStepTransaction" ||
          mutation.type === "storyteller/reset" ||
          mutation.type === "storyteller/restart"
        ) {
          this.dismissDawnAnnouncement();
          this.clearPhaseTransition();
        }
      });
    }
    if (typeof document !== "undefined") {
      document.addEventListener("pointerdown", this.handleDocumentPointerDown, {
        capture: true,
        passive: true,
      });
      document.addEventListener(
        "pointerdown",
        this.handleNominationPointerDown,
        { capture: true },
      );
      document.addEventListener("click", this.handleDocumentClick);
    }
  },
  beforeDestroy() {
    this.clearPhaseTransition();
    if (typeof this.unsubscribePhaseTransition === "function") {
      this.unsubscribePhaseTransition();
      this.unsubscribePhaseTransition = null;
    }
    this.dismissNominationHint();
    this.dismissNominationGuide();
    this.dismissNominationNotice();
    this.dismissDawnAnnouncement();
    this.cleanupNominationDrag();
    this.cleanupCapsuleDrag();
    if (typeof document !== "undefined") {
      document.removeEventListener(
        "pointerdown",
        this.handleDocumentPointerDown,
        { capture: true },
      );
      document.removeEventListener(
        "pointerdown",
        this.handleNominationPointerDown,
        { capture: true },
      );
      document.removeEventListener("click", this.suppressNominationClick, true);
      document.removeEventListener("click", this.handleDocumentClick);
    }
  },
};
</script>

<style scoped lang="scss">
@import "../styles/assistant-shared.scss";

.storyteller-assistant-root {
  position: static;
}

/* =========================================================
   Collapsed Capsule (aligned with top-right menu button; draggable to bottom-right)
   ========================================================= */
.assistant-capsule {
  position: fixed;
  right: 3px;
  top: 52px;
  z-index: 70;
  touch-action: none;
  user-select: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(300px, calc(100vw - 32px));
  padding: 6px 8px 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.42);
  background: rgba(12, 10, 15, 0.84);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
  color: $ink;
  cursor: grab;
  transition:
    border-color 180ms ease,
    transform 160ms ease,
    background-color 180ms ease;

  &.corner-top {
    top: 52px;
    bottom: auto;
  }

  &.corner-bottom {
    top: auto;
    bottom: 32px;
  }

  &.is-dragging {
    transition: none;
    cursor: grabbing;
  }

  &:hover {
    border-color: $gold-bright;
    background: rgba(22, 17, 26, 0.92);
    transform: translateY(-1px);
  }

  .capsule-emblem {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 64%;
    color: $gold-bright;
    background: rgba($gold, 0.2);
    flex-shrink: 0;
  }

  &.team-townsfolk .capsule-emblem,
  &.team-outsider .capsule-emblem {
    color: #9ec0ff;
    background: rgba($townsfolk, 0.34);
  }

  &.team-minion .capsule-emblem,
  &.team-demon .capsule-emblem {
    color: #ff9c9c;
    background: rgba($demon, 0.34);
  }

  .capsule-text {
    font-family: PiratesBay, "Papyrus", serif;
    font-size: 74%;
    letter-spacing: 0.03em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .capsule-close {
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: $ink-muted;
    font-size: 62%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;

    &:hover {
      color: #ff9c9c;
      background: rgba($demon, 0.25);
    }
  }
}

/* =========================================================
   Centered Grimoire Hub (Frameless Organic Centerpiece)
   Sized via vmin to fit inside the circle on both landscape
   and portrait tablets + desktop.
   ========================================================= */
.grimoire-hub {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 45;
  width: clamp(276px, 46vmin, 404px);
  max-height: min(60vmin, 520px);
  display: flex;
  flex-direction: column;
  padding: 12px 18px 14px;
  color: $ink;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.92);
  isolation: isolate;
  perspective: 1100px;

  &.is-overview-flipped .hub-flip-stage {
    min-height: min(44vmin, 340px);
  }

  .hub-flip-stage {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
    transform-style: preserve-3d;
    transition: transform 500ms cubic-bezier(0.22, 0.85, 0.32, 1);

    &.is-flipped {
      transform: rotateY(180deg);

      .hub-face-front {
        pointer-events: none;
      }

      .hub-face-back {
        pointer-events: auto;
      }
    }
  }

  .hub-face {
    display: flex;
    flex-direction: column;
    min-height: 0;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .hub-face-front {
    flex: 1 1 auto;
  }

  .hub-face-back {
    position: absolute;
    inset: 0;
    transform: rotateY(180deg);
    pointer-events: none;
  }

  &.is-phase-collapsing {
    pointer-events: none;
    animation: hub-phase-collapse 220ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
  }

  &.is-phase-hidden {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.89);
    filter: blur(3px);
    pointer-events: none;
    transition: none;
  }

  &.is-phase-expanding {
    animation: hub-phase-expand 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  button,
  input,
  select {
    font-family: inherit;
  }

  /* Organic soft radial halo — blends into the grimoire background without a box border */
  .hub-scrim {
    position: absolute;
    inset: -26px -34px;
    z-index: -1;
    pointer-events: none;
    border-radius: 50%;
    background: radial-gradient(
      ellipse at center,
      rgba(9, 7, 13, 0.78) 0%,
      rgba(9, 7, 13, 0.56) 54%,
      rgba(9, 7, 13, 0.18) 78%,
      rgba(9, 7, 13, 0) 100%
    );
  }

  &.team-townsfolk .hub-scrim,
  &.team-outsider .hub-scrim {
    background: radial-gradient(
      ellipse at center,
      rgba(7, 13, 28, 0.8) 0%,
      rgba(7, 13, 28, 0.54) 56%,
      rgba(7, 13, 28, 0.16) 78%,
      rgba(7, 13, 28, 0) 100%
    );
  }

  &.team-minion .hub-scrim,
  &.team-demon .hub-scrim {
    background: radial-gradient(
      ellipse at center,
      rgba(22, 7, 11, 0.8) 0%,
      rgba(16, 6, 10, 0.54) 56%,
      rgba(14, 6, 10, 0.16) 78%,
      rgba(14, 6, 10, 0) 100%
    );
  }

  /* Hairline gold grimoire rules */
  .hub-ornament {
    height: 1px;
    width: 100%;
    flex-shrink: 0;
    background: linear-gradient(
      90deg,
      transparent 0%,
      rgba($gold, 0.45) 28%,
      rgba($gold-bright, 0.65) 50%,
      rgba($gold, 0.45) 72%,
      transparent 100%
    );

    &.top {
      margin: 6px 0 8px;
    }

    &.bottom {
      margin-top: 8px;
      opacity: 0.65;
    }
  }

  &.team-townsfolk .hub-ornament,
  &.team-outsider .hub-ornament {
    background: linear-gradient(
      90deg,
      transparent 0%,
      rgba($townsfolk, 0.55) 28%,
      rgba(#9ec0ff, 0.8) 50%,
      rgba($townsfolk, 0.55) 72%,
      transparent 100%
    );
  }

  &.team-minion .hub-ornament,
  &.team-demon .hub-ornament {
    background: linear-gradient(
      90deg,
      transparent 0%,
      rgba($demon, 0.55) 28%,
      rgba(#ff9c9c, 0.78) 50%,
      rgba($demon, 0.55) 72%,
      transparent 100%
    );
  }
}

/* Minimal Top Bar */
.hub-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.hub-phase {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;

  .phase-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    transition: opacity 160ms ease;

    &:hover {
      .phase-label {
        color: $gold-bright;
      }
    }
  }

  .phase-dot {
    font-size: 72%;
    color: $gold-bright;
    filter: drop-shadow(0 0 6px rgba($gold, 0.55));
  }

  .phase-label {
    font-family: PiratesBay, "Papyrus", serif;
    font-size: 86%;
    letter-spacing: 0.05em;
    color: #fff8e8;
    white-space: nowrap;
  }

  .phase-count {
    font-size: 68%;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.04em;
    color: rgba($gold-bright, 0.9);
    padding: 0;
    background: none;
    border: none;
    border-radius: 0;

    &.is-interactive {
      cursor: pointer;
      transition:
        color 160ms ease,
        text-shadow 160ms ease;

      &:hover {
        color: #fff4d6;
        text-shadow: 0 0 8px rgba($gold, 0.55);
      }

      &.is-open {
        color: #fff4d6;
      }
    }
  }

  .phase-vortox-tag {
    font-size: 60%;
    font-weight: 700;
    line-height: 1.2;
    color: #ffe3ab;
    padding: 2px 7px;
    border-radius: 99px;
    border: 1px solid rgba(#f0b95c, 0.56);
    background: rgba(#7a4804, 0.4);
    white-space: nowrap;
    transition:
      opacity 180ms ease,
      color 180ms ease,
      border-color 180ms ease,
      background-color 180ms ease;

    &.is-satisfied {
      color: $ink-muted;
      border-color: rgba($gold, 0.24);
      background: rgba(0, 0, 0, 0.3);
      opacity: 0.72;
    }
  }
}

.hub-top-setup-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: 16px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba($gold, 0.12);
  color: $gold-bright;
  font-size: 68%;
  cursor: pointer;
  transition:
    background-color 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease,
    transform 140ms ease;

  svg {
    opacity: 0.92;
    filter: drop-shadow(0 0 4px rgba($gold, 0.35));
    transition:
      transform 200ms ease,
      opacity 180ms ease;
  }

  &:hover {
    background: rgba($gold, 0.22);
    color: #fff8e6;
    box-shadow: 0 0 10px rgba($gold, 0.24);

    svg {
      opacity: 1;
      transform: rotate(15deg);
    }
  }

  &:active {
    transform: scale(0.92);
  }

  &.is-reroll {
    background: transparent;
    color: rgba(#f0dfb8, 0.78);

    svg {
      filter: none;
    }

    &:hover {
      background: rgba($gold, 0.16);
      color: $gold-bright;
      box-shadow: none;
    }
  }
}

.hub-top-instant-events {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  flex-shrink: 0;
}

.hub-top-close-btn {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  color: $ink-muted;
  font-size: 86%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 140ms ease,
    transform 110ms ease;

  &:hover {
    color: $gold-bright;
  }

  &:active {
    transform: scale(0.92);
  }
}

@media (min-aspect-ratio: 6/5) {
  .hub-top-instant-events {
    display: none;
  }
}

.hub-top-arbitrary-btn {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 99px;
  border: 1px solid rgba(#ff7878, 0.68);
  background: linear-gradient(
    135deg,
    rgba($demon, 0.52),
    rgba(32, 10, 14, 0.82)
  );
  color: #ffe8e8;
  font-size: 62%;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  text-shadow: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    color 180ms ease,
    opacity 180ms ease,
    box-shadow 180ms ease,
    transform 120ms ease;

  &:hover {
    border-color: rgba(#ff9a9a, 0.92);
    background: linear-gradient(
      135deg,
      rgba($demon, 0.68),
      rgba(40, 12, 16, 0.88)
    );
  }

  &:active {
    transform: scale(0.97);
  }

  &.is-sweetheart {
    border-color: rgba($outsider, 0.72);
    background: linear-gradient(
      135deg,
      rgba($outsider, 0.44),
      rgba(14, 24, 38, 0.84)
    );
    color: #e6f4ff;

    &:hover {
      border-color: rgba(#7bc8ff, 0.92);
      background: linear-gradient(
        135deg,
        rgba($outsider, 0.62),
        rgba(18, 32, 48, 0.9)
      );
    }

    &.needs-attention {
      border-color: rgba(#7bc8ff, 0.95);
      background: linear-gradient(
        135deg,
        rgba($outsider, 0.68),
        rgba(16, 30, 48, 0.92)
      );
      color: #f2f9ff;
    }
  }

  &.is-madness.is-standby {
    border-color: rgba(#d78bff, 0.52);
    background: linear-gradient(
      135deg,
      rgba(130, 46, 170, 0.42),
      rgba(26, 12, 38, 0.84)
    );
    color: #f4e4ff;

    &:hover {
      border-color: rgba(#e6b3ff, 0.85);
      background: linear-gradient(
        135deg,
        rgba(150, 56, 194, 0.58),
        rgba(34, 14, 48, 0.9)
      );
    }
  }

  &.is-slayer.is-standby {
    color: #ffe5aa;
    border-color: #b68b4d;
    background: linear-gradient(135deg, #54351f, #24191b);

    &:hover {
      border-color: #ffdb88;
      color: #fff2ce;
    }
  }

  &.is-artist.is-standby {
    border-color: rgba($townsfolk, 0.62);
    background: linear-gradient(
      135deg,
      rgba($townsfolk, 0.42),
      rgba(14, 24, 38, 0.84)
    );
    color: #e6f4ff;

    &:hover {
      border-color: rgba(#7bc8ff, 0.88);
      background: linear-gradient(
        135deg,
        rgba($townsfolk, 0.58),
        rgba(18, 32, 48, 0.9)
      );
    }
  }

  &.needs-attention {
    border-color: rgba(#ff9191, 0.92);
    background: linear-gradient(
      135deg,
      rgba($demon, 0.72),
      rgba(48, 12, 18, 0.9)
    );
    color: #fff2f2;
    animation: arbitrary-btn-pulse 1.9s ease-in-out infinite;
  }

  &.is-handled {
    border-color: rgba($gold, 0.26);
    background: rgba(0, 0, 0, 0.36);
    color: $ink-muted;
    opacity: 0.78;
    box-shadow: none;

    &:hover {
      opacity: 1;
      border-color: rgba($gold, 0.52);
      background: rgba(0, 0, 0, 0.48);
      color: #f3e4c6;
    }
  }

  &.active {
    justify-content: center;
    padding: 4px 8px;
    border-color: rgba($gold, 0.56);
    background: rgba(0, 0, 0, 0.5);
    color: #f6e7c8;

    &:hover {
      border-color: rgba($gold-bright, 0.85);
      background: rgba($gold, 0.2);
    }
  }
}

.arbitrary-alert-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 99px;
  background: #ff4d4f;
  border: 1.5px solid #180d1e;
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 99px;
    background: #ff6b6b;
    animation: arbitrary-dot-ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
  }
}

@keyframes arbitrary-btn-pulse {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(255, 92, 92, 0.55),
      0 2px 10px rgba(180, 20, 30, 0.55);
    border-color: rgba(255, 130, 130, 0.9);
  }
  50% {
    box-shadow:
      0 0 0 5px rgba(255, 92, 92, 0),
      0 0 14px rgba(255, 86, 86, 0.72);
    border-color: rgba(255, 185, 185, 1);
  }
}

@keyframes arbitrary-dot-ping {
  0% {
    transform: scale(1);
    opacity: 0.9;
  }
  75%,
  100% {
    transform: scale(2.1);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hub-top-arbitrary-btn.needs-attention,
  .arbitrary-alert-dot::before {
    animation: none;
  }
}

.grimoire-hub.team-townsfolk .hub-phase .phase-dot,
.grimoire-hub.team-outsider .hub-phase .phase-dot,
.grimoire-hub.team-townsfolk
  ::v-deep
  .night-overview-back
  .hub-phase
  .phase-dot,
.grimoire-hub.team-outsider
  ::v-deep
  .night-overview-back
  .hub-phase
  .phase-dot {
  color: #9ec0ff;
  filter: drop-shadow(0 0 6px rgba($townsfolk, 0.55));
}

.grimoire-hub.team-minion .hub-phase .phase-dot,
.grimoire-hub.team-demon .hub-phase .phase-dot,
.grimoire-hub.team-minion ::v-deep .night-overview-back .hub-phase .phase-dot,
.grimoire-hub.team-demon ::v-deep .night-overview-back .hub-phase .phase-dot {
  color: #ff9c9c;
  filter: drop-shadow(0 0 6px rgba($demon, 0.55));
}

/* Night Progress Hairline */
.progress-hairline {
  margin-top: 6px;
  flex-shrink: 0;
}

.progress-segments {
  display: flex;
  gap: 3px;

  span {
    flex: 1;
    height: 3px;
    border-radius: 99px;
    background: rgba(255, 240, 212, 0.16);
    transition:
      background-color 200ms ease,
      box-shadow 200ms ease;

    &.done {
      background: rgba($gold, 0.72);
    }

    &.active {
      background: $gold-bright;
      box-shadow: 0 0 8px rgba($gold-bright, 0.85);
    }
  }
}

.progress-bar {
  height: 3px;
  border-radius: 99px;
  background: rgba(255, 240, 212, 0.16);
  overflow: hidden;

  span {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, $gold, $gold-bright);
    transition: width 200ms ease-out;
  }
}

/* Scrollable Hub Body */
.hub-body {
  overflow-y: auto;
  overflow-x: hidden;
  @include assistant-thin-scrollbar;
}

.grimoire-hub.team-minion ::v-deep .hub-btn.primary,
.grimoire-hub.team-demon ::v-deep .hub-btn.primary {
  border-color: rgba(#ff8a8a, 0.78);
  background: linear-gradient(180deg, rgba($demon, 0.92), rgba(#760707, 0.96));

  &:hover:not(:disabled) {
    border-color: #ffc0c0;
    background: linear-gradient(
      180deg,
      rgba(#e01f1f, 0.96),
      rgba(#8f0c0c, 0.98)
    );
  }
}

/* =========================================================
   ENDED PHASE
   ========================================================= */
.winner-crest {
  text-align: center;
  padding: 8px 6px;

  svg {
    font-size: 135%;
    margin-bottom: 5px;
  }

  h2 {
    font-size: 112%;
    margin-bottom: 4px;
  }

  p {
    margin: 0;
    font-size: 72%;
    color: $ink-muted;
  }

  &.good {
    svg,
    h2 {
      color: #9ec0ff;
    }
  }

  &.evil {
    svg,
    h2 {
      color: #ff9494;
    }
  }
}

/* =========================================================
   Responsive Tuning (Landscape & Portrait Tablets + Phones)
   ========================================================= */
@media (max-width: 560px) {
  .grimoire-hub {
    width: min(340px, calc(100vw - 26px));
    max-height: 62dvh;
    padding: 10px 12px;
  }
}

@media (max-height: 620px) {
  .grimoire-hub {
    max-height: 68dvh;
    padding: 8px 14px 10px;
  }
}

@keyframes hub-phase-collapse {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
    filter: blur(0);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.89);
    filter: blur(3px);
  }
}

@keyframes hub-phase-expand {
  0% {
    opacity: 0;
    transform: translate(-50%, -47%) scale(0.92);
    filter: blur(3px);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
    filter: blur(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .grimoire-hub,
  .grimoire-hub *,
  .assistant-capsule {
    transition: none !important;
    animation: none !important;
  }
}
</style>
