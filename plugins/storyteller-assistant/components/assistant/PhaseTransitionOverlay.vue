<template>
  <div
    v-if="transition"
    :key="transition.id"
    class="phase-transition-overlay"
    :class="[
      `tone-${transition.kind}`,
      { 'is-compact': !isFirstNight, 'is-fading-out': fadingOut },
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
          v-if="transition.kind === 'day'"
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
          v-else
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

      <div v-if="transition.kicker" class="transition-kicker">
        {{ transition.kicker }}
      </div>
      <div class="transition-title">{{ transition.title }}</div>
      <div class="gold-hairline" aria-hidden="true"></div>
      <div v-if="transition.subtitle" class="transition-subtitle">
        {{ transition.subtitle }}
      </div>
    </div>

    <div v-if="isFirstNight" class="skip-hint" aria-hidden="true">
      点击任意位置跳过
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
  font-size: 12px;
  letter-spacing: 0.1em;
  color: rgba($ink, 0.44);
  pointer-events: none;
  opacity: 0;
  animation: phase-text-fade var(--transition-duration, 1400ms) ease forwards;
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
