<template>
  <!-- Landscape Right-Side Instant Events Dock -->
  <aside
    v-if="
      storyteller.enabled &&
      !session.isSpectator &&
      !grimoire.isPublic &&
      !isVoting &&
      hasRightDockInstantEvents
    "
    class="instant-events-dock"
    :class="[
      `phase-${storyteller.phase}`,
      hubThemeClass,
      { 'is-collapsed': storyteller.collapsed },
    ]"
    aria-label="即时事件"
  >
    <InstantEventButtonList
      layout="dock"
      :is-night="isNight"
      :visibility="visibility"
      :is-bianlianshi-panel-active="isBianlianshiPanelActive"
      @trigger="$emit('trigger', $event)"
    />
  </aside>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import InstantEventButtonList from "./InstantEventButtonList";

export default {
  name: "InstantEventsDock",
  components: { InstantEventButtonList },
  props: {
    hubThemeClass: {
      type: String,
      default: "",
    },
    isVoting: {
      type: Boolean,
      default: false,
    },
    isNight: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: Object,
      default: () => ({}),
    },
    isBianlianshiPanelActive: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapState(["session", "grimoire"]),
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "arbitraryDeathWindowInfo",
      "sweetheartDeathWindowInfo",
      "klutzDeathWindowInfo",
      "madnessWindowInfo",
      "jugglerWindowInfo",
      "savantWindowInfo",
      "artistWindowInfo",
      "amnesiacWindowInfo",
      "damselGuessWindowInfo",
      "pendingDeathEvent",
      "tinkerWindowInfo",
      "moonchildWindowInfo",
      "fishermanWindowInfo",
      "mezephelesWindowInfo",
      "philosopherInstantWindowInfo",
    ]),
    hasRightDockInstantEvents() {
      const v = this.visibility || {};
      const collapsed = Boolean(this.storyteller.collapsed);
      const visibleWhen = (show, handled) =>
        Boolean(show && (!collapsed || !handled));

      return Boolean(
        visibleWhen(v.arbitraryDeath, this.arbitraryDeathWindowInfo.handled) ||
          visibleWhen(v.sweetheart, this.sweetheartDeathWindowInfo.handled) ||
          visibleWhen(v.klutz, this.klutzDeathWindowInfo.handled) ||
          visibleWhen(v.madness, this.madnessWindowInfo.handled) ||
          v.alsaahir ||
          visibleWhen(v.juggler, this.jugglerWindowInfo.handled) ||
          visibleWhen(v.savant, this.savantWindowInfo.handled) ||
          visibleWhen(v.artist, this.artistWindowInfo.handled) ||
          visibleWhen(v.amnesiac, this.amnesiacWindowInfo.handled) ||
          visibleWhen(v.damsel, this.damselGuessWindowInfo.handled) ||
          v.slayer ||
          this.pendingDeathEvent ||
          v.psychopath ||
          v.bianlianshi ||
          visibleWhen(v.tinker, this.tinkerWindowInfo.handled) ||
          visibleWhen(v.moonchild, this.moonchildWindowInfo.handled) ||
          visibleWhen(v.fisherman, this.fishermanWindowInfo.handled) ||
          v.gossip ||
          v.goblin ||
          visibleWhen(v.mezepheles, this.mezephelesWindowInfo.handled) ||
          visibleWhen(
            v.philosopher,
            this.philosopherInstantWindowInfo.handled,
          ),
      );
    },
  },
};
</script>

<style scoped lang="scss">
$ink: #f6efe0;

/* Landscape Right-Side Instant Events Dock (hidden on portrait / near-square) */
.instant-events-dock {
  display: none;
  position: fixed;
  top: 50%;
  right: clamp(8px, 1.4vw, 18px);
  transform: translateY(-50%);
  z-index: 46;
  min-width: 104px;
  max-width: 148px;
  flex-direction: column;
  gap: 7px;
  color: $ink;
  isolation: isolate;
}

@media (min-aspect-ratio: 6/5) {
  .instant-events-dock {
    display: flex;
  }
}

@media (prefers-reduced-motion: reduce) {
  .instant-events-dock,
  .instant-events-dock * {
    transition: none !important;
  }
}
</style>
