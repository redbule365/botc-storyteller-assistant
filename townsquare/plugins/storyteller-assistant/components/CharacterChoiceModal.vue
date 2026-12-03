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
        <button class="btn secondary" @click="$emit('close')">
          <font-awesome-icon icon="times" />
          <span>取消</span>
        </button>
        <button
          class="btn primary"
          :disabled="!selectedId"
          @click="$emit('confirm')"
        >
          <font-awesome-icon icon="check" />
          <span>确认选择</span>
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

$gold: #d8b26e;
$gold-bright: #f3dca8;

.character-choice h3 {
  margin: 4px 36px 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba($gold, 0.25);
  color: #fff6e0;
  text-align: center;
}

.character-choice .modal {
  max-width: 94vw;
  max-height: calc(100dvh - 24px);
  border: 2px solid rgba(0, 0, 0, 0.92);
  box-shadow:
    inset 0 0 0 1px rgba($gold, 0.3),
    0 18px 44px rgba(0, 0, 0, 0.78);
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
    border-color: $gold-bright;
    transform: scale(1.08);
    box-shadow: 0 0 18px rgba($gold-bright, 0.92);
  }
}

.character-choice-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba($gold, 0.22);

  .btn {
    min-height: 36px;
    padding: 6px 14px;
    border-radius: 9px;
    border: 1px solid rgba($gold, 0.34);
    background: linear-gradient(
      180deg,
      rgba(56, 48, 44, 0.85),
      rgba(18, 14, 17, 0.94)
    );
    color: #efe4cc;
    font: inherit;
    font-size: 74%;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;

    &:hover:not(:disabled) {
      border-color: rgba($gold-bright, 0.8);
      color: #fff;
    }

    &.primary {
      border-color: rgba(#7aa5ff, 0.75);
      background: linear-gradient(
        180deg,
        rgba($townsfolk, 0.92),
        rgba(#10358a, 0.95)
      );
      color: #fff;
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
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
    margin-top: 4px;
  }
}
</style>
