<template>
  <div class="phase-content" :class="variant">
    <div class="step-hero">
      <div class="role-medallion" :class="tone">
        <Token v-if="role" :role="role" :alignment="alignment" />
        <div v-else class="system-sigil">
          <font-awesome-icon :icon="fallbackIcon" />
        </div>
      </div>
      <div class="step-identity">
        <div v-if="pillText" class="step-title-row">
          <h2 class="role-title">{{ title }}</h2>
          <span :class="['team-pill', pillTone || tone]">{{ pillText }}</span>
        </div>
        <h2 v-else class="role-title">{{ title }}</h2>
        <slot name="subtitle">
          <SeatText
            v-if="subtitle"
            tag="p"
            class="instant-sub-meta"
            :text="subtitle"
          />
        </slot>
      </div>
    </div>
    <slot />
  </div>
</template>

<script>
import Token from "@/components/Token";
import SeatText from "../SeatText";

export default {
  name: "InstantEventPanelShell",
  components: {
    Token,
    SeatText,
  },
  props: {
    variant: {
      type: String,
      default: "instant-event",
    },
    tone: {
      type: [String, Array, Object],
      default: "townsfolk",
    },
    role: {
      type: Object,
      default: null,
    },
    alignment: {
      type: String,
      default: undefined,
    },
    fallbackIcon: {
      type: String,
      default: "bolt",
    },
    title: {
      type: String,
      default: "",
    },
    pillText: {
      type: String,
      default: "",
    },
    pillTone: {
      type: [String, Array, Object],
      default: "",
    },
    subtitle: {
      type: String,
      default: "",
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.instant-sub-meta {
  margin: 2px 0 0;
  font-size: 72%;
  color: $ink-muted;
}
</style>
