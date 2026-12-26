<template>
  <transition name="finish-modal-fade">
    <div
      v-if="visible"
      class="finish-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="finish-game-modal-title"
      @click.self="handleClose"
    >
      <div class="finish-modal" @click.stop>
        <div class="finish-modal-ornament top" aria-hidden="true"></div>

        <header class="finish-modal-head">
          <div class="finish-modal-title-wrap">
            <span class="finish-modal-badge" aria-hidden="true">
              <font-awesome-icon icon="glass-cheers" />
            </span>
            <h3 id="finish-game-modal-title" class="finish-modal-title">
              {{ finishModalTitle }}
            </h3>
          </div>
          <button
            type="button"
            class="finish-modal-close"
            title="关闭"
            aria-label="关闭"
            @click="handleClose"
          >
            <font-awesome-icon icon="times" />
          </button>
        </header>

        <div class="finish-modal-body">
          <div class="faction-grid" role="radiogroup" aria-label="选择获胜阵营">
            <button
              type="button"
              class="faction-card good"
              :class="{ selected: winner === '善良' }"
              role="radio"
              :aria-checked="winner === '善良' ? 'true' : 'false'"
              @click="selectWinner('善良')"
            >
              <span class="faction-crest" aria-hidden="true">
                <svg
                  class="faction-emblem"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <!-- Gothic guardian shield -->
                  <path
                    d="M24 4.5L39 9.6V22.4C39 32.5 32.6 39.8 24 43.5C15.4 39.8 9 32.5 9 22.4V9.6L24 4.5Z"
                    fill="currentColor"
                    fill-opacity="0.14"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <!-- Inner filigree border -->
                  <path
                    d="M24 8.2L35.6 12.1V22.2C35.6 30.2 30.5 36.2 24 39.4C17.5 36.2 12.4 30.2 12.4 22.2V12.1L24 8.2Z"
                    stroke="currentColor"
                    stroke-opacity="0.45"
                    stroke-width="1.15"
                    stroke-linejoin="round"
                  />
                  <!-- Diagonal minor rays -->
                  <path
                    d="M18.2 17.7L29.8 29.3M29.8 17.7L18.2 29.3"
                    stroke="currentColor"
                    stroke-opacity="0.58"
                    stroke-width="1.35"
                    stroke-linecap="round"
                  />
                  <!-- Radiant 4-point beacon star -->
                  <path
                    d="M24 12.6L26.5 21L34.9 23.5L26.5 26L24 34.4L21.5 26L13.1 23.5L21.5 21L24 12.6Z"
                    fill="currentColor"
                    stroke="currentColor"
                    stroke-width="1.1"
                    stroke-linejoin="round"
                  />
                  <!-- Luminous core -->
                  <circle cx="24" cy="23.5" r="2.1" fill="#f3f8ff" />
                </svg>
              </span>
              <span class="faction-label">善良阵营</span>
            </button>

            <button
              type="button"
              class="faction-card evil"
              :class="{ selected: winner === '邪恶' }"
              role="radio"
              :aria-checked="winner === '邪恶' ? 'true' : 'false'"
              @click="selectWinner('邪恶')"
            >
              <span class="faction-crest" aria-hidden="true">
                <svg
                  class="faction-emblem"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <!-- Curved demon horns -->
                  <path
                    d="M17.4 16.4C11.2 14.3 8.4 9.5 10.6 4.6C12.2 8.2 15.2 10.2 19.8 11.4"
                    fill="currentColor"
                    fill-opacity="0.22"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M30.6 16.4C36.8 14.3 39.6 9.5 37.4 4.6C35.8 8.2 32.8 10.2 28.2 11.4"
                    fill="currentColor"
                    fill-opacity="0.22"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <!-- Gothic horned sigil crest -->
                  <path
                    d="M24 9.8L31.4 15.2L37.5 23.4L24 43.2L10.5 23.4L16.6 15.2L24 9.8Z"
                    fill="currentColor"
                    fill-opacity="0.16"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <!-- Side barbs -->
                  <path
                    d="M10.5 23.4L6.8 25.4L13.1 28.2M37.5 23.4L41.2 25.4L34.9 28.2"
                    stroke="currentColor"
                    stroke-opacity="0.65"
                    stroke-width="1.35"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <!-- Demon eye contour -->
                  <path
                    d="M15.4 23.8C17.8 20.1 20.8 18.4 24 18.4C27.2 18.4 30.2 20.1 32.6 23.8C30.2 27.5 27.2 29.2 24 29.2C20.8 29.2 17.8 27.5 15.4 23.8Z"
                    fill="currentColor"
                    fill-opacity="0.26"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linejoin="round"
                  />
                  <!-- Slit pupil -->
                  <path
                    d="M24 19.6C25.5 21.8 25.5 25.8 24 28C22.5 25.8 22.5 21.8 24 19.6Z"
                    fill="#fff1f1"
                  />
                </svg>
              </span>
              <span class="faction-label">邪恶阵营</span>
            </button>
          </div>

          <div v-if="politicianNotice" class="politician-notice">
            <font-awesome-icon icon="balance-scale" />
            <span>{{ politicianNotice }}</span>
          </div>

          <div class="reason-section">
            <input
              ref="reasonInput"
              v-model.trim="reason"
              type="text"
              class="reason-input"
              maxlength="60"
              placeholder="获胜原因（选填，默认“说书人裁定”）"
              aria-label="获胜原因"
              @keyup.enter="handleConfirm"
            />
            <div v-if="quickReasons.length" class="quick-reasons">
              <button
                v-for="item in quickReasons"
                :key="item"
                type="button"
                class="reason-chip"
                :class="[
                  winner === '善良' ? 'tone-good' : 'tone-evil',
                  { active: reason === item },
                ]"
                @click="toggleQuickReason(item)"
              >
                {{ item }}
              </button>
            </div>
          </div>
        </div>

        <footer class="finish-modal-actions">
          <button
            type="button"
            class="hub-btn secondary finish-cancel-btn"
            @click="handleClose"
          >
            <span>取消</span>
          </button>
          <button
            type="button"
            class="hub-btn finish-confirm-btn"
            :class="confirmToneClass"
            :disabled="!winner"
            @click="handleConfirm"
          >
            <span>确认结束</span>
          </button>
        </footer>

        <div class="finish-modal-ornament bottom" aria-hidden="true"></div>
      </div>
    </div>
  </transition>
