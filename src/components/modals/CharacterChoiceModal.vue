<template>
  <div class="character-choice">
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
      <div class="character-choice-actions">
        <button @click="$emit('close')">取消</button>
        <button
          class="primary"
          :disabled="!selectedId"
          @click="$emit('confirm')"
        >
          确认
        </button>
      </div>
    </Modal>
  </div>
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
  },
};
</script>

<style scoped lang="scss">
@import "../../vars.scss";

.character-choice h3 {
  margin: 4px 40px 14px;
  text-align: center;
}

.character-choice .modal-backdrop {
  top: 50%;
  right: auto;
  bottom: auto;
  left: 50%;
  width: 100vw;
  height: 100vh;
  transform: translate(-50%, -50%);
}

ul.tokens {
  max-width: min(720px, 72vw);
  max-height: 58vh;
  overflow-y: auto;
  padding: 8px;
}

ul.tokens li {
  width: clamp(68px, 7vw, 100px);
  margin: 9px;
  border: 3px solid transparent;
  border-radius: 50%;
  transition:
    transform 160ms ease,
    border-color 160ms ease;

  &.townsfolk {
    box-shadow: 0 0 10px $townsfolk;
  }
  &.outsider {
    box-shadow: 0 0 10px $outsider;
  }
  &.minion {
    box-shadow: 0 0 10px $minion;
  }
  &.demon {
    box-shadow: 0 0 10px $demon;
  }
  &:hover {
    transform: scale(1.08);
  }
  &.selected {
    border-color: #ffe18b;
    transform: scale(1.08);
    box-shadow: 0 0 18px rgba(255, 225, 139, 0.95);
  }
}

.character-choice-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;

  button {
    min-height: 36px;
    padding: 5px 16px;
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.32);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.08);
    cursor: pointer;
  }
  button.primary {
    border-color: #5d8fff;
    background: #1655ce;
  }
  button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

@media (max-width: 700px) {
  ul.tokens {
    max-width: 88vw;
  }
  ul.tokens li {
    width: clamp(62px, 18vw, 84px);
    margin: 6px;
  }
}
</style>
