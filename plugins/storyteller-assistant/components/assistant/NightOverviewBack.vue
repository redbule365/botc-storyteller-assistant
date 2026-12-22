<template>
  <div class="night-overview-back">
    <header class="hub-top overview-back-top">
      <div class="hub-phase">
        <span class="phase-dot" aria-hidden="true">
          <font-awesome-icon :icon="phaseIcon" />
        </span>
        <strong class="phase-label">{{ phaseTitle }}</strong>
        <button
          type="button"
          class="phase-count is-interactive"
          title="翻回当前步骤 (Esc)"
          aria-label="翻回当前步骤"
          @click="$emit('close')"
        >
          {{ progress.current }}/{{ progress.total }}
        </button>
      </div>
      <button
        type="button"
        class="overview-back-btn"
        title="翻回当前步骤 (Esc)"
        aria-label="翻回当前步骤"
        @click="$emit('close')"
      >
        <font-awesome-icon icon="undo" class="flip-back-icon" />
      </button>
    </header>

    <div class="hub-ornament top" aria-hidden="true"></div>

    <div ref="list" class="overview-list" role="list" aria-label="夜晚流程总览">
      <div
        v-for="item in steps"
        :key="item.id"
        class="overview-row"
        :class="[`is-${item.status}`, item.team ? `team-${item.team}` : '']"
        role="listitem"
        :aria-current="item.status === 'current' ? 'step' : undefined"
      >
        <span class="overview-status" aria-hidden="true">
          <font-awesome-icon v-if="item.status === 'completed'" icon="check" />
          <font-awesome-icon
            v-else-if="item.status === 'skipped'"
            icon="forward"
          />
          <span v-else-if="item.status === 'current'" class="current-arrow">
            ▶
          </span>
          <span v-else>{{ item.index }}</span>
        </span>

        <div class="overview-main">
          <span class="overview-role">{{ item.roleName }}</span>
          <span v-if="item.seatLabel" class="overview-seat">
            {{ item.seatLabel }}
          </span>
          <span
            v-if="item.healthStatus && item.healthStatus !== 'healthy'"
            class="overview-health"
            :class="[`is-${item.healthStatus}`]"
            :title="healthLabel(item.healthStatus)"
            :aria-label="healthLabel(item.healthStatus)"
          >
            <template v-if="item.healthStatus === 'both'">
              <font-awesome-icon icon="flask" />
              <font-awesome-icon icon="beer" />
            </template>
            <font-awesome-icon
              v-else
              :icon="item.healthStatus === 'poisoned' ? 'flask' : 'beer'"
            />
          </span>
        </div>

        <div class="overview-meta">
          <span v-if="item.status === 'current'" class="overview-current-tag">
            当前
          </span>
          <span
            v-else-if="item.resultSummary"
            class="overview-result"
            :class="{ 'is-skipped': item.status === 'skipped' }"
          >
            {{ item.resultSummary }}
          </span>
        </div>
      </div>
    </div>

    <div class="hub-ornament bottom" aria-hidden="true"></div>
  </div>
</template>

<script>
export default {
  name: "NightOverviewBack",
  props: {
    phaseTitle: {
      type: String,
      default: "夜晚",
    },
    phaseIcon: {
      type: String,
      default: "cloud-moon",
    },
    progress: {
      type: Object,
      default: () => ({ current: 0, total: 0 }),
    },
    steps: {
      type: Array,
      default: () => [],
    },
    visible: {
      type: Boolean,
      default: false,
    },
  },
  watch: {
    visible(isVisible) {
      if (isVisible) {
        this.scrollCurrentIntoView();
      }
    },
  },
  methods: {
    healthLabel(status) {
      if (status === "poisoned") return "中毒";
      if (status === "drunk") return "醉酒";
      if (status === "both") return "中毒且醉酒";
      return "";
    },
    scrollCurrentIntoView() {
      this.$nextTick(() => {
        const list = this.$refs.list;
        if (!list) return;
        const currentEl = list.querySelector(".overview-row.is-current");
        if (currentEl && typeof currentEl.scrollIntoView === "function") {
          currentEl.scrollIntoView({ block: "center", behavior: "auto" });
        } else {
          list.scrollTop = 0;
        }
      });
    },
  },
};
</script>

