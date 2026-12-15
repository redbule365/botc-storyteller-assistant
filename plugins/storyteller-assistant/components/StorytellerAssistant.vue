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
        storyteller.collapsed
      "
      class="assistant-capsule"
      :class="[`phase-${storyteller.phase}`, hubThemeClass]"
      @click="setCollapsed(false)"
      role="button"
      tabindex="0"
      title="展开说书助手"
      @keyup.enter="setCollapsed(false)"
    >
      <span class="capsule-emblem" aria-hidden="true">
        <font-awesome-icon :icon="phaseIcon" />
      </span>
      <span class="capsule-text">{{ collapsedSummary }}</span>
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

    <!-- Landscape Right-Side Instant Events Dock -->
    <aside
      v-if="
        storyteller.enabled &&
        !session.isSpectator &&
        !isVoting &&
        hasRightDockInstantEvents
      "
      class="instant-events-dock"
      :class="[
        `phase-${storyteller.phase}`,
        hubThemeClass,
        { 'is-collapsed': storyteller.collapsed },
      ]"
      aria-label="即时事件"
    >
      <div class="instant-events-dock-head">
        <span class="instant-events-dock-title">即时事件</span>
      </div>
      <div class="instant-events-dock-list">
        <button
          v-if="showRightDockArbitraryDeath"
          type="button"
          class="hub-top-arbitrary-btn"
          :class="{
            active: !storyteller.collapsed && isArbitraryDeathPanelActive,
            'needs-attention':
              (storyteller.collapsed || !isArbitraryDeathPanelActive) &&
              !arbitraryDeathWindowInfo.handled,
            'is-handled':
              !storyteller.collapsed &&
              !isArbitraryDeathPanelActive &&
              arbitraryDeathWindowInfo.handled,
          }"
          :title="
            !storyteller.collapsed && isArbitraryDeathPanelActive
              ? currentStep
                ? '再次点击返回步骤'
                : '再次点击返回复核'
              : arbitraryDeathWindowInfo.handled
              ? '生死无常（本夜已处理）'
              : '生死无常（本夜尚未处理）'
          "
          :aria-label="
            !storyteller.collapsed && isArbitraryDeathPanelActive
              ? currentStep
                ? '生死无常（再次点击返回步骤）'
                : '生死无常（再次点击返回复核）'
              : arbitraryDeathWindowInfo.handled
              ? '生死无常（本夜已处理）'
              : '生死无常（本夜尚未处理）'
          "
          :aria-pressed="!storyteller.collapsed && isArbitraryDeathPanelActive"
          @click="toggleArbitraryDeathPanel"
        >
          <font-awesome-icon icon="skull" />
          <span>生死无常</span>
          <span
            v-if="
              (storyteller.collapsed || !isArbitraryDeathPanelActive) &&
              !arbitraryDeathWindowInfo.handled
            "
            class="arbitrary-alert-dot"
            aria-hidden="true"
          ></span>
        </button>

        <button
          v-if="showRightDockSweetheart"
          type="button"
          class="hub-top-arbitrary-btn is-sweetheart"
          :class="{
            active: !storyteller.collapsed && isSweetheartPanelActive,
            'needs-attention':
              (storyteller.collapsed || !isSweetheartPanelActive) &&
              !sweetheartDeathWindowInfo.handled,
            'is-handled':
              !storyteller.collapsed &&
              !isSweetheartPanelActive &&
              sweetheartDeathWindowInfo.handled,
          }"
          :title="
            !storyteller.collapsed && isSweetheartPanelActive
              ? isNight
                ? currentStep
                  ? '再次点击返回步骤'
                  : '再次点击返回复核'
                : '再次点击返回白天'
              : sweetheartDeathWindowInfo.handled
              ? '心上人死亡（已处理）'
              : '心上人死亡（待指派醉酒）'
          "
          :aria-label="
            !storyteller.collapsed && isSweetheartPanelActive
              ? isNight
                ? '心上人（再次点击返回夜晚）'
                : '心上人（再次点击返回白天）'
              : sweetheartDeathWindowInfo.handled
              ? '心上人死亡（已处理）'
              : '心上人死亡（待指派醉酒）'
          "
          :aria-pressed="!storyteller.collapsed && isSweetheartPanelActive"
          @click="toggleSweetheartPanel"
        >
          <font-awesome-icon icon="beer" />
          <span>心上人</span>
          <span
            v-if="
              (storyteller.collapsed || !isSweetheartPanelActive) &&
              !sweetheartDeathWindowInfo.handled
            "
            class="arbitrary-alert-dot"
            aria-hidden="true"
          ></span>
        </button>

        <button
          v-if="showRightDockMadness"
          type="button"
          class="hub-top-arbitrary-btn is-madness"
          :class="{
            active: !storyteller.collapsed && isMadnessPanelActive,
            'is-standby':
              (storyteller.collapsed || !isMadnessPanelActive) &&
              !madnessWindowInfo.handled,
            'is-handled':
              !storyteller.collapsed &&
              !isMadnessPanelActive &&
              madnessWindowInfo.handled,
          }"
          :title="
            !storyteller.collapsed && isMadnessPanelActive
              ? '再次点击返回白天'
              : madnessWindowInfo.handled
              ? '疯狂处决（今日已触发）'
              : '疯狂处决（打破疯狂时点击）'
          "
          :aria-label="
            !storyteller.collapsed && isMadnessPanelActive
              ? '疯狂处决（再次点击返回白天）'
              : madnessWindowInfo.handled
              ? '疯狂处决（今日已触发）'
              : '疯狂处决（打破疯狂时点击）'
          "
          :aria-pressed="!storyteller.collapsed && isMadnessPanelActive"
          @click="toggleMadnessPanel"
        >
          <font-awesome-icon icon="theater-masks" />
          <span>疯狂处决</span>
        </button>
      </div>
    </aside>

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
        { 'character-choice-open': showCharacterChoice },
      ]"
      aria-label="线下说书助手"
    >
      <div class="hub-scrim" aria-hidden="true"></div>

      <!-- Minimal Top Utility Bar -->
      <header class="hub-top">
        <div class="hub-phase">
          <span class="phase-dot" aria-hidden="true">
            <font-awesome-icon :icon="phaseIcon" />
          </span>
          <strong class="phase-label">{{ phaseTitle }}</strong>
          <span v-if="isNight && progress.total" class="phase-count">
            {{ progress.current }}/{{ progress.total }}
          </span>
          <span
            v-else-if="storyteller.phase === 'day' && isActiveVortox"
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
        <div v-if="hasTopInstantEvents" class="hub-top-instant-events">
          <button
            v-if="
              isNight &&
              arbitraryDeathWindowInfo.active &&
              !isMidgameEvilTwinTask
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
            v-if="sweetheartDeathWindowInfo.active && !isMidgameEvilTwinTask"
            type="button"
            class="hub-top-arbitrary-btn is-sweetheart"
            :class="{
              active: isSweetheartPanelActive,
              'needs-attention':
                !isSweetheartPanelActive && !sweetheartDeathWindowInfo.handled,
              'is-handled':
                !isSweetheartPanelActive && sweetheartDeathWindowInfo.handled,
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
                !isSweetheartPanelActive && !sweetheartDeathWindowInfo.handled
              "
              class="arbitrary-alert-dot"
              aria-hidden="true"
            ></span>
          </button>

          <button
            v-if="
              storyteller.phase === 'day' &&
              madnessWindowInfo.active &&
              !isMidgameEvilTwinTask
            "
            type="button"
            class="hub-top-arbitrary-btn is-madness"
            :class="{
              active: isMadnessPanelActive,
              'is-standby': !isMadnessPanelActive && !madnessWindowInfo.handled,
              'is-handled': !isMadnessPanelActive && madnessWindowInfo.handled,
            }"
            :title="
              isMadnessPanelActive
                ? '返回白天'
                : madnessWindowInfo.handled
                ? '疯狂处决（今日已触发）'
                : '疯狂处决（打破疯狂时点击）'
            "
            :aria-label="
              isMadnessPanelActive
                ? '返回白天'
                : madnessWindowInfo.handled
                ? '疯狂处决（今日已触发）'
                : '疯狂处决（打破疯狂时点击）'
            "
            @click="toggleMadnessPanel"
          >
            <font-awesome-icon
              :icon="isMadnessPanelActive ? 'undo' : 'theater-masks'"
            />
            <span v-if="!isMadnessPanelActive">疯狂处决</span>
          </button>
        </div>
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
        <div v-if="storyteller.phase === 'setup'" class="phase-content setup">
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
                  done: players.length >= 5 && players.length <= maxPlayers,
                }"
              >
                <span class="check-icon">
                  <font-awesome-icon
                    :icon="
                      players.length >= 5 && players.length <= maxPlayers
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
                  done: players.length >= 5 && assignedCount === players.length,
                }"
              >
                <span class="check-icon">
                  <font-awesome-icon
                    :icon="
                      players.length >= 5 && assignedCount === players.length
                        ? 'check-square'
                        : 'square'
                    "
                  />
                </span>
                <span class="check-title">分配角色</span>
                <button
                  v-if="players.length >= 5"
                  type="button"
                  class="mini-action"
                  @click="openRolesModal"
                >
                  <font-awesome-icon icon="theater-masks" />
                  <span>发牌</span>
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
                  <font-awesome-icon icon="dragon" />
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
                      isEvilTwinConfigured
                        ? 'check-square'
                        : 'exclamation-triangle'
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
                    请点圆桌{{ evilTwinSetupTargetAlignmentLabel }}玩家
                  </template>
                  <template v-else-if="isEvilTwinConfigured">
                    {{ formatPlayerLabel(effectiveEvilTwinPlayerIndex) }}
                  </template>
                  <template v-else>
                    无{{ evilTwinSetupTargetAlignmentLabel }}玩家
                  </template>
                </span>
                <button
                  v-if="evilTwinCandidates.length"
                  type="button"
                  class="mini-action"
                  :class="{ active: isSelectingEvilTwinInSetup }"
                  @click="beginEvilTwinConfiguration"
                >
                  <font-awesome-icon icon="hand-point-right" />
                  <span>对立双子</span>
                </button>
              </li>

              <li
                v-if="hasDrunkSetupItem"
                :class="{
                  done: !hasUnconfiguredDrunk,
                  active: hasUnconfiguredDrunk,
                }"
              >
                <span class="check-icon">
                  <font-awesome-icon
                    :icon="
                      !hasUnconfiguredDrunk
                        ? 'check-square'
                        : 'exclamation-triangle'
                    "
                  />
                </span>
                <span class="check-title">酒鬼</span>
                <span class="check-meta">
                  <template v-if="hasUnconfiguredDrunk">
                    {{ formatPlayerLabel(unconfiguredDrunkSeatIndex) }}
                  </template>
                  <template v-else>
                    {{ formatPlayerLabel(configuredDrunkSeatIndex) }}（{{
                      configuredDrunkRoleName
                    }}）
                  </template>
                </span>
                <button
                  v-if="canEditDrunkDisguise"
                  type="button"
                  class="mini-action"
                  :class="{ active: hasUnconfiguredDrunk }"
                  @click="openDrunkDisguiseChoice"
                >
                  <font-awesome-icon icon="theater-masks" />
                  <span>认知覆盖</span>
                </button>
              </li>

              <li
                v-for="item in tbIntroSetupItems"
                :key="`${item.playerKey}-${item.roleId}`"
                :class="{
                  done: item.configured,
                  active: item.isActive,
                }"
              >
                <span class="check-icon">
                  <font-awesome-icon
                    :icon="
                      item.configured ? 'check-square' : 'exclamation-triangle'
                    "
                  />
                </span>
                <span class="check-title">
                  {{ item.roleName }}
                  <span v-if="item.isDrunkDisguise" class="drunk-tag">
                    酒鬼假信息
                  </span>
                </span>
                <span class="check-meta">
                  <template v-if="item.configured">
                    {{ formatTbIntroConfigSummary(item) }}
                  </template>
                  <template v-else>
                    {{ formatPlayerLabel(item.playerIndex) }}
                  </template>
                </span>
                <button
                  type="button"
                  class="mini-action"
                  :class="{ active: item.isActive }"
                  @click="toggleTbIntroConfiguration(item)"
                >
                  <font-awesome-icon icon="hand-point-right" />
                  <span>{{ item.isActive ? "收起" : "信息" }}</span>
                </button>
              </li>

              <li
                v-if="hasFortuneTeller"
                :class="{
                  done: isRedHerringConfigured,
                  active: storyteller.selectingRedHerring,
                }"
              >
                <span class="check-icon">
                  <font-awesome-icon
                    :icon="
                      isRedHerringConfigured
                        ? 'check-square'
                        : 'exclamation-triangle'
                    "
                  />
                </span>
                <span class="check-title">占卜师</span>
                <span
                  v-if="
                    storyteller.selectingRedHerring || isRedHerringConfigured
                  "
                  class="check-meta"
                >
                  <template v-if="storyteller.selectingRedHerring">
                    请点圆桌善良玩家
                  </template>
                  <template v-else>
                    {{ formatPlayerLabel(redHerringPlayerIndex) }}
                  </template>
                </span>
                <button
                  type="button"
                  class="mini-action"
                  :class="{ active: storyteller.selectingRedHerring }"
                  @click="toggleRedHerringConfiguration"
                >
                  <font-awesome-icon icon="hand-point-right" />
                  <span>{{
                    storyteller.selectingRedHerring ? "取消" : "宿敌"
                  }}</span>
                </button>
              </li>
            </ul>

            <div v-if="activeTbIntroDraft" class="setup-intro-drawer">
              <div class="setup-intro-header">
                <strong>
                  {{ activeTbIntroDraftTitle }}
                  <span
                    v-if="activeTbIntroDraft.isDrunkDisguise"
                    class="drunk-tag"
                  >
                    酒鬼假信息
                  </span>
                </strong>
                <span class="setup-intro-seat">
                  {{ formatPlayerLabel(activeTbIntroDraft.playerIndex) }}
                </span>
              </div>

              <div v-if="tbIntroDraftHelper" class="setup-intro-helper">
                <div class="setup-intro-headline">
                  {{ tbIntroDraftHelper.headline }}
                </div>
                <div
                  v-for="(hint, idx) in tbIntroDraftHelper.interferences"
                  :key="idx"
                  class="setup-intro-hint"
                >
                  · {{ hint }}
                </div>
              </div>

              <div
                v-if="activeTbIntroDraft.roleId === 'librarian'"
                class="tb-zero-outsiders-row"
              >
                <button
                  type="button"
                  class="hub-btn full"
                  :class="
                    activeTbIntroDraft.zeroOutsiders ? 'primary' : 'secondary'
                  "
                  @click="toggleTbIntroDraftZeroOutsiders"
                >
                  <font-awesome-icon
                    :icon="
                      activeTbIntroDraft.zeroOutsiders
                        ? 'check-square'
                        : 'square'
                    "
                  />
                  <span>无外来者在场（展示 0）</span>
                </button>
              </div>

              <template v-if="!activeTbIntroDraft.zeroOutsiders">
                <div class="target-row">
                  <div class="target-row-main">
                    <span
                      class="target-counter"
                      :class="{
                        ready: activeTbIntroDraft.playerIndexes.length === 2,
                      }"
                    >
                      <font-awesome-icon icon="hand-point-right" />
                      目标 {{ activeTbIntroDraft.playerIndexes.length }}/2
                    </span>
                    <div
                      v-if="activeTbIntroDraft.playerIndexes.length"
                      class="target-chips"
                    >
                      <span
                        v-for="idx in activeTbIntroDraft.playerIndexes"
                        :key="idx"
                        class="target-chip"
                      >
                        {{ formatPlayerLabel(idx) }}
                      </span>
                    </div>
                    <span v-else class="target-empty">请点选圆桌 2 名玩家</span>
                  </div>
                </div>

                <div class="hub-actions compact">
                  <button
                    type="button"
                    class="hub-btn grow"
                    :class="
                      activeTbIntroDraftRoleName ? 'primary' : 'secondary'
                    "
                    @click="openTbIntroCharacterChoice"
                  >
                    <font-awesome-icon icon="theater-masks" />
                    <span>
                      {{
                        activeTbIntroDraftRoleName
                          ? `角色：${activeTbIntroDraftRoleName}`
                          : `选择${activeTbIntroDraftTeamLabel}角色`
                      }}
                    </span>
                  </button>
                </div>

                <div
                  v-if="tbIntroDraftMismatchHint"
                  class="setup-intro-soft-warning"
                >
                  <font-awesome-icon icon="info-circle" />
                  <span>{{ tbIntroDraftMismatchHint }}</span>
                </div>
              </template>

              <div class="hub-actions compact">
                <button
                  type="button"
                  class="hub-btn secondary"
                  @click="cancelTbIntroConfiguration"
                >
                  <span>取消</span>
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
                class="hub-btn primary grow"
                :disabled="!canStart"
                @click="startGame"
              >
                <font-awesome-icon icon="play" />
                <span>{{ canStart ? "开始首夜" : startHint }}</span>
              </button>
            </div>
          </template>
        </div>

        <!-- EVIL TWIN IMMEDIATE INTERRUPTION FLOW (Night & Day) -->
        <div
          v-else-if="isMidgameEvilTwinTask"
          class="phase-content eviltwin-interrupt"
        >
          <div class="step-hero">
            <div class="role-medallion" :class="[evilTwinMedallionTone]">
              <Token
                v-if="evilTwinRole"
                :role="evilTwinRole"
                :alignment="evilTwinTaskAlignment"
              />
              <div v-else class="system-sigil">
                <font-awesome-icon icon="user-friends" />
              </div>
            </div>
            <div class="step-identity">
              <div class="step-title-row">
                <h2 class="role-title">{{ evilTwinTaskTitle }}</h2>
                <span :class="['team-pill', evilTwinMedallionTone]"
                  >即时处理</span
                >
              </div>
              <div class="actor-seat">
                镜像双子：{{
                  formatPlayerLabel(activeEvilTwinTask.sourcePlayerIndex)
                }}
              </div>
            </div>
          </div>

          <!-- Stage 1: Reconfigure new opposing twin -->
          <template v-if="activeEvilTwinTask.stage === 'reconfigure'">
            <div class="alert-pill warning compact">
              <font-awesome-icon icon="exclamation-triangle" />
              <span>{{ evilTwinReconfigureReasonText }}</span>
            </div>

            <div
              v-if="activeEvilTwinTask.candidateIndexes.length"
              class="interactive-strip"
            >
              <font-awesome-icon icon="hand-point-right" />
              <span>
                请点击圆桌中的一名{{
                  evilTwinTaskTargetAlignmentLabel
                }}玩家作为新对立双子（存活/死亡皆可选）
              </span>
            </div>
            <div v-else class="alert-pill danger compact">
              <font-awesome-icon icon="exclamation-triangle" />
              <span>
                当前场上没有可选的{{ evilTwinTaskTargetAlignmentLabel }}玩家
              </span>
            </div>

            <div
              v-if="
                activeEvilTwinTask.canUndoTrigger ||
                !activeEvilTwinTask.candidateIndexes.length
              "
              class="hub-actions"
            >
              <button
                v-if="activeEvilTwinTask.canUndoTrigger"
                type="button"
                class="hub-btn secondary"
                :class="{ grow: activeEvilTwinTask.candidateIndexes.length }"
                :title="undoTooltip"
                @click="undoEvilTwinTrigger"
              >
                <font-awesome-icon icon="undo" />
                <span>撤销上一步</span>
              </button>
              <button
                v-if="!activeEvilTwinTask.candidateIndexes.length"
                type="button"
                class="hub-btn primary grow"
                @click="completeEvilTwinTask"
              >
                <font-awesome-icon icon="check" />
                <span>确认继续</span>
              </button>
            </div>
          </template>

          <!-- Stage 2: Introduce new opposing twin pair -->
          <template v-else-if="activeEvilTwinTask.stage === 'introduce'">
            <div class="interactive-zone eviltwin-summary">
              <div class="eviltwin-detail-row">
                <span class="eviltwin-detail-label">新对立双子</span>
                <span class="target-chip">
                  {{ formatPlayerLabel(activeEvilTwinTask.twinPlayerIndex) }} ·
                  {{ activeEvilTwinTask.newRoleName || "未分配角色" }}
                </span>
              </div>
            </div>

            <p class="step-reminder">{{ evilTwinIntroduceReminder }}</p>

            <div class="hub-actions night-bar">
              <button
                v-if="isNight && stepCueSummary"
                type="button"
                class="hub-btn cue icon-compact"
                :title="`防窥全屏亮牌：${stepCueSummary.tooltip}`"
                aria-label="防窥全屏亮牌"
                @click="launchStepCue"
              >
                <font-awesome-icon icon="clone" />
              </button>
              <div class="night-bar-right eviltwin-actions">
                <button
                  v-if="activeEvilTwinTask.canUndoTrigger"
                  type="button"
                  class="hub-btn secondary icon-compact"
                  :title="undoTooltip"
                  aria-label="撤销上一步"
                  @click="undoEvilTwinTrigger"
                >
                  <font-awesome-icon icon="undo" />
                </button>
                <button
                  type="button"
                  class="hub-btn secondary"
                  @click="reselectEvilTwinPlayer"
                >
                  <font-awesome-icon icon="exchange-alt" />
                  <span>改选</span>
                </button>
                <button
                  type="button"
                  class="hub-btn primary grow"
                  @click="completeEvilTwinTask"
                >
                  <font-awesome-icon icon="check" />
                  <span>已告知</span>
                </button>
              </div>
            </div>
          </template>

          <!-- Stage 3: Notify Evil Twin of opposing twin's character change -->
          <template v-else-if="activeEvilTwinTask.stage === 'notifyRoleChange'">
            <div class="interactive-zone eviltwin-summary">
              <div class="eviltwin-detail-row">
                <span class="eviltwin-detail-label">对立双子</span>
                <span class="target-chip">
                  {{ formatPlayerLabel(activeEvilTwinTask.twinPlayerIndex) }}
                </span>
              </div>
              <div class="eviltwin-detail-row">
                <span class="eviltwin-detail-label">角色变更</span>
                <strong class="eviltwin-role-diff">
                  {{ activeEvilTwinTask.previousRoleName || "原角色" }} →
                  {{ activeEvilTwinTask.newRoleName || "新角色" }}
                </strong>
              </div>
            </div>

            <p class="step-reminder">{{ evilTwinRoleChangeReminder }}</p>

            <div class="hub-actions night-bar">
              <button
                v-if="isNight && stepCueSummary"
                type="button"
                class="hub-btn cue icon-compact"
                :title="`防窥全屏亮牌：${stepCueSummary.tooltip}`"
                aria-label="防窥全屏亮牌"
                @click="launchStepCue"
              >
                <font-awesome-icon icon="clone" />
              </button>
              <div class="night-bar-right eviltwin-actions">
                <button
                  v-if="activeEvilTwinTask.canUndoTrigger"
                  type="button"
                  class="hub-btn secondary"
                  :title="undoTooltip"
                  @click="undoEvilTwinTrigger"
                >
                  <font-awesome-icon icon="undo" />
                  <span>撤销上一步</span>
                </button>
                <button
                  type="button"
                  class="hub-btn primary grow"
                  @click="completeEvilTwinTask"
                >
                  <font-awesome-icon icon="check" />
                  <span>已告知</span>
                </button>
              </div>
            </div>
          </template>
        </div>

        <!-- INSTANT EVENT: SWEETHEART DEATH -->
        <div
          v-else-if="isSweetheartPanelActive"
          class="phase-content instant-event"
        >
          <div class="step-hero">
            <div class="role-medallion outsider">
              <div class="system-sigil">
                <font-awesome-icon icon="beer" />
              </div>
            </div>
            <div class="step-identity">
              <div class="step-title-row">
                <h2 class="role-title">心上人死亡</h2>
                <span class="team-pill outsider">即时裁定</span>
              </div>
              <p class="instant-sub-meta">
                {{ sweetheartDeathWindowInfo.sweetheartLabel }} 已死亡
              </p>
            </div>
          </div>

          <div
            v-if="sweetheartDeathWindowInfo.healthStatus !== 'healthy'"
            class="alert-pill warning compact"
          >
            <font-awesome-icon icon="exclamation-triangle" />
            <span>
              {{
                sweetheartDeathWindowInfo.healthStatus === "both"
                  ? "心上人死亡时同时中毒且醉酒，能力通常失效，可直接选择「不触发醉酒」"
                  : sweetheartDeathWindowInfo.healthStatus === "poisoned"
                  ? "心上人死亡时处于中毒状态，能力通常失效，可直接选择「不触发醉酒」"
                  : "心上人死亡时处于醉酒状态，能力通常失效，可直接选择「不触发醉酒」"
              }}
            </span>
          </div>

          <div
            v-if="!sweetheartDeathWindowInfo.handled"
            class="interactive-zone"
          >
            <div class="inline-prompt">
              <font-awesome-icon icon="hand-point-right" />
              <span>点选圆桌中一名玩家，使其永久醉酒</span>
            </div>
            <div class="target-row has-action">
              <div class="target-row-main">
                <div
                  v-if="sweetheartDeathWindowInfo.pendingTargetIndex >= 0"
                  class="target-chips"
                >
                  <span class="target-chip">
                    {{
                      formatPlayerLabel(
                        sweetheartDeathWindowInfo.pendingTargetIndex,
                      )
                    }}
                  </span>
                </div>
                <span v-else class="target-empty">
                  {{ copyText("selectTargetEmptyHint") }}
                </span>
              </div>
              <button
                v-if="sweetheartDeathWindowInfo.pendingTargetIndex >= 0"
                type="button"
                class="hub-btn secondary target-undo-btn"
                title="清空选择"
                aria-label="清空选择"
                @click="clearSweetheartSelection"
              >
                <font-awesome-icon icon="times" />
              </button>
            </div>
          </div>

          <div v-else class="arbitrary-killed-section">
            <div class="arbitrary-killed-head">
              <span>
                {{
                  sweetheartDeathWindowInfo.record &&
                  sweetheartDeathWindowInfo.record.mode === "drunk"
                    ? "已指派心上人醉酒"
                    : "已标记不触发醉酒"
                }}
              </span>
              <button
                type="button"
                class="arbitrary-undo-btn"
                title="撤销心上人死亡裁定并重选"
                aria-label="撤销心上人死亡裁定并重选"
                @click="undoSweetheartHandling"
              >
                <font-awesome-icon icon="undo" />
                <span>撤销</span>
              </button>
            </div>
            <div
              v-if="
                sweetheartDeathWindowInfo.record &&
                sweetheartDeathWindowInfo.record.mode === 'drunk' &&
                sweetheartDeathWindowInfo.record.targetLabel
              "
              class="arbitrary-killed-list"
            >
              <span class="arbitrary-killed-chip is-sweetheart">
                <span class="arbitrary-killed-name">
                  {{ sweetheartDeathWindowInfo.record.targetLabel }}（永久醉酒）
                </span>
              </span>
            </div>
          </div>

          <div
            v-if="!sweetheartDeathWindowInfo.handled"
            class="hub-actions night-bar"
          >
            <div class="night-bar-right eviltwin-actions">
              <button
                type="button"
                class="hub-btn secondary"
                @click="confirmSweetheartNoDrunk"
              >
                <font-awesome-icon icon="times" />
                <span>不触发醉酒</span>
              </button>
              <button
                type="button"
                class="hub-btn primary grow"
                :disabled="sweetheartDeathWindowInfo.pendingTargetIndex < 0"
                @click="confirmSweetheartDrunk"
              >
                <font-awesome-icon icon="check" />
                <span>
                  {{
                    sweetheartDeathWindowInfo.pendingTargetIndex >= 0
                      ? "确认指派醉酒"
                      : "请先点选座位"
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- INSTANT EVENT: MADNESS EXECUTION (CERENOVUS + MUTANT) -->
        <div
          v-else-if="isMadnessPanelActive"
          class="phase-content instant-event"
        >
          <div class="step-hero">
            <div class="role-medallion minion">
              <div class="system-sigil">
                <font-awesome-icon icon="theater-masks" />
              </div>
            </div>
            <div class="step-identity">
              <div class="step-title-row">
                <h2 class="role-title">疯狂处决</h2>
                <span class="team-pill minion">即时裁定</span>
              </div>
            </div>
          </div>

          <div
            v-if="madnessWindowInfo.candidates.length"
            class="interactive-zone madness-zone"
          >
            <div class="inline-prompt">
              <font-awesome-icon icon="theater-masks" />
              <span>选择打破疯狂的玩家执行即时处决</span>
            </div>
            <div class="madness-candidate-list">
              <button
                v-for="item in madnessWindowInfo.candidates"
                :key="item.key"
                type="button"
                class="madness-candidate-card"
                :class="{
                  selected: madnessWindowInfo.selectedKey === item.key,
                  'has-warning': Boolean(item.sourceWarning),
                }"
                @click="selectMadnessCandidate(item.key)"
              >
                <div class="madness-candidate-top">
                  <span class="madness-source-tag" :class="`is-${item.source}`">
                    {{ item.sourceName }}
                  </span>
                  <strong class="madness-player-name">
                    {{ item.playerLabel }}
                  </strong>
                  <span v-if="item.isDead" class="madness-dead-tag">
                    已死亡·补记
                  </span>
                </div>
                <div class="madness-candidate-detail">
                  {{ item.detailText }}
                </div>
                <div v-if="item.sourceWarning" class="madness-candidate-warn">
                  <font-awesome-icon icon="exclamation-triangle" />
                  <span>{{ item.sourceWarning }}</span>
                </div>
              </button>
            </div>
          </div>

          <div
            v-if="madnessWindowInfo.executedEntries.length"
            class="arbitrary-killed-section"
          >
            <div class="arbitrary-killed-head">
              <span>
                今日已因疯狂处决（{{
                  madnessWindowInfo.executedEntries.length
                }}人）
              </span>
              <button
                type="button"
                class="arbitrary-undo-btn"
                title="撤销最近一次处决记录"
                aria-label="撤销最近一次处决记录"
                @click="undoLastDayExecution"
              >
                <font-awesome-icon icon="undo" />
                <span>撤销</span>
              </button>
            </div>
            <div class="arbitrary-killed-list">
              <span
                v-for="entry in madnessWindowInfo.executedEntries"
                :key="entry.id"
                class="arbitrary-killed-chip"
              >
                <span class="arbitrary-killed-name">
                  {{ formatPlayerLabel(entry.resolvedIndex) }}（{{
                    entry.sourceLabel || "疯狂"
                  }}）
                </span>
              </span>
            </div>
          </div>

          <div
            v-if="madnessWindowInfo.candidates.length"
            class="hub-actions night-bar"
          >
            <div class="night-bar-right eviltwin-actions">
              <button
                type="button"
                class="hub-btn secondary"
                @click="closeMadnessPanel"
              >
                <span>取消</span>
              </button>
              <button
                type="button"
                class="hub-btn danger grow"
                :disabled="!madnessWindowInfo.selectedKey"
                @click="confirmMadnessExecution"
              >
                <font-awesome-icon icon="skull" />
                <span>
                  {{
                    madnessWindowInfo.selectedKey
                      ? "确认打破疯狂并处决"
                      : "请先选择玩家"
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- NIGHT PHASE -->
        <div v-else-if="isNight" class="phase-content night">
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
              <div class="night-bar-right eviltwin-actions">
                <button
                  v-if="!arbitraryDeathWindowInfo.pendingIndexes.length"
                  type="button"
                  class="hub-btn secondary"
                  :disabled="arbitraryDeathWindowInfo.noDeathConfirmed"
                  @click="confirmArbitraryNoDeath"
                >
                  <font-awesome-icon icon="check" />
                  <span>
                    {{
                      arbitraryDeathWindowInfo.noDeathConfirmed
                        ? "已标记不判死"
                        : "本夜不判死"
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
                        currentStep.healthStatus === 'poisoned'
                          ? 'flask'
                          : 'beer'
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
              v-else-if="currentStep.informationPolicy === 'arbitrary'"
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
            <div v-if="tbInfoHelper" class="tb-info-helper">
              <div class="tb-info-headline">{{ tbInfoHelper.headline }}</div>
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
                    @click="selectPhilosopherSkip"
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
                    :class="
                      selectedActionCharacterName ? 'primary' : 'secondary'
                    "
                    :aria-pressed="Boolean(selectedActionCharacterName)"
                    @click="openPhilosopherChoice"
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
                      @click="selectCurrentAbilitySkip"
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
                      @click="confirmCurrentAbilityUse"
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
                            displayedTargetIndexes.length ===
                            requiredTargetCount,
                        }"
                      >
                        <font-awesome-icon icon="hand-point-right" />
                        目标 {{ displayedTargetIndexes.length }}/{{
                          requiredTargetCount
                        }}
                      </span>
                      <div
                        v-if="displayedTargetIndexes.length"
                        class="target-chips"
                      >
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
                          {{
                            vigormortisPoisonTargetIndex !== undefined ? 1 : 0
                          }}/1
                        </span>
                        <div
                          v-if="vigormortisPoisonTargetIndex !== undefined"
                          class="target-chips"
                        >
                          <span class="target-chip poison">
                            {{
                              formatPlayerLabel(vigormortisPoisonTargetIndex)
                            }}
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
                            (currentSelection.impDecision || 'bounce') ===
                            'bounce'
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
                          (currentSelection.impDecision || 'bounce') ===
                          'bounce'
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
                          currentDemonKillDecision === 'block'
                            ? 'safe'
                            : 'secondary'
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
                          'is-selected': Boolean(
                            selectedSlotCharacterName(slot.key),
                          ),
                        },
                      ]"
                      @click="openCharacterSlotChoice(slot)"
                    >
                      <font-awesome-icon icon="theater-masks" />
                      <span>
                        {{
                          selectedSlotCharacterName(slot.key) ||
                          `选择${slot.label}`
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
                      @click="openCharacterChoice"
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
                @click="launchStepCue"
              >
                <font-awesome-icon icon="clone" />
              </button>
              <div class="night-bar-right">
                <button
                  type="button"
                  class="hub-btn secondary icon-compact"
                  :title="undoTooltip"
                  aria-label="撤销上一步"
                  @click="previous"
                  :disabled="!canUndo"
                >
                  <font-awesome-icon icon="undo" />
                </button>
                <button
                  type="button"
                  class="hub-btn secondary icon-compact"
                  title="跳过当前步骤"
                  aria-label="跳过当前步骤"
                  @click="skipCurrent"
                >
                  <font-awesome-icon icon="forward" />
                </button>
                <button
                  type="button"
                  class="hub-btn primary icon-compact"
                  title="完成当前步骤"
                  aria-label="完成当前步骤"
                  :disabled="!canCompleteCurrent"
                  @click="completeCurrent"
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
                @click="previous"
                :disabled="!canUndo"
              >
                <font-awesome-icon icon="undo" />
                <span>返回检查</span>
              </button>
              <button
                type="button"
                class="hub-btn primary grow"
                @click="beginDay"
              >
                <font-awesome-icon icon="sun" />
                <span>进入黎明</span>
              </button>
            </div>
          </template>
        </div>

        <!-- DAY PHASE: Dawn Announcement + Execution Flow -->
        <div v-else-if="storyteller.phase === 'day'" class="phase-content day">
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
              <font-awesome-icon
                :icon="lastNightDeaths.length ? 'skull' : 'sun'"
              />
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
                        {{ formatPlayerLabel(item.resolvedNominatorIndex) }} ·
                        自提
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
                      (item.warnings && item.warnings.length) ||
                      item.witchKilled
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
                        item.isMarked
                          ? '取消待处决标记'
                          : '标记被提名者为待处决'
                      "
                    >
                      <font-awesome-icon icon="skull" />
                      <span>{{
                        item.isMarked ? "已标待处决" : "标记待处决"
                      }}</span>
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
            <div
              v-if="confirmPeacefulNight"
              class="peaceful-confirm"
              role="alert"
            >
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
                @click="previous"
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
            <p>{{ storyteller.resultReason }}</p>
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
    </section>

    <CharacterChoiceModal
      v-if="storyteller.enabled && showCharacterChoice"
      :title="characterChoiceTitle"
      :roles="availableActionCharacters"
      :selected-id="pendingCharacterId"
      @select="pendingCharacterId = $event"
      @close="closeCharacterChoice"
      @confirm="confirmCharacterChoice"
    />

    <transition name="nomination-hint-fade">
      <div
        v-if="isNominatingDay && showNominationHint"
        class="nomination-mode-toast"
        role="status"
        aria-live="polite"
      >
        <font-awesome-icon icon="hand-point-right" />
        <span>按住玩家圆牌拖向目标发起提名（单击或拖回自身可自提）</span>
      </div>
    </transition>

    <div
      v-if="nominationDragOverlay"
      class="nomination-drag-overlay"
      aria-hidden="true"
    >
      <svg class="nomination-arrow-svg">
        <defs>
          <marker
            id="nom-arrow-head-aim"
            viewBox="0 0 12 12"
            refX="9"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill="#f5cf74" />
          </marker>
          <marker
            id="nom-arrow-head-ready"
            viewBox="0 0 12 12"
            refX="9"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill="#6ee7b7" />
          </marker>
        </defs>
        <path
          class="nomination-arrow-glow"
          :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
          :d="nominationDragOverlay.pathD"
        />
        <path
          class="nomination-arrow-line"
          :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
          :d="nominationDragOverlay.pathD"
          :marker-end="
            nominationDragOverlay.hasTarget
              ? 'url(#nom-arrow-head-ready)'
              : 'url(#nom-arrow-head-aim)'
          "
        />
        <circle
          class="nomination-arrow-origin"
          :cx="nominationDragOverlay.startX"
          :cy="nominationDragOverlay.startY"
          r="6"
        />
      </svg>
      <div
        class="nomination-drag-badge"
        :class="{ 'is-ready': nominationDragOverlay.hasTarget }"
        :style="{
          left: `${nominationDragOverlay.badgeX}px`,
          top: `${nominationDragOverlay.badgeY}px`,
        }"
      >
        <span class="nomination-drag-badge-main">{{
          nominationDragOverlay.label
        }}</span>
        <span
          v-if="nominationDragOverlay.warningText"
          class="nomination-drag-badge-warn"
        >
          {{ nominationDragOverlay.warningText }}
        </span>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapMutations, mapState } from "vuex";
import Token from "@/components/Token";
import CharacterChoiceModal from "./CharacterChoiceModal";
import CueDockOverlay from "./CueDockOverlay";
import {
  getEvilTwinPlayerIndex,
  getRedHerringPlayerIndex,
} from "../engine/grimoire";
import {
  canRegisterAsEvil,
  canRegisterAsGood,
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  isPlayerTheDrunk,
} from "../engine/rules";
import { TB_INTRO_META, computeTbInfoHelper } from "../engine/roles/tbInfo";
import {
  getImpMayorBounceCandidates,
  getImpStarpassCandidates,
  getImpTargetProtectionReason,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../engine/roles/imp";
import {
  checkMayorPeacefulDayWin,
  computeTbDayStatusBadges,
  evaluateSlayerShot,
  evaluateVirginNomination,
  findAvailableSlayerSeat,
  findAvailableVirginSeat,
  isAbilitySpentForSeat,
} from "../engine/roles/tbDay";
import { calculateChambermaidInfo } from "../engine/roles/chambermaid";
import {
  BALLOONIST_TEAM_LABELS,
  getBalloonistCandidates,
} from "../engine/roles/balloonist";
import { AMNESIAC_GUESS_RATINGS } from "../engine/roles/amnesiac";
import { evaluateLunaticNight } from "../engine/roles/lunatic";
import {
  getWidowGoodCandidates,
  getWidowKnowsPlayerIndex,
} from "../engine/roles/widow";
import { hasGoblinClaimed } from "../engine/roles/goblin";
import { isPlayerPoisoned } from "../engine/rules";
import { resolveUiCopy } from "../copy/storage";
import { SUPPORTED_EDITIONS, isSupportedEdition } from "../editions";
import { getEditionMaxPlayers, hasDemonBluffs } from "@/teensyville";

const NOMINATION_HINT_SEEN_KEY = "storyteller_nomination_hint_seen";

const phaseNames = {
  setup: "对局准备",
  firstNight: "首夜",
  day: "白天",
  otherNight: "夜晚",
  ended: "对局结束",
};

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
  components: { CharacterChoiceModal, CueDockOverlay, Token },
  data() {
    return {
      showFinish: false,
      confirmPeacefulNight: false,
      winner: "",
      resultReason: "",
      showCharacterChoice: false,
      characterChoiceMode: "action",
      drunkSetupSeatIndex: -1,
      activeCharacterSlotKey: "",
      pendingCharacterId: "",
      abilitySkipStepId: "",
      stepCueSummary: null,
      blankPointerDown: null,
      virginRegisterSpy: false,
      slayerRegisterRecluse: false,
      showNominationHint: false,
      nominationHintTimer: null,
      nominationDragSession: {
        active: false,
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
    ...mapState(["edition", "grimoire", "modals", "session", "roles"]),
    ...mapState("players", ["players", "bluffs"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "currentSelection",
      "activeEvilTwinTask",
      "isActionComplete",
      "progress",
      "potentialEnd",
      "isActiveVortox",
      "dayExecutionEntries",
      "dayNominationEntries",
      "dayNominatorIndexes",
      "dayNomineeIndexes",
      "canExecuteAgain",
      "isExecutingDay",
      "isNominatingDay",
      "markedExecutionCandidate",
      "isCurrentArbitraryDemonKillStep",
      "vigormortisPoisonStepActive",
      "isArbitraryDeathPanelActive",
      "arbitraryDeathWindowInfo",
      "isSweetheartPanelActive",
      "sweetheartDeathWindowInfo",
      "isMadnessPanelActive",
      "madnessWindowInfo",
      "canUndo",
      "nextUndoLabel",
      "wokeTonightPlayerIndexes",
      "leviathanStatus",
      "tbIntroSetupItems",
      "isTbIntroConfigured",
    ]),
    isSupportedEdition() {
      return isSupportedEdition(this.edition);
    },
    supportedEditions() {
      return SUPPORTED_EDITIONS;
    },
    undoTooltip() {
      return this.nextUndoLabel
        ? `撤销：${this.nextUndoLabel} (Ctrl+Z)`
        : "撤销上一步 (Ctrl+Z)";
    },
    isVoting() {
      return Boolean(this.session.nomination);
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
      if (this.isArbitraryDeathPanelActive) {
        return `${this.phaseTitle} · ${this.copyText("arbitraryDeathsTitle")}`;
      }
      if (this.isSweetheartPanelActive) {
        return `${this.phaseTitle} · 心上人死亡`;
      }
      if (this.isMadnessPanelActive) {
        return `${this.phaseTitle} · 疯狂处决`;
      }
      if (this.isNight && this.currentStep) {
        return `${this.phaseTitle} ${this.progress.current}/${this.progress.total} · ${this.currentStep.roleName}`;
      }
      if (this.storyteller.phase === "day") {
        if (this.isExecutingDay) return `${this.phaseTitle} · 执行处决中`;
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
          !this.isMidgameEvilTwinTask,
      );
    },
    showSweetheartEvent() {
      return Boolean(
        this.sweetheartDeathWindowInfo.active && !this.isMidgameEvilTwinTask,
      );
    },
    showMadnessEvent() {
      return Boolean(
        this.storyteller.phase === "day" &&
          this.madnessWindowInfo.active &&
          !this.isMidgameEvilTwinTask,
      );
    },
    hasTopInstantEvents() {
      return Boolean(
        this.showArbitraryDeathEvent ||
          this.showSweetheartEvent ||
          this.showMadnessEvent,
      );
    },
    showRightDockArbitraryDeath() {
      return Boolean(
        this.showArbitraryDeathEvent &&
          (!this.storyteller.collapsed ||
            !this.arbitraryDeathWindowInfo.handled),
      );
    },
    showRightDockSweetheart() {
      return Boolean(
        this.showSweetheartEvent &&
          (!this.storyteller.collapsed ||
            !this.sweetheartDeathWindowInfo.handled),
      );
    },
    showRightDockMadness() {
      return Boolean(
        this.showMadnessEvent &&
          (!this.storyteller.collapsed || !this.madnessWindowInfo.handled),
      );
    },
    hasRightDockInstantEvents() {
      return Boolean(
        this.showRightDockArbitraryDeath ||
          this.showRightDockSweetheart ||
          this.showRightDockMadness,
      );
    },
    isMidgameEvilTwinTask() {
      return Boolean(
        this.activeEvilTwinTask &&
          !["setup", "ended"].includes(this.storyteller.phase),
      );
    },
    isSelectingEvilTwinInSetup() {
      return Boolean(
        this.storyteller.phase === "setup" &&
          this.activeEvilTwinTask?.stage === "reconfigure",
      );
    },
    evilTwinRole() {
      return this.roles.get("eviltwin") || null;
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
    evilTwinTaskTargetAlignmentLabel() {
      return this.activeEvilTwinTask?.targetAlignment === "evil"
        ? "邪恶"
        : "善良";
    },
    evilTwinReconfigureReasonText() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      if (task.reason === "alignmentConflict") {
        const prevLabel =
          task.previousTwinPlayerIndex >= 0
            ? `原对立双子（${this.formatPlayerLabel(
                task.previousTwinPlayerIndex,
              )}）`
            : "原对立双子";
        return `阵营冲突 · ${prevLabel}与镜像双子同阵营，需立即重选`;
      }
      if (task.reason === "recovered") {
        return "镜像双子恢复清醒健康 · 当前无有效对立双子，需立即重选";
      }
      return "镜像双子新入场 · 需立即为其配置一名对立双子";
    },
    evilTwinIntroduceReminder() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      const twinLabel = this.formatPlayerLabel(task.twinPlayerIndex);
      const roleName = task.newRoleName || "其当前角色";
      if (this.isNight) {
        return `立即唤醒镜像双子与新对立双子（${twinLabel}），让双方进行眼神接触，并分别展示对方的角色标记（${roleName} / 镜像双子）。`;
      }
      return `请私下告知镜像双子与新对立双子（${twinLabel}）彼此互为对立双子，并分别告知对方的角色（${roleName} / 镜像双子）。`;
    },
    evilTwinRoleChangeReminder() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      const twinLabel = this.formatPlayerLabel(task.twinPlayerIndex);
      const newRole = task.newRoleName || "新角色";
      if (this.isNight) {
        return `立即唤醒镜像双子，告知其对立双子（${twinLabel}）的角色已变为「${newRole}」。`;
      }
      return `请私下告知镜像双子，其对立双子（${twinLabel}）的角色已变为「${newRole}」。`;
    },
    currentStepId() {
      return this.currentStep ? this.currentStep.id : "";
    },
    currentStepSkipDead() {
      return Boolean(this.currentStep && this.currentStep.skipDead);
    },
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
    isPhilosopherStep() {
      return this.currentStep?.roleId === "philosopher";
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
    isAbilitySkipSelected() {
      return Boolean(
        (this.isPhilosopherStep || this.hasUseConfirmation) &&
          this.abilitySkipStepId === this.currentStepId,
      );
    },
    canCompleteCurrent() {
      return this.isAbilitySkipSelected || this.isActionComplete;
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
    assignedCount() {
      return this.players.filter((player) => player.role && player.role.id)
        .length;
    },
    validBluffsCount() {
      return (this.bluffs || []).filter((role) => role && role.id).length;
    },
    showDemonBluffs() {
      return hasDemonBluffs({
        players: this.players,
        edition: this.edition,
      });
    },
    maxPlayers() {
      return getEditionMaxPlayers(this.edition);
    },
    canStart() {
      return (
        this.players.length >= 5 &&
        this.players.length <= this.maxPlayers &&
        this.assignedCount === this.players.length &&
        this.isEvilTwinConfigured &&
        !this.hasUnconfiguredDrunk &&
        this.isTbIntroConfigured &&
        this.isRedHerringConfigured
      );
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
    activeTbIntroDraft() {
      if (this.storyteller.phase !== "setup") return null;
      return this.storyteller.tbIntroDraft || null;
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
    canConfirmTbIntroDraft() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return false;
      if (draft.roleId === "librarian" && draft.zeroOutsiders) return true;
      return (
        Array.isArray(draft.playerIndexes) &&
        draft.playerIndexes.length === 2 &&
        Boolean(draft.characterId)
      );
    },
    tbIntroDraftHelper() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return null;
      return computeTbInfoHelper({
        step: {
          roleId: draft.roleId,
          sourcePlayerIndex: draft.playerIndex,
          actorIndexes: [draft.playerIndex],
        },
        players: this.players,
        roles: this.roles,
      });
    },
    tbIntroDraftMismatchHint() {
      const draft = this.activeTbIntroDraft;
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
    hasFortuneTeller() {
      return this.players.some(
        (player) =>
          player.role?.id === "fortuneteller" &&
          !isPlayerTheDrunk(player, this.roles),
      );
    },
    redHerringPlayerIndex() {
      return getRedHerringPlayerIndex(this.players, this.roles);
    },
    isRedHerringConfigured() {
      if (!this.hasFortuneTeller) return true;
      const idx = this.redHerringPlayerIndex;
      return (
        idx >= 0 &&
        idx < this.players.length &&
        getPlayerAlignment(this.players[idx]) === "good"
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
      if (this.players.length < 5) return this.copyText("setupMinPlayersHint");
      if (this.players.length > this.maxPlayers) {
        return `当前剧本最多支持 ${this.maxPlayers} 名玩家`;
      }
      if (this.assignedCount !== this.players.length)
        return this.copyText("setupUnassignedHint");
      if (!this.isEvilTwinConfigured) return this.copyText("setupEvilTwinHint");
      if (this.hasUnconfiguredDrunk) return "请为酒鬼配置认知覆盖";
      if (!this.isTbIntroConfigured) {
        const missing = this.tbIntroSetupItems.find((item) => !item.configured);
        if (missing) {
          return missing.isDrunkDisguise
            ? `请先配置酒鬼（${missing.roleName}）假信息`
            : `请先配置${missing.roleName}信息`;
        }
      }
      if (!this.isRedHerringConfigured) return "请指定占卜师的宿敌";
      return "";
    },
    actionStep() {
      return this.currentStep || this.storyteller.manualStep;
    },
    selectedActionCharacterName() {
      const role = this.roles.get(this.currentSelection.characterId);
      return role ? role.name : "";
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
        return "为酒鬼选择不在场的镇民（认知覆盖）";
      }
      if (this.characterChoiceMode === "tb-intro-setup") {
        const draft = this.activeTbIntroDraft;
        const roleName = draft
          ? this.roles.get(draft.roleId)?.name || draft.roleId
          : "";
        return `${roleName}选择${this.activeTbIntroDraftTeamLabel}角色`;
      }
      if (this.characterChoiceMode === "philosopher") {
        return "哲学家变身角色";
      }
      if (this.activeCharacterSlot) {
        return `${this.actionStep.roleName}选择${this.activeCharacterSlot.label}`;
      }
      return `${this.actionStep.roleName}选择角色`;
    },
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
    availableActionCharacters() {
      if (this.characterChoiceMode === "drunk-setup") {
        const inPlay = new Set();
        this.players.forEach((player, idx) => {
          if (player.role?.id) inPlay.add(player.role.id);
          if (
            idx !== this.drunkSetupSeatIndex &&
            player.role?.id === "drunk" &&
            player.gainedRole?.id
          ) {
            inPlay.add(player.gainedRole.id);
          }
        });
        return Array.from(this.roles.values()).filter(
          (role) => role.team === "townsfolk" && !inPlay.has(role.id),
        );
      }
      if (this.characterChoiceMode === "tb-intro-setup") {
        const draft = this.activeTbIntroDraft;
        const teamTarget = draft ? TB_INTRO_META[draft.roleId]?.teamTarget : "";
        if (!teamTarget) return [];
        return Array.from(this.roles.values()).filter(
          (role) => role.team === teamTarget,
        );
      }
      const action = this.actionStep && this.actionStep.action;
      if (!action || !action.characters) return [];
      const inPlay = new Set(this.players.map((player) => player.role.id));
      const slot = this.activeCharacterSlot;
      const allowedTeams = slot?.teams || action.characterTeams;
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
        if (excludedDreamerRealRoleId && role.id === excludedDreamerRealRoleId)
          return false;
        if (allowedTeams && !allowedTeams.includes(role.team)) return false;
        if (action.characterNotInPlay && inPlay.has(role.id)) return false;
        return !["traveler", "fabled"].includes(role.team);
      });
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
    nominationDragOverlay() {
      const drag = this.nominationDragSession;
      if (!this.isNominatingDay || !drag.active || !drag.hasMoved) return null;
      const fromIndex = drag.fromIndex;
      if (fromIndex < 0 || !this.players[fromIndex]) return null;
      const hasTarget =
        drag.overIndex >= 0 &&
        (drag.overIndex !== fromIndex || drag.leftOrigin);
      const endX =
        hasTarget && typeof drag.targetX === "number"
          ? drag.targetX
          : drag.pointerX;
      const endY =
        hasTarget && typeof drag.targetY === "number"
          ? drag.targetY
          : drag.pointerY;
      const pathD = `M ${drag.startX} ${drag.startY} L ${endX} ${endY}`;

      const fromShort = `${fromIndex + 1}号`;
      let label = `${fromShort} → 拖向目标玩家`;
      const warnings = [];
      const fromPlayer = this.players[fromIndex];
      const toPlayer = hasTarget ? this.players[drag.overIndex] : null;
      if (hasTarget) {
        if (drag.overIndex === fromIndex) {
          label = `${fromShort} · 自我提名`;
        } else {
          label = `${fromShort} → ${drag.overIndex + 1}号`;
        }
        if (fromPlayer?.isDead && toPlayer?.role?.team !== "traveler") {
          warnings.push("已死亡发起");
        }
        if (this.dayNominatorIndexes.includes(fromIndex)) {
          warnings.push("今日已提名");
        }
        if (this.dayNomineeIndexes.includes(drag.overIndex)) {
          warnings.push("今日已被提");
        }
      }

      const badgeX = hasTarget ? (drag.startX + endX) / 2 : drag.pointerX;
      const badgeY = hasTarget
        ? (drag.startY + endY) / 2 - 22
        : drag.pointerY - 34;

      return {
        startX: drag.startX,
        startY: drag.startY,
        endX,
        endY,
        pathD,
        hasTarget,
        label,
        warningText: warnings.join(" · "),
        badgeX,
        badgeY,
      };
    },
  },
  methods: {
    ...mapMutations("storyteller", ["toggle", "setCollapsed"]),
    hasBlockingOverlayOpen() {
      if (this.showCharacterChoice) return true;
      if (typeof document === "undefined") return false;
      return Boolean(
        document.querySelector(
          ".player .menu, .bluffs-fullscreen-overlay, .cue-board-backdrop, .cue-fullscreen, .modal-backdrop",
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
        !this.session.isSpectator &&
        !this.isVoting &&
        !this.isNominatingDay &&
        !this.nominationDragSession.active &&
        !this.hasBlockingOverlayOpen()
      );
    },
    handleDocumentPointerDown(event) {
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
      this.setCollapsed(true);
    },
    copyText(key) {
      return resolveUiCopy(this.storyteller.copyOverrides, key);
    },
    openRolesModal() {
      this.$store.commit("toggleModal", "roles");
    },
    launchStepCue() {
      if (this.$refs.cueDock) {
        this.$refs.cueDock.launchStepPresetFullscreen();
      }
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
    selectEdition(editionId) {
      this.$store.dispatch("switchEdition", { id: editionId });
    },
    beginEvilTwinConfiguration() {
      this.$store.dispatch("storyteller/cancelTbIntroConfiguration");
      this.$store.dispatch("storyteller/beginEvilTwinConfiguration", {
        reason: "setup",
      });
    },
    openDrunkDisguiseChoice() {
      const seatIdx = this.hasUnconfiguredDrunk
        ? this.unconfiguredDrunkSeatIndex
        : this.configuredDrunkSeatIndex;
      if (seatIdx < 0 || this.players[seatIdx]?.role?.id !== "drunk") return;
      this.drunkSetupSeatIndex = seatIdx;
      this.characterChoiceMode = "drunk-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = this.players[seatIdx]?.gainedRole?.id || "";
      this.showCharacterChoice = true;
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
    openTbIntroCharacterChoice() {
      const draft = this.activeTbIntroDraft;
      if (!draft) return;
      this.characterChoiceMode = "tb-intro-setup";
      this.activeCharacterSlotKey = "";
      this.pendingCharacterId = draft.characterId || "";
      this.showCharacterChoice = true;
    },
    confirmTbIntroConfiguration() {
      this.$store.dispatch("storyteller/confirmTbIntroConfiguration");
    },
    formatTbIntroConfigSummary(item) {
      if (!item?.config) return "";
      if (item.config.zeroOutsiders) return "无外来者 (0)";
      const seats = (item.config.playerIndexes || [])
        .map((idx) => this.formatPlayerLabel(idx))
        .join("、");
      const roleName =
        this.roles.get(item.config.characterId)?.name ||
        item.config.characterId ||
        "";
      return roleName ? `${seats} · ${roleName}` : seats;
    },
    toggleRedHerringConfiguration() {
      if (this.storyteller.selectingRedHerring) {
        this.$store.dispatch("storyteller/cancelRedHerringConfiguration");
      } else {
        this.$store.dispatch("storyteller/beginRedHerringConfiguration");
      }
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
    reselectEvilTwinPlayer() {
      this.$store.dispatch("storyteller/reselectEvilTwinPlayer");
    },
    completeEvilTwinTask() {
      this.$store.dispatch("storyteller/completeEvilTwinTask");
    },
    undoEvilTwinTrigger() {
      this.abilitySkipStepId = "";
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/undoEvilTwinTrigger");
    },
    startGame() {
      if (!this.canStart) return;
      this.$store.dispatch("storyteller/startGame", {
        evilTwinPlayerIndex: this.effectiveEvilTwinPlayerIndex,
      });
    },
    completeCurrent() {
      if (!this.currentStep) return;
      if (this.isAbilitySkipSelected) {
        this.skipCurrent();
        return;
      }
      if (!this.isActionComplete) return;
      this.abilitySkipStepId = "";
      this.$store.dispatch("storyteller/completeNightStep", this.currentStep);
    },
    skipCurrent() {
      if (!this.currentStep) return;
      this.abilitySkipStepId = "";
      this.$store.dispatch("storyteller/skipNightStep", this.currentStep);
      this.closeCharacterChoice();
    },
    previous() {
      if (!this.canUndo) return;
      this.abilitySkipStepId = "";
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.$store.dispatch("storyteller/undoLastAction");
      this.closeCharacterChoice();
    },
    handleDocumentKeydown(event) {
      if (
        event.key === "Escape" &&
        !this.session.isSpectator &&
        this.storyteller.enabled &&
        this.isNominatingDay
      ) {
        if (this.nominationDragSession.active) {
          this.cleanupNominationDrag();
        } else {
          this.$store.dispatch("storyteller/toggleNominationMode", false);
        }
        event.preventDefault();
        return;
      }
      if (
        this.session.isSpectator ||
        !this.storyteller.enabled ||
        !this.canUndo
      ) {
        return;
      }
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "z"
      ) {
        return;
      }
      const target = event.target;
      const tagName = target?.tagName?.toUpperCase();
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      this.previous();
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
    selectedSlotCharacterName(slotKey) {
      const roleId = this.currentSelection.characterSlots?.[slotKey];
      const role = roleId ? this.roles.get(roleId) : null;
      return role ? role.name : "";
    },
    selectActionCharacterSlot(slotKey, characterId) {
      if (!this.actionStep || !slotKey) return;
      this.$store.commit("storyteller/setSelectionCharacterSlot", {
        stepId: this.actionStep.id,
        slotKey,
        characterId,
      });
    },
    setDemonKillDecision(decision) {
      if (!this.currentStep || !this.isCurrentArbitraryDemonKillStep) return;
      this.$store.commit("storyteller/setSelectionDemonKillDecision", {
        stepId: this.currentStep.id,
        decision,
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
    clearSweetheartSelection() {
      this.$store.dispatch("storyteller/clearSweetheartSelection");
    },
    confirmSweetheartDrunk() {
      this.$store.dispatch("storyteller/confirmSweetheartDrunk");
    },
    confirmSweetheartNoDrunk() {
      this.$store.dispatch("storyteller/confirmSweetheartNoDrunk");
    },
    undoSweetheartHandling() {
      this.$store.dispatch("storyteller/undoSweetheartHandling");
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
    closeMadnessPanel() {
      this.$store.dispatch("storyteller/closeMadnessPanel");
    },
    selectMadnessCandidate(key) {
      this.$store.dispatch("storyteller/selectMadnessCandidate", key);
    },
    confirmMadnessExecution() {
      this.$store.dispatch("storyteller/confirmMadnessExecution");
    },
    selectPhilosopherSkip() {
      if (!this.isPhilosopherStep) return;
      this.selectActionCharacter("");
      this.abilitySkipStepId = this.currentStepId;
    },
    selectCurrentAbilitySkip() {
      if (!this.hasUseConfirmation) return;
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
      if (!this.hasUseConfirmation) return;
      if (this.isAbilityUseConfirmed) return;
      this.abilitySkipStepId = "";
      this.$store.commit(
        "storyteller/confirmSelectionAbility",
        this.currentStep.id,
      );
    },
    openCharacterChoice() {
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
    },
    confirmCharacterChoice() {
      if (!this.pendingCharacterId) return;
      if (this.characterChoiceMode === "drunk-setup") {
        if (this.drunkSetupSeatIndex >= 0) {
          this.$store.dispatch("storyteller/configureDrunkPlayer", {
            playerIndex: this.drunkSetupSeatIndex,
            disguiseRoleId: this.pendingCharacterId,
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
        this.currentStep.roleId !== "philosopher" ||
        !characterId
      )
        return;
      this.abilitySkipStepId = "";
      this.selectActionCharacter(characterId);
      this.closeCharacterChoice();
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
    triggerFirstTimeNominationHint() {
      if (typeof window === "undefined") return;
      try {
        if (window.localStorage.getItem(NOMINATION_HINT_SEEN_KEY)) return;
        window.localStorage.setItem(NOMINATION_HINT_SEEN_KEY, "1");
      } catch (e) {
        // Ignore storage errors and still show once in this session
      }
      this.dismissNominationHint();
      this.showNominationHint = true;
      this.nominationHintTimer = window.setTimeout(() => {
        this.showNominationHint = false;
        this.nominationHintTimer = null;
      }, 4200);
    },
    dismissNominationHint() {
      if (this.nominationHintTimer) {
        clearTimeout(this.nominationHintTimer);
        this.nominationHintTimer = null;
      }
      this.showNominationHint = false;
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
    handleNominationPointerDown(event) {
      if (!this.isNominatingDay) return;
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

      event.preventDefault();
      const rect = tokenEl.getBoundingClientRect();
      const startX = rect.left + rect.width / 2;
      const startY = rect.top + rect.height / 2;
      this.nominationDragSession = {
        active: true,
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
    handleNominationPointerUp(event) {
      const drag = this.nominationDragSession;
      if (!drag.active) return;
      if (drag.pointerId !== null && event.pointerId !== drag.pointerId) return;

      const hit = this.findNominationTokenAtPoint(event.clientX, event.clientY);
      const overIndex = hit ? hit.index : drag.overIndex;
      const { fromIndex, leftOrigin, hasMoved } = drag;

      this.cleanupNominationDrag();

      let nomineeIndex = -1;
      if (overIndex >= 0 && overIndex !== fromIndex) {
        nomineeIndex = overIndex;
      } else if (overIndex === fromIndex && leftOrigin) {
        nomineeIndex = fromIndex;
      } else if (!hasMoved) {
        nomineeIndex = fromIndex;
      }

      if (nomineeIndex >= 0) {
        this.$store.dispatch("storyteller/submitDayNomination", {
          nominatorIndex: fromIndex,
          nomineeIndex,
        });
      }
    },
    handleNominationPointerCancel() {
      this.cleanupNominationDrag();
    },
    cleanupNominationDrag() {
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
      const shouldRestorePanel = Boolean(
        this.nominationDragSession.collapsedForDrag,
      );
      if (this.nominationDragSession.active) {
        this.nominationDragSession = {
          active: false,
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
    setWidowKnowsPlayer(playerIndex) {
      this.$store.dispatch("storyteller/setWidowKnowsPlayer", playerIndex);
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
    beginDay() {
      this.$store.dispatch("setNight", { isNight: false });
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
    skipDeadCurrentStep() {
      if (
        !this.isNight ||
        this.isMidgameEvilTwinTask ||
        !this.currentStep ||
        !this.currentStep.skipDead
      )
        return;
      const stepId = this.currentStep.id;
      this.$nextTick(() => {
        if (
          !this.isMidgameEvilTwinTask &&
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
    finishGame() {
      if (!this.winner || !this.resultReason) return;
      this.$store.dispatch("storyteller/finishGame", {
        winner: this.winner,
        reason: this.resultReason,
      });
      this.showFinish = false;
    },
    restartGame() {
      this.$store.dispatch("restartGame");
      this.$store.dispatch("setNight", { isNight: false });
      this.resetLocalUiState();
    },
    resetLocalUiState() {
      this.showFinish = false;
      this.confirmPeacefulNight = false;
      this.winner = "";
      this.resultReason = "";
      this.abilitySkipStepId = "";
      this.virginRegisterSpy = false;
      this.slayerRegisterRecluse = false;
      this.closeCharacterChoice();
      this.dismissNominationHint();
      this.cleanupNominationDrag();
      this.resetAssistantScroll();
    },
    undoGameEnd() {
      this.abilitySkipStepId = "";
      this.confirmPeacefulNight = false;
      this.showFinish = false;
      this.closeCharacterChoice();
      this.$store.dispatch("storyteller/undoGameEnd");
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
      this.resetLocalUiState();
    },
    "storyteller.phase"(next) {
      this.resetAssistantScroll();
      if (next !== "day") {
        this.showFinish = false;
        this.confirmPeacefulNight = false;
      }
    },
    "storyteller.day"() {
      this.confirmPeacefulNight = false;
    },
    "dayExecutionEntries.length"(count) {
      if (count > 0) {
        this.confirmPeacefulNight = false;
      }
    },
    "storyteller.stepIndex": "resetAssistantScroll",
    isMidgameEvilTwinTask(active) {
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
    isNominatingDay(active) {
      if (active) {
        this.triggerFirstTimeNominationHint();
      } else {
        this.dismissNominationHint();
        this.cleanupNominationDrag();
      }
    },
  },
  mounted() {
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
      document.addEventListener("keydown", this.handleDocumentKeydown);
    }
  },
  beforeDestroy() {
    this.dismissNominationHint();
    this.cleanupNominationDrag();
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
      document.removeEventListener("click", this.handleDocumentClick);
      document.removeEventListener("keydown", this.handleDocumentKeydown);
    }
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f5dfb0;
$ink: #f6efe0;
$ink-muted: rgba(246, 239, 224, 0.72);

.storyteller-assistant-root {
  position: static;
}

/* =========================================================
   Collapsed Capsule (bottom-right outside the circle)
   ========================================================= */
.assistant-capsule {
  position: fixed;
  right: 16px;
  bottom: 32px;
  z-index: 70;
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
  cursor: pointer;
  transition:
    border-color 180ms ease,
    transform 160ms ease,
    background-color 180ms ease;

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
    font-size: 64%;
    font-weight: 700;
    color: $gold-bright;
    padding: 1px 6px;
    border-radius: 99px;
    background: rgba(0, 0, 0, 0.42);
    border: 1px solid rgba($gold, 0.28);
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

.hub-top-instant-events {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

/* Landscape Right-Side Instant Events Dock (hidden on portrait / near-square) */
.instant-events-dock {
  display: none;
  position: fixed;
  top: 50%;
  right: clamp(8px, 1.4vw, 18px);
  transform: translateY(-50%);
  z-index: 46;
  min-width: 104px;
  max-width: 148px;
  padding: 9px 10px 10px;
  flex-direction: column;
  gap: 7px;
  border-radius: 14px;
  border: 1px solid rgba($gold, 0.34);
  background: linear-gradient(
    160deg,
    rgba(20, 15, 28, 0.84),
    rgba(10, 8, 15, 0.9)
  );
  backdrop-filter: blur(8px);
  box-shadow:
    inset 0 1px 0 rgba(255, 244, 218, 0.14),
    0 8px 24px rgba(0, 0, 0, 0.52);
  color: $ink;
  isolation: isolate;

  button {
    font-family: inherit;
  }
}

.instant-events-dock-head {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-bottom: 5px;
  border-bottom: 1px solid rgba($gold, 0.22);
}

.instant-events-dock-title {
  font-size: 62%;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: rgba($gold-bright, 0.88);
  white-space: nowrap;
}

.instant-events-dock-list {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .hub-top-arbitrary-btn {
    width: 100%;
    justify-content: flex-start;
    padding: 6px 10px;
    border-radius: 10px;
    font-size: 66%;
    gap: 6px;

    &.active {
      justify-content: flex-start;
      padding: 6px 10px;
      border-color: $gold-bright;
      background: linear-gradient(
        135deg,
        rgba($demon, 0.72),
        rgba(46, 14, 20, 0.92)
      );
      color: #fff8e7;
      box-shadow:
        0 0 0 1px rgba($gold-bright, 0.48),
        0 0 14px rgba($gold, 0.32);

      &.is-sweetheart {
        background: linear-gradient(
          135deg,
          rgba($outsider, 0.68),
          rgba(16, 32, 50, 0.92)
        );
      }

      &.is-madness {
        background: linear-gradient(
          135deg,
          rgba(148, 56, 192, 0.68),
          rgba(34, 14, 48, 0.92)
        );
      }

      &:hover {
        border-color: #fff3d1;
        box-shadow:
          0 0 0 1px rgba($gold-bright, 0.65),
          0 0 16px rgba($gold, 0.44);
      }
    }
  }
}

@media (min-aspect-ratio: 6/5) {
  .hub-top-instant-events {
    display: none;
  }

  .instant-events-dock {
    display: flex;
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

.instant-sub-meta {
  margin: 2px 0 0;
  font-size: 72%;
  color: $ink-muted;
}

.madness-candidate-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

.madness-candidate-card {
  width: 100%;
  text-align: left;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.24);
  background: rgba(16, 12, 24, 0.62);
  color: $ink;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.52);
    background: rgba(28, 20, 40, 0.76);
  }

  &.selected {
    border-color: rgba(#ff8a8a, 0.85);
    background: linear-gradient(
      135deg,
      rgba($demon, 0.28),
      rgba(26, 12, 20, 0.82)
    );
    box-shadow: 0 0 0 1px rgba(#ff8a8a, 0.32);
  }
}

.madness-candidate-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.madness-source-tag {
  font-size: 66%;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 99px;

  &.is-cerenovus {
    background: rgba(155, 62, 196, 0.34);
    border: 1px solid rgba(#d78bff, 0.52);
    color: #f3dcff;
  }

  &.is-mutant {
    background: rgba($outsider, 0.28);
    border: 1px solid rgba($outsider, 0.55);
    color: #d8f0ff;
  }
}

.madness-player-name {
  font-size: 84%;
  color: #fff4e0;
}

.madness-dead-tag {
  font-size: 64%;
  padding: 1px 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  color: $ink-muted;
}

.madness-candidate-detail {
  margin-top: 4px;
  font-size: 74%;
  color: $ink-muted;
}

.madness-candidate-warn {
  margin-top: 5px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 70%;
  color: #ffd188;
}

.arbitrary-killed-chip.is-sweetheart {
  border-color: rgba($outsider, 0.5);
  background: rgba($outsider, 0.16);
  color: #dff2ff;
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

.tb-info-helper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(14, 17, 28, 0.56);
  border: 1px solid rgba(216, 178, 110, 0.28);
  font-size: 12px;
  line-height: 1.4;
}

.tb-info-headline {
  color: #f3dfba;
  font-weight: 600;
}

.tb-info-detail {
  color: rgba(235, 224, 200, 0.8);
  font-size: 11.5px;
}

.tb-info-warning {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  color: #f5b963;
  font-size: 11.5px;
}

.tb-zero-outsiders-row {
  margin-bottom: 6px;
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

.teensy-inline-box {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.teensy-sub-label {
  font-size: 11.5px;
  color: #cfbfa0;
}

.teensy-note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid rgba(216, 178, 110, 0.35);
  background: rgba(16, 18, 26, 0.72);
  color: #f3ead8;
  font-size: 12px;
  outline: none;

  &:focus {
    border-color: rgba(242, 198, 116, 0.75);
  }
}

.teensy-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 4px;
}

.teensy-chip-btn {
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(216, 178, 110, 0.35);
  background: rgba(34, 38, 52, 0.75);
  color: #e9dec8;
  font-size: 11.5px;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;

  &:hover {
    background: rgba(64, 72, 96, 0.85);
    border-color: rgba(242, 198, 116, 0.65);
  }

  &.active {
    background: rgba(166, 116, 40, 0.55);
    border-color: rgba(245, 206, 128, 0.85);
    color: #fff5df;
  }
}

.tb-confirm-check {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #f7c777;
  font-size: 12px;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .hub-top-arbitrary-btn.needs-attention,
  .arbitrary-alert-dot::before {
    animation: none;
  }
}

.grimoire-hub.team-townsfolk .hub-phase .phase-dot,
.grimoire-hub.team-outsider .hub-phase .phase-dot {
  color: #9ec0ff;
  filter: drop-shadow(0 0 6px rgba($townsfolk, 0.55));
}

.grimoire-hub.team-minion .hub-phase .phase-dot,
.grimoire-hub.team-demon .hub-phase .phase-dot {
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
  scrollbar-width: thin;
  scrollbar-color: rgba($gold, 0.3) transparent;
}

.phase-content {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

/* =========================================================
   Buttons (Townsquare-harmonized Beveled Pills)
   ========================================================= */
.hub-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 2px 0;

  &.compact {
    gap: 6px;
  }

  &.night-bar {
    justify-content: space-between;
    gap: 8px;

    .night-bar-right {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .hub-btn {
      min-height: 34px;
      height: 34px;
      min-width: 34px;
      width: 34px;
      padding: 0;
      font-size: 64%;
    }

    .hub-btn.primary {
      width: auto;
      min-width: 52px;
      padding: 0 14px;
    }
  }
}

.hub-btn {
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.38);
  background: linear-gradient(
    180deg,
    rgba(46, 39, 38, 0.84),
    rgba(16, 13, 18, 0.92)
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 242, 216, 0.18),
    0 3px 12px rgba(0, 0, 0, 0.55);
  color: $ink;
  font-size: 64%;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.02em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  transition:
    border-color 150ms ease,
    background 150ms ease,
    filter 110ms ease,
    box-shadow 150ms ease;

  > svg {
    pointer-events: none;
    transition: transform 110ms ease;
  }

  &:hover:not(:disabled) {
    border-color: rgba($gold-bright, 0.85);
    color: #fff;
  }

  &:active:not(:disabled) {
    filter: brightness(0.92);
    box-shadow:
      inset 0 2px 5px rgba(0, 0, 0, 0.45),
      0 1px 6px rgba(0, 0, 0, 0.45);

    > svg {
      transform: translateY(1px);
    }
  }

  &:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }

  &.primary {
    border-color: rgba(#8ab4ff, 0.78);
    background: linear-gradient(
      180deg,
      rgba($townsfolk, 0.92),
      rgba(#0f348a, 0.95)
    );
    color: #fff;

    &:hover:not(:disabled) {
      border-color: #c2d8ff;
      background: linear-gradient(
        180deg,
        rgba(#2c73ff, 0.96),
        rgba(#1545b0, 0.98)
      );
    }
  }

  &.cue {
    border-color: rgba($gold-bright, 0.78);
    background: linear-gradient(
      180deg,
      rgba($gold, 0.38),
      rgba(56, 39, 20, 0.92)
    );
    color: #fff8e7;

    &:hover:not(:disabled) {
      border-color: #fff3d1;
      background: linear-gradient(
        180deg,
        rgba($gold, 0.52),
        rgba(72, 50, 24, 0.96)
      );
    }
  }

  &.danger {
    border-color: rgba(#ff8080, 0.76);
    background: linear-gradient(180deg, rgba($demon, 0.9), rgba(#700404, 0.95));
    color: #fff;
  }

  &.safe {
    border-color: rgba(#6ee7b7, 0.78);
    background: linear-gradient(
      180deg,
      rgba(#168a5d, 0.92),
      rgba(#0b4a33, 0.96)
    );
    color: #fff;

    &:hover:not(:disabled) {
      border-color: #a9f7d4;
      background: linear-gradient(
        180deg,
        rgba(#1ca670, 0.96),
        rgba(#0e5c3f, 0.98)
      );
    }
  }

  &.active {
    border-color: $gold-bright;
    box-shadow: 0 0 12px rgba($gold, 0.35);
  }

  &.icon-compact {
    min-width: 32px;
    padding: 4px 8px;
  }

  &.compact {
    min-height: 29px;
    padding: 3px 10px;
    font-size: 62%;
  }

  &.grow {
    flex: 1 1 auto;
  }

  &.full {
    width: 100%;
  }
}

.grimoire-hub.team-minion .hub-btn.primary,
.grimoire-hub.team-demon .hub-btn.primary {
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
}

.mini-action {
  min-height: 28px;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.45);
  background: rgba($gold, 0.16);
  color: $gold-bright;
  font-size: 62%;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;

  &.icon-only {
    width: 28px;
    height: 28px;
    padding: 0;
    justify-content: center;
    font-size: 74%;
  }

  &:hover:not(:disabled),
  &.active {
    border-color: $gold-bright;
    background: rgba($gold, 0.3);
    color: #fff;
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
}

/* =========================================================
   NIGHT: Hero + Badges + Reminder + Target Picker
   ========================================================= */
.step-hero {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 2px 0;
}

.role-medallion {
  width: 52px;
  height: 52px;
  flex: 0 0 52px;
  border-radius: 50%;
  padding: 2px;
  pointer-events: none;
  border: 2px solid rgba($gold, 0.6);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.72);

  &.townsfolk {
    border-color: rgba($townsfolk, 0.9);
    box-shadow: 0 0 16px rgba($townsfolk, 0.5);
  }
  &.outsider {
    border-color: rgba($outsider, 0.9);
    box-shadow: 0 0 16px rgba($outsider, 0.45);
  }
  &.minion {
    border-color: rgba($minion, 0.9);
    box-shadow: 0 0 16px rgba($minion, 0.5);
  }
  &.demon {
    border-color: rgba($demon, 0.95);
    box-shadow: 0 0 16px rgba($demon, 0.55);
  }

  ::v-deep .token {
    width: 100%;
    height: 100%;
    cursor: default;
    .ability {
      display: none;
    }
    .name {
      font-size: 20px;
    }
  }
}

.system-sigil {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 108%;
  color: $gold-bright;
  background: radial-gradient(
    circle at 35% 30%,
    rgba($gold, 0.28),
    rgba(10, 8, 12, 0.9)
  );
}

.step-identity {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.step-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.role-title {
  margin: 0;
  text-align: left;
  font-family: PiratesBay, "Papyrus", serif;
  font-size: 112%;
  line-height: 1.15;
  color: #fff9ec;
}

.team-pill {
  padding: 1px 7px;
  border-radius: 99px;
  font-size: 54%;
  font-weight: 700;
  border: 1px solid rgba($gold, 0.4);
  background: rgba(0, 0, 0, 0.45);
  color: $gold-bright;
  text-shadow: none;

  &.townsfolk {
    color: #9ec0ff;
    border-color: rgba($townsfolk, 0.65);
    background: rgba($townsfolk, 0.24);
  }
  &.outsider {
    color: $outsider;
    border-color: rgba($outsider, 0.65);
    background: rgba($outsider, 0.2);
  }
  &.minion {
    color: #ffb57d;
    border-color: rgba($minion, 0.65);
    background: rgba($minion, 0.22);
  }
  &.demon {
    color: #ff9494;
    border-color: rgba($demon, 0.72);
    background: rgba($demon, 0.24);
  }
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

.actor-seat {
  font-size: 70%;
  font-weight: 700;
  color: $gold-bright;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Status Alerts */
.alert-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: 10px;
  font-size: 68%;
  font-weight: 700;
  line-height: 1.35;

  &.compact {
    gap: 5px;
    padding: 3px 8px;
    border-radius: 7px;
    font-size: 60%;
    line-height: 1.25;
  }

  svg {
    flex-shrink: 0;
  }

  &.warning {
    border: 1px solid rgba(#f0b95c, 0.52);
    background: rgba(#7a4804, 0.36);
    color: #ffe3ab;
  }

  &.danger {
    border: 1px solid rgba(#ff6e6e, 0.58);
    background: rgba(#7c0d0d, 0.42);
    color: #ffd0d0;
  }
}

/* Role Reminder (clean frameless legibility) */
.step-reminder {
  margin: 0;
  padding: 2px 2px;
  font-size: 76%;
  line-height: 1.52;
  color: #fbf3e3;
  white-space: pre-line;
}

/* Interactive Target / Confirm Zone */
.interactive-zone {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(#6ee7b7, 0.34);
  background: rgba(#083827, 0.28);
}

.interactive-strip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(#6ee7b7, 0.45);
  background: rgba(#083827, 0.35);
  font-size: 72%;
  font-weight: 700;
  color: #a9f7d4;
}

.eviltwin-summary {
  gap: 6px;
}

.eviltwin-detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.eviltwin-detail-label {
  font-size: 62%;
  font-weight: 700;
  color: $gold-bright;
  white-space: nowrap;
}

.eviltwin-role-diff {
  font-size: 72%;
  color: #fff6df;
  text-align: right;
}

.eviltwin-actions {
  flex: 1;
  justify-content: flex-end;
}

.inline-prompt {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 72%;
  font-weight: 700;
  color: $gold-bright;
}

.target-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.target-row-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  flex: 1;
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

.target-counter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 66%;
  font-weight: 700;
  color: #a4f5d1;

  &.ready {
    color: #7ee8b2;
  }
}

.target-empty {
  font-size: 64%;
  color: $ink-muted;
}

.target-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.target-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 66%;
  font-weight: 700;
  color: #d7ffec;
  border: 1px solid rgba(#6ee7b7, 0.55);
  background: rgba(#0d5c40, 0.5);
  text-shadow: none;

  &.danger {
    color: #ffd7d7;
    border-color: rgba(#ff8080, 0.65);
    background: rgba($demon, 0.34);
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

.arbitrary-killed-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid rgba(#ff8080, 0.32);
  background: rgba(16, 8, 12, 0.58);
}

.arbitrary-killed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 60%;
  color: #ffc8c8;
}

.arbitrary-killed-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.arbitrary-killed-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(#ff8080, 0.45);
  background: rgba($demon, 0.24);
  font-size: 60%;
  color: #ffe0e0;
}

.arbitrary-killed-name {
  text-decoration: line-through;
  text-decoration-color: rgba(#ff8a8a, 0.75);
}

.arbitrary-undo-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.45);
  background: rgba(0, 0, 0, 0.48);
  color: #f6e7c8;
  font-size: 92%;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.8);
    background: rgba($gold, 0.26);
  }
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

.nomination-mode-toast {
  position: fixed;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 95;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: min(92vw, 440px);
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid rgba($gold-bright, 0.58);
  background: rgba(14, 15, 24, 0.92);
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.52),
    0 0 18px rgba($gold, 0.2);
  color: #ffecc0;
  font-size: 74%;
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  backdrop-filter: blur(8px);
}

.nomination-hint-fade-enter-active,
.nomination-hint-fade-leave-active {
  transition:
    opacity 260ms ease,
    transform 260ms ease;
}

.nomination-hint-fade-enter,
.nomination-hint-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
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

.nomination-drag-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 90;
}

.nomination-arrow-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.nomination-arrow-glow {
  fill: none;
  stroke: rgba(245, 207, 116, 0.34);
  stroke-width: 10;
  stroke-linecap: round;

  &.is-ready {
    stroke: rgba(110, 231, 183, 0.38);
  }
}

.nomination-arrow-line {
  fill: none;
  stroke: #f5cf74;
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 8 5;

  &.is-ready {
    stroke: #6ee7b7;
    stroke-dasharray: none;
  }
}

.nomination-arrow-origin {
  fill: #f5cf74;
  stroke: rgba(0, 0, 0, 0.7);
  stroke-width: 2;
}

.nomination-drag-badge {
  position: fixed;
  transform: translate(-50%, -50%);
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(245, 207, 116, 0.75);
  background: rgba(14, 15, 24, 0.92);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
  color: #fff3d1;
  font-size: 72%;
  font-weight: 700;
  white-space: nowrap;

  &.is-ready {
    border-color: rgba(110, 231, 183, 0.88);
    color: #d7ffef;
  }
}

.nomination-drag-badge-warn {
  font-size: 80%;
  font-weight: 600;
  color: #fcd34d;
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

  .role-medallion {
    width: 44px;
    height: 44px;
    flex-basis: 44px;
  }

  .hub-btn {
    min-height: 30px;
    padding: 4px 9px;
  }
}

@media (max-height: 620px) {
  .grimoire-hub {
    max-height: 68dvh;
    padding: 8px 14px 10px;
  }

  .instant-events-dock {
    padding: 7px 8px 8px;
    gap: 5px;
    border-radius: 12px;
  }

  .instant-events-dock-list {
    gap: 5px;

    .hub-top-arbitrary-btn {
      padding: 5px 8px;
      font-size: 64%;

      &.active {
        padding: 5px 8px;
      }
    }
  }

  .role-medallion {
    width: 44px;
    height: 44px;
    flex-basis: 44px;
  }

  .hub-btn {
    min-height: 28px;
    padding: 3px 8px;
  }
}

.tb-info-helper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(14, 17, 28, 0.56);
  border: 1px solid rgba(216, 178, 110, 0.28);
  font-size: 12px;
  line-height: 1.4;
}

.tb-info-headline {
  color: #f3dfba;
  font-weight: 600;
}

.tb-info-detail {
  color: rgba(235, 224, 200, 0.8);
  font-size: 11.5px;
}

.tb-info-warning {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  color: #f5b963;
  font-size: 11.5px;
}

.tb-zero-outsiders-row {
  margin-bottom: 6px;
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

.teensy-inline-box {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.teensy-sub-label {
  font-size: 11.5px;
  color: #cfbfa0;
}

.teensy-note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid rgba(216, 178, 110, 0.35);
  background: rgba(16, 18, 26, 0.72);
  color: #f3ead8;
  font-size: 12px;
  outline: none;

  &:focus {
    border-color: rgba(242, 198, 116, 0.75);
  }
}

.teensy-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 4px;
}

.teensy-chip-btn {
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(216, 178, 110, 0.35);
  background: rgba(34, 38, 52, 0.75);
  color: #e9dec8;
  font-size: 11.5px;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;

  &:hover {
    background: rgba(64, 72, 96, 0.85);
    border-color: rgba(242, 198, 116, 0.65);
  }

  &.active {
    background: rgba(166, 116, 40, 0.55);
    border-color: rgba(245, 206, 128, 0.85);
    color: #fff5df;
  }
}

.tb-confirm-check {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #f7c777;
  font-size: 12px;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .grimoire-hub,
  .grimoire-hub *,
  .instant-events-dock,
  .instant-events-dock *,
  .assistant-capsule {
    transition: none !important;
  }
}
</style>
