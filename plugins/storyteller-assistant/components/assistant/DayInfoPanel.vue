<template>
  <InstantEventPanelShell
    tone="townsfolk"
    :role="roles.get(info.roleId)"
    :fallback-icon="juggler ? 'hand-point-right' : 'book-open'"
    :title="juggler ? '杂耍艺人' : '博学者'"
    :pill-text="eventLabel"
  >
    <template #subtitle>
      <p class="instant-sub-meta">
        <SeatText :text="info.label" />
      </p>
    </template>

    <!-- Status Warning (Drunk / Poisoned / Marionette) -->
    <div v-if="statusWarning" class="alert-pill warning compact">
      <font-awesome-icon icon="exclamation-triangle" />
      <span>{{ statusWarning }}</span>
    </div>

    <!-- ==================== JUGGLER ==================== -->
    <div v-if="juggler" class="day-info-body juggler-body" @keydown.stop>
      <!-- Draft / Editing Mode -->
      <template v-if="!info.handled">
        <div
          class="juggler-guide-strip"
          :class="{ 'is-full': draftGuesses.length >= 5 }"
        >
          <span class="guide-left">
            <font-awesome-icon
              :icon="draftGuesses.length >= 5 ? 'check' : 'hand-point-right'"
            />
            <span>
              {{
                draftGuesses.length >= 5
                  ? "已达 5 组猜测上限"
                  : "点选圆桌玩家，再选猜测角色"
              }}
            </span>
          </span>
          <span class="guide-counter" :class="{ ready: draftGuesses.length > 0 }">
            {{ draftGuesses.length }} / 5
          </span>
        </div>

        <div v-if="draftGuesses.length" class="juggler-list">
          <div
            v-for="(guess, idx) in draftGuesses"
            :key="`${guess.index}-${guess.roleId}-${idx}`"
            class="juggler-row"
            :class="{
              'is-correct': isGuessCorrect(guess),
              'is-wrong': !isGuessCorrect(guess),
            }"
          >
            <span class="juggler-seat">
              <SeatText :text="formatSeatLabel(guess.index)" />
            </span>
            <span class="juggler-arrow" aria-hidden="true">→</span>
            <button
              type="button"
              class="juggler-role-btn"
              :class="roleTeam(guess.roleId)"
              title="点击更换猜测角色"
              @click="editGuessRole(idx)"
            >
              <span
                v-if="roleIconUrl(guess.roleId)"
                class="mini-role-icon"
                :style="{ backgroundImage: `url(${roleIconUrl(guess.roleId)})` }"
              ></span>
              <span class="mini-role-name">{{ roleName(guess.roleId) }}</span>
            </button>
            <span
              class="juggler-verdict"
              :class="isGuessCorrect(guess) ? 'is-hit' : 'is-miss'"
              :title="isGuessCorrect(guess) ? '与当前真实角色一致' : '与当前真实角色不符'"
            >
              <font-awesome-icon :icon="isGuessCorrect(guess) ? 'check' : 'times'" />
            </span>
            <button
              type="button"
              class="juggler-remove-btn"
              title="移除此条猜测"
              aria-label="移除此条猜测"
              @click="removeGuess(idx)"
            >
              <font-awesome-icon icon="times" />
            </button>
          </div>
        </div>

        <div v-else class="juggler-empty-box">
          点击魔典外圈玩家座位添加猜测（最多 5 组，同座位可猜不同角色）
        </div>

        <div v-if="draftGuesses.length" class="juggler-summary-bar">
          <span class="summary-label">当前命中</span>
          <strong class="summary-count">
            {{ count }} <small>/ {{ draftGuesses.length }}</small>
          </strong>
        </div>

        <div class="hub-actions night-bar">
          <div class="night-bar-right eviltwin-actions">
            <button
              v-if="draftGuesses.length"
              type="button"
              class="hub-btn secondary"
              @click="clearDraft"
            >
              <font-awesome-icon icon="times" />
              <span>清空</span>
            </button>
            <button
              type="button"
              class="hub-btn primary grow"
              :disabled="!valid"
              @click="save(false)"
            >
              <font-awesome-icon icon="check" />
              <span>确认猜测</span>
            </button>
          </div>
        </div>
      </template>

      <!-- Confirmed Mode -->
      <template v-else>
        <div class="juggler-list is-locked">
          <div
            v-for="(guess, idx) in info.record.guesses"
            :key="`${guess.index}-${guess.roleId}-${idx}`"
            class="juggler-row is-locked"
            :class="guess.correct ? 'is-correct' : 'is-wrong'"
          >
            <span class="juggler-seat">
              <SeatText :text="guess.label" />
            </span>
            <span class="juggler-arrow" aria-hidden="true">→</span>
            <span class="juggler-role-badge" :class="roleTeam(guess.roleId)">
              <span
                v-if="roleIconUrl(guess.roleId)"
                class="mini-role-icon"
                :style="{ backgroundImage: `url(${roleIconUrl(guess.roleId)})` }"
              ></span>
              <span class="mini-role-name">{{ roleName(guess.roleId) }}</span>
            </span>
            <span
              class="juggler-verdict-pill"
              :class="guess.correct ? 'is-hit' : 'is-miss'"
            >
              {{ guess.correct ? "猜中" : "未中" }}
            </span>
          </div>
        </div>

        <div class="confirmed-footer-bar">
          <span class="confirmed-summary">
            今夜将告知 <strong class="gold-num">{{ info.record.count }}</strong>
          </span>
          <button
            type="button"
            class="arbitrary-undo-btn"
            title="撤销杂耍艺人猜测并重新编辑"
            aria-label="撤销杂耍艺人猜测并重新编辑"
            @click="save(true)"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>
      </template>
    </div>

    <!-- ==================== SAVANT ==================== -->
    <div v-else class="day-info-body savant-body" @keydown.stop>
      <!-- Multi-day Pill Tabs -->
      <div v-if="past.length" class="savant-day-tabs" role="tablist" aria-label="信息记录">
        <button
          type="button"
          role="tab"
          class="savant-day-tab"
          :class="{ 'is-active': selectedDay === 0 }"
          :aria-selected="selectedDay === 0"
          @click="selectedDay = 0"
        >
          今日
        </button>
        <button
          v-for="entry in past"
          :key="entry.day"
          type="button"
          role="tab"
          class="savant-day-tab"
          :class="{ 'is-active': selectedDay === entry.day }"
          :aria-selected="selectedDay === entry.day"
          @click="selectedDay = entry.day"
        >
          第 {{ entry.day }} 天
        </button>
      </div>

      <!-- Editable Today View -->
      <template v-if="!shown">
        <div class="savant-cards">
          <div
            class="savant-card"
            :class="trueIndex === 0 ? 'is-true' : 'is-false'"
          >
            <button
              type="button"
              class="savant-truth-tag"
              :class="trueIndex === 0 ? 'is-true' : 'is-false'"
              title="点击切换真假"
              @click="swapTruth"
            >
              <font-awesome-icon :icon="trueIndex === 0 ? 'check' : 'times'" />
              <span>{{ trueIndex === 0 ? "真" : "假" }}</span>
            </button>
            <textarea
              v-model="statements[0]"
              class="savant-input"
              rows="2"
              :placeholder="trueIndex === 0 ? '输入为真的信息…' : '输入为假的信息…'"
            />
          </div>

          <div class="savant-swap-divider">
            <button
              type="button"
              class="savant-swap-btn"
              title="对调两条信息的真假标记"
              @click="swapTruth"
            >
              <font-awesome-icon icon="exchange-alt" />
              <span>对调真假</span>
            </button>
          </div>

          <div
            class="savant-card"
            :class="trueIndex === 1 ? 'is-true' : 'is-false'"
          >
            <button
              type="button"
              class="savant-truth-tag"
              :class="trueIndex === 1 ? 'is-true' : 'is-false'"
              title="点击切换真假"
              @click="swapTruth"
            >
              <font-awesome-icon :icon="trueIndex === 1 ? 'check' : 'times'" />
              <span>{{ trueIndex === 1 ? "真" : "假" }}</span>
            </button>
            <textarea
              v-model="statements[1]"
              class="savant-input"
              rows="2"
              :placeholder="trueIndex === 1 ? '输入为真的信息…' : '输入为假的信息…'"
            />
          </div>
        </div>

        <div class="hub-actions night-bar">
          <div class="night-bar-right eviltwin-actions">
            <button
              type="button"
              class="hub-btn primary grow"
              :disabled="!valid"
              @click="save(false)"
            >
              <font-awesome-icon icon="check" />
              <span>确认已告知</span>
            </button>
          </div>
        </div>
      </template>

      <!-- Read-only View (Today Confirmed or Past Day) -->
      <template v-else>
        <div class="savant-cards is-readonly">
          <div
            v-for="i in [0, 1]"
            :key="i"
            class="savant-card is-readonly"
            :class="shown.trueIndex === i ? 'is-true' : 'is-false'"
          >
            <span
              class="savant-truth-tag is-static"
              :class="shown.trueIndex === i ? 'is-true' : 'is-false'"
            >
              <font-awesome-icon :icon="shown.trueIndex === i ? 'check' : 'times'" />
              <span>{{ shown.trueIndex === i ? "真" : "假" }}</span>
            </span>
            <p class="savant-text">{{ shown.statements[i] }}</p>
          </div>
        </div>

        <div v-if="!selectedDay" class="confirmed-footer-bar">
          <span class="confirmed-summary">今日信息已告知</span>
          <button
            type="button"
            class="arbitrary-undo-btn"
            title="撤销博学者今日信息并重新编辑"
            aria-label="撤销博学者今日信息并重新编辑"
            @click="undoSavantToday"
          >
            <font-awesome-icon icon="undo" />
            <span>撤销</span>
          </button>
        </div>

        <div v-else class="confirmed-footer-bar is-history">
          <span class="confirmed-summary">第 {{ selectedDay }} 天私密记录</span>
          <button
            type="button"
            class="arbitrary-undo-btn"
            @click="selectedDay = 0"
          >
            <span>返回今日</span>
          </button>
        </div>
      </template>
    </div>
  </InstantEventPanelShell>
