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
        <button
          class="icon-action"
          @click="$emit('close')"
          title="取消"
          aria-label="取消"
        >
          <font-awesome-icon icon="times" />
        </button>
        <button
          class="primary icon-action"
          :disabled="!selectedId"
          @click="$emit('confirm')"
          title="确认"
          aria-label="确认"
        >
          <font-awesome-icon icon="check-square" />
        </button>
      </div>
    </Modal>
  </div>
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

.character-choice h3 {
  margin: 2px 36px 8px;
  text-align: center;
}

.character-choice .modal-backdrop {
  top: 50%;
  right: auto;
  bottom: auto;
  left: 50%;
  width: 100vw;
  height: 100dvh;
  transform: translate(-50%, -50%);
}

.character-choice .modal {
  max-width: 94vw;
  max-height: calc(100dvh - 16px);
  overflow: visible;
}

.character-choice .modal > .slot {
  max-height: none;
  overflow: visible;
}

ul.tokens {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  width: min(680px, 86vw);
  padding: 4px;
  overflow: visible;
}

ul.tokens li {
  width: clamp(52px, min(7vw, 8.5vh), 78px);
  margin: clamp(3px, 0.6vw, 7px);
  justify-self: center;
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
  margin-top: 7px;

  button {
    width: 38px;
    min-height: 36px;
    padding: 5px;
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
    grid-template-columns: repeat(5, minmax(0, 1fr));
    width: 88vw;
  }
  ul.tokens li {
    width: clamp(40px, min(15vw, 8vh), 62px);
    margin: 3px;
  }
}

@media (max-height: 600px) {
  .character-choice h3 {
    margin-bottom: 3px;
    font-size: 0.9em;
  }
  ul.tokens li {
    width: clamp(36px, 7.5vh, 50px);
    margin: 2px;
  }
  .character-choice-actions {
    margin-top: 3px;
  }
}
</style>