</template>

<script>
import { resolveUiCopy } from "../../copy/storage";
import { findActivePolitician } from "../../engine/roles/politician";
import { formatPlayerLabel } from "../../engine/rules";

const DEFAULT_REASON = "说书人裁定";

const QUICK_REASONS = {
  善良: ["恶魔出局", "特殊胜利"],
  邪恶: ["仅剩两人", "特殊胜利"],
};

export default {
  name: "FinishGameModal",
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      winner: "",
      reason: "",
    };
  },
  computed: {
    finishModalTitle() {
      return resolveUiCopy(
        this.$store?.state?.storyteller?.copyOverrides,
        "finishGameModalTitle",
      );
    },
    quickReasons() {
      return QUICK_REASONS[this.winner] || [];
    },
    confirmToneClass() {
      if (this.winner === "善良") return "good-confirm";
      if (this.winner === "邪恶") return "evil-confirm";
      return "secondary";
    },
    politicianNotice() {
      const players = this.$store?.state?.players?.players || [];
      const roles = this.$store?.state?.roles || null;
      const found = findActivePolitician(players, roles);
      if (!found) return "";
      const label = formatPlayerLabel(found.player, found.index);
      return `政客在场（${label}）：若其对原阵营落败负最大责任，则转变阵营并一同获胜`;
    },
  },
  watch: {
    visible(open) {
      if (open) {
        this.winner = "";
        this.reason = "";
      }
    },
  },
  methods: {
    selectWinner(faction) {
      if (this.winner !== faction) {
        const prevPresets = QUICK_REASONS[this.winner] || [];
        if (prevPresets.includes(this.reason)) {
          this.reason = "";
        }
        this.winner = faction;
      }
    },
    toggleQuickReason(text) {
      this.reason = this.reason === text ? "" : text;
    },
    handleClose() {
      this.$emit("close");
    },
    handleConfirm() {
      if (!this.winner) return;
      this.$emit("confirm", {
        winner: this.winner,
        reason: this.reason || DEFAULT_REASON,
      });
    },
  },
};
</script>

