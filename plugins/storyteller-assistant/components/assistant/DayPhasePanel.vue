<template>
  <div class="phase-content day" :class="{ 'is-summary-back': showDaySummary }">
    <template v-if="showDaySummary">
      <header class="hub-top summary-back-top">
        <div class="hub-phase">
          <button
            type="button"
            class="phase-toggle-btn is-open"
            aria-expanded="true"
            title="返回白天操作"
            aria-label="返回白天操作"
            @click="$emit('close-day-summary')"
          >
            <span class="phase-dot" aria-hidden="true">
              <font-awesome-icon :icon="phaseIcon" />
            </span>
            <strong class="phase-label">{{ phaseTitle }} · 记录</strong>
          </button>
        </div>
      </header>

      <div class="hub-ornament top" aria-hidden="true"></div>

      <div ref="summaryScroll" class="day-summary-view day-summary-scroll">
        <!-- Dawn Announcement (hidden on peaceful Day 1) -->
        <div
          v-if="showDawnBannerInSummary"
          class="dawn-banner"
          :class="
            lastNightDeaths.length
              ? 'deaths'
              : lastNightRevivals.length
              ? 'revivals'
              : 'peaceful'
          "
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
                  <SeatText :text="item.label" />
                </span>
              </div>
            </template>
            <template v-if="lastNightRevivals.length">
              <span
                class="dawn-label revival-label"
                :class="{ 'has-deaths': lastNightDeaths.length }"
              >
                昨夜复活
              </span>
              <div class="death-chips">
                <span
                  v-for="item in lastNightRevivals"
                  :key="`revive-${item.index}`"
                  class="revival-chip"
                >
                  <SeatText :text="item.label" />
                </span>
              </div>
            </template>
            <span
              v-if="!lastNightDeaths.length && !lastNightRevivals.length"
              class="dawn-label"
            >
              {{ copyText("dayPeacefulNightBanner") }}
            </span>
          </div>
        </div>

        <!-- Today's Nominations -->
        <div v-if="dayNominationEntries.length" class="nomination-card">
          <div class="nomination-card-head">
            <span class="nomination-card-title">
              <font-awesome-icon icon="bullhorn" />
              <span>今日提名（{{ dayNominationEntries.length }}）</span>
            </span>
          </div>
          <ul
            class="nomination-list"
            :class="{ 'has-marked': hasMarkedNomination }"
          >
            <li
              v-for="(item, idx) in dayNominationEntries"
              :key="item.id"
              class="nomination-item"
              :class="{
                'is-latest': idx === dayNominationEntries.length - 1,
                'is-marked': item.isMarked,
              }"
            >
              <div class="nomination-item-row">
                <div class="nomination-item-main">
                  <span class="nomination-pair">
                    <template v-if="item.isSelf">
                      <SeatText
                        class="nomination-seat is-nominator"
                        :text="formatPlayerLabel(item.resolvedNominatorIndex)"
                      />
                      <span class="nomination-arrow-glyph">·</span>
                      <span class="nomination-seat is-nominee">自提</span>
                    </template>
                    <template v-else>
                      <SeatText
                        class="nomination-seat is-nominator"
                        :text="formatPlayerLabel(item.resolvedNominatorIndex)"
                      />
                      <span class="nomination-arrow-glyph">→</span>
                      <SeatText
                        class="nomination-seat is-nominee"
                        :text="formatPlayerLabel(item.resolvedNomineeIndex)"
                      />
                    </template>
                  </span>
                  <button
                    v-if="
                      item.id !== storyteller.activeVoteEntryId &&
                      item.voteStatus === 'locked' &&
                      item.voterIndexes.length > 0
                    "
                    type="button"
                    class="nomination-vote-toggle"
                    :class="{
                      'is-expanded': Boolean(expandedNominationIds[item.id]),
                    }"
                    :aria-expanded="
                      String(Boolean(expandedNominationIds[item.id]))
                    "
                    :title="
                      expandedNominationIds[item.id]
                        ? '收起投票名单'
                        : '展开投票名单'
                    "
                    @click="toggleNominationVoters(item.id)"
                  >
                    <span v-if="item.isExile">
                      放逐{{
                        item.voteCount >= item.threshold ? "通过" : "未通过"
                      }}
                      ·
                    </span>
                    <span>{{ item.voteCount }}票</span>
                    <svg
                      class="vote-summary-chevron"
                      viewBox="0 0 10 10"
                      aria-hidden="true"
                    >
                      <path
                        d="M2 3.25L5 6.5L8 3.25"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.4"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </button>
                  <span
                    v-else-if="item.id !== storyteller.activeVoteEntryId"
                    class="nomination-vote-meta"
                    :class="{ 'is-locked': item.voteStatus === 'locked' }"
                  >
                    <span v-if="item.isExile">
                      放逐{{
                        item.voteStatus === "locked"
                          ? item.voteCount >= item.threshold
                            ? "通过"
                            : "未通过"
                          : ""
                      }}
                      ·
                    </span>
                    <template v-if="item.voteStatus === 'locked'">
                      {{ item.voteCount }}票
                    </template>
                    <template v-else>未计票</template>
                  </span>
                </div>
                <div class="nomination-item-actions">
                  <button
                    v-if="!activeVote && !item.endsNomination"
                    type="button"
                    class="nomination-recount-btn"
                    @click="
                      $store.dispatch(
                        'storyteller/reopenNominationVote',
                        item.id,
                      )
                    "
                    :title="
                      item.voteStatus === 'locked' ? '重新计票' : '开始计票'
                    "
                    :aria-label="
                      item.voteStatus === 'locked' ? '重新计票' : '开始计票'
                    "
                  >
                    <font-awesome-icon
                      :icon="
                        item.voteStatus === 'locked' ? 'redo-alt' : 'vote-yea'
                      "
                    />
                  </button>
                  <button
                    v-if="item.nominee.role.team !== 'traveler'"
                    type="button"
                    class="nomination-mark-btn"
                    :class="{ 'is-active': item.isMarked }"
                    @click="
                      toggleMarkNomineeForExecution(item.resolvedNomineeIndex)
                    "
                    :title="
                      item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'
                    "
                    :aria-label="
                      item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'
                    "
                  >
                    <font-awesome-icon icon="skull" />
                  </button>
                  <button
                    type="button"
                    class="nomination-remove-btn"
                    @click="removeDayNomination(item.id)"
                    title="撤销此提名"
                    aria-label="撤销此提名"
                  >
                    <font-awesome-icon icon="times" />
                  </button>
                </div>
              </div>
              <div
                v-if="
                  item.id !== storyteller.activeVoteEntryId &&
                  item.voteStatus === 'locked' &&
                  item.voteCount > 0 &&
                  expandedNominationIds[item.id]
                "
                class="vote-voters-detail"
              >
                {{ item.voterIndexes.map((i) => i + 1 + "号").join("、") }}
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
                  <SeatText :text="warn" />
                </span>
                <span v-if="item.witchKilled" class="nomination-tag danger">
                  女巫诅咒死亡
                </span>
              </div>
            </li>
          </ul>
        </div>

        <!-- Today's Executions Summary -->
        <div v-if="dayExecutionEntries.length" class="execution-card">
          <div class="execution-card-head">
            <span class="execution-card-title">
              <font-awesome-icon icon="gavel" />
              <span>今日已处决</span>
            </span>
          </div>
          <div class="death-chips">
            <span
              v-for="item in dayExecutionEntries"
              :key="item.id"
              class="death-chip"
            >
              <SeatText :text="formatPlayerLabel(item.resolvedIndex)" />
            </span>
          </div>
        </div>

        <div
          v-if="
            !showDawnBannerInSummary &&
            !dayNominationEntries.length &&
            !dayExecutionEntries.length
          "
          class="day-summary-empty"
        >
          {{ copyText("daySummaryEmpty") }}
        </div>
      </div>

      <div class="hub-ornament bottom" aria-hidden="true"></div>
    </template>

    <template v-else-if="isExecutingDay">
      <div class="interactive-zone execution-select">
        <div class="inline-prompt execution-prompt">
          <span class="execution-prompt-main">
            <font-awesome-icon icon="gavel" />
            <span>{{ copyText("dayExecutionPrompt") }}</span>
          </span>
        </div>
        <div class="target-row">
          <span
            v-if="!currentSelection.playerIndexes.length && isPeacefulDayOption && confirmPeacefulDay"
            class="target-empty is-peaceful-confirm"
          >
            {{ copyText("dayExecutionPeacefulConfirm") }}
          </span>
          <span
            class="target-empty"
            v-else-if="!currentSelection.playerIndexes.length"
          >
            {{ copyText("dayExecutionSelectEmpty") }}
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              <SeatText
                :text="
                  formatPlayerLabel(idx) +
                  (players[idx] && players[idx].isDead
                    ? '（已死亡 · 补记处决）'
                    : '')
                "
              />
            </span>
          </div>
        </div>
        <div v-if="executionPreview" class="tb-info-helper">
          <div
            v-for="(note, nIdx) in executionPreview.notes"
            :key="'ex-' + nIdx"
            class="tb-info-headline"
          >
            <SeatText :text="note" />
          </div>
          <label
            v-if="executionPreview.pacifistEligible"
            class="tb-confirm-check"
          >
            <input v-model="pacifistSaves" type="checkbox" />
            <span>和平主义者发动：令该善良玩家免于处决死亡</span>
          </label>
          <div
            v-if="executionPreview.psychopathEligible"
            class="psychopath-roshambo-row"
          >
            <span class="roshambo-label">猜拳结果</span>
            <div class="roshambo-options">
              <button
                type="button"
                class="roshambo-btn"
                :class="{ active: psychopathRoshambo === 'win' }"
                @click="psychopathRoshambo = 'win'"
              >
                赢（存活）
              </button>
              <button
                type="button"
                class="roshambo-btn"
                :class="{ active: psychopathRoshambo === 'tie' }"
                @click="psychopathRoshambo = 'tie'"
              >
                平（存活）
              </button>
              <button
                type="button"
                class="roshambo-btn"
                :class="{ active: psychopathRoshambo === 'lose' }"
                @click="psychopathRoshambo = 'lose'"
              >
                输（死亡）
              </button>
            </div>
          </div>
        </div>
        <div class="hub-actions compact">
          <button
            v-if="isPeacefulDayOption && confirmPeacefulDay"
            type="button"
            class="hub-btn secondary grow"
            @click="confirmPeacefulDay = false"
          >
            <span>返回</span>
          </button>
          <button
            v-else
            type="button"
            class="hub-btn secondary grow"
            @click="cancelDayExecution"
          >
            <span>取消</span>
          </button>
          <button
            v-if="isPeacefulDayOption && confirmPeacefulDay"
            type="button"
            class="hub-btn cue grow is-peaceful-confirm"
            @click="confirmDayPeaceful"
          >
            <font-awesome-icon icon="check" />
            <span>确认平安日</span>
          </button>
          <button
            v-else-if="isPeacefulDayOption"
            type="button"
            class="hub-btn cue grow"
            @click="requestPeacefulDay"
          >
            <font-awesome-icon icon="sun" />
            <span>平安日</span>
          </button>
          <button
            v-else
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

    <template v-else-if="isExilingDay">
      <div class="interactive-zone execution-select">
        <div class="inline-prompt execution-prompt">
          <span class="execution-prompt-main">
            <font-awesome-icon icon="times-circle" />
            <span>发起流放 · 点选圆桌旅行者</span>
          </span>
          <span class="execution-prompt-meta">不占处决位</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中被流放的存活旅行者
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              <SeatText :text="formatPlayerLabel(idx)" />
            </span>
          </div>
        </div>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="cancelDayExile"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn cue grow"
            :disabled="!isActionComplete"
            @click="confirmDayExile"
          >
            <font-awesome-icon icon="check" />
            <span>确认流放</span>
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
              <SeatText :text="formatPlayerLabel(idx)" />
            </span>
          </div>
        </div>
        <div v-if="virginEvalPreview" class="tb-info-helper">
          <div class="tb-info-headline">
            <SeatText :text="virginEvalPreview.reason" />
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
        storyteller.manualStep && storyteller.manualStep.kind === 'moonchild'
      "
    >
      <div class="interactive-zone">
        <div class="inline-prompt">
          <font-awesome-icon icon="moon" />
          <span>月之子公开选择 · 点选一名存活玩家</span>
        </div>
        <div class="target-row">
          <span
            class="target-empty"
            v-if="!currentSelection.playerIndexes.length"
          >
            请点击圆桌中月之子指向的存活玩家
          </span>
          <div v-else class="target-chips">
            <span
              v-for="idx in currentSelection.playerIndexes"
              :key="idx"
              class="target-chip"
            >
              <SeatText :text="formatPlayerLabel(idx)" />
            </span>
          </div>
        </div>
        <div v-if="moonchildTargetPreview" class="tb-info-helper">
          <div class="tb-info-headline">
            <SeatText :text="moonchildTargetPreview" />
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
            @click="confirmDayMoonchild"
          >
            <font-awesome-icon icon="check" />
            <span>确认选择</span>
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
              <SeatText :text="formatPlayerLabel(idx)" />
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
      <div
        v-if="(activeVote ? !activeVote.isExile : isNominatingDay) && zealotVoteReminder"
        class="inline-prompt"
      >
        <SeatText :text="zealotVoteReminder" />
      </div>
      <div v-if="activeVote" class="nomination-card vote-card">
        <div class="vote-card-head">
          <span class="vote-card-pair">
            {{ activeVote.resolvedNominatorIndex + 1 }}号<span
              class="nomination-arrow-glyph"
              >→</span
            >{{ activeVote.resolvedNomineeIndex + 1 }}号
            <span v-if="activeVote.isExile" class="vote-exile-tag">放逐</span>
          </span>
          <button
            type="button"
            class="vote-count-ratio"
            :class="[
              activeVote.voteCount >= activeVote.threshold
                ? 'is-valid'
                : 'is-invalid',
              { 'is-count-only': activeVote.voteCountOnly },
            ]"
            :aria-pressed="String(Boolean(activeVote.voteCountOnly))"
            :title="
              activeVote.voteCountOnly
                ? '切回点圆牌记票型'
                : '仅计票数（不记录投票人）'
            "
            :aria-label="
              activeVote.voteCountOnly
                ? '切回点圆牌记票型'
                : '仅计票数（不记录投票人）'
            "
            @click="$store.dispatch('storyteller/toggleActiveVoteCountOnly')"
          >
            {{ activeVote.voteCount }} / {{ activeVote.threshold }}
          </button>
        </div>
        <div class="vote-card-body">
          <div v-if="activeVote.voteCountOnly" class="vote-count-stepper">
            <button
              type="button"
              class="vote-step-btn"
              :disabled="activeVote.voteCount <= 0"
              aria-label="减少一票"
              title="减少一票"
              @click="$store.dispatch('storyteller/adjustActiveVoteCount', -1)"
            >
              <font-awesome-icon icon="minus-circle" />
            </button>
            <span class="vote-step-value">{{ activeVote.voteCount }}</span>
            <button
              type="button"
              class="vote-step-btn"
              :disabled="activeVote.voteCount >= maxActiveVoteCount"
              aria-label="增加一票"
              title="增加一票"
              @click="$store.dispatch('storyteller/adjustActiveVoteCount', 1)"
            >
              <font-awesome-icon icon="plus-circle" />
            </button>
          </div>
          <div v-else class="vote-chips">
            <button
              v-for="i in activeVote.voterIndexes"
              :key="i"
              type="button"
              class="vote-chip"
              @click="
                $store.dispatch('storyteller/toggleVoteForActiveNomination', i)
              "
            >
              <span class="vote-chip-label">{{ i + 1 }}号</span>
              <span class="vote-chip-x" aria-hidden="true">×</span>
            </button>
            <span v-if="!activeVote.voteCount" class="vote-chips-empty"
              >点圆牌投票</span
            >
          </div>
          <button
            v-if="activeVote.voteCount > 0"
            type="button"
            class="vote-clear-btn"
            :title="activeVote.voteCountOnly ? '清零票数' : '清除已选投票人'"
            :aria-label="
              activeVote.voteCountOnly ? '清零票数' : '清除已选投票人'
            "
            @click="$store.dispatch('storyteller/clearActiveNominationVotes')"
          >
            <font-awesome-icon icon="trash-alt" />
          </button>
        </div>
        <div class="vote-card-footer">
          <button
            type="button"
            class="hub-btn secondary icon-compact vote-footer-btn day-back-btn"
            :title="undoTooltip"
            aria-label="返回"
            :disabled="!canUndo"
            @click="$emit('previous')"
          >
            <font-awesome-icon icon="undo" />
          </button>
          <button
            type="button"
            class="hub-btn cue icon-compact vote-footer-btn is-confirm"
            aria-label="完成计票"
            title="完成计票"
            @click="$store.dispatch('storyteller/confirmActiveNominationVote')"
          >
            <font-awesome-icon icon="check" />
          </button>
        </div>
      </div>

      <div v-if="potentialEnd" class="alert-pill warning">
        <font-awesome-icon icon="exclamation-triangle" />
        <SeatText :text="potentialEnd" />
      </div>

      <div v-if="allDayStatusBadges.length" class="tb-day-badges">
        <span
          v-for="badge in allDayStatusBadges"
          :key="badge.id"
          class="tb-day-badge"
          :class="`tone-${badge.tone}`"
        >
          <SeatText :text="badge.text" />
        </span>
      </div>

      <div v-if="!activeVote && availableVirgin" class="tb-day-skills">
        <button
          type="button"
          class="hub-btn secondary grow"
          @click="beginDayVirgin"
        >
          <font-awesome-icon icon="shield-alt" />
          <span>触发贞洁者</span>
        </button>
      </div>

      <!-- Today's Nominations (full list while nominating or if none marked; marked record only after ending nominations) -->
      <div
        v-if="!activeVote && mainNominationEntries.length"
        class="nomination-card"
      >
        <div class="nomination-card-head">
          <span class="nomination-card-title">
            <font-awesome-icon
              :icon="isShowingPendingExecutionOnly ? 'skull' : 'bullhorn'"
            />
            <span>{{
              isShowingPendingExecutionOnly
                ? "待处决"
                : `今日提名（${mainNominationEntries.length}）`
            }}</span>
          </span>
        </div>
        <ul
          class="nomination-list"
          :class="{ 'has-marked': hasMarkedNomination }"
        >
          <li
            v-for="(item, idx) in mainNominationEntries"
            :key="item.id"
            class="nomination-item"
            :class="{
              'is-latest': idx === mainNominationEntries.length - 1,
              'is-marked': item.isMarked,
            }"
          >
            <div class="nomination-item-row">
              <div class="nomination-item-main">
                <span class="nomination-pair">
                  <template v-if="item.isSelf">
                    <SeatText
                      class="nomination-seat is-nominator"
                      :text="formatPlayerLabel(item.resolvedNominatorIndex)"
                    />
                    <span class="nomination-arrow-glyph">·</span>
                    <span class="nomination-seat is-nominee">自提</span>
                  </template>
                  <template v-else>
                    <SeatText
                      class="nomination-seat is-nominator"
                      :text="formatPlayerLabel(item.resolvedNominatorIndex)"
                    />
                    <span class="nomination-arrow-glyph">→</span>
                    <SeatText
                      class="nomination-seat is-nominee"
                      :text="formatPlayerLabel(item.resolvedNomineeIndex)"
                    />
                  </template>
                </span>
                <button
                  v-if="
                    item.id !== storyteller.activeVoteEntryId &&
                    item.voteStatus === 'locked' &&
                    item.voterIndexes.length > 0
                  "
                  type="button"
                  class="nomination-vote-toggle"
                  :class="{
                    'is-expanded': Boolean(expandedNominationIds[item.id]),
                  }"
                  :aria-expanded="
                    String(Boolean(expandedNominationIds[item.id]))
                  "
                  :title="
                    expandedNominationIds[item.id]
                      ? '收起投票名单'
                      : '展开投票名单'
                  "
                  @click="toggleNominationVoters(item.id)"
                >
                  <span v-if="item.isExile">
                    放逐{{
                      item.voteCount >= item.threshold ? "通过" : "未通过"
                    }}
                    ·
                  </span>
                  <span>{{ item.voteCount }}票</span>
                  <svg
                    class="vote-summary-chevron"
                    viewBox="0 0 10 10"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 3.25L5 6.5L8 3.25"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.4"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </button>
                <span
                  v-else-if="item.id !== storyteller.activeVoteEntryId"
                  class="nomination-vote-meta"
                  :class="{ 'is-locked': item.voteStatus === 'locked' }"
                >
                  <span v-if="item.isExile">
                    放逐{{
                      item.voteStatus === "locked"
                        ? item.voteCount >= item.threshold
                          ? "通过"
                          : "未通过"
                        : ""
                    }}
                    ·
                  </span>
                  <template v-if="item.voteStatus === 'locked'">
                    {{ item.voteCount }}票
                  </template>
                  <template v-else>未计票</template>
                </span>
              </div>
              <div class="nomination-item-actions">
                <button
                  v-if="!activeVote && !item.endsNomination"
                  type="button"
                  class="nomination-recount-btn"
                  @click="
                    $store.dispatch('storyteller/reopenNominationVote', item.id)
                  "
                  :title="
                    item.voteStatus === 'locked' ? '重新计票' : '开始计票'
                  "
                  :aria-label="
                    item.voteStatus === 'locked' ? '重新计票' : '开始计票'
                  "
                >
                  <font-awesome-icon
                    :icon="
                      item.voteStatus === 'locked' ? 'redo-alt' : 'vote-yea'
                    "
                  />
                </button>
                <button
                  v-if="item.nominee.role.team !== 'traveler'"
                  type="button"
                  class="nomination-mark-btn"
                  :class="{ 'is-active': item.isMarked }"
                  @click="
                    toggleMarkNomineeForExecution(item.resolvedNomineeIndex)
                  "
                  :title="
                    item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'
                  "
                  :aria-label="
                    item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'
                  "
                >
                  <font-awesome-icon icon="skull" />
                </button>
                <button
                  type="button"
                  class="nomination-remove-btn"
                  @click="removeDayNomination(item.id)"
                  title="撤销此提名"
                  aria-label="撤销此提名"
                >
                  <font-awesome-icon icon="times" />
                </button>
              </div>
            </div>
            <div
              v-if="
                item.id !== storyteller.activeVoteEntryId &&
                item.voteStatus === 'locked' &&
                item.voteCount > 0 &&
                expandedNominationIds[item.id]
              "
              class="vote-voters-detail"
            >
              {{ item.voterIndexes.map((i) => i + 1 + "号").join("、") }}
            </div>
            <div
              v-if="(item.warnings && item.warnings.length) || item.witchKilled"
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
          </li>
        </ul>
      </div>

      <!-- Today's Execution Zone -->
      <div v-if="dayExecutionEntries.length" class="execution-card">
        <div class="execution-card-head">
          <span class="execution-card-title">
            <font-awesome-icon icon="gavel" />
            <span>今日已处决</span>
          </span>
          <div
            v-if="canExecuteAgain || (hasAliveTraveler && !activeVote)"
            class="execution-card-tools"
          >
            <button
              v-if="hasAliveTraveler && !activeVote"
              type="button"
              class="mini-action"
              @click="beginDayExile"
              title="发起旅行者流放"
            >
              <font-awesome-icon icon="times-circle" />
              <span>发起流放</span>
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
            <SeatText :text="formatPlayerLabel(item.resolvedIndex)" />
          </span>
        </div>
      </div>

      <div v-else-if="!activeVote" class="execution-action-wrap">
        <div class="execution-pill-row">
          <button
            type="button"
            class="execution-pill nomination-pill"
            :class="{ 'is-active': isNominatingDay }"
            @click="toggleNominationMode"
          >
            <span>{{ isNominatingDay ? "结束提名" : "开始提名" }}</span>
          </button>
          <button
            type="button"
            class="execution-pill"
            @click="beginDayExecution"
          >
            <span>执行处决</span>
          </button>
          <button
            v-if="hasAliveTraveler"
            type="button"
            class="execution-pill exile-pill"
            @click="beginDayExile"
          >
            <span>发起流放</span>
          </button>
          <button
            v-if="isAtheistEdition && isNominatingDay"
            type="button"
            class="execution-pill storyteller-exec-pill"
            @click="confirmStorytellerExecution = true"
          >
            <span>提名说书人</span>
          </button>
        </div>
      </div>

      <div
        v-if="confirmStorytellerExecution"
        class="peaceful-confirm"
        role="alert"
      >
        <div class="peaceful-confirm-head">
          <font-awesome-icon icon="gavel" />
          <span>确认处决说书人</span>
        </div>
        <p class="peaceful-confirm-desc">
          无神论者在场则善良阵营获胜；无神论者不在场则邪恶阵营获胜。
        </p>
        <div class="hub-actions compact">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="confirmStorytellerExecution = false"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn cue grow"
            @click="executeStoryteller"
          >
            <font-awesome-icon icon="check" />
            <span>确认处决</span>
          </button>
        </div>
      </div>

      <!-- Inline Peaceful Night Guard (Vortox / Unresolved Mark) -->
      <div v-if="confirmPeacefulNight" class="peaceful-confirm" role="alert">
        <div class="peaceful-confirm-head">
          <font-awesome-icon icon="cloud-moon" />
          <SeatText :text="peacefulNightConfirmTitle" />
        </div>
        <SeatText
          tag="p"
          class="peaceful-confirm-desc"
          :text="peacefulNightConfirmDesc"
        />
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

      <!-- Day Actions -->
      <div
        v-if="!confirmPeacefulNight && !activeVote"
        class="hub-actions day-actions-bar"
      >
        <button
          type="button"
          class="hub-btn secondary icon-compact day-back-btn"
          :title="undoTooltip"
          aria-label="撤销上一步"
          :disabled="!canUndo"
          @click="$emit('previous')"
        >
          <font-awesome-icon icon="undo" />
        </button>
        <button
          type="button"
          class="hub-btn night-btn"
          @click="requestBeginNight"
        >
          <font-awesome-icon icon="cloud-moon" />
          <span>入夜</span>
        </button>
        <button
          type="button"
          class="hub-btn secondary icon-compact day-end-btn"
          title="结束对局"
          aria-label="结束对局"
          @click="openFinishModal"
        >
          <font-awesome-icon icon="glass-cheers" />
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { hasPsychopathAbility } from "../../engine/roles/psychopath";
import { resolveUiCopy } from "../../copy/storage";
import { canVote } from "../../engine/rules/voting";
import { mapGetters, mapState } from "vuex";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerPoisonSources,
  getPlayerRealTeam,
  isPlayerAbilityActive,
  isPlayerPoisoned,
  isRoleAbilityActive,
  isZombuulFakeDead,
} from "../../engine/rules";
import {
  checkMayorPeacefulDayWin,
  evaluateVirginNomination,
  findAvailableVirginSeat,
  isAbilitySpentForSeat,
} from "../../engine/roles/tbDay";
import {
  evaluateExecutionSurvival,
  evaluateMastermindDayExecution,
  getTeaLadyProtectedTargets,
  shouldActivateMastermind,
} from "../../engine/roles/bmrProtection";
import {
  findPendingMoonchildSeat,
  hasOutsiderDiedToday,
} from "../../engine/roles/bmrOutsidersMinions";
import { hasSomeoneDiedToday } from "../../engine/roles/bmrDemons";
import { hasGoblinClaimed } from "../../engine/roles/goblin";
import {
  hasCannibalAbility,
  resolveCannibalDerivedRole,
} from "../../engine/roles/cannibal";
import SeatText from "../SeatText";

