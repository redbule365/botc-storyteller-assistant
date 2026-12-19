<template>
  <Modal class="character-choice-modal" @close="$emit('close')">
    <h3>{{ title }}</h3>
    <ul class="tokens">
      <li
        v-for="role in roles"
        :key="role.id"
        :class="[role.team, { selected: isRoleSelected(role.id) }]"
        @click="$emit('select', role.id)"
      >
        <Token :role="role" />
      </li>
    </ul>
    <div class="button-group">
      <span class="button" @click="$emit('close')">取消</span>
      <span
        class="button townsfolk"
        :class="{ disabled: !canConfirm }"
        @click="canConfirm && $emit('confirm')"
      >
        {{ confirmLabel }}
      </span>
    </div>
  </Modal>
</template>

<script>
import Modal from "@/components/modals/Modal";
import Token from "@/components/Token";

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
  },
  computed: {
    canConfirm() {
      return this.multiSelect ? true : Boolean(this.selectedId);
    },
    confirmLabel() {
      if (!this.multiSelect) return "确认选择";
      const count = Array.isArray(this.selectedIds)
        ? this.selectedIds.length
        : 0;
      if (this.maxSelect > 0) {
        return `确认 (${count}/${this.maxSelect})`;
      }
      return `确认 (${count})`;
    },
  },
  methods: {
    isRoleSelected(roleId) {
      if (this.multiSelect) {
        return (
          Array.isArray(this.selectedIds) && this.selectedIds.includes(roleId)
        );
      }
      return roleId === this.selectedId;
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

.character-choice-modal {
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
  border-radius: 50%;
  width: clamp(68px, 6.2vw, 96px);
  min-width: 0;
  flex: 0 0 auto;
  margin: 0;
  transition: transform 300ms ease;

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
}

.button-group {
  flex: 0 0 auto;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

@media (max-width: 600px) {
  .character-choice-modal {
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
