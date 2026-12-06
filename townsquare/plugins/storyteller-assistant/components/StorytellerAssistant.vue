<template>
  <div class="storyteller-assistant-root">
    <CueDockOverlay v-if="!session.isSpectator" />

    <aside
      v-if="storyteller.enabled"
      class="storyteller-assistant"
      :class="[
        `phase-${storyteller.phase}`,
        `layout-${layoutMode}`,
        currentStep && currentStep.team ? `team-${currentStep.team}` : '',
        {
          collapsed,
          'character-choice-open': showCharacterChoice,
        },
      ]"
    >
      <header @click="collapsed && (collapsed = false)">
        <div class="header-brand">
          <span class="phase-emblem" aria-hidden="true">
            <font-awesome-icon :icon="phaseIcon" />
          </span>
          <div class="header-titles">
            <small>{{
              collapsed
                ? copyText("brandCollapsedHint")
                : copyText("brandTitle")
            }}</small>
            <strong>{{ collapsed ? collapsedSummary : phaseTitle }}</strong>
          </div>
        </div>
        <div class="header-controls" @click.stop>
          <button
            v-if="!collapsed"
            class="header-btn"
            @click="openCopyAdmin"
            title="打开文案配置后台"
            aria-label="打开文案配置后台"
          >
            <font-awesome-icon icon="cog" />
          </button>
          <button
            v-if="!collapsed"
            class="header-btn"
            @click="toggleLayoutMode"
            :title="layoutMode === 'dock' ? '移至圆桌中央' : '停靠右下魔典边栏'"
            :aria-label="
              layoutMode === 'dock' ? '移至圆桌中央' : '停靠右下魔典边栏'
            "
          >
            <font-awesome-icon icon="exchange-alt" />
          </button>
          <button
            class="header-btn"
            @click="collapsed = !collapsed"
            :title="collapsed ? '展开说书助手' : '收起为角标'"
            :aria-label="collapsed ? '展开说书助手' : '收起为角标'"
          >
            <font-awesome-icon
              :icon="collapsed ? 'plus-circle' : 'minus-circle'"
            />
          </button>
          <button
            class="header-btn close"
            @click="toggle(false)"
            title="关闭说书助手"
            aria-label="关闭说书助手"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>
      </header>

      <template v-if="!collapsed">
        <!-- SETUP PHASE -->
        <div v-if="storyteller.phase === 'setup'" class="assistant-body setup">
          <div v-if="edition.id !== 'snv'" class="ledger-alert warning">
            <font-awesome-icon icon="exclamation-triangle" />
            <div>
              <strong>{{ copyText("unsupportedEditionTitle") }}</strong>
              <p>{{ copyText("unsupportedEditionDesc") }}</p>
            </div>
          </div>

          <template v-else>
            <div class="setup-stats">
              <div class="stat-pill">
                <span class="stat-label">已入座</span>
                <strong>{{ players.length }}</strong>
                <small>/ 20</small>
              </div>
              <div class="stat-pill">
                <span class="stat-label">已分配角色</span>
                <strong
                  :class="{
                    ready:
                      players.length >= 5 && assignedCount === players.length,
                  }"
                >
                  {{ assignedCount }}
                </strong>
                <small>/ {{ players.length }}</small>
              </div>
            </div>
            <p class="ledger-note">
              {{ copyText("setupNote") }}
            </p>
          </template>

          <section
            v-if="edition.id === 'snv' && hasEvilTwin"
            class="ledger-card requirement"
            :class="{ complete: isEvilTwinConfigured }"
          >
            <div class="card-title">
              <font-awesome-icon
                :icon="
                  isEvilTwinConfigured ? 'check-square' : 'exclamation-triangle'
                "
              />
              <strong>镜像双子 · 对立双子</strong>
            </div>
            <p v-if="isEvilTwinConfigured" class="card-desc">
              已指定：
              <span class="target-chip">
                {{ formatPlayerLabel(effectiveEvilTwinPlayerIndex) }}
              </span>
            </p>
            <p v-else-if="!evilTwinCandidates.length" class="card-desc warning">
              {{ copyText("evilTwinNoCandidates") }}
            </p>
            <p v-else class="card-desc">
              {{ copyText("evilTwinCardDesc") }}
            </p>
            <button
              v-if="evilTwinCandidates.length"
              class="btn secondary full"
              :class="{ active: storyteller.pendingEvilTwinConfiguration }"
              @click="beginEvilTwinConfiguration"
            >
              <font-awesome-icon icon="hand-point-right" />
              <span>{{
                storyteller.pendingEvilTwinConfiguration
                  ? "请点击魔典中的善良玩家…"
                  : isEvilTwinConfigured
                  ? "重新选择对立双子"
                  : "点选对立双子"
              }}</span>
            </button>
          </section>

          <p v-if="edition.id === 'snv' && !canStart" class="hint-line">
            {{ startHint }}
          </p>

          <div class="actions">
            <button
              v-if="edition.id !== 'snv'"
              class="btn primary grow"
              @click="selectSnv"
            >
              <font-awesome-icon icon="exchange-alt" />
              <span>切换《梦殒春宵》</span>
            </button>
            <template v-else>
              <button
                v-if="players.length < 20"
                class="btn secondary"
                @click="$emit('add-player')"
                title="快速添加一个新座位"
              >
                <font-awesome-icon icon="plus-circle" />
                <span>添加座位</span>
              </button>
              <button
                class="btn primary grow"
                :disabled="!canStart"
                @click="startGame"
              >
                <font-awesome-icon icon="play" />
                <span>开始首夜</span>
              </button>
            </template>
          </div>
        </div>

        <!-- NIGHT PHASE -->
        <div v-else-if="isNight" class="assistant-body night-step">
          <div class="progress-rail" v-if="progress.total">
            <div class="progress-meta">
              <span>夜间进程</span>
              <strong>{{ progress.current }} / {{ progress.total }}</strong>
            </div>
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

          <div
            v-if="storyteller.arbitraryDeathsTonight"
            class="ledger-alert danger"
          >
            <font-awesome-icon icon="skull" />
            <div>
              <strong>{{ copyText("arbitraryDeathsTitle") }}</strong>
              <p>
                {{ copyText("arbitraryDeathsPrefix")
                }}{{ storyteller.arbitraryDeathRecommendation }}
              </p>
            </div>
          </div>

          <section
            v-if="storyteller.pendingEvilTwinConfiguration"
            class="ledger-card selection-card"
          >
            <div class="card-title">
              <font-awesome-icon icon="hand-point-right" />
              <strong>为镜像双子选择对立双子</strong>
            </div>
            <p class="card-desc">{{ copyText("evilTwinSelectingPrompt") }}</p>
          </section>

          <template v-else-if="currentStep">
            <div class="step-hero">
              <div
                class="role-medallion"
                :class="[currentStep.team || 'system']"
              >
                <Token v-if="currentStepRole" :role="currentStepRole" />
                <div v-else class="system-sigil">
                  <font-awesome-icon
                    :icon="
                      currentStep.team === 'demon' ? 'skull' : 'user-friends'
                    "
                  />
                </div>
              </div>
              <div class="step-identity">
                <div class="step-badges">
                  <span :class="['team-pill', currentStep.team]">
                    {{ teamLabel(currentStep.team) }}
                  </span>
                  <span v-if="actorSeatSummary" class="actor-pill">
                    {{ actorSeatSummary }}
                  </span>
                </div>
                <h2 class="role-title">{{ currentStep.roleName }}</h2>
              </div>
            </div>

            <div
              v-if="currentStep.informationPolicy === 'false'"
              class="ledger-alert danger"
            >
              <font-awesome-icon icon="exclamation-triangle" />
              <span>{{ copyText("vortoxAlert") }}</span>
            </div>
            <div
              v-else-if="currentStep.informationPolicy === 'arbitrary'"
              class="ledger-alert warning"
            >
              <font-awesome-icon icon="exclamation-triangle" />
              <span>{{ copyText("drunkPoisonAlert") }}</span>
            </div>
            <div
              v-else-if="currentStep.abilityActive === false"
              class="ledger-alert warning"
            >
              <font-awesome-icon icon="exclamation-triangle" />
              <span>{{ copyText("inactiveAbilityAlert") }}</span>
            </div>

            <div v-if="currentStep.informationHint" class="info-verdict">
              <span class="verdict-label">{{ copyText("verdictLabel") }}</span>
              <strong>{{ currentStep.informationHint }}</strong>
            </div>

            <div v-if="currentStep.reminder" class="parchment-guide">
              <span class="guide-label">{{ copyText("guideLabel") }}</span>
              <p>{{ currentStep.reminder }}</p>
            </div>

            <!-- Interactive step controls -->
            <section
              v-if="showInteractiveCard"
              class="ledger-card selection-card"
            >
              <template v-if="currentStep.roleId === 'philosopher'">
                <div class="card-title">
                  <font-awesome-icon icon="theater-masks" />
                  <strong>{{ copyText("philosopherPrompt") }}</strong>
                </div>
                <div class="inline-actions">
                  <button class="btn secondary grow" @click="skipCurrent">
                    <font-awesome-icon icon="times" />
                    <span>本夜不用</span>
                  </button>
                  <button
                    class="btn primary grow"
                    @click="openPhilosopherChoice"
                  >
                    <font-awesome-icon icon="check" />
                    <span>选择善良角色</span>
                  </button>
                </div>
              </template>

              <template v-else-if="requiresUseConfirmation">
                <div class="card-title">
                  <font-awesome-icon icon="hand-point-right" />
                  <strong>{{ copyText("oncePerGamePrompt") }}</strong>
                </div>
                <div class="inline-actions">
                  <button class="btn secondary grow" @click="skipCurrent">
                    <font-awesome-icon icon="times" />
                    <span>本夜不用</span>
                  </button>
                  <button
                    class="btn primary grow"
                    @click="confirmCurrentAbilityUse"
                  >
                    <font-awesome-icon icon="check" />
                    <span>确认发动</span>
                  </button>
                </div>
              </template>

              <template v-else>
                <div v-if="currentStep.action.players" class="target-tracker">
                  <div class="tracker-head">
                    <span class="tracker-title">
                      <font-awesome-icon icon="hand-point-right" />
                      魔典点选目标
                    </span>
                    <span
                      class="tracker-count"
                      :class="{
                        ready:
                          currentSelection.playerIndexes.length ===
                          currentStep.action.players,
                      }"
                    >
                      {{ currentSelection.playerIndexes.length }} /
                      {{ currentStep.action.players }}
                    </span>
                  </div>
                  <div
                    v-if="currentSelection.playerIndexes.length"
                    class="target-chips"
                  >
                    <span
                      v-for="idx in currentSelection.playerIndexes"
                      :key="idx"
                      class="target-chip"
                    >
                      {{ formatPlayerLabel(idx) }}
                    </span>
                  </div>
                  <p v-else class="tracker-empty">
                    {{ copyText("selectTargetEmptyHint") }}
                  </p>
                </div>

                <div
                  v-if="currentStep.action.characters"
                  class="character-picker-row"
                >
                  <button
                    class="btn secondary full"
                    @click="openCharacterChoice"
                  >
                    <font-awesome-icon icon="theater-masks" />
                    <span>
                      {{
                        selectedActionCharacterName
                          ? `已选角色：${selectedActionCharacterName}（点击更换）`
                          : "选择目标角色"
                      }}
                    </span>
                  </button>
                </div>
              </template>
            </section>

            <div class="actions night-actions">
              <button
                class="btn secondary"
                title="撤销上一步"
                @click="previous"
                :disabled="storyteller.stepIndex === 0"
              >
                <font-awesome-icon icon="undo" />
                <span>上一步</span>
              </button>
              <button
                class="btn secondary"
                title="跳过当前步骤"
                @click="skipCurrent"
              >
                <font-awesome-icon icon="forward" />
                <span>跳过</span>
              </button>
              <button
                v-if="currentStep.roleId !== 'philosopher'"
                class="btn primary grow"
                :disabled="!isActionComplete"
                @click="completeCurrent"
              >
                <font-awesome-icon icon="check" />
                <span>完成</span>
              </button>
            </div>
          </template>

          <template v-else>
            <div class="night-complete">
              <span class="complete-crest">
                <font-awesome-icon icon="sun" />
              </span>
              <h2>{{ copyText("nightCompleteTitle") }}</h2>
              <p>{{ copyText("nightCompleteDesc") }}</p>
            </div>
            <div class="actions">
              <button
                class="btn secondary"
                @click="previous"
                :disabled="!progress.total"
              >
                <font-awesome-icon icon="undo" />
                <span>返回检查</span>
              </button>
              <button class="btn primary grow" @click="beginDay">
                <font-awesome-icon icon="sun" />
                <span>进入黎明</span>
              </button>
            </div>
          </template>
        </div>

        <!-- DAY PHASE -->
        <div v-else-if="storyteller.phase === 'day'" class="assistant-body day">
          <section
            v-if="storyteller.manualStep"
            class="ledger-card selection-card"
          >
            <div class="card-title">
              <font-awesome-icon icon="hand-point-right" />
              <strong>{{ storyteller.manualStep.roleName }} · 公开选择</strong>
            </div>
            <p class="card-desc">
              已选：
              <span class="target-chip">{{ selectedPlayersLabel }}</span>
            </p>
            <div class="inline-actions">
              <button class="btn secondary grow" @click="cancelManualRole">
                <font-awesome-icon icon="times" />
                <span>取消</span>
              </button>
              <button
                class="btn primary grow"
                :disabled="!isActionComplete"
                @click="completeManualRole"
              >
                <font-awesome-icon icon="check" />
                <span>确认选择</span>
              </button>
            </div>
          </section>

          <button
            v-else-if="deadKlutz"
            class="btn secondary full klutz-trigger"
            @click="triggerKlutz"
          >
            <font-awesome-icon icon="hand-point-right" />
            <span>触发呆瓜公开选择</span>
          </button>

          <div v-if="potentialEnd" class="ledger-alert warning">
            <font-awesome-icon icon="exclamation-triangle" />
            <span>{{ potentialEnd }}</span>
          </div>
          <p v-else class="ledger-note">
            {{ copyText("dayDefaultNote") }}
          </p>

          <div v-if="session.nomination" class="nomination-banner">
            <span class="nom-actor">
              {{ formatPlayerLabel(session.nomination[0]) }}
            </span>
            <span class="nom-verb">提名</span>
            <span class="nom-target">
              {{ formatPlayerLabel(session.nomination[1]) }}
            </span>
          </div>

          <div class="note-composer">
            <label for="storyteller-day-note">白天手记</label>
            <div class="note-row">
              <input
                id="storyteller-day-note"
                v-model.trim="dayNote"
                @keyup.enter="addDayNote"
                :placeholder="copyText('dayNotePlaceholder')"
              />
              <button
                class="btn secondary compact"
                @click="addDayNote"
                :disabled="!dayNote"
                title="记录到本局手记"
              >
                <font-awesome-icon icon="clipboard" />
                <span>记下</span>
              </button>
            </div>
          </div>

          <div v-if="recentEvents.length" class="recent-log">
            <div class="log-head">
              <span>近期手记</span>
              <small>共 {{ storyteller.events.length }} 条</small>
            </div>
            <ul>
              <li v-for="event in recentEvents" :key="event.id">
                {{ event.text }}
              </li>
            </ul>
          </div>

          <div class="actions day-actions">
            <button
              class="btn secondary"
              @click="showFinish = !showFinish"
              :class="{ active: showFinish }"
            >
              <font-awesome-icon :icon="showFinish ? 'times' : 'skull'" />
              <span>{{ showFinish ? "取消结局" : "结束对局" }}</span>
            </button>
            <button class="btn primary grow" @click="beginNight">
              <font-awesome-icon icon="cloud-moon" />
              <span>进入夜晚</span>
            </button>
          </div>

          <div v-if="showFinish" class="finish-form">
            <select v-model="winner">
              <option value="">选择获胜阵营</option>
              <option value="善良">善良阵营</option>
              <option value="邪恶">邪恶阵营</option>
            </select>
            <input v-model.trim="resultReason" placeholder="输入获胜原因" />
            <button
              class="btn danger full"
              :disabled="!winner || !resultReason"
              @click="finishGame"
            >
              <font-awesome-icon icon="book-dead" />
              <span>确认结束对局</span>
            </button>
          </div>
        </div>

        <!-- ENDED PHASE -->
        <div v-else class="assistant-body ended">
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
          <div class="actions">
            <button
              v-if="storyteller.endUndo"
              class="btn secondary"
              @click="undoGameEnd"
            >
              <font-awesome-icon icon="undo" />
              <span>撤销终局</span>
            </button>
            <button class="btn primary grow" @click="restartGame">
              <font-awesome-icon icon="redo-alt" />
              <span>重新开始</span>
            </button>
          </div>
        </div>
      </template>
    </aside>

    <CharacterChoiceModal
      v-if="storyteller.enabled && showCharacterChoice"
      :title="characterChoiceTitle"
      :roles="availableActionCharacters"
      :selected-id="pendingCharacterId"
      @select="pendingCharacterId = $event"
      @close="closeCharacterChoice"
      @confirm="confirmCharacterChoice"
    />
  </div>
