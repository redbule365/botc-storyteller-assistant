<template>
  <div class="phase-content day is-summary-back">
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
        <DayNominationList
          :entries="dayNominationEntries"
          :has-marked-nomination="hasMarkedNomination"
        />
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
            <SeatText :text="formatSeat(item.resolvedIndex)" />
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
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import { resolveUiCopy } from "../../copy/storage";
import { formatPlayerLabel } from "../../engine/rules";
import SeatText from "../SeatText";
import DayNominationList from "./DayNominationList";

export default {
  name: "DaySummaryBack",
  components: {
    SeatText,
    DayNominationList,
  },
  props: {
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
  computed: {
    ...mapState("players", ["players"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "dayExecutionEntries",
      "dayNominationEntries",
    ]),
    hasMarkedNomination() {
      return this.dayNominationEntries.some((item) => item.isMarked);
    },
    lastNightDeaths() {
      const indexes = this.storyteller.lastNightDeathIndexes || [];
      return indexes
        .filter((idx) => this.players[idx])
        .map((index) => ({
          index,
          label: this.formatSeat(index),
        }));
    },
    lastNightRevivals() {
      const indexes = this.storyteller.lastNightRevivalIndexes || [];
      return indexes
        .filter((idx) => this.players[idx])
        .map((index) => ({
          index,
          label: this.formatSeat(index),
        }));
    },
    showDawnBannerInSummary() {
      if (this.lastNightDeaths.length || this.lastNightRevivals.length) {
        return true;
      }
      return (this.storyteller.day || 0) > 1;
    },
  },
  watch: {
    visible(isVisible) {
      if (isVisible) {
        this.$nextTick(() => {
          if (this.$refs.summaryScroll) {
            this.$refs.summaryScroll.scrollTop = 0;
          }
        });
      }
    },
  },
  methods: {
    copyText(key, vars) {
      return resolveUiCopy(this.storyteller.copyOverrides, key, vars);
    },
    formatSeat(index) {
      return formatPlayerLabel(this.players, index);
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
  padding: 0;
  border-radius: 0;
  font-size: 88%;
  font-weight: 700;
  background: none;
  border: none;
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
    gap: 2px 0;
  }

  .death-chip:not(:last-child)::after {
    content: "、";
    opacity: 0.6;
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
</style>
