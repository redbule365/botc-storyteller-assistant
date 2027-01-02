<template>
  <InstantEventPanelShell
    v-if="pendingDeathEvent"
    :tone="pendingDeathRole ? pendingDeathRole.team : 'minion'"
    :role="pendingDeathRole"
    fallback-icon="hand-point-right"
    :title="pendingDeathEvent.name"
    :subtitle="pendingDeathEvent.prompt"
  >
    <div class="interactive-zone">
      <div v-if="pendingDeathEvent.count" class="target-row">
        <div class="target-chips">
          <span v-for="index in pendingDeathEvent.selected" :key="index" class="target-chip">
            <SeatText :text="formatPlayerLabel(index)" />
          </span>
        </div>
      </div>
      <div class="hub-actions night-bar">
        <button
          class="hub-btn secondary icon-compact"
          :title="undoTooltip"
          aria-label="撤销上一步"
          @click="$store.dispatch('storyteller/undoLastAction')"
        >
          <font-awesome-icon icon="undo" />
        </button>
        <button
          v-if="pendingDeathEvent.count !== 3"
          class="hub-btn secondary"
          @click="$store.dispatch('storyteller/resolveDeathEvent', false)"
        >{{ pendingDeathEvent.count ? "平票" : "未疯狂" }}</button>
        <button
          class="hub-btn primary grow"
          :disabled="pendingDeathEvent.selected.length !== pendingDeathEvent.count"
          @click="$store.dispatch('storyteller/resolveDeathEvent', true)"
        >{{ pendingDeathEvent.count === 3 ? "保留三人" : pendingDeathEvent.count ? "确认击杀" : "获得能力" }}</button>
      </div>
    </div>
  </InstantEventPanelShell>
  <!-- EVIL TWIN IMMEDIATE INTERRUPTION FLOW (Night & Day) -->
  <InstantEventPanelShell
    v-else-if="isMidgameEvilTwinTask"
    variant="eviltwin-interrupt"
    :tone="[evilTwinMedallionTone]"
    :pill-tone="evilTwinMedallionTone"
    :role="evilTwinRole"
    :alignment="evilTwinTaskAlignment"
    fallback-icon="user-friends"
    :title="evilTwinTaskTitle"
    pill-text="即时处理"
  >
    <template #subtitle>
      <div class="actor-seat">
        <SeatText
          :text="formatPlayerLabel(activeEvilTwinTask.sourcePlayerIndex)"
        />
      </div>
    </template>

    <!-- Stage 1: Reconfigure new opposing twin -->
    <template v-if="activeEvilTwinTask.stage === 'reconfigure'">
      <div class="alert-pill warning compact">
        <font-awesome-icon icon="exclamation-triangle" />
        <SeatText :text="evilTwinReconfigureReasonText" />
      </div>

      <div
        v-if="activeEvilTwinTask.candidateIndexes.length"
        class="interactive-strip eviltwin-pick-strip"
      >
        <span class="eviltwin-pick-prompt">
          <font-awesome-icon icon="hand-point-right" />
          <span>
            {{
              copyText("instantEvilTwinPickPrompt", {
                alignment: evilTwinTaskTargetAlignmentLabel,
              })
            }}
          </span>
        </span>
        <span
          v-if="activeEvilTwinTask.pendingTargetIndex >= 0"
          class="target-chip"
        >
          <SeatText
            :text="formatPlayerLabel(activeEvilTwinTask.pendingTargetIndex)"
          />
        </span>
      </div>
      <div v-else class="alert-pill danger compact">
        <font-awesome-icon icon="exclamation-triangle" />
        <span>
          {{
            copyText("instantEvilTwinNoCandidates", {
              alignment: evilTwinTaskTargetAlignmentLabel,
            })
          }}
        </span>
      </div>

      <div class="hub-actions night-bar">
        <button
          v-if="activeEvilTwinTask.canUndoTrigger"
          type="button"
          class="hub-btn secondary icon-compact"
          :title="undoTooltip"
          aria-label="撤销上一步"
          @click="$emit('undo-evil-twin-trigger')"
        >
          <font-awesome-icon icon="undo" />
        </button>
        <div class="night-bar-right">
          <button
            type="button"
            class="hub-btn primary icon-compact"
            title="确认"
            aria-label="确认"
            :disabled="
              activeEvilTwinTask.candidateIndexes.length > 0 &&
              activeEvilTwinTask.pendingTargetIndex < 0
            "
            @click="completeEvilTwinTask"
          >
            <font-awesome-icon icon="check" />
          </button>
        </div>
      </div>
    </template>

    <!-- Stage 2: Introduce new opposing twin pair -->
    <template v-else-if="activeEvilTwinTask.stage === 'introduce'">
      <SeatText
        tag="p"
        class="step-reminder"
        :text="evilTwinIntroduceReminder"
      />

      <div class="hub-actions night-bar">
        <button
          v-if="isNight && stepCueSummary"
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
            v-if="activeEvilTwinTask.canUndoTrigger"
            type="button"
            class="hub-btn secondary icon-compact"
            :title="undoTooltip"
            aria-label="撤销上一步"
            @click="$emit('undo-evil-twin-trigger')"
          >
            <font-awesome-icon icon="undo" />
          </button>
          <button
            type="button"
            class="hub-btn primary icon-compact"
            title="确认"
            aria-label="确认"
            @click="completeEvilTwinTask"
          >
            <font-awesome-icon icon="check" />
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
            <SeatText
              :text="formatPlayerLabel(activeEvilTwinTask.twinPlayerIndex)"
            />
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

      <SeatText
        tag="p"
        class="step-reminder"
        :text="evilTwinRoleChangeReminder"
      />

      <div class="hub-actions night-bar">
        <div class="night-bar-left">
          <button
            v-if="activeEvilTwinTask.canUndoTrigger"
            type="button"
            class="hub-btn secondary icon-compact"
            :title="undoTooltip"
            aria-label="撤销上一步"
            @click="$emit('undo-evil-twin-trigger')"
          >
            <font-awesome-icon icon="undo" />
          </button>
          <button
            v-if="isNight && stepCueSummary"
            type="button"
            class="hub-btn cue icon-compact"
            :title="`防窥全屏亮牌：${stepCueSummary.tooltip}`"
            aria-label="防窥全屏亮牌"
            @click="$emit('launch-step-cue')"
          >
            <font-awesome-icon icon="clone" />
          </button>
        </div>
        <div class="night-bar-right">
          <button
            type="button"
            class="hub-btn primary icon-compact"
            title="确认"
            aria-label="确认"
            @click="completeEvilTwinTask"
          >
            <font-awesome-icon icon="check" />
          </button>
        </div>
      </div>
    </template>
  </InstantEventPanelShell>

  <!-- FORTUNE TELLER RED HERRING IMMEDIATE RECONFIGURE FLOW (Night & Day) -->
  <InstantEventPanelShell
    v-else-if="isMidgameRedHerringTask"
    variant="eviltwin-interrupt"
    :tone="[redHerringMedallionTone]"
    :pill-tone="redHerringMedallionTone"
    :role="fortuneTellerRole"
    :alignment="redHerringTaskAlignment"
    fallback-icon="eye"
    title="重配宿敌"
    pill-text="即时处理"
  >
    <template #subtitle>
      <div class="actor-seat">
        占卜师：<SeatText
          :text="formatPlayerLabel(activeRedHerringTask.sourcePlayerIndex)"
        />
      </div>
    </template>

    <div class="alert-pill warning compact">
      <font-awesome-icon icon="exclamation-triangle" />
      <SeatText :text="redHerringReconfigureReasonText" />
    </div>

    <div
      v-if="activeRedHerringTask.candidateIndexes.length"
      class="interactive-strip"
    >
      <font-awesome-icon icon="hand-point-right" />
      <span>{{ copyText("instantRedHerringPickPrompt") }}</span>
    </div>
    <div v-else class="alert-pill danger compact">
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantRedHerringNoCandidates") }}</span>
    </div>

    <div
      v-if="
        activeRedHerringTask.canUndoTrigger ||
        !activeRedHerringTask.candidateIndexes.length
      "
      class="hub-actions"
    >
      <button
        v-if="activeRedHerringTask.canUndoTrigger"
        type="button"
        class="hub-btn secondary"
        :class="{ grow: activeRedHerringTask.candidateIndexes.length }"
        :title="undoTooltip"
        @click="$emit('undo-red-herring-trigger')"
      >
        <font-awesome-icon icon="undo" />
        <span>撤销上一步</span>
      </button>
      <button
        v-if="!activeRedHerringTask.candidateIndexes.length"
        type="button"
        class="hub-btn primary grow"
        @click="completeRedHerringTask"
      >
        <font-awesome-icon icon="check" />
        <span>确认继续</span>
      </button>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: SWEETHEART DEATH -->
  <InstantEventPanelShell
    v-else-if="isSweetheartPanelActive"
    tone="outsider"
    :role="sweetheartRole"
    fallback-icon="heart-broken"
    :title="copyText('instantSweetheartTitle')"
    pill-text="即时裁定"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="sweetheartDeathWindowInfo.sweetheartLabel" /> 已死亡
      </p>
    </template>

    <div
      v-if="sweetheartDeathWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          copyText("instantSweetheartHealthWarning", {
            status:
              sweetheartDeathWindowInfo.healthStatus === "both"
                ? "同时中毒且醉酒"
                : sweetheartDeathWindowInfo.healthStatus === "poisoned"
                ? "中毒"
                : "醉酒",
          })
        }}
      </span>
    </div>

    <div v-if="!sweetheartDeathWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantSweetheartPickPrompt") }}</span>
      </div>
      <div class="target-row has-action">
        <div class="target-row-main">
          <div
            v-if="sweetheartDeathWindowInfo.pendingTargetIndex >= 0"
            class="target-chips"
          >
            <span class="target-chip">
              <SeatText
                :text="
                  formatPlayerLabel(sweetheartDeathWindowInfo.pendingTargetIndex)
                "
              />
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
            <SeatText :text="sweetheartDeathWindowInfo.record.targetLabel" />（永久醉酒）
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
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: KLUTZ DEATH -->
  <InstantEventPanelShell
    v-else-if="isKlutzPanelActive"
    tone="outsider"
    :role="klutzRole"
    fallback-icon="dizzy"
    title="呆瓜死亡"
    pill-text="即时裁定"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="klutzDeathWindowInfo.klutzLabel" /> 已死亡
      </p>
    </template>

    <div
      v-if="klutzDeathWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill compact"
      :class="klutzDeathWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantKlutzHealthWarning") }}</span>
    </div>

    <div v-if="!klutzDeathWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantKlutzPrompt") }}</span>
      </div>
      <div class="target-row has-action">
        <div class="target-row-main">
          <div
            v-if="klutzDeathWindowInfo.pendingTargetIndex >= 0"
            class="target-chips"
          >
            <span class="target-chip">
              <SeatText
                :text="formatPlayerLabel(klutzDeathWindowInfo.pendingTargetIndex)"
              />
            </span>
          </div>
          <span v-else class="target-empty">
            {{ copyText("selectTargetEmptyHint") }}
          </span>
        </div>
        <button
          v-if="klutzDeathWindowInfo.pendingTargetIndex >= 0"
          type="button"
          class="hub-btn secondary target-undo-btn"
          title="清空选择"
          aria-label="清空选择"
          @click="clearKlutzSelection"
        >
          <font-awesome-icon icon="times" />
        </button>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>
          {{
            klutzDeathWindowInfo.record &&
            klutzDeathWindowInfo.record.mode === "selected"
              ? "已完成呆瓜公开选择"
              : "已跳过呆瓜公开选择"
          }}
        </span>
        <button
          type="button"
          class="arbitrary-undo-btn"
          title="撤销呆瓜死亡裁定并重选"
          aria-label="撤销呆瓜死亡裁定并重选"
          @click="undoKlutzHandling"
        >
          <font-awesome-icon icon="undo" />
          <span>撤销</span>
        </button>
      </div>
      <div
        v-if="
          klutzDeathWindowInfo.record &&
          klutzDeathWindowInfo.record.mode === 'selected' &&
          klutzDeathWindowInfo.record.targetLabel
        "
        class="arbitrary-killed-list"
      >
        <span class="arbitrary-killed-chip is-sweetheart">
          <span class="arbitrary-killed-name">
            <SeatText :text="klutzDeathWindowInfo.record.targetLabel" />（未触发落败）
          </span>
        </span>
      </div>
    </div>

    <div v-if="!klutzDeathWindowInfo.handled" class="hub-actions night-bar">
      <div class="night-bar-right eviltwin-actions">
        <button
          type="button"
          class="hub-btn secondary"
          @click="confirmKlutzSkip"
        >
          <font-awesome-icon icon="times" />
          <span>跳过</span>
        </button>
        <button
          type="button"
          class="hub-btn primary grow"
          :disabled="klutzDeathWindowInfo.pendingTargetIndex < 0"
          @click="confirmKlutzSelection"
        >
          <font-awesome-icon icon="check" />
          <span>
            {{
              klutzDeathWindowInfo.pendingTargetIndex >= 0
                ? "确认公开选择"
                : "请先点选座位"
            }}
          </span>
        </button>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: MADNESS EXECUTION (CERENOVUS + MUTANT) -->
  <InstantEventPanelShell
    v-else-if="isMadnessPanelActive"
    tone="minion"
    fallback-icon="brain"
    title="疯狂处决"
    pill-text="即时裁定"
  >

    <div
      v-if="madnessWindowInfo.candidates.length"
      class="interactive-zone madness-zone"
    >
      <div class="inline-prompt">
        <font-awesome-icon icon="brain" />
        <span>{{ copyText("instantMadnessPrompt") }}</span>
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
              <SeatText :text="item.playerLabel" />
            </strong>
            <span v-if="item.isDead" class="madness-dead-tag">
              已死亡·补记
            </span>
          </div>
          <div class="madness-candidate-detail">
            <SeatText :text="item.detailText" />
          </div>
          <div v-if="item.sourceWarning" class="madness-candidate-warn">
            <font-awesome-icon icon="exclamation-triangle" />
            <SeatText :text="item.sourceWarning" />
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
          {{ isNight ? "本夜" : "今日" }}已因疯狂处决（{{
            madnessWindowInfo.executedEntries.length
          }}人）
        </span>
        <button
          type="button"
          class="arbitrary-undo-btn"
          title="撤销最近一次处决记录"
          aria-label="撤销最近一次处决记录"
          @click="$emit('undo-last-day-execution')"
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
            <SeatText :text="formatPlayerLabel(entry.resolvedIndex)" />（{{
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
          class="hub-btn danger grow"
          :disabled="!madnessWindowInfo.selectedKey"
          @click="confirmMadnessExecution"
        >
          <font-awesome-icon icon="gavel" />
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
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: ALSAAHIR -->
  <InstantEventPanelShell
    v-else-if="isAlsaahirPanelActive"
    tone="townsfolk"
    :role="alsaahirRole"
    fallback-icon="question"
    title="戏法师"
    pill-text="公开声明"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="alsaahirWindowInfo.label" />{{
          alsaahirWindowInfo.enabled ? "" : " · 能力无效"
        }}
      </p>
    </template>
    <div class="interactive-zone">
      <div class="inline-prompt">
        {{ guessedDemon < 0 ? copyText("instantGuessDemon") : copyText("instantGuessMinion") }}
      </div>
      <div class="target-chips">
        <button
          v-for="(player, i) in players"
          :key="i"
          type="button"
          class="hub-btn"
          :class="guessedDemon === i || guessedMinions.includes(i) ? 'primary' : 'secondary'"
          :title="formatPlayerLabel(i)"
          @click="toggleAlsaahirGuess(i)"
        >
          {{ i + 1 }}号{{ guessedDemon === i ? "恶魔" : guessedMinions.includes(i) ? "爪牙" : "" }}
        </button>
      </div>
    </div>
    <div class="hub-actions night-bar">
      <div class="night-bar-right eviltwin-actions">
        <button type="button" class="hub-btn primary grow" :disabled="guessedDemon < 0"
          @click="$store.dispatch('storyteller/confirmAlsaahirGuess', {
            demonIndex: guessedDemon, minionIndexes: guessedMinions
          })">确认猜测</button>
      </div>
    </div>
  </InstantEventPanelShell>

  <DayInfoPanel
    v-else-if="activeDayInfo"
    :key="activeDayInfo.roleId + activeDayInfo.playerKey"
    :info="activeDayInfo"
  />
  <!-- INSTANT EVENT: ARTIST -->
  <InstantEventPanelShell
    v-else-if="isArtistPanelActive"
    tone="townsfolk"
    :role="artistRole"
    fallback-icon="palette"
    title="艺术家"
    :pill-text="artistWindowInfo.isMarionette ? '提线木偶假能力' : '拜访说书人'"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="artistWindowInfo.artistLabel" /> · 每局一次是非提问
      </p>
    </template>

    <div
      v-if="
        !artistWindowInfo.isMarionette &&
        artistWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill compact"
      :class="artistWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantArtistHealthWarning") }}</span>
    </div>

    <div class="interactive-zone amnesiac-note-zone" @keydown.stop>
      <input
        :value="storyteller.artistNote"
        type="text"
        class="teensy-note-input"
        :placeholder="copyText('instantArtistNotePlaceholder')"
        @input="onArtistNoteInput($event.target.value)"
      />
    </div>

    <div v-if="!artistWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="palette" />
        <span v-if="artistWindowInfo.isMarionette"
          >可任意回答「是」或「否」</span
        >
        <span v-else>{{ copyText("instantArtistPrompt") }}</span>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>本局提问能力已使用</span>
        <button
          type="button"
          class="arbitrary-undo-btn"
          title="撤销艺术家提问记录"
          aria-label="撤销艺术家提问记录"
          @click="undoArtistAbility"
        >
          <font-awesome-icon icon="undo" />
          <span>撤销</span>
        </button>
      </div>
    </div>

    <div v-if="!artistWindowInfo.handled" class="hub-actions night-bar">
      <div class="night-bar-right eviltwin-actions">
        <button
          type="button"
          class="hub-btn primary grow"
          @click="confirmArtistQuestion"
        >
          <font-awesome-icon icon="check" />
          <span>确认已提问</span>
        </button>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: AMNESIAC -->
  <InstantEventPanelShell
    v-else-if="isAmnesiacPanelActive"
    tone="townsfolk"
    :role="amnesiacRole"
    fallback-icon="question"
    title="失忆者"
    pill-text="即时裁定"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="amnesiacWindowInfo.amnesiacLabel" /> · 每日一次能力询问
      </p>
    </template>

    <div
      v-if="amnesiacWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill compact"
      :class="amnesiacWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantAmnesiacHealthWarning") }}</span>
    </div>

    <div class="interactive-zone amnesiac-note-zone">
      <input
        :value="storyteller.amnesiacNote"
        type="text"
        class="teensy-note-input"
        placeholder="失忆者能力备忘（仅说书人可见）…"
        @input="onAmnesiacNoteInput($event.target.value)"
      />
    </div>

    <div v-if="!amnesiacWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="question" />
        <span>{{ copyText("instantAmnesiacPrompt") }}</span>
      </div>
      <div class="teensy-chip-row amnesiac-rating-row">
        <button
          v-for="rating in amnesiacGuessRatings"
          :key="rating.id"
          type="button"
          class="teensy-chip-btn"
          @click="confirmAmnesiacGuess(rating.label)"
        >
          {{ rating.short }}
        </button>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>今日已询问：{{ amnesiacWindowInfo.todayGuessLabel }}</span>
        <button
          type="button"
          class="arbitrary-undo-btn"
          title="撤销失忆者今日询问记录"
          aria-label="撤销失忆者今日询问记录"
          @click="undoAmnesiacGuess"
        >
          <font-awesome-icon icon="undo" />
          <span>撤销</span>
        </button>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: DAMSEL GUESS -->
  <InstantEventPanelShell
    v-else-if="isDamselPanelActive"
    tone="outsider"
    :role="damselRole"
    fallback-icon="high-heel"
    title="落难少女"
    pill-text="爪牙猜测"
    :subtitle="copyText('instantAlsaahirSubMeta')"
  >

    <div v-if="!damselGuessWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantDamselPrompt") }}</span>
      </div>
      <div class="target-row">
        <div
          v-if="damselGuessWindowInfo.selectedIndex >= 0"
          class="target-chips"
        >
          <span class="target-chip">
            <SeatText
              :text="formatPlayerLabel(damselGuessWindowInfo.selectedIndex)"
            />
          </span>
        </div>
        <span v-else class="target-empty">请点击圆桌玩家</span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="damselGuessWindowInfo.selectedIndex < 0"
            @click="confirmDamselGuess"
          >
            <font-awesome-icon icon="check" />
            <span>确认猜测</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>本局落难少女已被猜测</span>
      </div>
    </div>
  </InstantEventPanelShell>

  <InstantEventPanelShell
    v-else-if="isSlayerPanelActive"
    tone="townsfolk"
    :role="slayerRole"
    fallback-icon="crosshairs"
    title="猎手"
    :subtitle="formatPlayerLabel(slayerWindowInfo.slayerIndex)"
  >
    <div class="interactive-zone">
      <div v-if="slayerWindowInfo.handled" class="inline-prompt">已处理</div>
      <template v-else-if="slayerWindowInfo.evaluation">
        <div class="target-row">
          <button
            type="button"
            class="target-chip"
            @click="$store.dispatch('storyteller/clearSlayerSelection')"
          >
            <SeatText
              :text="formatPlayerLabel(slayerWindowInfo.selectedIndex)"
            /> ×
          </button>
        </div>
        <div class="inline-prompt">
          <SeatText :text="slayerWindowInfo.evaluation.reason" />
        </div>
        <label
          v-if="slayerWindowInfo.evaluation.isRecluseCandidate"
          class="inline-prompt"
        >
          <input
            type="checkbox"
            :checked="storyteller.slayerRegisterRecluse"
            @change="
              $store.commit(
                'storyteller/setSlayerRegisterRecluse',
                $event.target.checked,
              )
            "
          />
          将陌客当作恶魔击杀
        </label>
      </template>
      <div v-else class="inline-prompt">
        {{ copyText("instantSlayerPickPrompt") }}
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            v-if="slayerWindowInfo.handled"
            type="button"
            class="hub-btn secondary grow"
            @click="$store.dispatch('storyteller/undoSlayerShot')"
          >
            撤销
          </button>
          <button
            v-else
            type="button"
            class="hub-btn danger grow"
            :disabled="!slayerWindowInfo.evaluation"
            @click="$store.dispatch('storyteller/confirmSlayerShot')"
          >
            确认开枪
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: PSYCHOPATH DAY KILL -->
  <InstantEventPanelShell
    v-else-if="isPsychopathPanelActive"
    tone="minion"
    :role="psychopathRole"
    fallback-icon="axe"
    title="精神病患者"
    pill-text="提名开始前"
    :subtitle="copyText('instantPsychopathSubMeta')"
  >

    <div class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantPsychopathPrompt") }}</span>
      </div>
      <div class="target-row">
        <div
          v-if="psychopathKillWindowInfo.selectedIndex >= 0"
          class="target-chips"
        >
          <span class="target-chip">
            <SeatText
              :text="formatPlayerLabel(psychopathKillWindowInfo.selectedIndex)"
            />
          </span>
        </div>
        <span v-else class="target-empty">请点击圆桌存活玩家</span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn danger grow"
            :disabled="psychopathKillWindowInfo.selectedIndex < 0"
            @click="confirmPsychopathKill"
          >
            <font-awesome-icon icon="axe" />
            <span>确认击杀</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: TINKER DEATH -->
  <InstantEventPanelShell
    v-else-if="isTinkerPanelActive"
    tone="outsider"
    :role="tinkerRole"
    fallback-icon="wrench"
    title="修补匠"
    pill-text="随时死亡"
    :subtitle="tinkerWindowInfo.tinkerLabel"
  >

    <div
      v-if="
        !tinkerWindowInfo.handled && tinkerWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill compact"
      :class="tinkerWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantTinkerHealthWarning") }}</span>
    </div>

    <div
      v-if="
        !tinkerWindowInfo.handled &&
        tinkerWindowInfo.protection &&
        !tinkerWindowInfo.protection.dies
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="shield-alt" />
      <span>
        当前受{{ tinkerWindowInfo.protection.reason }}保护，触发后不会死亡
      </span>
    </div>

    <div v-if="!tinkerWindowInfo.handled" class="interactive-zone">
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn danger grow"
            @click="confirmTinkerDeath"
          >
            <font-awesome-icon icon="skull" />
            <span>{{ copyText("instantTinkerPrompt") }}</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span><SeatText :text="tinkerWindowInfo.tinkerLabel" /> 已触发死亡</span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="undoTinkerDeath"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: MOONCHILD PUBLIC CHOICE -->
  <InstantEventPanelShell
    v-else-if="isMoonchildPanelActive"
    tone="outsider"
    :role="moonchildRole"
    fallback-icon="moon"
    title="月之子"
    pill-text="公开选择"
    :subtitle="moonchildWindowInfo.moonchildLabel"
  >

    <div
      v-if="
        !moonchildWindowInfo.handled &&
        moonchildWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill compact"
      :class="moonchildWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantMoonchildHealthWarning") }}</span>
    </div>

    <div v-if="!moonchildWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantMoonchildPrompt") }}</span>
      </div>
      <div class="target-row">
        <div
          v-if="moonchildWindowInfo.pendingTargetIndex >= 0"
          class="target-chips"
        >
          <span class="target-chip">
            <SeatText
              :text="formatPlayerLabel(moonchildWindowInfo.pendingTargetIndex)"
            />
          </span>
        </div>
        <span v-else class="target-empty">请点击圆桌存活玩家</span>
      </div>
      <div v-if="moonchildPreviewText" class="alert-pill warning compact">
        <font-awesome-icon icon="moon" />
        <SeatText :text="moonchildPreviewText" />
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="moonchildWindowInfo.pendingTargetIndex < 0"
            @click="confirmMoonchildChoice"
          >
            <font-awesome-icon icon="check" />
            <span>确认选择</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>
          已选择 <SeatText :text="moonchildWindowInfo.targetLabel" />（{{
            moonchildWindowInfo.targetIsGood
              ? "善良：今晚死亡"
              : "邪恶：无人死亡"
          }}）
        </span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="undoMoonchildChoice"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: FISHERMAN -->
  <InstantEventPanelShell
    v-else-if="isFishermanPanelActive"
    tone="townsfolk"
    :role="fishermanRole"
    fallback-icon="book-open"
    title="渔夫"
    pill-text="拜访说书人"
    :subtitle="fishermanWindowInfo.fishermanLabel"
  >

    <div
      v-if="
        !fishermanWindowInfo.handled &&
        fishermanWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill compact"
      :class="fishermanWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantFishermanHealthWarning") }}</span>
    </div>

    <div v-if="!fishermanWindowInfo.handled" class="interactive-zone">
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn primary grow"
            @click="confirmFishermanAdvice"
          >
            <font-awesome-icon icon="check" />
            <span>{{ copyText("instantFishermanPrompt") }}</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>{{ copyText("instantFishermanUsedPrompt") }}</span>
        <button
          type="button"
          class="arbitrary-undo-btn"
          title="撤销渔夫建议记录"
          aria-label="撤销渔夫建议记录"
          @click="undoFishermanAbility"
        >
          <font-awesome-icon icon="undo" />
          <span>撤销</span>
        </button>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: GOSSIP -->
  <InstantEventPanelShell
    v-else-if="isGossipPanelActive"
    tone="townsfolk"
    :role="gossipRole"
    fallback-icon="bullhorn"
    title="造谣者"
    pill-text="公开声明"
    :subtitle="gossipWindowInfo.gossipLabel"
  >

    <div
      v-if="gossipWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill compact"
      :class="gossipWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantGossipHealthWarning") }}</span>
    </div>

    <div class="interactive-zone amnesiac-note-zone">
      <input
        :value="storyteller.gossipNote"
        type="text"
        class="teensy-note-input"
        :placeholder="copyText('instantGossipPrompt')"
        @input="onGossipNoteInput($event.target.value)"
      />
    </div>

    <div class="interactive-zone">
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn grow"
            :class="gossipWindowInfo.statementTrue ? 'secondary' : 'primary'"
            @click="toggleGossipStatement"
          >
            <font-awesome-icon
              :icon="gossipWindowInfo.statementTrue ? 'times' : 'check'"
            />
            <span>{{
              gossipWindowInfo.statementTrue ? "取消为真" : "标记声明为真"
            }}</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: GOBLIN -->
  <InstantEventPanelShell
    v-else-if="isGoblinPanelActive"
    tone="minion"
    :role="goblinRole"
    fallback-icon="mask"
    title="哥布林"
    pill-text="被提名宣称"
    :subtitle="goblinWindowInfo.goblinLabel"
  >

    <div
      v-if="goblinWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill compact"
      :class="goblinWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantGoblinHealthWarning") }}</span>
    </div>

    <div v-if="goblinWindowInfo.claimed" class="alert-pill danger compact">
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantGoblinPrompt") }}</span>
    </div>

    <div class="interactive-zone">
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn grow"
            :class="goblinWindowInfo.claimed ? 'secondary' : 'danger'"
            @click="confirmGoblinClaimToggle"
          >
            <font-awesome-icon
              :icon="goblinWindowInfo.claimed ? 'times' : 'bullhorn'"
            />
            <span>{{
              goblinWindowInfo.claimed ? "取消宣称" : "标记已公开宣称"
            }}</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: MEZEPHELES SECRET WORD -->
  <InstantEventPanelShell
    v-else-if="isMezephelesPanelActive"
    tone="minion"
    :role="mezephelesRole"
    fallback-icon="key"
    title="灵言师"
    pill-text="秘密词"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="mezephelesWindowInfo.mezephelesLabel" />{{
          mezephelesWindowInfo.secretWord
            ? ` · 秘密词「${mezephelesWindowInfo.secretWord}」`
            : ""
        }}
      </p>
    </template>

    <div
      v-if="
        !mezephelesWindowInfo.used &&
        mezephelesWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill compact"
      :class="mezephelesWindowInfo.healthStatus === 'drunk' ? 'warning' : 'danger'"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ copyText("instantMezephelesHealthWarning") }}</span>
    </div>

    <div v-if="!mezephelesWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ copyText("instantMezephelesPrompt") }}</span>
      </div>
      <div class="target-row">
        <div
          v-if="mezephelesWindowInfo.selectedIndex >= 0"
          class="target-chips"
        >
          <span class="target-chip">
            <SeatText
              :text="formatPlayerLabel(mezephelesWindowInfo.selectedIndex)"
            />
          </span>
        </div>
        <span v-else class="target-empty">请点击圆桌善良玩家</span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn primary grow"
            :disabled="mezephelesWindowInfo.selectedIndex < 0"
            @click="confirmMezephelesSpoken"
          >
            <font-awesome-icon icon="check" />
            <span>标记已说出</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else-if="mezephelesWindowInfo.used" class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>
          <SeatText
            :text="
              mezephelesWindowInfo.convertedPlayerLabel
                ? `${mezephelesWindowInfo.convertedPlayerLabel} 已转为邪恶`
                : '本局已转化完成'
            "
          />
        </span>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>
          已标记 <SeatText :text="mezephelesWindowInfo.pendingTargetLabel" />，今晚转为邪恶
        </span>
      </div>
      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn secondary grow"
            @click="undoMezephelesSpoken"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>

  <!-- INSTANT EVENT: BIANLIANSHI DAY MADNESS -->
  <InstantEventPanelShell
    v-else-if="isBianlianshiPanelActive"
    tone="townsfolk"
    :role="bianlianshiRole"
    fallback-icon="theater-masks"
    title="变脸师"
    pill-text="今晚生效"
  >
    <template #subtitle>
      <p v-if="singleBianlianshiActor" class="instant-sub-meta">
        <SeatText :text="formatPlayerLabel(singleBianlianshiActor.playerIndex)" />
      </p>
      <p v-else class="instant-sub-meta">
        共 {{ bianlianshiWindowInfo.actors.length }} 名变脸师
      </p>
    </template>

    <div class="inline-prompt">{{ copyText("instantBianlianshiSubMeta") }}</div>
    <template v-if="singleBianlianshiActor">
      <div
        v-if="!singleBianlianshiActor.abilityActive"
        class="alert-pill warning compact"
      >
        <font-awesome-icon icon="exclamation-triangle" />
        <span>
          变脸师当前{{
            formatBianlianshiHealthStatus(singleBianlianshiActor.healthStatus)
          }}，今晚可能无法获得能力
        </span>
      </div>

      <div class="interactive-zone bianlianshi-zone">
        <div
          v-if="singleBianlianshiActor.currentGainedRoleName"
          class="bianlianshi-meta-row"
        >
          <span class="bianlianshi-row-label">当前</span>
          <span class="bianlianshi-current-chip">
            {{ singleBianlianshiActor.currentGainedRoleName }}
          </span>
        </div>

        <div class="bianlianshi-picker-row">
          <span class="bianlianshi-row-label">今晚</span>
          <button
            type="button"
            class="hub-btn grow bianlianshi-pick-btn"
            :class="
              singleBianlianshiActor.pendingRoleName
                ? 'is-picked'
                : 'primary'
            "
            :aria-pressed="Boolean(singleBianlianshiActor.pendingRoleName)"
            @click="
              $emit(
                'open-bianlianshi-choice',
                singleBianlianshiActor.playerIndex,
              )
            "
          >
            <font-awesome-icon icon="id-badge" />
            <span>{{
              singleBianlianshiActor.pendingRoleName || "选择善良角色"
            }}</span>
          </button>
          <button
            v-if="singleBianlianshiActor.pendingRoleId"
            type="button"
            class="hub-btn secondary icon-compact bianlianshi-clear-btn"
            title="清除"
            aria-label="清除"
            @click="clearBianlianshiRole(singleBianlianshiActor.playerIndex)"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>

        <div
          v-if="bianlianshiUsedRoles(singleBianlianshiActor).length"
          class="bianlianshi-used-row"
        >
          <span class="bianlianshi-row-label">已用</span>
          <div class="bianlianshi-used-list">
            <span
              v-for="name in bianlianshiUsedRoles(singleBianlianshiActor)"
              :key="name"
              class="bianlianshi-used-chip"
            >
              {{ name }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="interactive-zone bianlianshi-zone">
      <div
        v-for="actor in bianlianshiWindowInfo.actors"
        :key="actor.playerKey"
        class="bianlianshi-actor-card"
      >
        <div class="bianlianshi-actor-head">
          <span class="madness-player-name">
            <SeatText :text="formatPlayerLabel(actor.playerIndex)" />
          </span>
          <span
            v-if="!actor.abilityActive"
            class="bianlianshi-status-tag is-inactive"
          >
            {{ formatBianlianshiHealthStatus(actor.healthStatus) }}
          </span>
        </div>

        <div v-if="actor.currentGainedRoleName" class="bianlianshi-meta-row">
          <span class="bianlianshi-row-label">当前</span>
          <span class="bianlianshi-current-chip">
            {{ actor.currentGainedRoleName }}
          </span>
        </div>

        <div class="bianlianshi-picker-row">
          <span class="bianlianshi-row-label">今晚</span>
          <button
            type="button"
            class="hub-btn grow bianlianshi-pick-btn"
            :class="actor.pendingRoleName ? 'is-picked' : 'primary'"
            :aria-pressed="Boolean(actor.pendingRoleName)"
            @click="$emit('open-bianlianshi-choice', actor.playerIndex)"
          >
            <font-awesome-icon icon="id-badge" />
            <span>{{ actor.pendingRoleName || "选择善良角色" }}</span>
          </button>
          <button
            v-if="actor.pendingRoleId"
            type="button"
            class="hub-btn secondary icon-compact bianlianshi-clear-btn"
            title="清除"
            aria-label="清除"
            @click="clearBianlianshiRole(actor.playerIndex)"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>

        <div
          v-if="bianlianshiUsedRoles(actor).length"
          class="bianlianshi-used-row"
        >
          <span class="bianlianshi-row-label">已用</span>
          <div class="bianlianshi-used-list">
            <span
              v-for="name in bianlianshiUsedRoles(actor)"
              :key="name"
              class="bianlianshi-used-chip"
            >
              {{ name }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </InstantEventPanelShell>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import SeatText from "../SeatText";
import DayInfoPanel from "./DayInfoPanel";
import InstantEventPanelShell from "./InstantEventPanelShell";
import { formatPlayerLabel } from "../../engine/rules";
import { AMNESIAC_GUESS_RATINGS } from "../../engine/roles/amnesiac";
import { resolveUiCopy } from "../../copy/storage";

export default {
  name: "InstantEventPanels",
  components: {
    DayInfoPanel,
    InstantEventPanelShell,
    SeatText,
  },
  props: {
    isMidgameEvilTwinTask: {
      type: Boolean,
      default: false,
    },
    evilTwinTaskAlignment: {
      type: String,
      default: "",
    },
    evilTwinMedallionTone: {
      type: String,
      default: "",
    },
    evilTwinTaskTitle: {
      type: String,
      default: "",
    },
    isMidgameRedHerringTask: {
      type: Boolean,
      default: false,
    },
    redHerringTaskAlignment: {
      type: String,
      default: "",
    },
    redHerringMedallionTone: {
      type: String,
      default: "",
    },
    isNight: {
      type: Boolean,
      default: false,
    },
    stepCueSummary: {
      type: Object,
      default: null,
    },
    undoTooltip: {
      type: String,
      default: "",
    },
    isBianlianshiPanelActive: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return { guessedDemon: -1, guessedMinions: [] };
  },
  watch: {
    isAlsaahirPanelActive() {
      this.guessedDemon = -1;
      this.guessedMinions = [];
    },
  },
  computed: {
    ...mapState(["roles"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "activeEvilTwinTask",
      "activeRedHerringTask",
      "isSweetheartPanelActive",
      "isKlutzPanelActive",
      "isMadnessPanelActive",
      "isAlsaahirPanelActive",
      "activeDayInfo",
      "isArtistPanelActive",
      "isAmnesiacPanelActive",
      "isDamselPanelActive",
      "isSlayerPanelActive",
      "pendingDeathEvent",
      "isPsychopathPanelActive",
      "psychopathKillWindowInfo",
      "isTinkerPanelActive",
      "isMoonchildPanelActive",
      "isFishermanPanelActive",
      "isGossipPanelActive",
      "isGoblinPanelActive",
      "goblinWindowInfo",
      "isMezephelesPanelActive",
      "mezephelesWindowInfo",
      "bianlianshiWindowInfo",
      "philosopherInstantWindowInfo",
    ]),
    ...mapGetters("storyteller", {
      _sweetheartDeathWindowInfo: "sweetheartDeathWindowInfo",
      _klutzDeathWindowInfo: "klutzDeathWindowInfo",
      _madnessWindowInfo: "madnessWindowInfo",
      _alsaahirWindowInfo: "alsaahirWindowInfo",
      _artistWindowInfo: "artistWindowInfo",
      _amnesiacWindowInfo: "amnesiacWindowInfo",
      _damselGuessWindowInfo: "damselGuessWindowInfo",
      _slayerWindowInfo: "slayerWindowInfo",
      _tinkerWindowInfo: "tinkerWindowInfo",
      _moonchildWindowInfo: "moonchildWindowInfo",
      _fishermanWindowInfo: "fishermanWindowInfo",
      _gossipWindowInfo: "gossipWindowInfo",
    }),
    sweetheartDeathWindowInfo() {
      return this.resolvePanelWindow("sweetheart", this._sweetheartDeathWindowInfo);
    },
    klutzDeathWindowInfo() {
      return this.resolvePanelWindow("klutz", this._klutzDeathWindowInfo);
    },
    madnessWindowInfo() {
      return this.resolvePanelWindow("madness", this._madnessWindowInfo);
    },
    alsaahirWindowInfo() {
      return this.resolvePanelWindow("alsaahir", this._alsaahirWindowInfo);
    },
    artistWindowInfo() {
      return this.resolvePanelWindow("artist", this._artistWindowInfo);
    },
    amnesiacWindowInfo() {
      return this.resolvePanelWindow("amnesiac", this._amnesiacWindowInfo);
    },
    damselGuessWindowInfo() {
      return this.resolvePanelWindow("damsel", this._damselGuessWindowInfo);
    },
    slayerWindowInfo() {
      return this.resolvePanelWindow("slayer", this._slayerWindowInfo);
    },
    tinkerWindowInfo() {
      return this.resolvePanelWindow("tinker", this._tinkerWindowInfo);
    },
    moonchildWindowInfo() {
      return this.resolvePanelWindow("moonchild", this._moonchildWindowInfo);
    },
    fishermanWindowInfo() {
      return this.resolvePanelWindow("fisherman", this._fishermanWindowInfo);
    },
    gossipWindowInfo() {
      return this.resolvePanelWindow("gossip", this._gossipWindowInfo);
    },
    pendingDeathRole() {
      if (this.storyteller.boomStage) {
        return this.roles.get("boomdandy") || null;
      }
      if (this.storyteller.pixiePending) {
        return this.roles.get("pixie") || null;
      }
      return null;
    },
    sweetheartRole() {
      return this.roles.get("sweetheart") || null;
    },
    klutzRole() {
      return this.roles.get("klutz") || null;
    },
    alsaahirRole() {
      return this.roles.get("alsaahir") || null;
    },
    artistRole() {
      return this.roles.get("artist") || null;
    },
    damselRole() {
      return this.roles.get("damsel") || null;
    },
    slayerRole() {
      return this.roles.get("slayer") || null;
    },
    psychopathRole() {
      return this.roles.get("psychopath") || null;
    },
    tinkerRole() {
      return this.roles.get("tinker") || null;
    },
    moonchildRole() {
      return this.roles.get("moonchild") || null;
    },
    fishermanRole() {
      return this.roles.get("fisherman") || null;
    },
    gossipRole() {
      return this.roles.get("gossip") || null;
    },
    goblinRole() {
      return this.roles.get("goblin") || null;
    },
    mezephelesRole() {
      return this.roles.get("mezepheles") || null;
    },
    moonchildPreviewText() {
      const idx = this.moonchildWindowInfo?.pendingTargetIndex;
      if (!Number.isInteger(idx) || idx < 0 || !this.players[idx]) return "";
      const target = this.players[idx];
      const isEvil =
        target.alignment === "evil" ||
        (!target.alignment &&
          ["minion", "demon"].includes(target.role?.team || ""));
      return isEvil
        ? `${this.formatPlayerLabel(idx)} 为邪恶阵营，今晚无人死亡`
        : `${this.formatPlayerLabel(idx)} 为善良阵营，今晚将死亡`;
    },
    bianlianshiRole() {
      return this.roles.get("bianlianshi") || null;
    },
    singleBianlianshiActor() {
      const actors = this.bianlianshiWindowInfo?.actors || [];
      return actors.length === 1 ? actors[0] : null;
    },
    amnesiacRole() {
      return this.roles.get("amnesiac") || null;
    },
    amnesiacGuessRatings() {
      return AMNESIAC_GUESS_RATINGS;
    },
    evilTwinRole() {
      return this.roles.get("eviltwin") || null;
    },
    fortuneTellerRole() {
      return this.roles.get("fortuneteller") || null;
    },
    redHerringReconfigureReasonText() {
      const task = this.activeRedHerringTask;
      if (!task) return "";
      const prevLabel =
        task.previousRedHerringPlayerIndex >= 0
          ? `原宿敌（${this.formatPlayerLabel(
              task.previousRedHerringPlayerIndex,
            )}）`
          : task.previousRedHerringName
          ? `原宿敌（${task.previousRedHerringName}）`
          : "原宿敌";
      return this.copyText("instantRedHerringTurnedEvilReason", {
        prevRedHerring: prevLabel,
      });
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
        return this.copyText("instantEvilTwinConflictReason", {
          prevTwin: prevLabel,
        });
      }
      if (task.reason === "recovered") {
        return this.copyText("instantEvilTwinRecoveredReason");
      }
      return this.copyText("instantEvilTwinEnteredReason");
    },
    evilTwinIntroduceReminder() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      const twinLabel = this.formatPlayerLabel(task.twinPlayerIndex);
      const roleName = task.newRoleName || "其当前角色";
      return this.copyText(
        this.isNight ? "instantEvilTwinIntroNight" : "instantEvilTwinIntroDay",
        { twin: twinLabel, roleName },
      );
    },
    evilTwinRoleChangeReminder() {
      const task = this.activeEvilTwinTask;
      if (!task) return "";
      const twinLabel = this.formatPlayerLabel(task.twinPlayerIndex);
      const newRole = task.newRoleName || "新角色";
      return this.copyText(
        this.isNight
          ? "instantEvilTwinRoleChangeNight"
          : "instantEvilTwinRoleChangeDay",
        { twin: twinLabel, roleName: newRole },
      );
    },
  },
  methods: {
    resolvePanelWindow(eventKey, fallback) {
      const philo = this.philosopherInstantWindowInfo;
      if (
        this.storyteller.philosopherInstantMode &&
        philo?.active &&
        philo.eventKey === eventKey &&
        philo.windowInfo
      ) {
        return philo.windowInfo;
      }
      return fallback;
    },
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    completeEvilTwinTask() {
      this.$store.dispatch("storyteller/completeEvilTwinTask");
    },
    completeRedHerringTask() {
      this.$store.dispatch("storyteller/completeRedHerringTask");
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
    clearKlutzSelection() {
      this.$store.dispatch("storyteller/clearKlutzSelection");
    },
    confirmKlutzSelection() {
      this.$store.dispatch("storyteller/confirmKlutzSelection");
    },
    confirmKlutzSkip() {
      this.$store.dispatch("storyteller/confirmKlutzSkip");
    },
    undoKlutzHandling() {
      this.$store.dispatch("storyteller/undoKlutzHandling");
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
    toggleAlsaahirGuess(i) {
      if (this.guessedDemon === i) {
        this.guessedDemon = -1;
      } else if (this.guessedDemon < 0) {
        this.guessedDemon = i;
        this.guessedMinions = this.guessedMinions.filter((index) => index !== i);
      } else if (this.guessedMinions.includes(i)) {
        this.guessedMinions = this.guessedMinions.filter((index) => index !== i);
      } else {
        this.guessedMinions.push(i);
      }
    },
    closeArtistPanel() {
      this.$store.dispatch("storyteller/closeArtistPanel");
    },
    onArtistNoteInput(value) {
      this.$store.dispatch("storyteller/updateArtistNote", value);
    },
    confirmArtistQuestion() {
      this.$store.dispatch("storyteller/confirmArtistQuestion");
    },
    undoArtistAbility() {
      this.$store.dispatch("storyteller/undoArtistAbility");
    },
    closeAmnesiacPanel() {
      this.$store.dispatch("storyteller/closeAmnesiacPanel");
    },
    onAmnesiacNoteInput(value) {
      this.$store.dispatch("storyteller/updateAmnesiacNote", value);
    },
    confirmAmnesiacGuess(ratingLabel) {
      this.$store.dispatch("storyteller/confirmAmnesiacGuess", ratingLabel);
    },
    undoAmnesiacGuess() {
      this.$store.dispatch("storyteller/undoAmnesiacGuess");
    },
    closeDamselPanel() {
      this.$store.dispatch("storyteller/closeDamselPanel");
    },
    confirmDamselGuess() {
      this.$store.dispatch("storyteller/confirmDamselGuess");
    },
    closePsychopathPanel() {
      this.$store.dispatch("storyteller/closePsychopathPanel");
    },
    confirmPsychopathKill() {
      this.$store.dispatch("storyteller/confirmPsychopathKill");
    },
    closeTinkerPanel() {
      this.$store.dispatch("storyteller/closeTinkerPanel");
    },
    confirmTinkerDeath() {
      this.$store.dispatch("storyteller/confirmTinkerDeath");
    },
    undoTinkerDeath() {
      this.$store.dispatch("storyteller/undoTinkerDeath");
    },
    closeMoonchildPanel() {
      this.$store.dispatch("storyteller/closeMoonchildPanel");
    },
    confirmMoonchildChoice() {
      this.$store.dispatch("storyteller/confirmMoonchildChoice");
    },
    undoMoonchildChoice() {
      this.$store.dispatch("storyteller/undoMoonchildChoice");
    },
    closeFishermanPanel() {
      this.$store.dispatch("storyteller/closeFishermanPanel");
    },
    confirmFishermanAdvice() {
      this.$store.dispatch("storyteller/confirmFishermanAdvice");
    },
    undoFishermanAbility() {
      this.$store.dispatch("storyteller/undoFishermanAbility");
    },
    closeGossipPanel() {
      this.$store.dispatch("storyteller/closeGossipPanel");
    },
    toggleGossipStatement() {
      this.$store.dispatch("storyteller/toggleGossipStatement");
    },
    onGossipNoteInput(value) {
      this.$store.dispatch("storyteller/updateGossipNote", value);
    },
    closeGoblinPanel() {
      this.$store.dispatch("storyteller/closeGoblinPanel");
    },
    confirmGoblinClaimToggle() {
      this.$store.dispatch("storyteller/confirmGoblinClaimToggle");
    },
    closeMezephelesPanel() {
      this.$store.dispatch("storyteller/closeMezephelesPanel");
    },
    confirmMezephelesSpoken() {
      this.$store.dispatch("storyteller/confirmMezephelesSpoken");
    },
    undoMezephelesSpoken() {
      this.$store.dispatch("storyteller/undoMezephelesSpoken");
    },
    clearBianlianshiRole(playerIndex) {
      this.$store.dispatch("storyteller/setBianlianshiPendingRole", {
        playerIndex,
        roleId: "",
      });
    },
    bianlianshiUsedRoles(actor) {
      return (actor?.usedRoleNames || []).filter(Boolean);
    },
    formatBianlianshiHealthStatus(status) {
      if (status === "drunk") return "醉酒";
      if (status === "poisoned") return "中毒";
      if (status === "both") return "醉酒且中毒";
      return "能力失效";
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.interactive-zone {
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
}

.night-bar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.eviltwin-pick-strip {
  flex-wrap: wrap;
  justify-content: space-between;
}

.eviltwin-pick-prompt {
  display: inline-flex;
  align-items: center;
  gap: 7px;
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

.bianlianshi-zone {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bianlianshi-actor-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.24);
  background: rgba(16, 12, 24, 0.62);
}

.bianlianshi-actor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.bianlianshi-status-tag {
  font-size: 66%;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 99px;

  &.is-inactive {
    background: rgba(180, 126, 48, 0.26);
    border: 1px solid rgba(#f0c36d, 0.52);
    color: #ffe2a8;
  }
}

.bianlianshi-row-label {
  flex: 0 0 auto;
  min-width: 2.2em;
  font-size: 72%;
  font-weight: 600;
  color: $ink-muted;
}

.bianlianshi-meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bianlianshi-current-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 72%;
  font-weight: 600;
  color: $ink;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba($gold, 0.22);
}

.bianlianshi-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bianlianshi-pick-btn.is-picked {
  color: #fff6df;
  background: linear-gradient(
    180deg,
    rgba($gold, 0.28) 0%,
    rgba($gold, 0.14) 100%
  );
  border: 1px solid rgba($gold-bright, 0.68);
  box-shadow: inset 0 1px 0 rgba(255, 244, 214, 0.2);

  &:hover {
    background: linear-gradient(
      180deg,
      rgba($gold, 0.36) 0%,
      rgba($gold, 0.2) 100%
    );
    border-color: rgba($gold-bright, 0.88);
    color: #fffaf0;
  }
}

.bianlianshi-clear-btn {
  flex: 0 0 auto;
}

.bianlianshi-used-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding-top: 2px;
}

.bianlianshi-used-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.bianlianshi-used-chip {
  font-size: 66%;
  padding: 1px 7px;
  border-radius: 99px;
  color: $ink-muted;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba($gold, 0.16);
}
</style>
