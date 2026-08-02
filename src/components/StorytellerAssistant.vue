<template>
  <aside
    v-if="storyteller.enabled"
    class="storyteller-assistant"
    :class="[
      `phase-${storyteller.phase}`,
      { collapsed, 'character-choice-open': showCharacterChoice },
    ]"
  >
    <header>
      <button
        class="collapse"
        @click="collapsed = !collapsed"
        :title="collapsed ? '展开说书助手' : '收起说书助手'"
      >
        <font-awesome-icon :icon="collapsed ? 'plus-circle' : 'minus-circle'" />
      </button>
      <div>
        <strong>{{ phaseTitle }}</strong>
      </div>
      <button class="close" @click="toggle(false)" title="关闭说书助手">
        <font-awesome-icon icon="times" />
      </button>
    </header>

    <template v-if="!collapsed">
      <div v-if="storyteller.phase === 'setup'" class="assistant-body setup">
        <p v-if="edition.id !== 'snv'" class="warning">
          首版说书助手仅支持《梦殒春宵》。切换剧本后再配置玩家和角色。
        </p>
        <p v-else>{{ setupSummary }}</p>
        <section
          v-if="edition.id === 'snv' && hasEvilTwin"
          class="setup-requirement"
          :class="{ complete: isEvilTwinConfigured }"
        >
          <div class="requirement-title">
            <font-awesome-icon
              :icon="
                isEvilTwinConfigured ? 'check-square' : 'exclamation-triangle'
              "
            />
            <strong>镜像双子需要提前配置</strong>
          </div>
          <p>开始游戏前，请指定一名善良玩家作为对立双子。</p>
          <label>
            <span>对立双子</span>
            <select
              :value="storyteller.setup.evilTwinPlayerIndex"
              @change="configureEvilTwinPlayer(Number($event.target.value))"
            >
              <option :value="-1" disabled>请选择玩家</option>
              <option
                v-for="candidate in evilTwinCandidates"
                :key="candidate.index"
                :value="candidate.index"
              >
                {{ candidate.index + 1 }} 号 {{ candidate.player.name }}（{{
                  candidate.player.role.name
                }}）
              </option>
            </select>
          </label>
          <p v-if="!evilTwinCandidates.length" class="warning">
            当前没有可选的善良玩家，请先检查角色分配。
          </p>
        </section>
        <div class="actions">
          <button
            v-if="edition.id !== 'snv'"
            class="primary"
            @click="selectSnv"
          >
            切换《梦殒春宵》
          </button>
          <button
            v-else
            class="primary"
            :disabled="!canStart"
            @click="startGame"
          >
            开始首夜
          </button>
          <button @click="openPlayers">添加玩家</button>
          <button @click="openRoles" :disabled="players.length < 5">
            分配角色
          </button>
          <button
            v-if="storyteller.history.length"
            @click="showHistory = !showHistory"
          >
            <font-awesome-icon icon="book-dead" /> 历史记录
          </button>
        </div>
        <p v-if="edition.id === 'snv' && !canStart" class="hint">
          {{ startHint }}
        </p>
        <ol v-if="showHistory" class="history">
          <li v-for="game in storyteller.history" :key="game.id">
            <strong>{{ game.winner }}胜</strong>
            <span
              >{{ game.edition }} · {{ game.days }} 天 ·
              {{ formatDate(game.endedAt) }}</span
            >
          </li>
        </ol>
      </div>

      <div v-else-if="isNight" class="assistant-body night-step">
        <div class="progress" v-if="progress.total">
          <span
            :style="{ width: `${(progress.current / progress.total) * 100}%` }"
          ></span>
        </div>
        <template v-if="currentStep">
          <div class="step-meta">
            <span :class="['team', currentStep.team]">{{
              currentStep.roleName
            }}</span>
            <span>{{ progress.current }} / {{ progress.total }}</span>
          </div>
          <p
            v-if="!currentStep.action && currentStep.reminder"
            class="reminder"
          >
            {{ currentStep.reminder }}
          </p>
          <section
            v-if="
              currentStep.roleId === 'philosopher' ||
              (currentStep.action && currentStep.action.characters)
            "
            class="action-selection"
          >
            <template v-if="currentStep.roleId === 'philosopher'">
              <strong>是否使用技能？</strong>
              <div class="choice-actions">
                <button @click="skipCurrent">否</button>
                <button class="primary" @click="openPhilosopherChoice">
                  是
                </button>
              </div>
            </template>
            <template v-else>
              <button class="role-choice-trigger" @click="openCharacterChoice">
                {{ selectedActionCharacterName || "选择角色" }}
              </button>
            </template>
          </section>
          <div class="actions">
            <button
              v-if="currentStep.roleId !== 'philosopher'"
              class="icon-action"
              title="上一步"
              aria-label="上一步"
              @click="previous"
              :disabled="storyteller.stepIndex === 0"
            >
              <font-awesome-icon icon="undo" />
            </button>
            <button
              class="icon-action"
              title="跳过"
              aria-label="跳过"
              @click="skipCurrent"
            >
              <font-awesome-icon icon="forward" />
            </button>
            <button
              v-if="currentStep.roleId !== 'philosopher'"
              class="primary icon-action"
              title="完成"
              aria-label="完成"
              :disabled="!isActionComplete"
              @click="completeCurrent"
            >
              <font-awesome-icon icon="check-square" />
            </button>
          </div>
        </template>
        <template v-else>
          <h2>本夜流程已完成</h2>
          <p>检查魔典中的死亡与状态标记，然后唤醒所有玩家。</p>
          <div class="actions">
            <button
              class="icon-action"
              title="返回检查"
              aria-label="返回检查"
              @click="previous"
              :disabled="!progress.total"
            >
              <font-awesome-icon icon="undo" />
            </button>
            <button class="primary" @click="beginDay">进入黎明</button>
          </div>
        </template>
      </div>

      <div v-else-if="storyteller.phase === 'day'" class="assistant-body day">
        <section v-if="storyteller.manualStep" class="action-selection manual">
          <strong>{{ storyteller.manualStep.roleName }}公开选择</strong>
          <div class="actions">
            <button @click="cancelManualRole">取消</button>
            <button
              class="primary"
              :disabled="!isActionComplete"
              @click="completeManualRole"
            >
              确认选择
            </button>
          </div>
        </section>
        <button
          v-else-if="deadKlutz"
          class="manual-trigger"
          @click="triggerKlutz"
        >
          触发呆瓜公开选择
        </button>
        <p v-if="potentialEnd" class="warning">{{ potentialEnd }}</p>
        <p v-else>
          在圆桌上记录死亡、提名与投票。所有状态都可以直接在原魔典中修正。
        </p>
        <div v-if="session.nomination" class="nomination">
          <strong>{{ players[session.nomination[0]].name }}</strong>
          <span>提名</span>
          <strong>{{ players[session.nomination[1]].name }}</strong>
        </div>
        <label>
          <span>白天事件记录</span>
          <input
            v-model.trim="dayNote"
            @keyup.enter="addDayNote"
            placeholder="记录私聊信息、疯狂判定或特殊处决"
          />
        </label>
        <div class="actions">
          <button @click="addDayNote" :disabled="!dayNote">添加记录</button>
          <button @click="showFinish = !showFinish">结束对局</button>
          <button class="primary" @click="beginNight">入夜</button>
        </div>
        <div v-if="showFinish" class="finish-form">
          <select v-model="winner">
            <option value="">选择获胜阵营</option>
            <option value="善良">善良阵营</option>
            <option value="邪恶">邪恶阵营</option>
          </select>
          <input v-model.trim="resultReason" placeholder="结束原因" />
          <button
            class="danger"
            :disabled="!winner || !resultReason"
            @click="finishGame"
          >
            确认结束并存档
          </button>
        </div>
      </div>

      <div v-else class="assistant-body ended">
        <h2>{{ storyteller.winner }}阵营获胜</h2>
        <p>{{ storyteller.resultReason }}</p>
        <div class="actions">
          <button @click="showHistory = !showHistory">
            <font-awesome-icon icon="book-dead" /> 历史记录
          </button>
          <button class="primary" @click="newGame">准备新对局</button>
        </div>
        <ol v-if="showHistory" class="history">
          <li v-for="game in storyteller.history" :key="game.id">
            <strong>{{ game.winner }}胜</strong>
            <span
              >{{ game.edition }} · {{ game.days }} 天 ·
              {{ formatDate(game.endedAt) }}</span
            >
          </li>
        </ol>
      </div>
    </template>

    <CharacterChoiceModal
      v-if="showCharacterChoice"
      :title="characterChoiceTitle"
      :roles="availableActionCharacters"
      :selected-id="pendingCharacterId"
      @select="pendingCharacterId = $event"
      @close="closeCharacterChoice"
      @confirm="confirmCharacterChoice"
    />
  </aside>