export default {
  components: { SeatText },
  name: "DayPhasePanel",
  props: {
    undoTooltip: {
      type: String,
      default: "撤销上一步",
    },
    showDaySummary: {
      type: Boolean,
      default: false,
    },
    phaseTitle: {
      type: String,
      default: "白天",
    },
    phaseIcon: {
      type: String,
      default: "sun",
    },
    visible: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      confirmPeacefulNight: false,
      confirmPeacefulDay: false,
      virginRegisterSpy: false,
      pacifistSaves: false,
      psychopathRoshambo: "lose",
      confirmStorytellerExecution: false,
      expandedNominationIds: {},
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
      "zealotVoteReminder",
      "activeVote",
      "canExecuteAgain",
      "isExecutingDay",
      "isExilingDay",
      "hasAliveTraveler",
      "isAtheistEdition",
      "isNominatingDay",
      "markedExecutionCandidate",
      "canUndo",
      "leviathanStatus",
      "isMastermindDay",
    ]),
    maxActiveVoteCount() {
      return (this.players || []).filter(canVote).length;
    },
    isPeacefulDayOption() {
      return Boolean(
        this.isExecutingDay &&
          !this.currentSelection.playerIndexes.length &&
          !this.dayExecutionEntries.length,
      );
    },
    markedNominationEntries() {
      return this.dayNominationEntries.filter((item) => item.isMarked);
    },
    hasMarkedNomination() {
      return this.markedNominationEntries.length > 0;
    },
    isShowingPendingExecutionOnly() {
      return (
        !this.isNominatingDay &&
        !this.dayExecutionEntries.length &&
        this.hasMarkedNomination
      );
    },
    mainNominationEntries() {
      if (!this.dayNominationEntries.length) return [];
      if (this.isNominatingDay) return this.dayNominationEntries;
      if (this.dayExecutionEntries.length) return [];
      return this.hasMarkedNomination
        ? this.markedNominationEntries
        : this.dayNominationEntries;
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
    lastNightRevivals() {
      const indexes = this.storyteller.lastNightRevivalIndexes || [];
      return indexes
        .filter((idx) => this.players[idx])
        .map((index) => ({
          index,
          label: this.formatPlayerLabel(index),
        }));
    },
    showDawnBannerInSummary() {
      if (this.lastNightDeaths.length || this.lastNightRevivals.length) {
        return true;
      }
      return (this.storyteller.day || 0) > 1;
    },
    availableVirgin() {
      if (this.storyteller.phase !== "day") return null;
      return findAvailableVirginSeat(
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
    allDayStatusBadges() {
      const badges = [];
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
      this.players
        .filter((p) => hasCannibalAbility(p) && !p.isDead)
        .forEach((cannibal, idx) => {
          const isDirect = cannibal.role?.id === "cannibal";
          const label = isDirect
            ? "食人族"
            : `${cannibal.role?.name || "哲学家"}（食人族）`;
          if (isPlayerPoisoned(cannibal, this.roles)) {
            const sources = getPlayerPoisonSources(cannibal, this.roles);
            const reasons = [];
            if (sources.includes("cannibal")) {
              reasons.push("上次处决了邪恶玩家");
            }
            const externalNames = sources
              .filter((roleId) => roleId !== "cannibal")
              .map((roleId) => this.roles?.get?.(roleId)?.name || roleId)
              .filter(Boolean);
            if (externalNames.length) {
              reasons.push(`受${externalNames.join("、")}影响`);
            }
            const reasonText = reasons.length ? `（${reasons.join("、")}）` : "";
            badges.push({
              id: `cannibal-poisoned-${idx}`,
              tone: "warning",
              text: `${label}当前中毒${reasonText}`,
            });
            return;
          }
          if (!isPlayerAbilityActive(cannibal, this.roles)) return;
          const activeAbility = isDirect
            ? cannibal.gainedRole?.name
              ? cannibal.gainedRole
              : resolveCannibalDerivedRole({
                  player: cannibal,
                  players: this.players,
                  roles: this.roles,
                })
            : resolveCannibalDerivedRole({
                player: cannibal,
                players: this.players,
                roles: this.roles,
              });
          if (activeAbility?.name) {
            badges.push({
              id: `cannibal-gained-${idx}`,
              tone: "info",
              text: `${label}当前能力：${activeAbility.name}`,
            });
          }
        });
      if (this.aliveGoblin?.claimed) {
        badges.push({
          id: "goblin-claimed",
          tone: "danger",
          text: "哥布林已公开宣称！今日处决将直接判邪恶胜",
        });
      }
      // BMR daytime badges
      if (this.isMastermindDay) {
        badges.push({
          id: "bmr-mastermind-day",
          tone: "danger",
          text: "主谋日：处决玩家将导致其阵营直接落败",
        });
      }
      const minstrelDrunkActive = this.players.some((p) =>
        (p.reminders || []).some((r) => r.role === "minstrel"),
      );
      if (minstrelDrunkActive) {
        badges.push({
          id: "bmr-minstrel",
          tone: "warning",
          text: "吟游诗人：全员醉酒至今日黄昏",
        });
      }
      const fakeDeadZombuulIdx = this.players.findIndex((p) =>
        isZombuulFakeDead(p, this.roles),
      );
      if (fakeDeadZombuulIdx >= 0) {
        badges.push({
          id: "bmr-zombuul-fake",
          tone: "danger",
          text: `僵怖假死存活：${this.formatPlayerLabel(fakeDeadZombuulIdx)}`,
        });
      }
      const teaProtected = getTeaLadyProtectedTargets(this.players, this.roles);
      if (teaProtected.length) {
        const names = teaProtected
          .map((t) => this.formatPlayerLabel(t.playerIndex))
          .join("、");
        badges.push({
          id: "bmr-tealady",
          tone: "good",
          text: `茶艺师保护：${names}`,
        });
      }
      if (
        this.players.some((p) => p.role?.id === "godfather" && !p.isDead) &&
        hasOutsiderDiedToday(this.players, this.roles)
      ) {
        badges.push({
          id: "bmr-godfather",
          tone: "warning",
          text: "教父：今日有外来者死亡，今晚可击杀",
        });
      }
      if (
        this.players.some((p) => p.role?.id === "zombuul") &&
        hasSomeoneDiedToday(this.players, this.roles)
      ) {
        badges.push({
          id: "bmr-zombuul-died-today",
          tone: "info",
          text: "僵怖：今日已有死亡，今晚不唤醒",
        });
      }
      return badges;
    },
    deadMoonchild() {
      if (this.storyteller.phase !== "day") return null;
      return findPendingMoonchildSeat(
        this.players,
        this.storyteller.roleStates,
      );
    },
    aliveGossip() {
      if (this.storyteller.phase !== "day") return null;
      const index = this.players.findIndex(
        (p) => p.role?.id === "gossip" && !p.isDead,
      );
      return index >= 0 ? { index, player: this.players[index] } : null;
    },
    moonchildTargetPreview() {
      if (this.storyteller.manualStep?.kind !== "moonchild") return "";
      const targetIdx = this.currentSelection.playerIndexes?.[0];
      if (targetIdx === undefined || !this.players[targetIdx]) return "";
      const isGood = getPlayerAlignment(this.players[targetIdx]) === "good";
      return isGood
        ? `${this.formatPlayerLabel(targetIdx)} 为善良阵营，今晚将死亡`
        : `${this.formatPlayerLabel(targetIdx)} 为邪恶阵营，今晚无人死亡`;
    },
    executionPreview() {
      if (!this.isExecutingDay) return null;
      const targetIdx = this.currentSelection.playerIndexes?.[0];
      if (targetIdx === undefined || !this.players[targetIdx]) return null;
      const target = this.players[targetIdx];
      const survival = evaluateExecutionSurvival({
        target,
        targetIndex: targetIdx,
        players: this.players,
        roles: this.roles,
        roleStates: this.storyteller.roleStates,
        pacifistSaves: this.pacifistSaves,
      });
      const notes = survival.pacifistEligible
        ? survival.reasons.filter(
            (reason) => reason !== "和平主义者能力生效，善良玩家免于处决死亡",
          )
        : [...survival.reasons];

      const mastermindDayRes = evaluateMastermindDayExecution({
        players: this.players,
        roles: this.roles,
        executee: target,
        executeeIndex: targetIdx,
        mastermindState: this.storyteller.mastermindState,
        currentDay: this.storyteller.day,
      });
      if (mastermindDayRes) {
        notes.push(mastermindDayRes.reason);
      } else if (
        !survival.survives &&
        !survival.triggersZombuulFakeDeath &&
        (!target.isDead || survival.killsFakeDeadZombuul) &&
        shouldActivateMastermind({
          players: this.players.map((p, idx) =>
            idx === targetIdx ? { ...p, isDead: true, reminders: [] } : p,
          ),
          roles: this.roles,
          executedPlayer: target,
          trulyDiedFromExecution: true,
          mastermindAlreadyActive: Boolean(
            this.storyteller.mastermindState?.active,
          ),
        })
      ) {
        notes.push(this.copyText("dayExecutionMastermindNote"));
      }

      if (
        !survival.survives &&
        !target.isDead &&
        getPlayerRealTeam(target, this.roles) === "minion" &&
        isRoleAbilityActive(this.players, "minstrel", this.roles)
      ) {
        notes.push(this.copyText("dayExecutionMinstrelNote"));
      }

      const psychopathEligible = Boolean(
        hasPsychopathAbility(target) &&
          !target.isDead &&
          isPlayerAbilityActive(target, this.roles),
      );
      if (psychopathEligible) {
        notes.push(this.copyText("dayExecutionPsychopathNote"));
      }

      if (!notes.length && !survival.pacifistEligible && !psychopathEligible)
        return null;
      return {
        notes,
        pacifistEligible: survival.pacifistEligible,
        psychopathEligible,
      };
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
          this.isMastermindDay ||
          Boolean(this.markedExecutionCandidate))
      );
    },
    peacefulNightConfirmTitle() {
      if (this.isMastermindDay) {
        return "主谋日今日尚未处决";
      }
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
      if (this.isMastermindDay) {
        return "当前为主谋额外白天，确认按平安日入夜将结束主谋日并直接判定善良阵营获胜！";
      }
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
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    resetTransientState() {
      this.confirmPeacefulNight = false;
      this.confirmPeacefulDay = false;
    },
    resetLocalUiState() {
      this.confirmPeacefulNight = false;
      this.confirmPeacefulDay = false;
      this.virginRegisterSpy = false;
      this.pacifistSaves = false;
      this.expandedNominationIds = {};
    },
    beginDayExecution() {
      this.confirmPeacefulNight = false;
      this.confirmPeacefulDay = false;
      this.pacifistSaves = false;
      this.$store.dispatch("storyteller/beginDayExecution");
    },
    beginDayExile() {
      this.confirmPeacefulNight = false;
      this.$store.dispatch("storyteller/beginDayExile");
    },
    cancelDayExile() {
      this.$store.dispatch("storyteller/cancelDayExile");
    },
    confirmDayExile() {
      if (!this.isExilingDay || !this.isActionComplete) return;
      this.$store.dispatch("storyteller/confirmDayExile");
    },
    toggleNominationMode() {
      this.confirmPeacefulNight = false;
      this.$store.dispatch("storyteller/toggleNominationMode");
    },
    toggleMarkNomineeForExecution(playerIndex) {
      this.$store.dispatch(
        "storyteller/toggleMarkNomineeForExecution",
        playerIndex,
      );
    },
    removeDayNomination(entryId) {
      this.$delete(this.expandedNominationIds, entryId);
      this.$store.dispatch("storyteller/removeDayNomination", entryId);
    },
    toggleNominationVoters(entryId) {
      if (!entryId) return;
      this.$set(
        this.expandedNominationIds,
        entryId,
        !this.expandedNominationIds[entryId],
      );
    },
    beginDayVirgin() {
      if (!this.availableVirgin) return;
      this.confirmPeacefulNight = false;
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
    cancelDayExecution() {
      this.confirmPeacefulDay = false;
      this.pacifistSaves = false;
      this.$store.dispatch("storyteller/cancelDayExecution");
    },
    requestPeacefulDay() {
      if (!this.isPeacefulDayOption) return;
      this.confirmPeacefulDay = true;
    },
    async confirmDayPeaceful() {
      if (!this.isPeacefulDayOption) return;
      this.confirmPeacefulDay = false;
      const confirmed = await this.$store.dispatch(
        "storyteller/confirmPeacefulDay",
      );
      if (confirmed) {
        this.$emit("peaceful-day");
      }
    },
    confirmDayExecution() {
      if (!this.isExecutingDay || !this.isActionComplete) return;
      this.confirmPeacefulDay = false;
      this.$store.dispatch("storyteller/confirmDayExecution", {
        pacifistSaves: this.pacifistSaves,
        psychopathRoshambo: this.psychopathRoshambo,
      });
      this.pacifistSaves = false;
      this.psychopathRoshambo = "lose";
    },
    executeStoryteller() {
      this.confirmStorytellerExecution = false;
      this.$store.dispatch("storyteller/executeStoryteller");
    },
    toggleGossipStatement() {
      this.$store.dispatch("storyteller/toggleGossipStatement");
    },
    beginDayMoonchild() {
      if (!this.deadMoonchild) return;
      this.confirmPeacefulNight = false;
      this.$store.dispatch(
        "storyteller/beginDayMoonchild",
        this.deadMoonchild.index,
      );
    },
    confirmDayMoonchild() {
      if (!this.isActionComplete) return;
      this.$store.dispatch("storyteller/confirmDayMoonchild");
    },
    openFinishModal() {
      this.confirmPeacefulNight = false;
      this.$emit("open-finish");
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
      const payload = {
        isNight: true,
        deadPlayerIndexes: this.players
          .map((player, index) => (player.isDead ? index : -1))
          .filter((index) => index >= 0),
      };
      if (this.$listeners && this.$listeners["begin-night"]) {
        this.$emit("begin-night", payload);
        return;
      }
      this.$store.dispatch("setNight", payload);
    },
  },
  watch: {
    edition() {
      this.resetLocalUiState();
    },
    "storyteller.day"() {
      this.confirmPeacefulNight = false;
      this.confirmPeacefulDay = false;
    },
    "currentSelection.playerIndexes.length"(count) {
      if (count > 0) {
        this.confirmPeacefulDay = false;
      }
    },
    isExecutingDay(active) {
      if (!active) {
        this.confirmPeacefulDay = false;
      }
    },
    "dayExecutionEntries.length"(count) {
      if (count > 0) {
        this.confirmPeacefulNight = false;
        this.confirmPeacefulDay = false;
      }
    },
    visible(isVisible) {
      if (isVisible && this.showDaySummary) {
        this.$nextTick(() => {
          if (this.$refs.summaryScroll) {
            this.$refs.summaryScroll.scrollTop = 0;
          }
        });
      }
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.phase-content.day.is-summary-back {
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  gap: 0;
}

.summary-back-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;

  .hub-phase {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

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
}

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

.day-summary-view {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.day-summary-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
  @include assistant-thin-scrollbar;
}

.day-summary-empty {
  text-align: center;
  padding: 12px 8px;
  font-size: 74%;
  color: $ink-muted;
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

.tb-confirm-check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  margin: 0 -2px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: rgba(255, 244, 218, 0.03);
  color: #f3dfba;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  user-select: none;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: rgba($gold, 0.1);
    border-color: rgba($gold, 0.28);
    color: $gold-bright;
  }

  &:has(input:checked) {
    background: rgba($gold, 0.14);
    border-color: rgba($gold, 0.44);
    color: $gold-bright;
  }

  input[type="checkbox"] {
    appearance: none;
    -webkit-appearance: none;
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
    min-height: 0;
    margin: 0;
    padding: 0;
    border-radius: 4px;
    border: 1.5px solid rgba($gold, 0.62);
    background: rgba(10, 8, 15, 0.86);
    display: inline-grid;
    place-content: center;
    cursor: pointer;
    transition:
      background 0.16s ease,
      border-color 0.16s ease,
      box-shadow 0.16s ease;

    &::after {
      content: "";
      width: 9px;
      height: 5px;
      border-left: 2px solid #1a1206;
      border-bottom: 2px solid #1a1206;
      transform: rotate(-45deg) translate(0.5px, -0.5px) scale(0);
      transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
    }

    &:hover {
      border-color: $gold-bright;
      box-shadow: 0 0 0 2px rgba($gold, 0.16);
    }

    &:checked {
      border-color: $gold-bright;
      background: linear-gradient(180deg, #f7d98c, $gold);
      box-shadow: 0 0 8px rgba($gold, 0.36);

      &::after {
        transform: rotate(-45deg) translate(0.5px, -0.5px) scale(1);
      }
    }

    &:focus-visible {
      outline: none;
      box-shadow: 0 0 0 2px rgba($gold-bright, 0.45);
    }
  }

  span {
    flex: 1;
    min-width: 0;
  }
}

/* =========================================================
   DAY: Dawn Banner + Execution Zone + Peaceful Night Guard
   ========================================================= */
.dawn-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 2px;
  font-size: 72%;

  > svg {
    flex-shrink: 0;
    font-size: 95%;
    opacity: 0.85;
  }

  &.peaceful,
  &.revivals {
    color: $gold-bright;
  }

  &.deaths {
    color: rgba(#f2ede6, 0.92);
  }

  .death-chips {
    gap: 0;
  }

  .death-chip,
  .revival-chip {
    padding: 0;
    border-radius: 0;
    border: none;
    background: none;
    font-size: 100%;
    font-weight: 600;
    text-shadow: none;

    &:not(:last-child)::after {
      content: "、";
      opacity: 0.6;
    }
  }

  .death-chip {
    color: rgba(#f2ede6, 0.95);
  }

  .revival-chip {
    color: $gold-bright;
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

.revival-label.has-deaths {
  margin-left: 6px;
}

.revival-chip {
  padding: 1px 8px;
  border-radius: 99px;
  font-size: 88%;
  font-weight: 700;
  background: rgba($gold, 0.24);
  border: 1px solid rgba($gold-bright, 0.65);
  color: $gold-bright;
  text-shadow: none;
}

.execution-select {
  .target-row {
    justify-content: center;
  }

  .target-empty {
    text-align: center;

    &.is-peaceful-confirm {
      color: $gold-bright;
      font-weight: 700;
    }
  }

  .hub-btn.is-peaceful-confirm {
    border-color: rgba($gold-bright, 0.92);
    box-shadow:
      inset 0 1px 0 rgba(255, 245, 220, 0.28),
      0 0 14px rgba($gold, 0.34);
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

/* 鎏金横幅：淡金光晕 + 菱形分隔，无边框 */
.execution-pill-row {
  position: relative;
  width: fit-content;
  min-width: 240px;
  max-width: 100%;
  display: flex;
  align-items: stretch;
  background: radial-gradient(
    ellipse at center,
    rgba($gold, 0.1) 0%,
    rgba($gold, 0.03) 55%,
    transparent 80%
  );
}

.execution-pill {
  position: relative;
  flex: 1 0 auto;
  min-height: 36px;
  padding: 6px 14px;
  border: none;
  border-radius: 0;
  background: transparent;
  color: rgba($ink, 0.86);
  font-size: 56%;
  font-weight: 700;
  letter-spacing: 0.1em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
  transition:
    color 160ms ease,
    background 160ms ease,
    text-shadow 160ms ease;

  > svg {
    font-size: 90%;
    color: rgba($gold-bright, 0.72);
    transition: color 160ms ease;
  }

  /* 菱形分隔符 */
  & + &::before {
    content: "";
    position: absolute;
    left: -2.5px;
    top: 50%;
    width: 5px;
    height: 5px;
    transform: translateY(-50%) rotate(45deg);
    background: rgba($gold-bright, 0.7);
    box-shadow: 0 0 6px rgba($gold, 0.6);
    pointer-events: none;
  }

  /* 底部金色指示线 */
  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 0;
    width: 0;
    height: 2px;
    transform: translateX(-50%);
    background: linear-gradient(
      90deg,
      transparent,
      $gold-bright,
      transparent
    );
    transition: width 200ms ease;
    pointer-events: none;
  }

  &:hover {
    color: #fff8e7;
    background: radial-gradient(
      ellipse at 50% 100%,
      rgba($gold, 0.2),
      transparent 70%
    );
    text-shadow:
      0 1px 2px rgba(0, 0, 0, 0.85),
      0 0 8px rgba($gold, 0.45);

    > svg {
      color: $gold-bright;
    }

    &::after {
      width: 60%;
    }
  }

  &:active {
    filter: brightness(0.9);
  }

  &.nomination-pill.is-active {
    color: #fff3cf;
    background: radial-gradient(
      ellipse at 50% 100%,
      rgba($gold, 0.3),
      transparent 72%
    );
    text-shadow:
      0 1px 2px rgba(0, 0, 0, 0.85),
      0 0 10px rgba($gold, 0.6);

    > svg {
      color: #fff3cf;
    }

    &::after {
      width: 80%;
    }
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

.vote-card {
  gap: 0;
  padding: 0;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.34);
  background: linear-gradient(
    180deg,
    rgba(20, 18, 28, 0.86),
    rgba(11, 11, 18, 0.92)
  );
  box-shadow:
    inset 0 1px 0 rgba($gold-bright, 0.14),
    0 8px 22px rgba(0, 0, 0, 0.48);
  backdrop-filter: blur(8px);
  overflow: hidden;
}

.vote-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 13px 7px;
  border-bottom: 1px solid rgba($gold, 0.14);
}

.vote-card-pair {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 72%;
  font-weight: 700;
  color: $ink;
  line-height: 1.2;
}

.vote-exile-tag {
  margin-left: 5px;
  color: $gold-bright;
  font-size: 80%;
  font-weight: 600;
}

.vote-card-body {
  position: relative;
}

.vote-clear-btn {
  position: absolute;
  right: 9px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: rgba(246, 239, 224, 0.5);
  font-size: 66%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 140ms ease,
    background-color 140ms ease;

  &:hover {
    color: $gold-bright;
    background: rgba($gold, 0.16);
  }
}

.vote-count-ratio {
  margin: 0 -6px 0 0;
  padding: 2px 6px;
  border: none;
  border-radius: 4px;
  background: transparent;
  font-family: inherit;
  font-size: 74%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
  line-height: 1.2;
  cursor: pointer;
  transition:
    color 180ms ease,
    background-color 140ms ease,
    box-shadow 140ms ease;

  &.is-invalid {
    color: #9e988d;
  }

  &.is-valid {
    color: #6ee7b7;
  }

  &:hover {
    background: rgba($gold, 0.14);

    &.is-invalid {
      color: $gold-bright;
    }
  }

  &.is-count-only {
    background: rgba($gold, 0.16);
    box-shadow: inset 0 0 0 1px rgba($gold, 0.42);
  }

  &:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 1px rgba($gold-bright, 0.65);
  }
}

.vote-count-stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 36px;
  padding: 8px 34px;
}

.vote-step-btn {
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: rgba($gold-bright, 0.82);
  font-size: 86%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 140ms ease,
    transform 110ms ease;

  &:hover:not(:disabled) {
    color: #fff8e7;
    transform: scale(1.08);
  }

  &:active:not(:disabled) {
    transform: scale(0.95);
  }

  &:disabled {
    opacity: 0.28;
    cursor: not-allowed;
  }
}

.vote-step-value {
  min-width: 26px;
  text-align: center;
  font-size: 92%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: $ink;
}

.vote-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 2px 6px;
  min-height: 36px;
  padding: 8px 34px;
}

.vote-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  height: 22px;
  padding: 0 7px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: rgba(246, 239, 224, 0.68);
  font-size: 56%;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 140ms ease,
    color 140ms ease;

  .vote-chip-label {
    transition: transform 140ms ease;
  }

  .vote-chip-x {
    position: absolute;
    right: 3px;
    opacity: 0;
    font-size: 112%;
    line-height: 1;
    color: rgba($gold-bright, 0.85);
    pointer-events: none;
    transition: opacity 140ms ease;
  }

  &:hover {
    background: rgba($gold, 0.14);
    color: #fff8e7;

    .vote-chip-label {
      transform: translateX(-4px);
    }

    .vote-chip-x {
      opacity: 1;
    }
  }
}

.vote-chips-empty {
  font-size: 60%;
  color: rgba(246, 239, 224, 0.45);
  letter-spacing: 0.04em;
}

.vote-card-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px 12px 10px;
  border-top: 1px solid rgba($gold, 0.14);
}

.vote-footer-btn {
  min-height: 34px;
  height: 34px;
  min-width: 34px;
  width: 34px;
  padding: 0;
  font-size: 64%;

  &.is-confirm {
    width: auto;
    min-width: 54px;
    padding: 0 14px;
  }
}
.nomination-vote-toggle,
.nomination-vote-meta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 4px;
  font-size: 86%;
  line-height: 1.35;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.nomination-vote-toggle {
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #e4c890;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;

  &:hover {
    background: rgba($gold, 0.14);
    color: #fff2cf;
  }

  &.is-expanded .vote-summary-chevron {
    transform: rotate(180deg);
  }
}

.nomination-vote-meta {
  color: rgba(228, 200, 144, 0.72);
  font-weight: 500;

  &.is-locked {
    color: #e4c890;
    font-weight: 600;
  }
}

.vote-summary-chevron {
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  color: rgba($gold-bright, 0.85);
  transition: transform 160ms ease;
}

.vote-voters-detail {
  padding-top: 4px;
  border-top: 1px solid rgba($gold, 0.14);
  color: rgba(246, 239, 224, 0.84);
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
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
}

.nomination-item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.04);
  transition:
    opacity 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;

  &.is-latest {
    background: rgba($gold, 0.08);
  }

  &.is-marked {
    z-index: 2;
    border-color: rgba(#ff8484, 0.42);
    background: rgba(#5a0f14, 0.32);
    box-shadow: 0 0 10px rgba(#8b1d24, 0.25);
  }
}

.nomination-list.has-marked .nomination-item:not(.is-marked) {
  opacity: 0.45;
  background: rgba(255, 255, 255, 0.03);

  &:hover {
    opacity: 0.85;
  }
}

.nomination-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.nomination-item-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  flex: 1;
  font-size: 68%;
  font-weight: 600;
  color: $ink;
  line-height: 1.3;
}

.nomination-pair {
  display: grid;
  grid-template-columns: 2.8em 14px 2.8em;
  align-items: center;
  column-gap: 4px;
  font-variant-numeric: tabular-nums;
}

.nomination-seat {
  white-space: nowrap;

  &.is-nominator {
    justify-self: end;
    text-align: right;
  }

  &.is-nominee {
    justify-self: start;
    text-align: left;
  }
}

.nomination-arrow-glyph {
  color: #f5cf74;
  text-align: center;
  margin: 0 3px;
}

.nomination-pair .nomination-arrow-glyph {
  justify-self: center;
  margin: 0;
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
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.mini-action.is-active {
  border-color: rgba($gold-bright, 0.75);
  background: rgba($gold, 0.22);
  color: #fff4d2;
}

.nomination-recount-btn,
.nomination-mark-btn,
.nomination-remove-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  color: rgba($ink-muted, 0.78);
  font-size: 64%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    color: $gold-bright;
    background: rgba(255, 255, 255, 0.08);
  }
}

.nomination-mark-btn {
  position: relative;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.18s ease;

  svg {
    transition:
      transform 0.2s cubic-bezier(0.22, 1.35, 0.36, 1),
      filter 0.2s ease;
  }
}

.nomination-mark-btn.is-active {
  z-index: 3;
  border-color: rgba(#fca5a5, 0.65);
  background: radial-gradient(
    circle at 35% 30%,
    rgba(185, 38, 48, 0.92),
    rgba(110, 16, 24, 0.95)
  );
  color: #fff1f2;
  box-shadow:
    0 0 8px rgba(220, 38, 38, 0.48),
    inset 0 1px 1px rgba(255, 228, 230, 0.25);

  svg {
    transform: scale(1.06);
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.55));
  }

  &:hover {
    border-color: rgba(#fecaca, 0.88);
    background: radial-gradient(
      circle at 35% 30%,
      rgba(210, 48, 58, 0.98),
      rgba(132, 20, 30, 0.98)
    );
    color: #ffffff;
    box-shadow:
      0 0 11px rgba(248, 113, 113, 0.65),
      inset 0 1px 1px rgba(255, 228, 230, 0.32);

    svg {
      transform: scale(1.1);
      filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.62));
    }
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

.day-back-btn,
.day-end-btn {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  color: rgba($ink-muted, 0.85);

  &:hover:not(:disabled) {
    border-color: transparent;
    background: rgba($gold, 0.14);
    color: $gold-bright;
  }

  &:active:not(:disabled),
  &.active {
    border-color: transparent;
    background: rgba($gold, 0.22);
    box-shadow: none;
    color: $gold-bright;
  }
}

.hub-actions.day-actions-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;

  .day-back-btn {
    grid-column: 1;
    justify-self: end;
  }

  .night-btn {
    grid-column: 2;
    flex: 0 0 96px;
    width: 96px;
    border-color: rgba(#cbb2f5, 0.72);
    background: linear-gradient(
      180deg,
      rgba(#563578, 0.92),
      rgba(#241338, 0.96)
    );
    box-shadow:
      inset 0 1px 0 rgba(236, 222, 255, 0.26),
      0 3px 12px rgba(0, 0, 0, 0.55);
    color: #f6efff;

    &:hover:not(:disabled) {
      border-color: #e4d4ff;
      background: linear-gradient(
        180deg,
        rgba(#68428e, 0.98),
        rgba(#2e1848, 0.98)
      );
      color: #fff;
    }
  }

  .day-end-btn {
    grid-column: 3;
    justify-self: start;
  }
}

.psychopath-roshambo-row {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.roshambo-label {
  font-size: 12px;
  color: #cbb88a;
}

.roshambo-options {
  display: flex;
  gap: 6px;
}

.roshambo-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(247, 215, 136, 0.25);
  background: rgba(255, 255, 255, 0.05);
  color: #dcdcdc;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-color: rgba(247, 215, 136, 0.55);
    color: #f7d788;
  }

  &.active {
    border-color: rgba(247, 215, 136, 0.85);
    background: rgba(236, 192, 98, 0.22);
    color: #f7d788;
  }
}
</style>
