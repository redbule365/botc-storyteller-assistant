<template>
  <Modal @close="$emit('close')">
    <h3>{{ title }}</h3>
    <ul class="tokens">
      <li
        v-for="role in roles"
        :key="role.id"
        :class="[role.team, { selected: role.id === selectedId }]"
        @click="$emit('select', role.id)"
      >
        <Token :role="role" />
      </li>
    </ul>
    <div class="button-group">
      <span class="button" @click="$emit('close')">取消</span>
      <span
        class="button townsfolk"
        :class="{ disabled: !selectedId }"
        @click="selectedId && $emit('confirm')"
      >
        确认选择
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
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

ul.tokens li {
  border-radius: 50%;
  width: 6vw;
  margin: 1%;
  transition: transform 500ms ease;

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
    transform: scale(1.2);
    z-index: 10;
  }
  &.selected {
    transform: scale(1.2);
    z-index: 10;
    box-shadow:
      0 0 0 3px #f3dca8,
      0 0 16px rgba(243, 220, 168, 0.95);
  }
}
</style>