<style lang="scss" scoped>
@import "../../styles/assistant-shared.scss";

.night-overview-back {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
}

.overview-back-top {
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

.overview-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 68%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: rgba($gold-bright, 0.92);
  padding: 0;
  border-radius: 0;
  background: none;
  border: none;
  cursor: pointer;
  transition:
    color 160ms ease,
    text-shadow 160ms ease;

  &:hover {
    color: #fff4d6;
    text-shadow: 0 0 8px rgba($gold, 0.55);
  }

  .flip-back-icon {
    font-size: 88%;
    opacity: 0.9;
  }
}

.overview-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 2px 4px 0;
  @include assistant-thin-scrollbar;
}

.overview-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(12, 10, 18, 0.46);
  font-size: 72%;
  line-height: 1.25;
  color: $ink;

  &.is-completed {
    color: rgba($ink, 0.62);
    background: rgba(12, 10, 18, 0.3);
    border-color: rgba($gold, 0.12);

    .overview-status {
      color: rgba($gold-bright, 0.72);
    }
  }

  &.is-skipped {
    color: rgba($ink, 0.5);
    background: rgba(12, 10, 18, 0.24);
    border-color: rgba(255, 255, 255, 0.05);

    .overview-status {
      color: rgba($ink, 0.45);
    }
  }

  &.is-current {
    color: #fff6df;
    background: linear-gradient(
      90deg,
      rgba($gold, 0.24) 0%,
      rgba($gold, 0.08) 100%
    );
    border-color: rgba($gold-bright, 0.68);
    box-shadow: 0 0 12px rgba($gold, 0.18);

    .overview-status {
      color: $gold-bright;
    }

    .overview-role {
      font-weight: 700;
    }
  }

  &.is-upcoming {
    color: rgba($ink, 0.92);
    background: rgba(16, 14, 24, 0.48);
    border-color: rgba($gold, 0.16);

    .overview-status {
      color: rgba($gold-bright, 0.75);
    }
  }
}

.overview-status {
  width: 16px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 86%;
  font-variant-numeric: tabular-nums;

  .current-arrow {
    font-size: 84%;
    line-height: 1;
  }
}

.overview-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 5px;
}

.overview-role {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-seat {
  flex-shrink: 0;
  font-size: 88%;
  color: rgba($gold-bright, 0.8);
  font-variant-numeric: tabular-nums;
}

.overview-health {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 82%;
  padding: 1px 4px;
  border-radius: 99px;

  &.is-poisoned {
    color: #8ee69c;
    background: rgba(46, 140, 68, 0.28);
    border: 1px solid rgba(114, 224, 134, 0.42);
  }

  &.is-drunk {
    color: #ffd080;
    background: rgba(168, 108, 22, 0.3);
    border: 1px solid rgba(255, 200, 106, 0.44);
  }

  &.is-both {
    color: #f6e39c;
    background: linear-gradient(
      135deg,
      rgba(46, 140, 68, 0.32),
      rgba(168, 108, 22, 0.34)
    );
    border: 1px solid rgba(240, 210, 128, 0.46);
  }
}

.overview-meta {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  max-width: 42%;
}

.overview-current-tag {
  font-size: 82%;
  font-weight: 700;
  color: #fff0c7;
  padding: 1px 6px;
  border-radius: 99px;
  background: rgba($gold, 0.28);
  border: 1px solid rgba($gold-bright, 0.52);
  white-space: nowrap;
}

.overview-result {
  font-size: 84%;
  color: rgba($gold-bright, 0.85);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-skipped {
    color: rgba($ink, 0.5);
  }
}
</style>