</template>

<script>
import { mapGetters, mapMutations, mapState } from "vuex";
import CharacterChoiceModal from "./modals/CharacterChoiceModal";

const phaseNames = {
  setup: "对局准备",
  firstNight: "首夜",
  day: "白天",
  otherNight: "夜晚",
  ended: "对局结束",
};

export default {
  components: { CharacterChoiceModal },
  data() {
    return {
      collapsed: false,
      dayNote: "",
      showFinish: false,
      showHistory: false,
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
    isNight() {
      return ["firstNight", "otherNight"].includes(this.storyteller.phase);
    },
    currentStepId() {
      return this.currentStep ? this.currentStep.id : "";
    },
    currentStepSkipDead() {
      return Boolean(this.currentStep && this.currentStep.skipDead);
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
      return this.players
        .map((player, index) => ({ player, index }))
        .filter(({ player }) =>
          ["townsfolk", "outsider"].includes(player.role.team),
        );
    },
    isEvilTwinConfigured() {
      if (!this.hasEvilTwin) return true;
      return this.evilTwinCandidates.some(
        ({ index }) => index === this.storyteller.setup.evilTwinPlayerIndex,
      );
    },
    setupSummary() {
      return `已添加 ${this.players.length} 名玩家，已分配 ${this.assignedCount} 个角色。请同时确认三个恶魔伪装。`;
    },
    startHint() {
      if (this.players.length < 5) return "至少需要 5 名玩家。";
      if (this.assignedCount !== this.players.length)
        return "请为每名玩家分配角色。";
      if (!this.isEvilTwinConfigured) return "请先为镜像双子指定对立双子。";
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
        .map((index) => `${index + 1} 号 ${this.players[index].name}`)
        .join("、");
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
      const index = this.players.findIndex(
        (player) => player.role.id === "klutz" && player.isDead,
      );
      return index < 0 ? null : { player: this.players[index], index };
    },
  },
  methods: {
    ...mapMutations("storyteller", ["toggle"]),
    selectSnv() {
      this.$store.commit("setEdition", { id: "snv" });
    },
    openPlayers() {
      this.$emit("add-player");
    },
    openRoles() {
      this.$store.commit("toggleModal", "roles");
    },
    configureEvilTwinPlayer(playerIndex) {
      this.$store.commit("storyteller/setEvilTwinPlayer", playerIndex);
      this.syncEvilTwinReminder();
    },
    syncEvilTwinReminder() {
      this.$store.commit("players/clearStorytellerReminder", {
        key: "setup-evil-twin",
        role: "eviltwin",
      });
      const playerIndex = this.storyteller.setup.evilTwinPlayerIndex;
      const evilTwin = this.players.find(
        (player) => player.role.id === "eviltwin",
      );
      if (!evilTwin || playerIndex < 0 || !this.players[playerIndex]) return;
      this.$store.commit("players/setStorytellerReminder", {
        playerIndex,
        reminder: {
          role: "eviltwin",
          imageAlt: "eviltwin",
          name: evilTwin.role.reminders[0],
          storytellerKey: "setup-evil-twin",
        },
      });
    },
    startGame() {
      if (!this.canStart) return;
      this.$store.commit("storyteller/start");
      if (this.hasEvilTwin) {
        const twin = this.players[this.storyteller.setup.evilTwinPlayerIndex];
        this.syncEvilTwinReminder();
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
      if (this.currentStep.action) {
        const selectedPlayers = this.currentStep.action.players
          ? this.selectedPlayersLabel
          : "";
        const character = this.currentSelection.characterId
          ? this.roles.get(this.currentSelection.characterId).name
          : "";
        const selection = [selectedPlayers, character]
          .filter(Boolean)
          .join("；角色：");
        this.$store.commit("storyteller/addEvent", {
          type: "night",
          text: `${this.currentStep.roleName}确认选择：${selection}`,
          details: { stepId: this.currentStep.id },
        });
      }
      if (
        this.currentStep.team === "demon" &&
        this.currentSelection.playerIndexes.length
      ) {
        const target = this.players[this.currentSelection.playerIndexes[0]];
        this.$store.commit("players/update", {
          player: target,
          property: "isDead",
          value: true,
        });
      }
      this.$store.commit("storyteller/completeStep", this.currentStep.id);
    },
    skipCurrent() {
      if (!this.currentStep) return;
      this.$store.commit("players/clearStorytellerReminder", {
        key: this.currentStep.id,
      });
      this.$store.commit("storyteller/skipStep", this.currentStep.id);
      this.closeCharacterChoice();
    },
    previous() {
      if (this.currentStep) {
        this.$store.commit("players/clearStorytellerReminder", {
          key: this.currentStep.id,
        });
      }
      this.$store.commit("storyteller/previousStep");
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
      const step = this.currentStep;
      const philosopher = this.players[step.actorIndexes[0]];
      const inPlayPlayerIndex = this.players.findIndex(
        (player) => player.role.id === characterId,
      );
      this.selectActionCharacter(characterId);
      this.$store.commit("players/clearStorytellerReminder", {
        key: step.id,
      });
      if (inPlayPlayerIndex >= 0 && philosopher.role.reminders[0]) {
        this.$store.commit("players/setStorytellerReminder", {
          playerIndex: inPlayPlayerIndex,
          reminder: {
            role: "philosopher",
            imageAlt: "philosopher",
            name: philosopher.role.reminders[0],
            storytellerKey: step.id,
          },
        });
      }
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
      this.$store.commit("storyteller/finishManualRole");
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
          this.$store.commit("storyteller/skipStep", stepId);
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
    newGame() {
      this.$store.commit("storyteller/newGame");
      this.$store.dispatch("setNight", { isNight: false });
      this.winner = "";
      this.resultReason = "";
    },
    resetAssistantScroll() {
      this.$nextTick(() => {
        const body = this.$el.querySelector(".assistant-body");
        if (body) body.scrollTop = 0;
      });
    },
    formatDate(date) {
      return new Date(date).toLocaleDateString("zh-CN");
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
@import "../vars.scss";

.storyteller-assistant {
  position: fixed;
  z-index: 70;
  top: 50%;
  left: 50%;
  width: clamp(280px, 22vw, 360px);
  max-height: min(340px, 44vh);
  transform: translate(-50%, -50%);
  color: #fff;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-radius: 12px;
  background: rgba(5, 9, 16, 0.94);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  backdrop-filter: blur(10px);

  &.collapsed {
    width: min(280px, 22vw);
  }
  &.character-choice-open {
    overflow: visible;
  }

  header {
    min-height: 48px;
    display: grid;
    grid-template-columns: 36px 1fr 36px;
    align-items: center;
    gap: 8px;
    padding: 5px 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.16);
    background: linear-gradient(
      90deg,
      rgba($townsfolk, 0.45),
      rgba(0, 0, 0, 0.2) 48%,
      rgba($demon, 0.45)
    );

    div {
      display: flex;
      flex-direction: column;
      text-align: center;
      line-height: 1.15;
    }
    small {
      opacity: 0.72;
      font-size: 55%;
    }
    strong {
      font-family: PiratesBay, sans-serif;
      letter-spacing: 1px;
    }
  }

  button,
  input,
  select {
    font: inherit;
  }
  button {
    min-height: 36px;
    padding: 5px 12px;
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.32);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.08);
    cursor: pointer;
    &:hover:not(:disabled) {
      border-color: #fff;
      background: rgba(255, 255, 255, 0.15);
    }
    &:active:not(:disabled) {
      transform: translateY(1px);
    }
    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    &.primary {
      background: #1655ce;
      border-color: #5d8fff;
    }
    &.danger {
      background: #a20d0d;
      border-color: #ef6d6d;
    }
  }
  .collapse,
  .close {
    padding: 0;
    min-height: 34px;
  }

  .assistant-body {
    max-height: calc(min(340px, 44vh) - 50px);
    padding: 12px 16px 14px;
    overflow-y: auto;
  }
  .setup-requirement {
    margin: 10px 0 12px;
    padding: 10px 12px;
    border: 1px solid rgba(255, 197, 94, 0.6);
    border-radius: 8px;
    background: rgba(112, 65, 0, 0.25);

    &.complete {
      border-color: rgba(98, 194, 132, 0.65);
      background: rgba(18, 91, 50, 0.22);
    }
    p {
      margin: 4px 0 8px;
    }
    label {
      margin: 6px 0 0;
    }
  }
  .requirement-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 75%;
    color: #ffd28b;
  }
  .setup-requirement.complete .requirement-title {
    color: #91e1ad;
  }
  p {
    margin: 4px 0 12px;
    font-size: 75%;
    line-height: 1.45;
  }
  h2 {
    margin: 4px 0 8px;
    font-family: inherit;
    text-align: left;
    font-size: 105%;
    font-weight: 700;
  }
  .warning {
    color: #ffd28b;
  }
  .hint {
    opacity: 0.65;
    font-size: 65%;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
  }
  .icon-action {
    flex: 0 0 38px;
    width: 38px;
    padding: 5px;
  }

  .progress {
    height: 4px;
    margin: -12px -16px 10px;
    background: rgba(255, 255, 255, 0.12);
  }
  .progress span {
    display: block;
    height: 100%;
    background: $townsfolk;
    transition: width 180ms ease-out;
  }
  .step-meta {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    font-size: 65%;
    opacity: 0.8;
  }
  .team {
    font-weight: 700;
    &.townsfolk {
      color: #79a5ff;
    }
    &.outsider {
      color: $outsider;
    }
    &.minion {
      color: #ffad73;
    }
    &.demon {
      color: #ff7777;
    }
  }
  .reminder {
    max-height: 26vh;
    overflow: auto;
  }
  .action-selection {
    margin: 8px 0 10px;
    padding: 9px 10px;
    border: 1px solid rgba(104, 240, 176, 0.5);
    border-radius: 8px;
    background: rgba(20, 100, 70, 0.2);

    > strong {
      color: #82f5bd;
      font-size: 72%;
    }
    p {
      margin: 5px 0;
    }
    label {
      margin-bottom: 0;
    }
  }
  .choice-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 8px;
  }
  .role-choice-trigger {
    width: 100%;
    margin-top: 2px;
    border-color: rgba(121, 165, 255, 0.65);
  }
  .manual-trigger {
    margin-bottom: 10px;
    border-color: rgba(104, 240, 176, 0.6);
  }

  label {
    display: block;
    margin: 10px 0;
  }
  label span {
    display: block;
    margin-bottom: 4px;
    font-size: 60%;
    opacity: 0.7;
  }
  input,
  select {
    width: 100%;
    min-height: 38px;
    padding: 6px 9px;
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    background: #101722;
    &::placeholder {
      color: rgba(255, 255, 255, 0.5);
    }
    &:focus {
      outline: 2px solid #79a5ff;
      outline-offset: 1px;
    }
  }
  .nomination {
    display: flex;
    justify-content: center;
    gap: 10px;
    margin: 8px 0;
    color: #ddd;
  }
  .nomination strong:first-child {
    color: #79a5ff;
  }
  .nomination strong:last-child {
    color: #ff7777;
  }
  .finish-form {
    display: grid;
    grid-template-columns: 130px 1fr auto;
    gap: 8px;
    margin-top: 10px;
  }
  .history {
    max-height: 25vh;
    overflow: auto;
    margin: 10px 0 0;
    padding-left: 22px;
    font-size: 65%;
  }
  .history li {
    margin: 5px 0;
  }
  .history span {
    margin-left: 8px;
    opacity: 0.65;
  }
}

@media (max-width: 700px) {
  .storyteller-assistant {
    top: 50%;
    bottom: auto;
    left: 50%;
    transform: translate(-50%, -50%);
    width: calc(100vw - 96px);
    max-height: 44dvh;
    overflow: auto;
    font-size: 0.9em;
    &.collapsed {
      width: min(280px, calc(100vw - 96px));
    }
    .assistant-body {
      max-height: calc(44dvh - 50px);
      padding: 10px 12px 12px;
    }
    .progress {
      margin: -10px -12px 8px;
    }
    .finish-form {
      grid-template-columns: 1fr;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .storyteller-assistant * {
    transition: none !important;
  }
}
</style>
