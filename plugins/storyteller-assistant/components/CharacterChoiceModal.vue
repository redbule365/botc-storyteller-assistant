<template>
  <RolePickerModal
    class="character-choice-modal"
    :title="title"
    :roles="roles"
    :role-states="roleStates"
    :selected-id="selectedId"
    :multi-select="multiSelect"
    :selected-ids="selectedIds"
    :max-select="maxSelect"
    :show-order-badge="multiSelect && maxSelect > 0"
    @select="onSelectRole"
    @close="$emit('close')"
  >
    <template #footer>
      <span class="button" @click="$emit('close')">取消</span>
      <span
        class="button townsfolk"
        :class="{ disabled: !canConfirm }"
        @click="canConfirm && $emit('confirm')"
      >
        {{ confirmLabel }}
      </span>
    </template>
  </RolePickerModal>
</template>

<script>
import RolePickerModal from "@/components/modals/RolePickerModal";

export default {
  components: { RolePickerModal },
  props: {
    title: {
      type: String,
      default: "选择角色",
    },
    roles: {
      type: Array,
      default: () => [],
    },
    roleStates: {
      type: Object,
      default: () => ({}),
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
    onSelectRole(role) {
      if (!role || !role.id) return;
      this.$emit("select", role.id);
    },
  },
};
</script>
