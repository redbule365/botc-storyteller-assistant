import StorytellerAssistant from "./components/StorytellerAssistant";
import storeModule from "./store/module";
import persistence from "./store/persistence";
import runtime from "./store/runtime";
import { getPlayerSourceRoleId } from "./engine/grimoire";
import { reminderHasEffect } from "./engine/rules";
import { triggerBluffsFullscreen } from "./cue/storage";
import "./styles/player-highlights.scss";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

const openCopyAdmin = (query = "") => {
  if (typeof window === "undefined") return;
  const target = window.open(
    `./assistant-copy.html${query}`,
    "storyteller-copy-admin",
  );
  if (target && typeof target.focus === "function") {
    target.focus();
  }
};

export default {
  id: "storyteller-assistant",
  name: "线下说书助手",
  storeNamespace: "storyteller",
  storeModule,
  overlayComponent: StorytellerAssistant,

  installStore(store) {
    persistence(store);
    runtime(store);
  },

  menuItems: [
    {
      id: "toggle",
      tab: "grimoire",
      label: "线下说书助手",
      visible: (store) => !store.state.session.isSpectator,
      icon: (store) => [
        "fas",
        store.state.storyteller?.enabled ? "check-square" : "square",
      ],
      action: (store) => {
        store.commit("storyteller/toggle");
        if (store.state.storyteller?.enabled) {
          store.commit("toggleGrimoire", false);
        }
      },
    },
    {
      id: "copy-admin",
      tab: "grimoire",
      label: "说书文案配置",
      visible: (store) => !store.state.session.isSpectator,
      icon: () => ["fas", "clipboard"],
      action: () => {
        openCopyAdmin();
      },
    },
    {
      id: "cue-admin",
      tab: "grimoire",
      label: "夜间亮牌配置",
      visible: (store) => !store.state.session.isSpectator,
      icon: () => ["fas", "address-card"],
      action: () => {
        openCopyAdmin("?tab=cue");
      },
    },
  ],

  hooks: {
    getPlayerClasses({ store, index }) {
      const enabled = Boolean(store.state.storyteller?.enabled);
      if (!enabled) return {};
      const highlighted =
        store.getters["storyteller/highlightedPlayerIndexes"] || [];
      const selectedTargets =
        store.getters["storyteller/selectedTargetPlayerIndexes"] || [];
      const canSelect = store.getters["storyteller/canSelectPlayer"];
      return {
        "storyteller-current": highlighted.includes(index),
        "storyteller-selectable": Boolean(canSelect && canSelect(index)),
        "storyteller-target": selectedTargets.includes(index),
      };
    },

    shouldAnimateRoleChange({ store, player, index }) {
      const keys = store.state.storyteller?.roleChangeAnimationKeys || [];
      return keys.includes(getPlayerKey(player, index));
    },

    onPlayerTokenClick({ store, index }) {
      const enabled = Boolean(store.state.storyteller?.enabled);
      const canSelect = store.getters["storyteller/canSelectPlayer"];
      if (!enabled || !canSelect || !canSelect(index)) return false;
      store.dispatch("storyteller/selectPlayer", index);
      return true;
    },

    onShowBluffsFullscreen({ bluffs }) {
      return triggerBluffsFullscreen({ bluffs });
    },

    onPlayerPropertyUpdated({ store, player, playerIndex, property, value }) {
      if (
        !store.state.storyteller?.enabled ||
        !["isDead", "isVoteless"].includes(property)
      ) {
        return;
      }
      const status =
        property === "isDead"
          ? value
            ? "死亡"
            : "复活"
          : value
          ? "失去投票权"
          : "恢复投票权";
      store.commit("storyteller/addEvent", {
        type: "status",
        text: `${player.name}：${status}`,
        details: { playerIndex, property, value },
      });
    },

    onNomination({ store, nomination }) {
      if (!store.state.storyteller?.enabled) return;
      store.dispatch("storyteller/recordNomination", nomination);
    },

    onVoteFinished({ store, result }) {
      if (!store.state.storyteller?.enabled || !result) return;
      store.commit("storyteller/addEvent", {
        type: "vote",
        text: `${result.nominee} 获得 ${result.votes.length} 票（需要 ${result.majority} 票）`,
        details: result,
      });
    },

    async onNightChanged({
      state,
      commit,
      dispatch,
      isNight,
      deadPlayerIndexes,
    }) {
      if (!state.storyteller?.enabled) return;
      if (isNight && state.storyteller.phase === "day") {
        const ended = await dispatch("storyteller/beginNight", {
          deadPlayerIndexes,
          executedPlayerIndex: state.session.markedPlayer,
        });
        commit("session/setMarkedPlayer", -1);
        if (ended) commit("toggleNight", false);
      } else if (
        !isNight &&
        ["firstNight", "otherNight"].includes(state.storyteller.phase)
      ) {
        dispatch("storyteller/beginDay");
      }
    },

    onBeforeRestartGame({ state, commit }) {
      const initialRoleIds = state.storyteller?.setup?.initialRoleIds || [];
      const initialAlignments =
        state.storyteller?.setup?.initialAlignments || [];
      if (initialRoleIds.length) {
        commit("players/restoreRoles", {
          roleIds: initialRoleIds,
          alignments: initialAlignments,
          roles: state.roles,
        });
      }
    },

    onAfterRestartGame({ commit }) {
      commit("storyteller/restart");
    },

    onBeforeBulkRoleChange({ state, commit, assignments }) {
      assignments.forEach(({ playerIndex }) => {
        const player = state.players.players[playerIndex];
        if (!player) return;
        commit(
          "storyteller/clearPlayerRoleState",
          getPlayerKey(player, playerIndex),
        );
      });
    },

    onAfterRoleChange({ commit, player, playerIndex }) {
      if (!player) return;
      commit(
        "storyteller/clearPlayerRoleState",
        getPlayerKey(player, playerIndex),
      );
    },

    isGameInProgress({ state }) {
      return Boolean(state.storyteller && state.storyteller.phase !== "setup");
    },

    isCenterOccupied({ store }) {
      const st = store.state.storyteller;
      if (!st || !st.enabled || st.collapsed) return false;
      if (store.state.session?.isSpectator) return false;
      if (store.state.session?.nomination) return false;
      return true;
    },

    resolvePlayerSourceRoleId({ player, roles }) {
      return getPlayerSourceRoleId(player, roles);
    },

    shouldKeepReminderOnRoleChange({ reminder, roles }) {
      return reminderHasEffect(reminder, "killedByDemon", roles);
    },
  },
};
