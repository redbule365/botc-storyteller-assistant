<template>
  <div
    v-if="transition"
    :key="transition.id"
    class="phase-transition-overlay"
    :class="[
      `tone-${transition.kind}`,
      {
        'is-compact': !isFirstNight,
        'is-multi-beat': isMultiBeat,
        'is-fading-out': fadingOut,
      },
    ]"
    :style="{ '--transition-duration': `${transition.duration}ms` }"
    role="status"
    aria-live="polite"
    @click="$emit('skip')"
  >
    <div class="transition-scrim" aria-hidden="true"></div>

    <!-- Sigil Ripple Rings (C) -->
    <div class="sigil-wave wave-primary" aria-hidden="true"></div>
    <div
      v-if="isFirstNight"
      class="sigil-wave wave-secondary"
      aria-hidden="true"
    ></div>

    <!-- Ritual Crest & Typography (A) -->
    <div class="transition-core">
      <div class="ritual-crest" aria-hidden="true">
        <span class="crest-ring"></span>
        <svg
          v-if="activeCrest === 'day'"
          key="crest-day"
          class="crest-icon"
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        >
          <circle cx="20" cy="20" r="7" fill="rgba(245, 223, 176, 0.22)" />
          <path
            d="M20 4v5M20 31v5M4 20h5M31 20h5M8.7 8.7l3.5 3.5M27.8 27.8l3.5 3.5M31.3 8.7l-3.5 3.5M12.2 27.8l-3.5 3.5"
          />
        </svg>
        <svg
          v-else-if="activeCrest === 'teensyville'"
          key="crest-teensyville"
          class="crest-icon crest-icon-teensyville"
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <!-- Central gothic clocktower spire -->
          <path
            d="M20 7.5L15.8 14.5H24.2L20 7.5Z"
            fill="rgba(245, 223, 176, 0.22)"
          />
          <path
            d="M16.5 14.5V30.5H23.5V14.5"
            fill="rgba(245, 223, 176, 0.12)"
          />
          <!-- Clock face & hands -->
          <circle
            cx="20"
            cy="19.5"
            r="2.2"
            fill="rgba(245, 223, 176, 0.28)"
          />
          <path d="M20 18.4V19.6L20.9 20.1" stroke-width="1.15" />
          <!-- Arched tower doorway -->
          <path d="M18.6 30.5V26.7A1.4 1.4 0 0 1 21.4 26.7V30.5" />
          <!-- Left & right tiny village cottages -->
          <path
            d="M8.5 23.2L12.5 19.4L16.5 23.2"
            fill="rgba(245, 223, 176, 0.16)"
          />
          <path d="M9.8 23.2V30.5H16.5" />
          <path
            d="M23.5 23.2L27.5 19.4L31.5 23.2"
            fill="rgba(245, 223, 176, 0.16)"
          />
          <path d="M23.5 30.5H30.2V23.2" />
          <!-- Ground line -->
          <path d="M7 30.5H33" />
        </svg>
        <svg
          v-else
          key="crest-moon"
          class="crest-icon"
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M26.5 25.5A11 11 0 0 1 14.5 10a11 11 0 1 0 15.5 15.5a10.6 10.6 0 0 1-3.5 0Z"
            fill="rgba(245, 223, 176, 0.2)"
          />
          <circle cx="26.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="30.5" cy="17" r="1" fill="currentColor" stroke="none" />
        </svg>
      </div>

      <div
        v-if="isMultiBeat"
        :key="`beat-${activeBeatIndex}`"
        class="beat-block"
        :class="{ 'is-leaving': Boolean(transition.beatLeaving) }"
      >
        <div v-if="activeBeat.kicker" class="beat-kicker">
          {{ activeBeat.kicker }}
        </div>
        <div class="beat-title">{{ activeBeat.title }}</div>
        <div class="beat-hairline" aria-hidden="true"></div>
        <div v-if="activeBeat.rules && activeBeat.rules.length" class="beat-rules">
          <div
            v-for="(rule, rIdx) in activeBeat.rules"
            :key="`rule-${rIdx}`"
            class="beat-rule-item"
            :style="{ '--rule-delay': `${140 + rIdx * 220}ms` }"
          >
            <span class="beat-rule-diamond" aria-hidden="true"></span>
            <span>{{ rule }}</span>
          </div>
        </div>
        <div v-else-if="activeBeat.subtitle" class="beat-subtitle">
          {{ activeBeat.subtitle }}
        </div>
      </div>
      <template v-else>
        <div v-if="transition.kicker" class="transition-kicker">
          {{ transition.kicker }}
        </div>
        <div class="transition-title">{{ transition.title }}</div>
        <div class="gold-hairline" aria-hidden="true"></div>
        <div v-if="transition.subtitle" class="transition-subtitle">
          {{ transition.subtitle }}
        </div>
      </template>
    </div>

    <div v-if="isFirstNight" class="skip-hint" aria-hidden="true">
      <span v-if="isMultiBeat" class="beat-dots">
        <span
          v-for="(beat, bIdx) in transition.beats"
          :key="`dot-${bIdx}`"
          class="beat-dot"
          :class="{ active: bIdx === activeBeatIndex }"
        ></span>
      </span>
      <span>{{ skipHintText }}</span>
    </div>
  </div>
