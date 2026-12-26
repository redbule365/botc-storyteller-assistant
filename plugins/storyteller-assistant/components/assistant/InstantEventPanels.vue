<template>
  <div v-if="pendingDeathEvent" class="phase-content instant-event">
    <div class="step-hero">
      <div
        class="role-medallion"
        :class="pendingDeathRole ? pendingDeathRole.team : 'minion'"
      >
        <Token v-if="pendingDeathRole" :role="pendingDeathRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="hand-point-right" />
        </div>
      </div>
      <div class="step-identity">
        <h2 class="role-title">{{ pendingDeathEvent.name }}</h2>
        <SeatText
          tag="p"
          class="instant-sub-meta"
          :text="pendingDeathEvent.prompt"
        />
      </div>
    </div>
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
  </div>
  <!-- EVIL TWIN IMMEDIATE INTERRUPTION FLOW (Night & Day) -->
  <div v-else-if="isMidgameEvilTwinTask" class="phase-content eviltwin-interrupt">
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
          <span :class="['team-pill', evilTwinMedallionTone]">即时处理</span>
        </div>
        <div class="actor-seat">
          镜像双子：<SeatText
            :text="formatPlayerLabel(activeEvilTwinTask.sourcePlayerIndex)"
          />
        </div>
      </div>
    </div>

    <!-- Stage 1: Reconfigure new opposing twin -->
    <template v-if="activeEvilTwinTask.stage === 'reconfigure'">
      <div class="alert-pill warning compact">
        <font-awesome-icon icon="exclamation-triangle" />
        <SeatText :text="evilTwinReconfigureReasonText" />
      </div>

      <div
        v-if="activeEvilTwinTask.candidateIndexes.length"
        class="interactive-strip"
      >
        <font-awesome-icon icon="hand-point-right" />
        <span>
          {{
            copyText("instantEvilTwinPickPrompt", {
              alignment: evilTwinTaskTargetAlignmentLabel,
            })
          }}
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
          @click="$emit('undo-evil-twin-trigger')"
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
            <SeatText
              :text="`${formatPlayerLabel(
                activeEvilTwinTask.twinPlayerIndex,
              )} · ${activeEvilTwinTask.newRoleName || '未分配角色'}`"
            />
          </span>
        </div>
      </div>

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
        <div class="night-bar-right eviltwin-actions">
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
        <div class="night-bar-right eviltwin-actions">
          <button
            v-if="activeEvilTwinTask.canUndoTrigger"
            type="button"
            class="hub-btn secondary"
            :title="undoTooltip"
            @click="$emit('undo-evil-twin-trigger')"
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

  <!-- FORTUNE TELLER RED HERRING IMMEDIATE RECONFIGURE FLOW (Night & Day) -->
  <div
    v-else-if="isMidgameRedHerringTask"
    class="phase-content eviltwin-interrupt"
  >
    <div class="step-hero">
      <div class="role-medallion" :class="[redHerringMedallionTone]">
        <Token
          v-if="fortuneTellerRole"
          :role="fortuneTellerRole"
          :alignment="redHerringTaskAlignment"
        />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="eye" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">重配宿敌</h2>
          <span :class="['team-pill', redHerringMedallionTone]">即时处理</span>
        </div>
        <div class="actor-seat">
          占卜师：<SeatText
            :text="formatPlayerLabel(activeRedHerringTask.sourcePlayerIndex)"
          />
        </div>
      </div>
    </div>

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
  </div>

  <!-- INSTANT EVENT: SWEETHEART DEATH -->
  <div v-else-if="isSweetheartPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion outsider">
        <Token v-if="sweetheartRole" :role="sweetheartRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="heart-broken" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">{{ copyText("instantSweetheartTitle") }}</h2>
          <span class="team-pill outsider">即时裁定</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="sweetheartDeathWindowInfo.sweetheartLabel" /> 已死亡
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
  </div>

  <!-- INSTANT EVENT: KLUTZ DEATH -->
  <div v-else-if="isKlutzPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion outsider">
        <Token v-if="klutzRole" :role="klutzRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="dizzy" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">呆瓜死亡</h2>
          <span class="team-pill outsider">即时裁定</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="klutzDeathWindowInfo.klutzLabel" /> 已死亡
        </p>
      </div>
    </div>

    <div
      v-if="klutzDeathWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          klutzDeathWindowInfo.healthStatus === "both"
            ? "呆瓜当前同时中毒且醉酒，能力失效，选择邪恶玩家不会落败"
            : klutzDeathWindowInfo.healthStatus === "poisoned"
            ? "呆瓜当前处于中毒状态，能力失效，选择邪恶玩家不会落败"
            : "呆瓜当前处于醉酒状态，能力失效，选择邪恶玩家不会落败"
        }}
      </span>
    </div>

    <div v-if="!klutzDeathWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>点选圆桌中一名存活玩家作为呆瓜公开选择的目标</span>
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
  </div>

  <!-- INSTANT EVENT: MADNESS EXECUTION (CERENOVUS + MUTANT) -->
  <div v-else-if="isMadnessPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion minion">
        <div class="system-sigil">
          <font-awesome-icon icon="brain" />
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
        <font-awesome-icon icon="brain" />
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
  </div>

  <!-- INSTANT EVENT: ALSAAHIR -->
  <div v-else-if="isAlsaahirPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="alsaahirRole" :role="alsaahirRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="question" />
        </div>
      </div>
      <div class="step-identity">
        <h2 class="role-title">戏法师</h2>
        <p class="instant-sub-meta">
          <SeatText :text="alsaahirWindowInfo.label" />{{
            alsaahirWindowInfo.enabled ? "" : " · 能力无效"
          }}
        </p>
      </div>
    </div>
    <div class="interactive-zone">
      <div class="inline-prompt">
        {{ guessedDemon < 0 ? "选择恶魔" : "选择爪牙 · 再点恶魔可重选" }}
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
  </div>

  <!-- INSTANT EVENT: ARTIST -->
  <div v-else-if="isArtistPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="artistRole" :role="artistRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="palette" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">艺术家</h2>
          <span class="team-pill townsfolk">{{
            artistWindowInfo.isMarionette ? "提线木偶假能力" : "即时裁定"
          }}</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="artistWindowInfo.artistLabel" /> · 每局一次是非提问
        </p>
      </div>
    </div>

    <div
      v-if="
        !artistWindowInfo.isMarionette &&
        artistWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          artistWindowInfo.healthStatus === "both"
            ? "艺术家当前同时中毒且醉酒，说书人可给出任意是非回答"
            : artistWindowInfo.healthStatus === "poisoned"
            ? "艺术家当前处于中毒状态，说书人可给出任意是非回答"
            : "艺术家当前处于醉酒状态，说书人可给出任意是非回答"
        }}
      </span>
    </div>

    <div v-if="!artistWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="palette" />
        <span v-if="artistWindowInfo.isMarionette"
          >可任意回答「是」或「否」</span
        >
        <span v-else>私下回答「是」或「否」后，点击确认标记能力已使用</span>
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
  </div>

  <!-- INSTANT EVENT: AMNESIAC -->
  <div v-else-if="isAmnesiacPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="amnesiacRole" :role="amnesiacRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="question" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">失忆者</h2>
          <span class="team-pill townsfolk">即时裁定</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="amnesiacWindowInfo.amnesiacLabel" /> · 每日一次能力询问
        </p>
      </div>
    </div>

    <div
      v-if="amnesiacWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          amnesiacWindowInfo.healthStatus === "both"
            ? "失忆者当前同时中毒且醉酒，说书人可给出任意准确度反馈"
            : amnesiacWindowInfo.healthStatus === "poisoned"
            ? "失忆者当前处于中毒状态，说书人可给出任意准确度反馈"
            : "失忆者当前处于醉酒状态，说书人可给出任意准确度反馈"
        }}
      </span>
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
        <span>选择给予失忆者的猜测准确度反馈</span>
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
  </div>

  <!-- INSTANT EVENT: DAMSEL GUESS -->
  <div v-else-if="isDamselPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion outsider">
        <Token v-if="damselRole" :role="damselRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="high-heel" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">落难少女</h2>
          <span class="team-pill outsider">爪牙猜测</span>
        </div>
        <p class="instant-sub-meta">
          {{ copyText("instantAlsaahirSubMeta") }}
        </p>
      </div>
    </div>

    <div v-if="!damselGuessWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>点选爪牙公开猜测的目标玩家</span>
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
  </div>

  <div v-else-if="isSlayerPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="slayerRole" :role="slayerRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="crosshairs" />
        </div>
      </div>
      <div class="step-identity">
        <h2 class="role-title">猎手</h2>
        <p class="instant-sub-meta">
          <SeatText :text="formatPlayerLabel(slayerWindowInfo.slayerIndex)" />
        </p>
      </div>
    </div>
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
  </div>

  <!-- INSTANT EVENT: PSYCHOPATH DAY KILL -->
  <div v-else-if="isPsychopathPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion minion">
        <Token v-if="psychopathRole" :role="psychopathRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="axe" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">精神病患者</h2>
          <span class="team-pill minion">提名开始前</span>
        </div>
        <p class="instant-sub-meta">
          {{ copyText("instantPsychopathSubMeta") }}
        </p>
      </div>
    </div>

    <div class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>点选圆桌中一名存活玩家</span>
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
  </div>

  <!-- INSTANT EVENT: TINKER DEATH -->
  <div v-else-if="isTinkerPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion outsider">
        <Token v-if="tinkerRole" :role="tinkerRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="wrench" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">修补匠</h2>
          <span class="team-pill outsider">随时死亡</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="tinkerWindowInfo.tinkerLabel" />
        </p>
      </div>
    </div>

    <div
      v-if="
        !tinkerWindowInfo.handled && tinkerWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          tinkerWindowInfo.healthStatus === "both"
            ? "修补匠当前同时中毒且醉酒，能力通常失效"
            : tinkerWindowInfo.healthStatus === "poisoned"
            ? "修补匠当前处于中毒状态，能力通常失效"
            : "修补匠当前处于醉酒状态，能力通常失效"
        }}
      </span>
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
            <span>令修补匠死亡</span>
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
  </div>

  <!-- INSTANT EVENT: MOONCHILD PUBLIC CHOICE -->
  <div v-else-if="isMoonchildPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion outsider">
        <Token v-if="moonchildRole" :role="moonchildRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="moon" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">月之子</h2>
          <span class="team-pill outsider">公开选择</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="moonchildWindowInfo.moonchildLabel" />
        </p>
      </div>
    </div>

    <div
      v-if="
        !moonchildWindowInfo.handled &&
        moonchildWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          moonchildWindowInfo.healthStatus === "both"
            ? "月之子当前同时中毒且醉酒，能力可能失效"
            : moonchildWindowInfo.healthStatus === "poisoned"
            ? "月之子当前处于中毒状态，能力可能失效"
            : "月之子当前处于醉酒状态，能力可能失效"
        }}
      </span>
    </div>

    <div v-if="!moonchildWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>点选圆桌中一名存活玩家</span>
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
  </div>

  <!-- INSTANT EVENT: FISHERMAN -->
  <div v-else-if="isFishermanPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="fishermanRole" :role="fishermanRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="book-open" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">渔夫</h2>
          <span class="team-pill townsfolk">每局一次</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="fishermanWindowInfo.fishermanLabel" />
        </p>
      </div>
    </div>

    <div
      v-if="
        !fishermanWindowInfo.handled &&
        fishermanWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          fishermanWindowInfo.healthStatus === "both"
            ? "渔夫当前同时中毒且醉酒，可给出任意建议"
            : fishermanWindowInfo.healthStatus === "poisoned"
            ? "渔夫当前处于中毒状态，可给出任意建议"
            : "渔夫当前处于醉酒状态，可给出任意建议"
        }}
      </span>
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
            <span>确认已给建议</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="arbitrary-killed-section">
      <div class="arbitrary-killed-head">
        <span>本局建议能力已使用</span>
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
  </div>

  <!-- INSTANT EVENT: GOSSIP -->
  <div v-else-if="isGossipPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="gossipRole" :role="gossipRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="bullhorn" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">造谣者</h2>
          <span class="team-pill townsfolk">公开声明</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="gossipWindowInfo.gossipLabel" />
        </p>
      </div>
    </div>

    <div
      v-if="gossipWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          gossipWindowInfo.healthStatus === "both"
            ? "造谣者当前同时中毒且醉酒，今晚可能不触发死亡"
            : gossipWindowInfo.healthStatus === "poisoned"
            ? "造谣者当前处于中毒状态，今晚可能不触发死亡"
            : "造谣者当前处于醉酒状态，今晚可能不触发死亡"
        }}
      </span>
    </div>

    <div class="interactive-zone amnesiac-note-zone">
      <input
        :value="storyteller.gossipNote"
        type="text"
        class="teensy-note-input"
        placeholder="记录今日公开声明（可选）…"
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
  </div>

  <!-- INSTANT EVENT: GOBLIN -->
  <div v-else-if="isGoblinPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion minion">
        <Token v-if="goblinRole" :role="goblinRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="mask" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">哥布林</h2>
          <span class="team-pill minion">被提名宣称</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="goblinWindowInfo.goblinLabel" />
        </p>
      </div>
    </div>

    <div
      v-if="goblinWindowInfo.healthStatus !== 'healthy'"
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          goblinWindowInfo.healthStatus === "both"
            ? "哥布林当前同时中毒且醉酒，被处决不会获胜"
            : goblinWindowInfo.healthStatus === "poisoned"
            ? "哥布林当前处于中毒状态，被处决不会获胜"
            : "哥布林当前处于醉酒状态，被处决不会获胜"
        }}
      </span>
    </div>

    <div v-if="goblinWindowInfo.claimed" class="alert-pill danger compact">
      <font-awesome-icon icon="exclamation-triangle" />
      <span>已公开宣称，今日被处决将使邪恶获胜</span>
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
  </div>

  <!-- INSTANT EVENT: MEZEPHELES SECRET WORD -->
  <div v-else-if="isMezephelesPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion minion">
        <Token v-if="mezephelesRole" :role="mezephelesRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="key" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">灵言师</h2>
          <span class="team-pill minion">秘密词</span>
        </div>
        <p class="instant-sub-meta">
          <SeatText :text="mezephelesWindowInfo.mezephelesLabel" />{{
            mezephelesWindowInfo.secretWord
              ? ` · 秘密词「${mezephelesWindowInfo.secretWord}」`
              : ""
          }}
        </p>
      </div>
    </div>

    <div
      v-if="
        !mezephelesWindowInfo.used &&
        mezephelesWindowInfo.healthStatus !== 'healthy'
      "
      class="alert-pill warning compact"
    >
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        {{
          mezephelesWindowInfo.healthStatus === "both"
            ? "灵言师当前同时中毒且醉酒，能力可能失效"
            : mezephelesWindowInfo.healthStatus === "poisoned"
            ? "灵言师当前处于中毒状态，能力可能失效"
            : "灵言师当前处于醉酒状态，能力可能失效"
        }}
      </span>
    </div>

    <div v-if="!mezephelesWindowInfo.handled" class="interactive-zone">
      <div class="inline-prompt">
        <font-awesome-icon icon="hand-point-right" />
        <span>点选说出秘密词的善良玩家</span>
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
  </div>

  <!-- INSTANT EVENT: BIANLIANSHI DAY MADNESS -->
  <div v-else-if="isBianlianshiPanelActive" class="phase-content instant-event">
    <div class="step-hero">
      <div class="role-medallion townsfolk">
        <Token v-if="bianlianshiRole" :role="bianlianshiRole" />
        <div v-else class="system-sigil">
          <font-awesome-icon icon="theater-masks" />
        </div>
      </div>
      <div class="step-identity">
        <div class="step-title-row">
          <h2 class="role-title">变脸师</h2>
          <span class="team-pill townsfolk">今晚生效</span>
        </div>
        <p class="instant-sub-meta">
          {{ copyText("instantBianlianshiSubMeta") }}
        </p>
      </div>
    </div>

    <div class="interactive-zone bianlianshi-zone">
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
          <span
            v-else-if="actor.pendingRoleName"
            class="bianlianshi-status-tag is-pending"
          >
            今晚：{{ actor.pendingRoleName }}
          </span>
        </div>

        <div v-if="actor.currentGainedRoleName" class="bianlianshi-meta-line">
          当前能力：{{ actor.currentGainedRoleName }}（黄昏失效）
        </div>

        <div class="bianlianshi-role-grid">
          <button
            v-for="role in actor.availableRoles"
            :key="role.id"
            type="button"
            class="bianlianshi-role-btn"
            :class="{
              'is-selected': actor.pendingRoleId === role.id,
              'is-used': role.used,
              'is-outsider': role.team === 'outsider',
            }"
            :disabled="role.used"
            :title="role.used ? `${role.name}（此前已获得）` : role.name"
            @click="
              toggleBianlianshiRole(
                actor.playerIndex,
                role.id,
                actor.pendingRoleId,
              )
            "
          >
            <span>{{ role.name }}</span>
          </button>
        </div>

        <div v-if="actor.pendingRoleId" class="bianlianshi-actor-footer">
          <button
            type="button"
            class="hub-btn secondary bianlianshi-clear-btn"
            @click="clearBianlianshiRole(actor.playerIndex)"
          >
            <span>清除选择</span>
          </button>
        </div>
      </div>

      <div class="hub-actions night-bar">
        <div class="night-bar-right eviltwin-actions">
          <button
            type="button"
            class="hub-btn primary grow"
            @click="$emit('close-bianlianshi')"
          >
            <span>完成</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import Token from "@/components/Token";
import SeatText from "../SeatText";
import { formatPlayerLabel } from "../../engine/rules";
import { AMNESIAC_GUESS_RATINGS } from "../../engine/roles/amnesiac";
import { resolveUiCopy } from "../../copy/storage";

export default {
  name: "InstantEventPanels",
  components: {
    SeatText,
    Token,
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
    ]),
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
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    formatPlayerLabel(index) {
      return formatPlayerLabel(this.players, index);
    },
    reselectEvilTwinPlayer() {
      this.$store.dispatch("storyteller/reselectEvilTwinPlayer");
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
    toggleBianlianshiRole(playerIndex, roleId, currentPendingRoleId) {
      const nextRoleId = currentPendingRoleId === roleId ? "" : roleId;
      this.$store.dispatch("storyteller/setBianlianshiPendingRole", {
        playerIndex,
        roleId: nextRoleId,
      });
    },
    clearBianlianshiRole(playerIndex) {
      this.$store.dispatch("storyteller/setBianlianshiPendingRole", {
        playerIndex,
        roleId: "",
      });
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

.interactive-strip {
  padding: 2px 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: $gold-bright;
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
  gap: 10px;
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

  &.is-pending {
    background: rgba($gold, 0.24);
    border: 1px solid rgba($gold-bright, 0.62);
    color: #fff3cf;
  }

  &.is-inactive {
    background: rgba(180, 126, 48, 0.26);
    border: 1px solid rgba(#f0c36d, 0.52);
    color: #ffe2a8;
  }
}

.bianlianshi-meta-line {
  font-size: 72%;
  color: $ink-muted;
}

.bianlianshi-role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 6px;
}

.bianlianshi-role-btn {
  padding: 6px 6px;
  border-radius: 8px;
  border: 1px solid rgba($gold, 0.26);
  background: rgba(24, 19, 36, 0.72);
  color: $ink;
  font-size: 74%;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    color 140ms ease,
    box-shadow 140ms ease;

  &:hover:not(:disabled) {
    border-color: rgba($gold-bright, 0.65);
    background: rgba($gold, 0.16);
    color: #fff5d6;
  }

  &.is-outsider:not(.is-selected):not(:disabled) {
    border-color: rgba($outsider, 0.4);
  }

  &.is-selected {
    border-color: rgba($gold-bright, 0.92);
    background: linear-gradient(
      135deg,
      rgba($gold, 0.34),
      rgba(48, 34, 14, 0.86)
    );
    color: #fff7dc;
    font-weight: 700;
    box-shadow: 0 0 0 1px rgba($gold-bright, 0.36);
  }

  &.is-used,
  &:disabled {
    opacity: 0.42;
    text-decoration: line-through;
    cursor: not-allowed;
  }
}

.bianlianshi-actor-footer {
  display: flex;
  justify-content: flex-end;
}

.bianlianshi-clear-btn {
  padding: 4px 10px;
  font-size: 70%;
}
</style>