</template>

<script>
import { mapState } from "vuex";
import { resolveUiCopy } from "../../copy/storage";
import { formatPlayerLabel, getPlayerRealRoleId } from "../../engine/rules";
import InstantEventPanelShell from "./InstantEventPanelShell";
import SeatText from "../SeatText";

export default {
  name: "DayInfoPanel",
  components: {
    InstantEventPanelShell,
    SeatText,
  },
  props: {
    info: {
      type: Object,
      required: true,
    },
  },
  data() {
    const record = this.info.record;
    return {
      statements: record?.statements?.slice() || ["", ""],
      trueIndex: record?.trueIndex ?? 0,
      selectedDay: 0,
    };
  },
  computed: {
    ...mapState(["roles", "grimoire"]),
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    juggler() {
      return this.info.roleId === "juggler";
    },
    eventLabel() {
      return resolveUiCopy(
        this.storyteller.copyOverrides,
        this.juggler ? "instantJugglerLabel" : "instantSavantLabel",
      );
    },
    statusWarning() {
      if (this.info.isMarionette) {
        return this.juggler
          ? "提线木偶假能力，今夜可告知任意数字"
          : "提线木偶假能力，可给出任意两条信息";
      }
      const healthMap = {
        both: "醉酒且中毒",
        poisoned: "中毒",
        drunk: "醉酒",
      };
      const healthText = healthMap[this.info.healthStatus];
      if (!healthText) return "";
      return this.juggler
        ? `当前${healthText}，今夜可告知任意数字`
        : `当前${healthText}，可给出任意两条信息`;
    },
    draftGuesses() {
      return this.storyteller.jugglerDraftGuesses || [];
    },
    count() {
      if (this.info.record) return this.info.record.count;
      return this.draftGuesses.filter((g) => this.isGuessCorrect(g)).length;
    },
    valid() {
      if (!this.juggler) {
        return this.statements.every((s) => typeof s === "string" && s.trim());
      }
      if (!this.draftGuesses.length || this.draftGuesses.length > 5) return false;
      const seen = new Set();
      return this.draftGuesses.every((g) => {
        if (!Number.isInteger(g.index) || g.index < 0 || !g.roleId) return false;
        const pair = `${g.index}-${g.roleId}`;
        if (seen.has(pair)) return false;
        seen.add(pair);
        return true;
      });
    },
    past() {
      return (this.info.history || [])
        .filter((entry) => entry !== this.info.record)
        .reverse();
    },
    shown() {
      return (
        this.past.find((entry) => entry.day === this.selectedDay) ||
        this.info.record ||
        null
      );
    },
  },
  methods: {
    formatSeatLabel(index) {
      const player = this.players[index];
      return player ? formatPlayerLabel(player, index) : `${index + 1}号`;
    },
    roleName(roleId) {
      return this.roles.get(roleId)?.name || roleId || "";
    },
    roleTeam(roleId) {
      return this.roles.get(roleId)?.team || "townsfolk";
    },
    roleIconUrl(roleId) {
      const role = this.roles.get(roleId);
      if (!role || !role.id) return "";
      if (role.image && this.grimoire.isImageOptIn) {
        return role.image;
      }
      try {
        return require(`@/assets/icons/${role.imageAlt || role.id}.png`);
      } catch (e) {
        return "";
      }
    },
    isGuessCorrect(guess) {
      if (!guess || !guess.roleId) return false;
      const player = this.players[guess.index];
      if (!player) return false;
      return getPlayerRealRoleId(player, this.roles) === guess.roleId;
    },
    editGuessRole(editIndex) {
      const target = this.draftGuesses[editIndex];
      if (!target) return;
      this.$store.commit("storyteller/setJugglerPickRequest", {
        playerIndex: target.index,
        editIndex,
      });
    },
    removeGuess(idx) {
      const next = this.draftGuesses.filter((_, i) => i !== idx);
      this.$store.commit("storyteller/setJugglerDraftGuesses", next);
    },
    clearDraft() {
      this.$store.commit("storyteller/setJugglerDraftGuesses", []);
      this.$store.commit("storyteller/setJugglerPickRequest", null);
    },
    swapTruth() {
      this.trueIndex = 1 - this.trueIndex;
    },
    undoSavantToday() {
      if (this.info.record) {
        this.statements = this.info.record.statements?.slice() || ["", ""];
        this.trueIndex = this.info.record.trueIndex ?? 0;
      }
      this.save(true);
    },
    save(undo) {
      this.$store.dispatch("storyteller/saveDayInfo", {
        roleId: this.info.roleId,
        playerKey: this.info.playerKey,
        undo,
        guesses: this.draftGuesses,
        statements: this.statements,
        trueIndex: this.trueIndex,
      });
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.day-info-body {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

/* ==================== JUGGLER ==================== */
.juggler-guide-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid rgba(#6ee7b7, 0.4);
  background: rgba(#083827, 0.34);
  font-size: 66%;
  font-weight: 700;
  color: #a9f7d4;

  &.is-full {
    border-color: rgba($gold, 0.48);
    background: rgba($gold, 0.14);
    color: $gold-bright;
  }

  .guide-left {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .guide-counter {
    flex-shrink: 0;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 92%;
    border: 1px solid rgba($gold, 0.36);
    background: rgba(12, 10, 14, 0.55);
    color: $ink-muted;

    &.ready {
      border-color: rgba($gold-bright, 0.65);
      color: $gold-bright;
    }
  }
}

.juggler-empty-box {
  padding: 10px 10px;
  border-radius: 9px;
  border: 1px dashed rgba($gold, 0.34);
  background: rgba(14, 12, 18, 0.42);
  color: $ink-muted;
  font-size: 62%;
  line-height: 1.45;
  text-align: center;
}

.juggler-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.juggler-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 7px;
  border-radius: 9px;
  border: 1px solid rgba($gold, 0.28);
  background: linear-gradient(
    180deg,
    rgba(30, 25, 32, 0.78),
    rgba(16, 13, 20, 0.88)
  );
  min-width: 0;

  &.is-correct {
    border-color: rgba(#6ee7b7, 0.34);
  }

  &.is-wrong {
    border-color: rgba($gold, 0.24);
  }
}

.juggler-seat {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 64%;
  font-weight: 700;
  color: $ink;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.juggler-arrow {
  flex-shrink: 0;
  font-size: 60%;
  color: rgba($gold-bright, 0.55);
}

.juggler-role-btn,
.juggler-role-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px 2px 4px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.42);
  background: rgba(14, 12, 18, 0.72);
  color: $ink;
  font-size: 62%;
  font-weight: 700;
  line-height: 1.2;
  max-width: 46%;
  flex-shrink: 0;

  &.townsfolk {
    border-color: rgba($townsfolk, 0.55);
    color: #c2d8ff;
  }
  &.outsider {
    border-color: rgba($outsider, 0.55);
    color: #b7e9ff;
  }
  &.minion {
    border-color: rgba($minion, 0.55);
    color: #ffc599;
  }
  &.demon {
    border-color: rgba($demon, 0.6);
    color: #ffb0b0;
  }
}

.juggler-role-btn {
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    box-shadow 140ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.9);
    background: rgba($gold, 0.2);
    box-shadow: 0 0 10px rgba($gold, 0.28);
    color: #fff8e7;
  }
}

.mini-role-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border-radius: 50%;
  background-size: 130%;
  background-position: center;
  background-repeat: no-repeat;
  background-color: rgba(250, 242, 224, 0.92);
  border: 1px solid rgba($gold, 0.55);
}

.mini-role-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.juggler-verdict {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 52%;

  &.is-hit {
    color: #7ee8b2;
    background: rgba(#106b48, 0.45);
    border: 1px solid rgba(#6ee7b7, 0.55);
  }

  &.is-miss {
    color: rgba($ink-muted, 0.85);
    background: rgba(62, 48, 56, 0.48);
    border: 1px solid rgba($gold, 0.22);
  }
}

.juggler-verdict-pill {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 54%;
  font-weight: 700;

  &.is-hit {
    color: #8af0bd;
    border: 1px solid rgba(#6ee7b7, 0.52);
    background: rgba(#0d5c40, 0.45);
  }

  &.is-miss {
    color: $ink-muted;
    border: 1px solid rgba($gold, 0.26);
    background: rgba(34, 28, 36, 0.6);
  }
}

.juggler-remove-btn {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  border-radius: 50%;
  border: 1px solid transparent;
  background: transparent;
  color: $ink-muted;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 58%;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    color 140ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.7);
    background: rgba($gold, 0.22);
    color: $gold-bright;
  }
}

.juggler-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba($gold, 0.34);
  background: rgba(18, 15, 22, 0.62);
  font-size: 64%;

  .summary-label {
    color: $ink-muted;
    font-weight: 700;
  }

  .summary-count {
    color: $gold-bright;
    font-size: 112%;

    small {
      color: $ink-muted;
      font-weight: 600;
    }
  }
}

/* ==================== SAVANT ==================== */
.savant-day-tabs {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.savant-day-tab {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.34);
  background: rgba(24, 20, 28, 0.72);
  color: $ink;
  font-size: 60%;
  font-weight: 700;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    color 140ms ease,
    box-shadow 140ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.78);
    background: rgba($gold, 0.22);
    color: #fff8e7;
  }

  &.is-active {
    border-color: rgba($gold-bright, 0.88);
    background: linear-gradient(
      180deg,
      rgba($gold, 0.42),
      rgba(66, 46, 22, 0.92)
    );
    color: #fff8e7;
    box-shadow: 0 0 10px rgba($gold, 0.28);
  }
}

.savant-cards {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.savant-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.3);
  border-left-width: 3px;
  background: linear-gradient(
    180deg,
    rgba(26, 22, 30, 0.82),
    rgba(14, 12, 18, 0.9)
  );
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease;

  &.is-true {
    border-left-color: rgba(#6ee7b7, 0.82);

    &:focus-within {
      border-color: rgba(#6ee7b7, 0.65);
      box-shadow: 0 0 12px rgba(#6ee7b7, 0.16);
    }
  }

  &.is-false {
    border-left-color: rgba(#e89b6c, 0.85);

    &:focus-within {
      border-color: rgba($gold-bright, 0.65);
      box-shadow: 0 0 12px rgba($gold, 0.16);
    }
  }

  &.is-readonly {
    align-items: center;
    padding: 8px 10px;
  }
}

.savant-truth-tag {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 44px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 60%;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  user-select: none;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    filter 120ms ease;

  &.is-true {
    color: #9bf5c8;
    border: 1px solid rgba(#6ee7b7, 0.6);
    background: rgba(#0c5239, 0.56);
  }

  &.is-false {
    color: #ffd3ad;
    border: 1px solid rgba(#e89b6c, 0.62);
    background: rgba(#693218, 0.52);
  }

  &:not(.is-static):hover {
    border-color: rgba($gold-bright, 0.9);
    filter: brightness(1.12);
  }

  &.is-static {
    cursor: default;
  }
}

.savant-input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 1px 2px;
  border: none;
  outline: none;
  background: transparent;
  color: $ink;
  font-family: inherit;
  font-size: 66%;
  line-height: 1.45;
  resize: none;
  @include assistant-thin-scrollbar;

  &::placeholder {
    color: rgba($ink-muted, 0.62);
  }
}

.savant-text {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  font-size: 68%;
  line-height: 1.48;
  color: #fbf3e3;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 16vh;
  overflow-y: auto;
  @include assistant-thin-scrollbar;
}

.savant-swap-divider {
  display: flex;
  justify-content: center;
  margin: -3px 0;
}

.savant-swap-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.42);
  background: rgba(24, 19, 26, 0.9);
  color: $gold-bright;
  font-size: 56%;
  font-weight: 700;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    color 140ms ease;

  &:hover {
    border-color: rgba($gold-bright, 0.9);
    background: rgba($gold, 0.28);
    color: #fff8e7;
  }
}

/* ==================== SHARED CONFIRMED FOOTER ==================== */
.confirmed-footer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid rgba($gold, 0.36);
  background: rgba(18, 14, 22, 0.68);
  font-size: 62%;
  color: #f3dfba;

  &.is-history {
    border-color: rgba($gold, 0.26);
    color: $ink-muted;
  }
}

.confirmed-summary {
  font-weight: 700;

  .gold-num {
    margin-left: 3px;
    font-size: 120%;
    color: $gold-bright;
  }
}

@media (max-height: 620px) {
  .day-info-body {
    gap: 5px;
  }

  .juggler-row {
    padding: 3px 6px;
  }

  .savant-card {
    padding: 5px 8px;
  }
}
</style>