<style lang="scss" scoped>
@import "../../styles/assistant-shared.scss";

.finish-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(5, 4, 9, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.finish-modal {
  position: relative;
  width: min(400px, 100%);
  padding: 20px 20px 18px;
  border-radius: 16px;
  border: 1px solid rgba($gold, 0.42);
  background: radial-gradient(
    circle at 50% 0%,
    rgba($gold, 0.14) 0%,
    rgba(26, 20, 34, 0.96) 54%,
    rgba(13, 10, 18, 0.99) 100%
  );
  box-shadow:
    0 24px 64px rgba(0, 0, 0, 0.82),
    0 0 0 1px rgba(255, 232, 184, 0.08) inset,
    0 0 28px rgba($gold, 0.12);
  color: $ink;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
}

.finish-modal-ornament {
  position: absolute;
  left: 22px;
  right: 22px;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba($gold, 0.55) 50%,
    transparent 100%
  );

  &.top {
    top: 0;
  }

  &.bottom {
    bottom: 0;
    opacity: 0.65;
  }
}

.finish-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.finish-modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 9px;
}

.finish-modal-badge {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: $gold-bright;
  background: rgba($gold, 0.14);
  border: 1px solid rgba($gold, 0.36);
}

.finish-modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: $gold-bright;
}

.finish-modal-close {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: rgba($ink, 0.72);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: rgba($gold, 0.14);
    border-color: rgba($gold, 0.32);
    color: $gold-bright;
  }
}