</template>

<script>
import { mapGetters, mapMutations, mapState } from "vuex";
import Token from "@/components/Token";
import CharacterChoiceModal from "./CharacterChoiceModal";
import CueDockOverlay from "./CueDockOverlay";
import { getEvilTwinPlayerIndex } from "../engine/grimoire";
import { getPlayerAlignment } from "../engine/rules";
import { resolveUiCopy } from "../copy/storage";

const LAYOUT_STORAGE_KEY = "storyteller_layout_mode";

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

const readStoredLayout = () => {
  try {
    const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    return saved === "center" ? "center" : "dock";
  } catch (e) {
    return "dock";
  }
};

export default {
  components: { CharacterChoiceModal, CueDockOverlay, Token },
  data() {
    return {
      collapsed: false,
      layoutMode: readStoredLayout(),
      dayNote: "",
      showFinish: false,
      winner: "",
      resultReason: "",
      showCharacterChoice: false,
      characterChoiceMode: "action",
      pendingCharacterId: "",
    };
  },
  computed: {
    ...mapState(["edition", "grimoire", "session", "roles"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "currentSelection",
      "isActionComplete",
      "progress",
      "potentialEnd",
    ]),
    phaseTitle() {
      if (this.storyteller.phase === "day")
        return `第 ${this.storyteller.day} 天 · 白天`;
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
      if (this.isNight && this.currentStep) {
        return `${this.phaseTitle} · ${this.progress.current}/${this.progress.total} ${this.currentStep.roleName}`;
      }
      return this.phaseTitle;
    },
    isNight() {
      return ["firstNight", "otherNight"].includes(this.storyteller.phase);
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
    actorSeatSummary() {
      if (!this.currentStep) return "";
      const indexes =
        this.currentStep.actorIndexes && this.currentStep.actorIndexes.length
          ? this.currentStep.actorIndexes
          : this.currentStep.playerIndexes || [];
      if (!indexes.length) return "";
      return indexes
        .filter((index) => this.players[index])
        .map((index) => this.formatPlayerLabel(index))
        .join("、");
    },
    requiresUseConfirmation() {
      return Boolean(
        this.currentStep?.action?.confirmBeforeUse &&
          !this.currentSelection.abilityConfirmed,
      );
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
    canStart() {
      return (
        this.players.length >= 5 &&
        this.assignedCount === this.players.length &&
        this.isEvilTwinConfigured
      );
    },
    hasEvilTwin() {
      return this.players.some((player) => player.role.id === "eviltwin");
    },
    evilTwinCandidates() {
      const evilTwin = this.players.find(
        (player) => player.role.id === "eviltwin",
      );
      if (!evilTwin) return [];
      return this.players
        .map((player, index) => ({ player, index }))
        .filter(
          ({ player }) =>
            player !== evilTwin &&
            getPlayerAlignment(player) !== getPlayerAlignment(evilTwin),
        );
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
      if (this.assignedCount !== this.players.length)
        return this.copyText("setupUnassignedHint");
      if (!this.isEvilTwinConfigured) return this.copyText("setupEvilTwinHint");
      return "";
    },
    actionStep() {
      return this.currentStep || this.storyteller.manualStep;
    },
    selectedActionCharacterName() {
      const role = this.roles.get(this.currentSelection.characterId);
      return role ? role.name : "";
    },
    characterChoiceTitle() {
      return this.characterChoiceMode === "philosopher"
        ? "哲学家变身角色"
        : `${this.actionStep.roleName}选择角色`;
    },
    selectedPlayersLabel() {
      if (!this.currentSelection.playerIndexes.length) return "尚未选择";
      return this.currentSelection.playerIndexes
        .map((index) => this.formatPlayerLabel(index))
        .join("、");
    },
    recentEvents() {
      return (this.storyteller.events || []).slice(-3).reverse();
    },
    availableActionCharacters() {
      const action = this.actionStep && this.actionStep.action;
      if (!action || !action.characters) return [];
      const inPlay = new Set(this.players.map((player) => player.role.id));
      return Array.from(this.roles.values()).filter((role) => {
        if (
          this.actionStep.roleId === "philosopher" &&
          role.id === "philosopher"
        )
          return false;
        if (action.characterTeams && !action.characterTeams.includes(role.team))
          return false;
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
  },
  methods: {
    ...mapMutations("storyteller", ["toggle"]),
    copyText(key) {
      return resolveUiCopy(this.storyteller.copyOverrides, key);
    },
    openCopyAdmin() {
      if (typeof window === "undefined") return;
      let query = "";
      if (this.isNight && this.currentStep) {
        if (["minion-info", "demon-info"].includes(this.currentStep.roleId)) {
          query = `?system=${encodeURIComponent(this.currentStep.roleId)}`;
        } else if (this.currentStep.roleId) {
          query = `?role=${encodeURIComponent(this.currentStep.roleId)}`;
        }
      }
      const target = window.open(
        `./assistant-copy.html${query}`,
        "storyteller-copy-admin",
      );
      if (target && typeof target.focus === "function") {
        target.focus();
      }
    },
    teamLabel(team) {
      return teamLabels[team] || "系统";
    },
    formatPlayerLabel(index) {
      const player = this.players[index];
      if (!player) return `${index + 1}号`;
      const seatLabel = `${index + 1}号`;
      const trimmed = (player.name || "").trim();
      if (!trimmed || trimmed === seatLabel) return seatLabel;
      return `${seatLabel} · ${trimmed}`;
    },
    toggleLayoutMode() {
      this.layoutMode = this.layoutMode === "dock" ? "center" : "dock";
      try {
        window.localStorage.setItem(LAYOUT_STORAGE_KEY, this.layoutMode);
      } catch (e) {
        // ignore storage errors
      }
    },
    selectSnv() {
      this.$store.commit("setEdition", { id: "snv" });
    },
    beginEvilTwinConfiguration() {
      this.$store.dispatch("storyteller/beginEvilTwinConfiguration", {
        reason: "setup",
      });
    },
    startGame() {
      if (!this.canStart) return;
      this.$store.commit("players/initializeAlignments");
      this.$store.commit("storyteller/start", {
        roleIds: this.players.map((player) => player.role.id),
        alignments: this.players.map((player) => player.alignment),
      });
      this.$store.dispatch("storyteller/initializeGameEffects");
      if (this.hasEvilTwin) {
        const twin = this.players[this.effectiveEvilTwinPlayerIndex];
        this.$store.commit(
          "storyteller/setEvilTwinPlayer",
          this.effectiveEvilTwinPlayerIndex,
        );
        this.$store.commit("storyteller/addEvent", {
          type: "setup",
          text: `镜像双子的对立双子：${twin.name}（${twin.role.name}）`,
        });
      }
      this.$store.dispatch("setNight", { isNight: true });
      this.$store.commit("toggleGrimoire", false);
    },
    completeCurrent() {
      if (!this.currentStep || !this.isActionComplete) return;
      this.$store.dispatch("storyteller/completeNightStep", this.currentStep);
    },
    skipCurrent() {
      if (!this.currentStep) return;
      this.$store.dispatch("storyteller/skipNightStep", this.currentStep);
      this.closeCharacterChoice();
    },
    previous() {
      this.$store.dispatch("storyteller/undoPreviousNightStep");
      this.closeCharacterChoice();
    },
    selectActionCharacter(characterId) {
      if (!this.actionStep) return;
      this.$store.commit("storyteller/setSelectionCharacter", {
        stepId: this.actionStep.id,
        characterId,
      });
    },
    openPhilosopherChoice() {
      this.characterChoiceMode = "philosopher";
      this.pendingCharacterId = "";
      this.showCharacterChoice = true;
    },
    confirmCurrentAbilityUse() {
      if (!this.currentStep?.action?.confirmBeforeUse) return;
      this.$store.commit(
        "storyteller/confirmSelectionAbility",
        this.currentStep.id,
      );
    },
    openCharacterChoice() {
      this.characterChoiceMode = "action";
      this.pendingCharacterId = this.currentSelection.characterId;
      this.showCharacterChoice = true;
    },
    closeCharacterChoice() {
      this.showCharacterChoice = false;
      this.pendingCharacterId = "";
    },
    confirmCharacterChoice() {
      if (!this.pendingCharacterId) return;
      if (this.characterChoiceMode === "philosopher") {
        this.confirmPhilosopherChoice(this.pendingCharacterId);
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
      this.selectActionCharacter(characterId);
      this.closeCharacterChoice();
      this.completeCurrent();
    },
    triggerKlutz() {
      if (!this.deadKlutz) return;
      this.$store.commit("storyteller/triggerManualRole", {
        role: this.deadKlutz.player.role,
        playerIndex: this.deadKlutz.index,
      });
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
    beginNight() {
      this.$store.dispatch("setNight", {
        isNight: true,
        deadPlayerIndexes: this.players
          .map((player, index) => (player.isDead ? index : -1))
          .filter((index) => index >= 0),
      });
    },
    skipDeadCurrentStep() {
      if (!this.isNight || !this.currentStep || !this.currentStep.skipDead)
        return;
      const stepId = this.currentStep.id;
      this.$nextTick(() => {
        if (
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
    addDayNote() {
      if (!this.dayNote) return;
      this.$store.commit("storyteller/addEvent", {
        type: "day",
        text: this.dayNote,
      });
      this.dayNote = "";
    },
    finishGame() {
      if (!this.winner || !this.resultReason) return;
      this.$store.commit("storyteller/finish", {
        winner: this.winner,
        reason: this.resultReason,
        edition: this.edition.name,
        players: this.players.map((player) => ({
          name: player.name,
          role: player.role.name,
          roleId: player.role.id,
          isDead: player.isDead,
        })),
      });
      this.$store.dispatch("setNight", { isNight: false });
      this.showFinish = false;
    },
    restartGame() {
      this.$store.dispatch("restartGame");
      this.$store.dispatch("setNight", { isNight: false });
      this.winner = "";
      this.resultReason = "";
    },
    undoGameEnd() {
      const stepId =
        this.storyteller.stepHistoryIds[
          this.storyteller.stepHistoryIds.length - 1
        ];
      if (stepId && this.storyteller.stepTransactions[stepId]) {
        this.$store.dispatch("storyteller/undoPreviousNightStep");
      } else {
        this.$store.dispatch("storyteller/undoGameEnd");
      }
    },
    resetAssistantScroll() {
      this.$nextTick(() => {
        const body = this.$el.querySelector(".assistant-body");
        if (body) body.scrollTop = 0;
      });
    },
  },
  watch: {
    "storyteller.phase": "resetAssistantScroll",
    "storyteller.stepIndex": "resetAssistantScroll",
    currentStepId: {
      handler: "skipDeadCurrentStep",
      immediate: true,
    },
    currentStepSkipDead: "skipDeadCurrentStep",
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f3dca8;
$parchment-ink: #efe4cc;
$parchment-muted: rgba(239, 228, 204, 0.72);
$obsidian-bg: rgba(14, 11, 14, 0.88);
$obsidian-surface: rgba(255, 240, 212, 0.045);

.storyteller-assistant-root {
  position: static;
}

.storyteller-assistant {
  position: fixed;
  z-index: 70;
  width: clamp(316px, 26vw, 372px);
  max-height: calc(100dvh - 112px);
  display: flex;
  flex-direction: column;
  color: $parchment-ink;
  border: 2px solid rgba(0, 0, 0, 0.92);
  border-radius: 14px;
  background: radial-gradient(
      120% 60% at 50% 0%,
      rgba($gold, 0.11),
      rgba(14, 11, 14, 0) 64%
    ),
    $obsidian-bg;
  box-shadow:
    inset 0 0 0 1px rgba($gold, 0.3),
    inset 0 1px 0 rgba($gold-bright, 0.22),
    0 18px 42px rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(12px);
  overflow: hidden;
  transition:
    top 220ms ease,
    right 220ms ease,
    bottom 220ms ease,
    left 220ms ease,
    width 220ms ease,
    transform 220ms ease;

  &.layout-dock {
    top: auto;
    bottom: 34px;
    right: 16px;
    transform: none;
  }

  &.layout-center {
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }

  &.phase-firstNight {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba($townsfolk, 0.2),
        rgba(14, 11, 14, 0) 62%
      ),
      $obsidian-bg;
  }

  &.phase-otherNight {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba($demon, 0.2),
        rgba(14, 11, 14, 0) 62%
      ),
      $obsidian-bg;
  }

  &.phase-day {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba(#d99b43, 0.16),
        rgba(14, 11, 14, 0) 62%
      ),
      $obsidian-bg;
  }

  &.collapsed {
    top: auto;
    left: auto;
    right: 16px;
    bottom: 34px;
    width: auto;
    max-width: min(320px, calc(100vw - 32px));
    transform: none;
    border-radius: 999px;

    header {
      border-bottom: none;
      padding: 6px 10px 6px 12px;
      cursor: pointer;
    }
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 12px 9px 14px;
    border-bottom: 1px solid rgba($gold, 0.22);
    background: linear-gradient(180deg, rgba($gold, 0.1), rgba(0, 0, 0, 0.18));
  }

  .header-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .phase-emblem {
    width: 30px;
    height: 30px;
    flex: 0 0 30px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: $gold-bright;
    font-size: 72%;
    border: 1px solid rgba($gold, 0.45);
    background: radial-gradient(
      circle at 35% 30%,
      rgba($gold, 0.26),
      rgba(0, 0, 0, 0.72)
    );
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  }

  &.phase-firstNight .phase-emblem {
    color: #9ec0ff;
    border-color: rgba($townsfolk, 0.75);
    background: radial-gradient(
      circle at 35% 30%,
      rgba($townsfolk, 0.45),
      rgba(0, 0, 0, 0.78)
    );
  }

  &.phase-otherNight .phase-emblem {
    color: #ff9c9c;
    border-color: rgba($demon, 0.75);
    background: radial-gradient(
      circle at 35% 30%,
      rgba($demon, 0.45),
      rgba(0, 0, 0, 0.78)
    );
  }

  .header-titles {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;

    small {
      font-size: 54%;
      letter-spacing: 0.08em;
      color: $gold;
      opacity: 0.88;
    }

    strong {
      font-family: PiratesBay, "Papyrus", serif;
      font-size: 86%;
      letter-spacing: 0.04em;
      color: #fff8e7;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .header-controls {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }

  .header-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid rgba($gold, 0.26);
    background: rgba(0, 0, 0, 0.42);
    color: $parchment-muted;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 66%;
    cursor: pointer;
    transition:
      border-color 160ms ease,
      color 160ms ease,
      background-color 160ms ease;

    &:hover {
      border-color: rgba($gold-bright, 0.75);
      color: $gold-bright;
      background: rgba($gold, 0.14);
    }

    &.close:hover {
      border-color: rgba($demon, 0.8);
      color: #ff9c9c;
      background: rgba($demon, 0.22);
    }
  }

  .assistant-body {
    padding: 12px 14px 14px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    scrollbar-width: thin;
    scrollbar-color: rgba($gold, 0.35) transparent;
  }

  button,
  input,
  select {
    font: inherit;
  }

  /* Grimoire beveled buttons */
  .btn {
    min-height: 36px;
    padding: 6px 12px;
    border-radius: 9px;
    border: 1px solid rgba($gold, 0.34);
    background: linear-gradient(
      180deg,
      rgba(56, 48, 44, 0.85),
      rgba(18, 14, 17, 0.94)
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 240, 212, 0.16),
      0 3px 10px rgba(0, 0, 0, 0.42);
    color: $parchment-ink;
    font-size: 72%;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition:
      border-color 160ms ease,
      background 160ms ease,
      transform 120ms ease,
      box-shadow 160ms ease;

    &:hover:not(:disabled) {
      border-color: rgba($gold-bright, 0.8);
      color: #fff;
      box-shadow:
        inset 0 1px 0 rgba(255, 244, 218, 0.28),
        0 4px 14px rgba(0, 0, 0, 0.56);
    }

    &:active:not(:disabled) {
      transform: translateY(1px);
    }

    &:disabled {
      opacity: 0.38;
      cursor: not-allowed;
    }

    &.primary {
      border-color: rgba(#7aa5ff, 0.75);
      background: linear-gradient(
        180deg,
        rgba($townsfolk, 0.92),
        rgba(#10358a, 0.95)
      );
      color: #fff;

      &:hover:not(:disabled) {
        border-color: #b8d0ff;
        background: linear-gradient(
          180deg,
          rgba(#2b72ff, 0.96),
          rgba(#1543ad, 0.98)
        );
      }
    }

    &.danger {
      border-color: rgba(#ff7a7a, 0.72);
      background: linear-gradient(
        180deg,
        rgba($demon, 0.9),
        rgba(#720303, 0.96)
      );
      color: #fff;
    }

    &.active {
      border-color: $gold-bright;
      box-shadow:
        inset 0 0 0 1px rgba($gold-bright, 0.35),
        0 0 12px rgba($gold, 0.32);
    }

    &.grow {
      flex: 1 1 auto;
    }

    &.full {
      width: 100%;
    }

    &.compact {
      padding: 6px 10px;
    }
  }

  &.phase-otherNight .btn.primary {
    border-color: rgba(#ff8080, 0.75);
    background: linear-gradient(180deg, rgba($demon, 0.9), rgba(#7a0808, 0.96));

    &:hover:not(:disabled) {
      border-color: #ffb2b2;
    }
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  .inline-actions {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }

  /* Setup stats */
  .setup-stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .stat-pill {
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid rgba($gold, 0.22);
    background: $obsidian-surface;
    display: flex;
    align-items: baseline;
    gap: 4px;

    .stat-label {
      font-size: 62%;
      color: $parchment-muted;
      margin-right: auto;
    }

    strong {
      font-size: 102%;
      color: $gold-bright;

      &.ready {
        color: #7ee8b2;
      }
    }

    small {
      font-size: 62%;
      color: $parchment-muted;
    }
  }

  .ledger-note {
    margin: 0;
    font-size: 68%;
    line-height: 1.5;
    color: $parchment-muted;
  }

  .hint-line {
    margin: 0;
    font-size: 66%;
    color: $gold;
    text-align: center;
  }

  /* Progress rail */
  .progress-rail {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .progress-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 60%;
    color: $parchment-muted;

    strong {
      color: $gold-bright;
      letter-spacing: 0.04em;
    }
  }

  .progress-segments {
    display: flex;
    gap: 4px;

    span {
      flex: 1;
      height: 4px;
      border-radius: 99px;
      background: rgba(255, 240, 212, 0.14);
      transition:
        background-color 200ms ease,
        box-shadow 200ms ease;

      &.done {
        background: rgba($gold, 0.72);
      }

      &.active {
        background: $gold-bright;
        box-shadow: 0 0 8px rgba($gold-bright, 0.75);
      }
    }
  }

  .progress-bar {
    height: 4px;
    border-radius: 99px;
    background: rgba(255, 240, 212, 0.14);
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      background: linear-gradient(90deg, $gold, $gold-bright);
      transition: width 200ms ease-out;
    }
  }

  /* Night step hero with genuine Token */
  .step-hero {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px;
    border-radius: 11px;
    border: 1px solid rgba($gold, 0.24);
    background: linear-gradient(135deg, rgba($gold, 0.09), rgba(0, 0, 0, 0.34));
  }

  .role-medallion {
    width: 56px;
    height: 56px;
    flex: 0 0 56px;
    border-radius: 50%;
    padding: 2px;
    pointer-events: none;
    border: 2px solid rgba($gold, 0.55);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.65);

    &.townsfolk {
      border-color: rgba($townsfolk, 0.85);
      box-shadow: 0 0 14px rgba($townsfolk, 0.45);
    }
    &.outsider {
      border-color: rgba($outsider, 0.85);
      box-shadow: 0 0 14px rgba($outsider, 0.4);
    }
    &.minion {
      border-color: rgba($minion, 0.85);
      box-shadow: 0 0 14px rgba($minion, 0.45);
    }
    &.demon {
      border-color: rgba($demon, 0.9);
      box-shadow: 0 0 14px rgba($demon, 0.52);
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
    font-size: 110%;
    color: $gold-bright;
    background: radial-gradient(
      circle at 35% 30%,
      rgba($gold, 0.26),
      rgba(12, 8, 12, 0.92)
    );
  }

  .step-identity {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .step-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .team-pill {
    padding: 1px 7px;
    border-radius: 99px;
    font-size: 56%;
    font-weight: 700;
    letter-spacing: 0.04em;
    border: 1px solid rgba($gold, 0.4);
    background: rgba(0, 0, 0, 0.45);
    color: $gold-bright;

    &.townsfolk {
      color: #8cb5ff;
      border-color: rgba($townsfolk, 0.65);
      background: rgba($townsfolk, 0.18);
    }
    &.outsider {
      color: $outsider;
      border-color: rgba($outsider, 0.6);
      background: rgba($outsider, 0.16);
    }
    &.minion {
      color: #ffad73;
      border-color: rgba($minion, 0.65);
      background: rgba($minion, 0.18);
    }
    &.demon {
      color: #ff8a8a;
      border-color: rgba($demon, 0.7);
      background: rgba($demon, 0.2);
    }
  }

  .actor-pill {
    padding: 1px 7px;
    border-radius: 99px;
    font-size: 58%;
    color: $gold-bright;
    background: rgba($gold, 0.15);
    border: 1px solid rgba($gold, 0.34);
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .role-title {
    margin: 0;
    text-align: left;
    font-family: PiratesBay, "Papyrus", serif;
    font-size: 105%;
    line-height: 1.2;
    color: #fff8e8;
  }

  /* Parchment instruction block */
  .parchment-guide {
    padding: 9px 11px;
    border-radius: 10px;
    border: 1px solid rgba($gold, 0.24);
    background: linear-gradient(
      180deg,
      rgba(243, 224, 184, 0.08),
      rgba(243, 224, 184, 0.03)
    );

    .guide-label {
      display: block;
      margin-bottom: 4px;
      font-size: 56%;
      letter-spacing: 0.08em;
      color: $gold;
    }

    p {
      margin: 0;
      font-size: 72%;
      line-height: 1.55;
      color: #f6ecd7;
    }
  }

  /* Information verdict */
  .info-verdict {
    padding: 8px 11px;
    border-radius: 10px;
    border: 1px solid rgba($gold-bright, 0.48);
    background: rgba($gold, 0.14);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;

    .verdict-label {
      font-size: 58%;
      color: $gold;
      white-space: nowrap;
    }

    strong {
      font-size: 74%;
      color: #fff5d6;
      text-align: right;
    }
  }

  /* Alerts */
  .ledger-alert {
    padding: 8px 10px;
    border-radius: 10px;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 68%;
    line-height: 1.45;

    svg {
      margin-top: 2px;
      flex-shrink: 0;
    }

    strong {
      display: block;
      margin-bottom: 2px;
    }

    p {
      margin: 0;
    }

    &.warning {
      border: 1px solid rgba(#f0b95c, 0.52);
      background: rgba(#804c04, 0.28);
      color: #ffe0a3;
    }

    &.danger {
      border: 1px solid rgba(#ff6e6e, 0.55);
      background: rgba(#7a0c0c, 0.34);
      color: #ffc5c5;
    }
  }

  /* Interactive & requirement cards */
  .ledger-card {
    padding: 10px 11px;
    border-radius: 10px;
    border: 1px solid rgba($gold, 0.3);
    background: rgba(0, 0, 0, 0.32);

    &.requirement {
      border-color: rgba(#f0b95c, 0.5);
      background: rgba(#6e4206, 0.22);

      &.complete {
        border-color: rgba(#6ee7b7, 0.45);
        background: rgba(#0c5439, 0.22);

        .card-title {
          color: #8df0c4;
        }
      }
    }

    &.selection-card {
      border-color: rgba(#6ee7b7, 0.4);
      background: rgba(#0c4734, 0.22);
    }
  }

  .card-title {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 72%;
    color: $gold-bright;
  }

  .card-desc {
    margin: 6px 0 8px;
    font-size: 68%;
    line-height: 1.45;
    color: $parchment-muted;

    &.warning {
      color: #ffd48a;
    }
  }

  .target-tracker {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .tracker-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 66%;
  }

  .tracker-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #93f0c8;
    font-weight: 600;
  }

  .tracker-count {
    padding: 1px 7px;
    border-radius: 99px;
    font-size: 90%;
    color: $parchment-muted;
    background: rgba(0, 0, 0, 0.45);
    border: 1px solid rgba(255, 255, 255, 0.14);

    &.ready {
      color: #93f0c8;
      border-color: rgba(#6ee7b7, 0.55);
      background: rgba(#106144, 0.42);
    }
  }

  .target-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .target-chip {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 99px;
    font-size: 68%;
    font-weight: 600;
    color: #d7ffec;
    border: 1px solid rgba(#6ee7b7, 0.55);
    background: rgba(#0f6246, 0.45);
  }

  .tracker-empty {
    margin: 0;
    font-size: 64%;
    color: rgba(239, 228, 204, 0.65);
  }

  .character-picker-row {
    margin-top: 8px;
  }

  /* Night complete */
  .night-complete {
    text-align: center;
    padding: 8px 4px;

    .complete-crest {
      width: 44px;
      height: 44px;
      margin: 0 auto 8px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: $gold-bright;
      border: 1px solid rgba($gold, 0.55);
      background: radial-gradient(
        circle at 35% 30%,
        rgba($gold, 0.3),
        rgba(0, 0, 0, 0.72)
      );
    }

    h2 {
      font-size: 98%;
      color: #fff6e0;
      margin-bottom: 5px;
    }

    p {
      margin: 0;
      font-size: 68%;
      color: $parchment-muted;
    }
  }

  /* Day phase */
  .nomination-banner {
    padding: 7px 10px;
    border-radius: 10px;
    border: 1px solid rgba($gold, 0.34);
    background: rgba(0, 0, 0, 0.42);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 72%;

    .nom-actor {
      color: #8cb5ff;
      font-weight: 700;
    }
    .nom-verb {
      font-size: 86%;
      color: $parchment-muted;
    }
    .nom-target {
      color: #ff8a8a;
      font-weight: 700;
    }
  }

  .note-composer {
    display: flex;
    flex-direction: column;
    gap: 5px;

    label {
      font-size: 60%;
      letter-spacing: 0.06em;
      color: $gold;
    }
  }

  .note-row {
    display: flex;
    gap: 6px;
  }

  input,
  select {
    width: 100%;
    min-height: 36px;
    padding: 6px 10px;
    color: $parchment-ink;
    font-size: 70%;
    border: 1px solid rgba($gold, 0.3);
    border-radius: 9px;
    background: rgba(8, 6, 9, 0.86);

    &::placeholder {
      color: rgba(239, 228, 204, 0.42);
    }

    &:focus {
      outline: none;
      border-color: $gold-bright;
      box-shadow: 0 0 0 2px rgba($gold, 0.22);
    }
  }

  .recent-log {
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid rgba($gold, 0.18);
    background: rgba(0, 0, 0, 0.28);

    .log-head {
      display: flex;
      justify-content: space-between;
      font-size: 58%;
      color: $gold;
      margin-bottom: 5px;

      small {
        color: $parchment-muted;
      }
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    li {
      font-size: 64%;
      line-height: 1.4;
      color: $parchment-muted;
      padding-left: 8px;
      border-left: 2px solid rgba($gold, 0.38);
    }
  }

  .finish-form {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding-top: 8px;
    border-top: 1px solid rgba($gold, 0.2);
  }

  /* Ended phase */
  .winner-crest {
    text-align: center;
    padding: 12px 10px;
    border-radius: 11px;
    border: 1px solid rgba($gold, 0.35);

    svg {
      font-size: 135%;
      margin-bottom: 6px;
    }

    h2 {
      font-size: 110%;
      margin-bottom: 6px;
    }

    p {
      margin: 0;
      font-size: 72%;
      color: $parchment-muted;
    }

    &.good {
      border-color: rgba($townsfolk, 0.65);
      background: radial-gradient(
        circle at 50% 0%,
        rgba($townsfolk, 0.28),
        rgba(0, 0, 0, 0.35)
      );
      svg,
      h2 {
        color: #9ec0ff;
      }
    }

    &.evil {
      border-color: rgba($demon, 0.7);
      background: radial-gradient(
        circle at 50% 0%,
        rgba($demon, 0.28),
        rgba(0, 0, 0, 0.35)
      );
      svg,
      h2 {
        color: #ff9494;
      }
    }
  }
}

@media (max-width: 820px) {
  .storyteller-assistant {
    &.layout-dock,
    &.layout-center {
      top: auto;
      right: auto;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      width: min(400px, calc(100vw - 24px));
      max-height: 58dvh;
    }

    &.collapsed {
      left: auto;
      right: 12px;
      bottom: 28px;
      transform: none;
      width: auto;
    }
  }
}

@media (max-height: 620px) {
  .storyteller-assistant {
    max-height: calc(100dvh - 76px);

    header {
      padding: 7px 10px;
    }
    .assistant-body {
      padding: 9px 11px 10px;
      gap: 7px;
    }
    .role-medallion {
      width: 46px;
      height: 46px;
      flex-basis: 46px;
    }
    .btn {
      min-height: 32px;
      padding: 4px 9px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .storyteller-assistant,
  .storyteller-assistant * {
    transition: none !important;
  }
}
</style>
