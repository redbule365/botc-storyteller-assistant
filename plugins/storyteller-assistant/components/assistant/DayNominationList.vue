<template>
  <ul class="nomination-list" :class="{ 'has-marked': hasMarkedNomination }">
    <li
      v-for="(item, idx) in entries"
      :key="item.id"
      class="nomination-item"
      :class="{
        'is-latest': idx === entries.length - 1,
        'is-marked': item.isMarked,
      }"
    >
      <div class="nomination-item-row">
        <div class="nomination-item-main">
          <span class="nomination-pair">
            <template v-if="item.isSelf">
              <SeatText
                class="nomination-seat is-nominator"
                :text="formatSeat(item.resolvedNominatorIndex)"
              />
              <span class="nomination-arrow-glyph">·</span>
              <span class="nomination-seat is-nominee">自提</span>
            </template>
            <template v-else>
              <SeatText
                class="nomination-seat is-nominator"
                :text="formatSeat(item.resolvedNominatorIndex)"
              />
              <span class="nomination-arrow-glyph">→</span>
              <SeatText
                class="nomination-seat is-nominee"
                :text="formatSeat(item.resolvedNomineeIndex)"
              />
            </template>
          </span>
          <button
            v-if="
              item.id !== activeVoteEntryId &&
              item.voteStatus === 'locked' &&
              item.voterIndexes.length > 0
            "
            type="button"
            class="nomination-vote-toggle"
            :class="{
              'is-expanded': Boolean(expandedNominationIds[item.id]),
            }"
            :aria-expanded="String(Boolean(expandedNominationIds[item.id]))"
            :title="
              expandedNominationIds[item.id] ? '收起投票名单' : '展开投票名单'
            "
            @click="toggleNominationVoters(item.id)"
          >
            <span v-if="item.isExile">
              放逐{{ item.voteCount >= item.threshold ? "通过" : "未通过" }} ·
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
            v-else-if="item.id !== activeVoteEntryId"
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
            @click="$store.dispatch('storyteller/reopenNominationVote', item.id)"
            :title="item.voteStatus === 'locked' ? '重新计票' : '开始计票'"
            :aria-label="item.voteStatus === 'locked' ? '重新计票' : '开始计票'"
          >
            <font-awesome-icon
              :icon="item.voteStatus === 'locked' ? 'redo-alt' : 'vote-yea'"
            />
          </button>
          <button
            v-if="item.nominee.role.team !== 'traveler'"
            type="button"
            class="nomination-mark-btn"
            :class="{ 'is-active': item.isMarked }"
            @click="toggleMarkNomineeForExecution(item.resolvedNomineeIndex)"
            :title="item.isMarked ? '取消待处决标记' : '标记被提名者为待处决'"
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
          item.id !== activeVoteEntryId &&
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
          <SeatText :text="warn" />
        </span>
        <span v-if="item.witchKilled" class="nomination-tag danger">
          女巫诅咒死亡
        </span>
      </div>
    </li>
  </ul>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import { formatPlayerLabel } from "../../engine/rules";
import SeatText from "../SeatText";

export default {
  name: "DayNominationList",
  components: { SeatText },
  props: {
    entries: {
      type: Array,
      default: () => [],
    },
    hasMarkedNomination: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      expandedNominationIds: {},
    };
  },
  computed: {
    ...mapState("players", ["players"]),
    ...mapState("storyteller", ["activeVoteEntryId", "day", "phase"]),
    ...mapGetters("storyteller", ["activeVote"]),
  },
  watch: {
    day() {
      this.expandedNominationIds = {};
    },
    phase() {
      this.expandedNominationIds = {};
    },
  },
  methods: {
    formatSeat(index) {
      return formatPlayerLabel(this.players, index);
    },
    resetExpanded() {
      this.expandedNominationIds = {};
    },
    toggleNominationVoters(entryId) {
      if (!entryId) return;
      this.$set(
        this.expandedNominationIds,
        entryId,
        !this.expandedNominationIds[entryId],
      );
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
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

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
</style>