</template>

<script>
export default {
  name: "PhaseTransitionOverlay",
  props: {
    transition: {
      type: Object,
      default: null,
    },
    fadingOut: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    isFirstNight() {
      return this.transition?.kind === "firstNight";
    },
    isMultiBeat() {
      return (
        Array.isArray(this.transition?.beats) &&
        this.transition.beats.length > 1
      );
    },
    activeBeatIndex() {
      if (!this.isMultiBeat) return 0;
      const idx = Number(this.transition?.beatIndex) || 0;
      return Math.max(0, Math.min(idx, this.transition.beats.length - 1));
    },
    activeBeat() {
      if (!this.isMultiBeat) return this.transition || {};
      return this.transition.beats[this.activeBeatIndex] || {};
    },
    activeCrest() {
      if (this.activeBeat?.crest) return this.activeBeat.crest;
      return this.transition?.kind === "day" ? "day" : "moon";
    },
    skipHintText() {
      if (this.activeBeat?.hint) return this.activeBeat.hint;
      if (this.activeBeat?.manualAdvance) return "点击任意位置继续";
      return "点击任意位置跳过";
    },
  },
};
</script>

<style scoped lang="scss">
@import "../../styles/assistant-shared.scss";

.phase-transition-overlay {
  position: fixed;
  inset: 0;
  z-index: 85;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  animation: phase-overlay-lifecycle var(--transition-duration, 1400ms) linear
    forwards;

  &.is-fading-out {
    pointer-events: none;
  }
}

.transition-scrim {
  position: absolute;
  inset: 0;
  opacity: 0;
  animation: phase-scrim-lifecycle var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.tone-firstNight .transition-scrim {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(28, 22, 50, 0.78) 0%,
    rgba(7, 6, 14, 0.94) 72%
  );
}

.tone-otherNight .transition-scrim {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(19, 25, 56, 0.72) 0%,
    rgba(6, 8, 18, 0.88) 76%
  );
}

.tone-day .transition-scrim {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(78, 52, 22, 0.66) 0%,
    rgba(16, 12, 14, 0.86) 76%
  );
}

/* Sigil Waves */
.sigil-wave {
  position: absolute;
  left: 50%;
  top: 50%;
  width: clamp(92px, 16vmin, 136px);
  height: clamp(92px, 16vmin, 136px);
  margin-left: calc(clamp(92px, 16vmin, 136px) / -2);
  margin-top: calc(clamp(92px, 16vmin, 136px) / -2);
  border-radius: 50%;
  border: 1.5px solid rgba($gold, 0.72);
  box-shadow: 0 0 26px rgba($gold, 0.36);
  opacity: 0;
  pointer-events: none;
}

