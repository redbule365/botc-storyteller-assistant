<template>
  <Modal class="role-picker-modal" @close="$emit('close')">
    <h3>{{ title }}</h3>
    <ul class="tokens" :class="{ 'multi-select': multiSelect }">
      <li
        v-for="role in roles"
        :key="role.id || 'empty'"
        :class="[
          role.team,
          {
            selected: isRoleSelected(role),
            disabled: isRoleDisabled(role),
          },
        ]"
        @click="handleRoleClick(role)"
      >
        <Token :role="role" />
        <span
          v-if="showOrderBadge && selectionOrder(role)"
          class="selection-order"
        >
          {{ selectionOrder(role) }}
        </span>
      </li>
    </ul>
    <div v-if="$slots.footer" class="button-group">
      <slot name="footer" />
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal";
import Token from "../Token";

export default {
  components: { Modal, Token },
  props: {
    title: {
      type: String,
      default: "选择角色",
    },
    roles: {
      type: Array,
      default: () => [],
    },
    selectedId: {
      type: String,
      default: "",
    },
    multiSelect: {
      type: Boolean,
      default: false,
    },
    selectedIds: {
      type: Array,
      default: () => [],
    },
    maxSelect: {
      type: Number,
      default: 0,
    },
    showOrderBadge: {
      type: Boolean,
      default: false,
    },
  },
  methods: {
    selectionOrder(role) {
      if (!this.multiSelect || !role || !role.id) return 0;
      if (!Array.isArray(this.selectedIds)) return 0;
      const index = this.selectedIds.indexOf(role.id);
      return index >= 0 ? index + 1 : 0;
    },
    isRoleSelected(role) {
      if (!role || !role.id) return false;
      if (this.multiSelect) {
        return this.selectionOrder(role) > 0;
      }
      return role.id === this.selectedId;
    },
    isRoleDisabled(role) {
      if (!this.multiSelect || this.maxSelect <= 0) return false;
      const count = Array.isArray(this.selectedIds)
        ? this.selectedIds.length
        : 0;
      return !this.isRoleSelected(role) && count >= this.maxSelect;
    },
    handleRoleClick(role) {
      if (this.isRoleDisabled(role)) return;
      this.$emit("select", role);
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../vars.scss";

.role-picker-modal {
  ::v-deep .modal {
    position: relative;
    width: min(92vw, 920px);
    max-width: min(92vw, 920px);
    max-height: min(86vh, 860px);
    padding: 16px 20px 14px;
    box-sizing: border-box;
    overflow: hidden;

    &.maximized {
      width: 100%;
      max-width: 100%;
      height: 100%;
      max-height: 100%;
      padding: 16px 24px 18px;
      border-radius: 0;
    }

    > .slot {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      max-height: 100%;
      overflow: hidden;
    }
  }
}

h3 {
  flex: 0 0 auto;
  margin: 0 0 12px;
  padding: 4px 64px 0;
  line-height: 1.35;
  text-align: center;
}

ul.tokens {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-content: flex-start;
  gap: clamp(12px, 1.8vw, 18px) clamp(10px, 1.6vw, 16px);
  padding: 14px 16px 18px;
  margin: 0;
  scrollbar-width: thin;
  scrollbar-color: rgba(243, 220, 168, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
    margin: 6px 0;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(243, 220, 168, 0.28);
    border-radius: 999px;
    &:hover {
      background: rgba(243, 220, 168, 0.48);
    }
  }
}

ul.tokens li {
  position: relative;
  border-radius: 50%;
  width: clamp(68px, 6.2vw, 96px);
  min-width: 0;
  flex: 0 0 auto;
  margin: 0;
  transition:
    transform 260ms ease,
    box-shadow 260ms ease,
    opacity 260ms ease;

  &.townsfolk {
    box-shadow:
      0 0 10px $townsfolk,
      0 0 10px #004cff;
  }
  &.outsider {
    box-shadow:
      0 0 10px $outsider,
      0 0 10px $outsider;
  }
  &.minion {
    box-shadow:
      0 0 10px $minion,
      0 0 10px $minion;
  }
  &.demon {
    box-shadow:
      0 0 10px $demon,
      0 0 10px $demon;
  }
  &.traveler {
    box-shadow:
      0 0 10px $traveler,
      0 0 10px $traveler;
  }
  &:hover {
    transform: scale(1.14);
    z-index: 10;
  }
  &.selected {
    transform: scale(1.14);
    z-index: 10;
    box-shadow:
      0 0 0 3px #f3dca8,
      0 0 16px rgba(243, 220, 168, 0.95);
  }
  &.disabled {
    opacity: 0.72;
    cursor: not-allowed;

    &:hover {
      transform: none;
      z-index: auto;
    }
  }

  .selection-order {
    position: absolute;
    top: -4%;
    right: -4%;
    width: 1.5em;
    height: 1.5em;
    line-height: 1.5em;
    border-radius: 50%;
    background: rgba(24, 18, 14, 0.92);
    border: 2px solid #f3dca8;
    color: #f8e9c4;
    font-size: 0.85em;
    font-weight: bold;
    text-align: center;
    pointer-events: none;
    box-shadow:
      0 0 6px rgba(0, 0, 0, 0.9),
      0 0 8px rgba(243, 220, 168, 0.45);
    z-index: 5;
  }
}

.button-group {
  flex: 0 0 auto;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

#townsquare.spectator ul.tokens li.traveler {
  display: none;
}

@media (max-width: 600px) {
  .role-picker-modal {
    ::v-deep .modal {
      width: 94vw;
      max-width: 94vw;
      max-height: 88vh;
      padding: 14px 12px 12px;

      &.maximized {
        width: 100%;
        max-width: 100%;
        max-height: 100%;
        padding: 14px 12px 12px;
      }
    }
  }

  h3 {
    padding: 4px 56px 0;
    font-size: 16px;
  }

  ul.tokens {
    padding: 12px 8px 16px;
    gap: 12px 10px;
  }

  ul.tokens li {
    width: clamp(60px, 19vw, 78px);
  }
}
</style>
