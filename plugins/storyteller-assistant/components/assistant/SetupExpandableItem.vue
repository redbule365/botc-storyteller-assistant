<template>
  <li
    class="setup-expandable-item"
    :class="{
      done,
      active,
      'has-subrows': hasSubrows,
    }"
  >
    <div class="checklist-main-row" :class="{ 'has-meta': Boolean(meta) }">
      <span class="check-icon">
        <font-awesome-icon
          :icon="done ? 'check-square' : 'exclamation-triangle'"
        />
      </span>
      <span class="check-title">{{ title }}</span>
      <button
        v-if="hasSubrows"
        type="button"
        class="subrow-toggle-btn"
        :class="{
          expanded: isExpanded,
          'has-config': hasConfiguredSubrow,
        }"
        :title="toggleTitle || (isExpanded ? '收起附属配置' : '展开附属配置')"
        @click="$emit('toggle-expand')"
      >
        <svg
          viewBox="0 0 16 16"
          width="10"
          height="10"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      <SeatText v-if="meta" class="check-meta" :text="meta" />
      <slot name="main-action"></slot>
    </div>

    <div v-if="hasSubrows && isExpanded" class="checklist-subrows">
      <div
        v-for="row in subrows"
        :key="row.key"
        class="checklist-subrow"
        :class="{
          active: row.active,
          configured: row.configured,
        }"
      >
        <span class="subrow-label">{{ row.label }}</span>
        <SeatText v-if="row.meta" class="check-meta" :text="row.meta" />
        <button
          type="button"
          class="subrow-btn"
          :class="{ active: row.active }"
          @click="$emit('subrow-action', row)"
        >
          <font-awesome-icon v-if="row.icon" :icon="row.icon" />
          <span>{{ row.buttonText }}</span>
        </button>
      </div>
    </div>
  </li>
</template>

<script>
import SeatText from "../SeatText";

export default {
  name: "SetupExpandableItem",
  components: { SeatText },
  props: {
    done: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      required: true,
    },
    meta: {
      type: String,
      default: "",
    },
    subrows: {
      type: Array,
      default: () => [],
    },
    expanded: {
      type: Boolean,
      default: false,
    },
    toggleTitle: {
      type: String,
      default: "",
    },
  },
  computed: {
    hasSubrows() {
      return Array.isArray(this.subrows) && this.subrows.length > 0;
    },
    hasActiveSubrow() {
      return this.hasSubrows && this.subrows.some((row) => row && row.active);
    },
    hasConfiguredSubrow() {
      return (
        this.hasSubrows && this.subrows.some((row) => row && row.configured)
      );
    },
    isExpanded() {
      return Boolean(this.expanded || this.hasActiveSubrow);
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.setup-expandable-item {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba($gold, 0.16);
  transition:
    border-color 160ms ease,
    background-color 160ms ease;

  &.done {
    border-color: rgba(#6ee7b7, 0.3);
    background: rgba(#0a3d2b, 0.24);

    .check-icon {
      color: #7ee8b2;
    }

    &:not(.active) {
      ::v-deep .mini-action:not(.active) {
        border-color: rgba(#6ee7b7, 0.28);
        background: rgba(#0a3d2b, 0.42);
        color: rgba(#a7f3d0, 0.82);

        &:hover:not(:disabled) {
          border-color: rgba(#6ee7b7, 0.65);
          background: rgba(#10b981, 0.28);
          color: #fff;
        }
      }
    }
  }

  &.active {
    border-color: rgba($gold-bright, 0.72);
    background: rgba($gold, 0.16);
  }
}

.checklist-main-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  .check-icon {
    font-size: 72%;
    color: $gold;
    flex-shrink: 0;
  }

  .check-title {
    font-size: 74%;
    font-weight: 700;
    color: #fff6e4;
    white-space: nowrap;
  }

  .check-meta {
    margin-left: auto;
    font-size: 64%;
    line-height: 1.45;
    color: $ink-muted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &:not(.has-meta) {
    ::v-deep .mini-action {
      margin-left: auto;
    }
  }
}

.subrow-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  margin-left: -4px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: rgba(#fff6e4, 0.56);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background-color 140ms ease,
    color 140ms ease;

  svg {
    transition: transform 160ms ease;
  }

  &:hover {
    background: rgba($gold, 0.14);
    color: $gold-bright;
  }

  &.has-config:not(.expanded) {
    color: rgba($gold, 0.86);
  }

  &.expanded {
    color: $gold-bright;

    svg {
      transform: rotate(180deg);
    }
  }
}

.checklist-subrows {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 5px 0 0 9px;
  padding: 5px 0 0 9px;
  border-top: 1px dashed rgba($gold, 0.12);
  border-left: 1.5px solid rgba($gold, 0.2);
}

.checklist-subrow {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 20px;

  .subrow-label {
    font-size: 60%;
    font-weight: 500;
    color: rgba(#fff6e4, 0.6);
    white-space: nowrap;
  }

  .subrow-label + .subrow-btn {
    margin-left: auto;
  }

  .check-meta {
    margin-left: auto;
    font-size: 58%;
    line-height: 1.45;
    color: rgba(#f3dca8, 0.78);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .subrow-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 20px;
    padding: 1px 6px;
    border-radius: 5px;
    border: 1px solid transparent;
    background: transparent;
    color: rgba(#f3dca8, 0.76);
    font-size: 56%;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      color 140ms ease;

    svg {
      font-size: 88%;
      opacity: 0.76;
    }

    &:hover {
      border-color: rgba($gold, 0.32);
      background: rgba($gold, 0.12);
      color: $gold-bright;
    }
  }

  &.configured:not(.active) .subrow-btn {
    color: rgba(#fff6e4, 0.66);

    &:hover {
      border-color: rgba($gold, 0.36);
      background: rgba($gold, 0.12);
      color: $gold-bright;
    }
  }

  &.active {
    .subrow-label,
    .check-meta {
      color: $gold-bright;
    }

    .subrow-btn {
      border-color: rgba($gold-bright, 0.55);
      background: rgba($gold, 0.18);
      color: $gold-bright;
    }
  }
}
</style>