.finish-modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.faction-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.faction-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 112px;
  padding: 15px 10px 13px;
  border-radius: 13px;
  border: 1px solid rgba($gold, 0.24);
  background: rgba(255, 255, 255, 0.04);
  color: rgba($ink, 0.9);
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease,
    color 0.18s ease;

  .faction-crest {
    width: 52px;
    height: 52px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba($gold, 0.2);
    transition:
      background 0.18s ease,
      border-color 0.18s ease,
      color 0.18s ease,
      transform 0.18s ease,
      box-shadow 0.18s ease;
  }

  .faction-emblem {
    width: 34px;
    height: 34px;
    display: block;
    transition:
      transform 0.18s ease,
      filter 0.18s ease;
  }

  .faction-label {
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  &.good .faction-crest {
    color: #9ec4ff;
    border-color: rgba($townsfolk, 0.34);
    background: rgba($townsfolk, 0.1);
  }

  &.evil .faction-crest {
    color: #ff9c9c;
    border-color: rgba($demon, 0.36);
    background: rgba($demon, 0.11);
  }

  &:hover {
    transform: translateY(-1px);
    border-color: rgba($gold, 0.56);
    background: rgba($gold, 0.09);
    color: $gold-bright;

    .faction-emblem {
      transform: scale(1.06);
    }
  }

  &.good.selected {
    border-color: rgba(#85b8ff, 0.9);
    background: linear-gradient(
      180deg,
      rgba($townsfolk, 0.32) 0%,
      rgba(16, 44, 108, 0.42) 100%
    );
    color: #eef6ff;
    box-shadow:
      0 0 0 1px rgba(#a8ceff, 0.28) inset,
      0 10px 26px rgba($townsfolk, 0.32);

    .faction-crest {
      background: rgba($townsfolk, 0.26);
      border-color: rgba(#98c4ff, 0.78);
      color: #c2deff;
      box-shadow: 0 0 16px rgba($outsider, 0.28);
      transform: scale(1.04);
    }

    .faction-emblem {
      filter: drop-shadow(0 0 6px rgba(#75b6ff, 0.55));
    }
  }

  &.evil.selected {
    border-color: rgba(#f07c7c, 0.88);
    background: linear-gradient(
      180deg,
      rgba($demon, 0.34) 0%,
      rgba(88, 14, 22, 0.42) 100%
    );
    color: #ffefef;
    box-shadow:
      0 0 0 1px rgba(#ffa8a8, 0.24) inset,
      0 10px 26px rgba($demon, 0.32);

    .faction-crest {
      background: rgba($demon, 0.26);
      border-color: rgba(#ff9b9b, 0.76);
      color: #ffc2c2;
      box-shadow: 0 0 16px rgba($demon, 0.32);
      transform: scale(1.04);
    }

    .faction-emblem {
      filter: drop-shadow(0 0 6px rgba(#ff6b6b, 0.55));
    }
  }
}

.politician-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.36);
  background: rgba($gold, 0.1);
  color: $gold-bright;
  font-size: 12px;
  line-height: 1.4;
}

.reason-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reason-input {
  width: 100%;
  min-height: 38px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.3);
  background: rgba(8, 6, 12, 0.78);
  color: $ink;
  font-size: 13px;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background 0.16s ease;

  &::placeholder {
    color: rgba($ink, 0.44);
  }

  &:focus {
    outline: none;
    border-color: $gold-bright;
    background: rgba(11, 8, 16, 0.92);
    box-shadow: 0 0 0 2px rgba($gold, 0.16);
  }
}

.quick-reasons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 7px;
}

.reason-chip {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.26);
  background: rgba(255, 255, 255, 0.04);
  color: rgba($ink, 0.84);
  font-size: 12px;
  line-height: 1.2;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    color 0.15s ease;

  &:hover {
    border-color: rgba($gold, 0.56);
    background: rgba($gold, 0.12);
    color: $gold-bright;
  }

  &.tone-good.active {
    border-color: rgba(#85b8ff, 0.84);
    background: rgba($townsfolk, 0.28);
    color: #e6f2ff;
  }

  &.tone-evil.active {
    border-color: rgba(#f08585, 0.84);
    background: rgba($demon, 0.3);
    color: #ffecec;
  }
}

.finish-modal-actions {
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 10px;
  padding-top: 2px;

  .hub-btn {
    min-height: 38px;
    font-size: 13px;
  }

  .good-confirm {
    border-color: rgba(#8abaff, 0.82);
    background: linear-gradient(
      180deg,
      rgba($townsfolk, 0.92) 0%,
      rgba(18, 56, 146, 0.96) 100%
    );
    color: #f4f9ff;
    box-shadow: 0 6px 18px rgba($townsfolk, 0.32);

    &:hover:not(:disabled) {
      border-color: #bfd9ff;
      background: linear-gradient(
        180deg,
        rgba(#3577ff, 0.96) 0%,
        rgba(24, 68, 172, 0.98) 100%
      );
    }
  }

  .evil-confirm {
    border-color: rgba(#ff8e8e, 0.82);
    background: linear-gradient(
      180deg,
      rgba($demon, 0.92) 0%,
      rgba(118, 7, 7, 0.96) 100%
    );
    color: #fff3f3;
    box-shadow: 0 6px 18px rgba($demon, 0.32);

    &:hover:not(:disabled) {
      border-color: #ffc2c2;
      background: linear-gradient(
        180deg,
        rgba(#e01f1f, 0.96) 0%,
        rgba(143, 12, 12, 0.98) 100%
      );
    }
  }
}

.finish-modal-fade-enter-active,
.finish-modal-fade-leave-active {
  transition: opacity 0.18s ease;

  .finish-modal {
    transition:
      transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.18s ease;
  }
}

.finish-modal-fade-enter,
.finish-modal-fade-leave-to {
  opacity: 0;

  .finish-modal {
    opacity: 0;
    transform: translateY(8px) scale(0.96);
  }
}
</style>
