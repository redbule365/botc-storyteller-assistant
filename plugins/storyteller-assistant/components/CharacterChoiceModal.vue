<template>
  <Modal @close="$emit('close')">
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

h3 {
  margin: 0 0 16px;
  padding: 4px 52px 0;
  line-height: 1.35;
}

ul.tokens {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 18px 16px;
  padding: 10px 14px 18px;
  margin: 0;
}

ul.tokens li {
  border-radius: 50%;
  width: 6vw;
  min-width: 74px;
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
  margin-top: 8px;
}
</style>