.sigil-wave.wave-primary {
  animation: phase-sigil-primary var(--transition-duration, 1400ms)
    cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.sigil-wave.wave-secondary {
  border-style: dashed;
  border-color: rgba($gold-bright, 0.52);
  animation: phase-sigil-secondary var(--transition-duration, 1400ms)
    cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.tone-day .sigil-wave {
  border-color: rgba(#f7d894, 0.74);
  box-shadow: 0 0 28px rgba(#e6a94c, 0.4);
}

/* Center Core */
.transition-core {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 20px 28px;
  pointer-events: none;
}

.ritual-crest {
  position: relative;
  width: clamp(58px, 9vmin, 74px);
  height: clamp(58px, 9vmin, 74px);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  color: $gold-bright;
  opacity: 0;
  animation: phase-crest-reveal var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.is-compact .ritual-crest {
  width: clamp(48px, 7.5vmin, 60px);
  height: clamp(48px, 7.5vmin, 60px);
  margin-bottom: 8px;
}

.crest-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba($gold, 0.58);
  box-shadow:
    0 0 22px rgba($gold, 0.36),
    inset 0 0 12px rgba($gold-bright, 0.2);
  animation: phase-crest-spin 4s linear infinite;
}

.crest-icon {
  width: 54%;
  height: 54%;
  filter: drop-shadow(0 0 10px rgba($gold, 0.55));
}

.crest-icon-teensyville {
  width: 64%;
  height: 64%;
  animation: phase-beat-enter 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.transition-kicker {
  font-size: clamp(12px, 1.5vmin, 14px);
  font-weight: 600;
  letter-spacing: 0.24em;
  color: rgba($gold, 0.92);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.88);
  opacity: 0;
  animation: phase-text-fade var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.transition-title {
  margin-top: 4px;
  font-size: clamp(24px, 4.2vmin, 38px);
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $ink;
  text-shadow:
    0 2px 20px rgba($gold, 0.52),
    0 3px 10px rgba(0, 0, 0, 0.92);
  opacity: 0;
  animation: phase-title-reveal var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.is-compact .transition-title {
  font-size: clamp(21px, 3.5vmin, 30px);
}

.gold-hairline {
  height: 1px;
  width: 0;
  max-width: min(220px, 52vw);
  margin: 10px 0 8px;
  background: linear-gradient(
    90deg,
    transparent,
    $gold-bright 50%,
    transparent
  );
  opacity: 0;
  animation: phase-hairline-expand var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.transition-subtitle {
  font-size: clamp(12px, 1.6vmin, 15px);
  letter-spacing: 0.14em;
  color: rgba($ink, 0.78);
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9);
  opacity: 0;
  animation: phase-text-fade var(--transition-duration, 1400ms)
    cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.skip-hint {
  position: absolute;
  bottom: max(22px, 4vh);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  letter-spacing: 0.1em;
  color: rgba($ink, 0.44);
  pointer-events: none;
  opacity: 0;
  animation: phase-text-fade var(--transition-duration, 1400ms) ease forwards;
}

/* Multi-beat (Teensyville firstNight) overrides: persistent scrim/crest across beats */
.phase-transition-overlay.is-multi-beat {
  animation: none;
  transition: opacity 240ms ease;

  &.is-fading-out {
    opacity: 0;
  }

  .transition-scrim {
    animation: phase-multi-scrim-in 340ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .sigil-wave.wave-primary {
    animation: phase-sigil-primary 1500ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  .sigil-wave.wave-secondary {
    animation: phase-sigil-secondary 1500ms cubic-bezier(0.16, 1, 0.3, 1)
      forwards;
  }

  .ritual-crest {
    animation: phase-multi-crest-in 420ms cubic-bezier(0.22, 1, 0.36, 1)
      forwards;
  }

  .skip-hint {
    animation: phase-multi-hint-in 380ms ease 120ms forwards;
  }
}

.beat-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: phase-beat-enter 380ms cubic-bezier(0.22, 1, 0.36, 1) both;

  &.is-leaving {
    animation: phase-beat-leave 200ms ease forwards;
  }
}

.beat-kicker {
  font-size: clamp(12px, 1.5vmin, 14px);
  font-weight: 600;
  letter-spacing: 0.24em;
  color: rgba($gold, 0.92);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.88);
}

.beat-title {
  margin-top: 4px;
  font-size: clamp(24px, 4.2vmin, 38px);
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $ink;
  text-shadow:
    0 2px 20px rgba($gold, 0.52),
    0 3px 10px rgba(0, 0, 0, 0.92);
}

.beat-hairline {
  height: 1px;
  width: 176px;
  max-width: min(220px, 52vw);
  margin: 10px 0 10px;
  background: linear-gradient(
    90deg,
    transparent,
    $gold-bright 50%,
    transparent
  );
  animation: phase-beat-hairline-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.beat-subtitle {
  font-size: clamp(12px, 1.6vmin, 15px);
  letter-spacing: 0.14em;
  color: rgba($ink, 0.78);
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9);
}

.beat-rules {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.beat-rule-item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: clamp(13px, 1.7vmin, 16px);
  font-weight: 500;
  letter-spacing: 0.14em;
  color: rgba($ink, 0.92);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.9);
  opacity: 0;
  animation: phase-beat-rule-rise 440ms cubic-bezier(0.22, 1, 0.36, 1)
    var(--rule-delay, 140ms) forwards;
}

.beat-rule-diamond {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: $gold-bright;
  box-shadow: 0 0 8px rgba($gold, 0.85);
  flex-shrink: 0;
}

.beat-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.beat-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba($gold, 0.28);
  transition: all 240ms ease;

  &.active {
    width: 14px;
    border-radius: 999px;
    background: $gold-bright;
    box-shadow: 0 0 8px rgba($gold, 0.7);
  }
}

@keyframes phase-overlay-lifecycle {
  0% {
    opacity: 1;
  }
  99% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes phase-scrim-lifecycle {
  0% {
    opacity: 0;
  }
  18% {
    opacity: 1;
  }
  78% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes phase-crest-reveal {
  0% {
    opacity: 0;
    transform: scale(0.74) rotate(-12deg);
    filter: blur(4px);
  }
  24% {
    opacity: 1;
    transform: scale(1.03) rotate(0deg);
    filter: blur(0);
  }
  76% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
    filter: blur(0);
  }
  100% {
    opacity: 0;
    transform: scale(1.08) rotate(4deg);
    filter: blur(2px);
  }
}

@keyframes phase-crest-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes phase-title-reveal {
  0% {
    opacity: 0;
    transform: translateY(8px) scale(0.95);
    letter-spacing: 0.28em;
  }
  22% {
    opacity: 1;
    transform: translateY(0) scale(1);
    letter-spacing: 0.18em;
  }
  76% {
    opacity: 1;
    transform: translateY(0) scale(1);
    letter-spacing: 0.2em;
  }
  100% {
    opacity: 0;
    transform: translateY(-4px) scale(1.02);
  }
}

@keyframes phase-text-fade {
  0% {
    opacity: 0;
    transform: translateY(6px);
  }
  26% {
    opacity: 1;
    transform: translateY(0);
  }
  74% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateY(-4px);
  }
}

@keyframes phase-hairline-expand {
  0% {
    width: 0;
    opacity: 0;
  }
  22% {
    width: 170px;
    opacity: 0.95;
  }
  76% {
    width: 196px;
    opacity: 0.85;
  }
  100% {
    width: 224px;
    opacity: 0;
  }
}

@keyframes phase-sigil-primary {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(0deg);
  }
  18% {
    opacity: 0.82;
  }
  82% {
    opacity: 0.2;
  }
  100% {
    opacity: 0;
    transform: scale(4.4) rotate(30deg);
  }
}

@keyframes phase-sigil-secondary {
  0% {
    opacity: 0;
    transform: scale(0.28) rotate(0deg);
  }
  12% {
    opacity: 0;
  }
  30% {
    opacity: 0.68;
  }
  90% {
    opacity: 0.12;
  }
  100% {
    opacity: 0;
    transform: scale(3.5) rotate(-26deg);
  }
}

@keyframes phase-multi-scrim-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes phase-multi-crest-in {
  from {
    opacity: 0;
    transform: scale(0.76) rotate(-10deg);
    filter: blur(3px);
  }
  to {
    opacity: 1;
    transform: scale(1) rotate(0deg);
    filter: blur(0);
  }
}

@keyframes phase-multi-hint-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes phase-beat-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes phase-beat-leave {
  from {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  to {
    opacity: 0;
    transform: translateY(-6px) scale(1.01);
  }
}

@keyframes phase-beat-hairline-in {
  from {
    width: 0;
    opacity: 0;
  }
  to {
    width: 176px;
    opacity: 0.92;
  }
}

@keyframes phase-beat-rule-rise {
  from {
    opacity: 0;
    transform: translateY(7px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sigil-wave,
  .crest-ring {
    animation: none;
  }

  .sigil-wave {
    display: none;
  }

  .ritual-crest,
  .transition-title,
  .transition-kicker,
  .transition-subtitle,
  .gold-hairline {
    animation: phase-scrim-lifecycle var(--transition-duration, 600ms) ease
      forwards;
    opacity: 1;
    transform: none;
    filter: none;
  }

  .gold-hairline {
    width: 160px;
  }
}
</style>
