import StorytellerAssistant from "./components/StorytellerAssistant";
import storeModule from "./store/module";
import persistence from "./store/persistence";
import runtime from "./store/runtime";
import {
  handleAfterRestartGame,
  handleBeforeRestartGame,
} from "./store/helpers/restart";
import { getPlayerSourceRoleId } from "./engine/grimoire";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerHealthStatus,
  getPlayerPoisonSources,
  isPlayerFakeDead,
  reminderHasEffect,
} from "./engine/rules";
import { triggerBluffsFullscreen } from "./cue/storage";
import { hasDemonBluffs } from "@/teensyville";
import "./styles/player-highlights.scss";

const POISON_SOURCE_META = {
  nodashii: {
    icon: "poison-nodashii",
    label: "诺-达鲺",
  },
  widow: {
    icon: "spider",
    label: "寡妇",
  },
  vigormortis: {
    icon: "poison-vigormortis",
    label: "亡骨魔",
  },
  pukka: {
    icon: "poison-pukka",
    label: "普卡",
  },
};

const POISON_SOURCE_PRIORITY = ["nodashii", "widow", "vigormortis", "pukka"];

const resolvePoisonVisual = (player, roles) => {
  const sources = getPlayerPoisonSources(player, roles);
  const customSource = POISON_SOURCE_PRIORITY.find((id) =>
    sources.includes(id),
  );
  const icon = customSource ? POISON_SOURCE_META[customSource].icon : "flask";
  const sourceLabels = [];
  sources.forEach((roleId) => {
    const name =
      roles?.get?.(roleId)?.name || POISON_SOURCE_META[roleId]?.label || "";
    if (name && !sourceLabels.includes(name)) {
      sourceLabels.push(name);
    }
  });
  return {
    icon,
    sourceId: customSource || "",
    sourceText: sourceLabels.join("、"),
  };
};

const STATUS_EFFECT_META = {
  poisoned: {
    label: "中毒",
    badgeTitle: "中毒",
    icon: "flask",
    glyph: "",
  },
  drunk: {
    label: "醉酒",
    badgeTitle: "醉酒",
    icon: "beer",
    glyph: "",
  },
  both: {
    label: "中毒 + 醉酒",
    badgeTitle: "中毒 + 醉酒",
    icon: "both",
    glyph: "",
  },
  healthy: {
    label: "✨ 清醒健康",
    badgeTitle: "清醒健康",
    icon: "",
    glyph: "",
  },
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

const clearNobleSetup = (state, commit, key) => {
  const st = state.storyteller;
  if (
    st?.tbIntroDraft?.playerKey === key &&
    st.tbIntroDraft.roleId === "noble"
  ) {
    commit("storyteller/setTbIntroDraft", null);
  }
  if (st?.setup?.tbIntroConfigs?.[key]?.roleId !== "noble") return;
  commit("storyteller/removeTbIntroConfig", key);
  commit(
    "players/filterAllReminders",
    (r) => !r.storytellerKey?.startsWith(`tb-intro-${key}-noble-`),
  );
};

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
      id: "role-edit-lock",
      tab: "settings",
      label: "锁定圆盘",
      visible: (store) =>
        !store.state.session.isSpectator &&
        Boolean(store.state.storyteller?.enabled),
      icon: (store) => [
        "fas",
        store.state.storyteller?.roleEditLocked ? "check-square" : "square",
      ],
      action: (store) => {
        store.commit("storyteller/setRoleEditLocked");
      },
    },
    {
      id: "copy-admin",
      tab: "settings",
      label: "配置后台",
      visible: (store) => !store.state.session.isSpectator,
      icon: () => ["fas", "cogs"],
      action: () => {
        openCopyAdmin();
      },
    },
  ],

  hooks: {
    getPlayerClasses({ store, player, index }) {
      const enabled = Boolean(store.state.storyteller?.enabled);
      if (!enabled) return {};
      const highlighted =
        store.getters["storyteller/highlightedPlayerIndexes"] || [];
      const selectedTargets =
        store.getters["storyteller/selectedTargetPlayerIndexes"] || [];
      const canSelect = store.getters["storyteller/canSelectPlayer"];
      const isPhaseTransitioning = Boolean(
        store.state.storyteller?.phaseTransitioning,
      );
      const isSelectable =
        !isPhaseTransitioning && Boolean(canSelect && canSelect(index));
      const isRoleEditLocked = Boolean(store.state.storyteller?.roleEditLocked);
      const isVigormortisPoisonActive = Boolean(
        store.getters["storyteller/vigormortisPoisonStepActive"],
      );
      const vote = store.getters["storyteller/activeVote"];
      const isNominatingDay =
        !vote && Boolean(store.getters["storyteller/isNominatingDay"]);
      const nominationDrag = isNominatingDay
        ? store.state.storyteller?.nominationDrag || null
        : null;
      const dayNominatorIndexes = isNominatingDay
        ? store.getters["storyteller/dayNominatorIndexes"] || []
        : [];
      const dayNomineeIndexes = isNominatingDay
        ? store.getters["storyteller/dayNomineeIndexes"] || []
        : [];
      const isNomDragging = isNominatingDay && Boolean(nominationDrag);
      const isNomSource = isNomDragging && nominationDrag.fromIndex === index;
      const isNomTarget =
        isNomDragging &&
        nominationDrag.overIndex === index &&
        (nominationDrag.overIndex !== nominationDrag.fromIndex ||
          Boolean(nominationDrag.leftOrigin));
      const isNomUsedNominator =
        isNominatingDay && dayNominatorIndexes.includes(index);
      const isNomUsedNominee =
        isNominatingDay && dayNomineeIndexes.includes(index);
      const canInitiateNomination =
        isNominatingDay &&
        !isNomDragging &&
        !player?.isDead &&
        !isNomUsedNominator;
      const isNomEligibleTarget =
        isNomDragging && !isNomSource && !isNomTarget && !isNomUsedNominee;
      const isNomUsedTarget =
        isNomDragging && !isNomSource && !isNomTarget && isNomUsedNominee;
      const isTokenLocked =
        !store.state.session?.isSpectator &&
        (isRoleEditLocked ||
          vote ||
          isNominatingDay ||
          Boolean(store.state.storyteller?.selectingRedHerring) ||
          Boolean(store.state.storyteller?.selectingGrandchild) ||
          Boolean(store.state.storyteller?.selectingBountyEvil) ||
          Boolean(store.state.storyteller?.selectingBountyKnown) ||
          Boolean(store.state.storyteller?.selectingLunaticMinions) ||
          store.getters["storyteller/activeEvilTwinTask"]?.stage ===
            "reconfigure" ||
          Boolean(store.getters["storyteller/activeRedHerringTask"]) ||
          isVigormortisPoisonActive);
      const isStorytellerPrivate =
        !store.state.session?.isSpectator && !store.state.grimoire?.isPublic;
      const referenceHighlight = isStorytellerPrivate
        ? store.getters["storyteller/referenceHighlight"] || {
            team: "",
            playerIndexes: [],
          }
        : { team: "", playerIndexes: [] };
      const playerKey = getPlayerKey(player, index);
      const transientRaw = isStorytellerPrivate
        ? store.state.storyteller?.statusChangeAnimations?.[playerKey]
        : null;
      const transient =
        transientRaw && !transientRaw.pending ? transientRaw : null;
      const demonKillAnim = isStorytellerPrivate
        ? store.state.storyteller?.demonKillAnimations?.[playerKey] || null
        : null;
      const fakeDead =
        isStorytellerPrivate && isPlayerFakeDead(player, store.state.roles);
      const fakeDeathAnim = isStorytellerPrivate
        ? store.state.storyteller?.fakeDeathAnimations?.[playerKey] || null
        : null;
      const revivalAnim = isStorytellerPrivate
        ? store.state.storyteller?.revivalAnimations?.[playerKey] || null
        : null;
      const tokenEffectAnim = isStorytellerPrivate
        ? store.state.storyteller?.tokenEffectAnimations?.[playerKey] || null
        : null;
      const fakeDeadAlignment =
        fakeDeathAnim?.alignment ||
        (getPlayerAlignment(player, store.state.roles) === "good"
          ? "good"
          : "evil");
      const hasActiveStatusAnimation =
        isStorytellerPrivate &&
        Object.keys(store.state.storyteller?.statusChangeAnimations || {})
          .length > 0;
      const hasActiveDemonKillAnimation =
        isStorytellerPrivate &&
        Object.keys(store.state.storyteller?.demonKillAnimations || {}).length >
          0;
      const hasActiveFakeDeathAnimation =
        isStorytellerPrivate &&
        Object.keys(store.state.storyteller?.fakeDeathAnimations || {}).length >
          0;
      const hasActiveRevivalAnimation =
        isStorytellerPrivate &&
        Object.keys(store.state.storyteller?.revivalAnimations || {}).length >
          0;
      const hasActiveTokenEffectAnimation =
        isStorytellerPrivate &&
        Object.keys(store.state.storyteller?.tokenEffectAnimations || {})
          .length > 0;
      const isRoleFlipping = (
        store.state.storyteller?.roleChangeAnimationKeys || []
      ).includes(playerKey);
      const roleChangeDelayMs = Number(
        store.state.storyteller?.roleChangeAnimationDelays?.[playerKey] || 0,
      );
      const hasActiveRoleChangeAnimation =
        (store.state.storyteller?.roleChangeAnimationKeys || []).length > 0;
      const deferStepHighlight =
        Boolean(vote) ||
        hasActiveStatusAnimation ||
        hasActiveRoleChangeAnimation ||
        hasActiveDemonKillAnimation ||
        hasActiveFakeDeathAnimation ||
        hasActiveRevivalAnimation ||
        hasActiveTokenEffectAnimation ||
        isPhaseTransitioning;
      const isCurrent = !deferStepHighlight && highlighted.includes(index);
      const isTarget = !vote && selectedTargets.includes(index);
      const isRefDemon =
        !deferStepHighlight &&
        referenceHighlight.team === "demon" &&
        referenceHighlight.playerIndexes.includes(index);
      const isRefMinion =
        !deferStepHighlight &&
        referenceHighlight.team === "minion" &&
        referenceHighlight.playerIndexes.includes(index);
      const isVigormortisCandidate =
        !deferStepHighlight &&
        referenceHighlight.team === "vigormortis-poison" &&
        referenceHighlight.playerIndexes.includes(index);
      const isRefEmpathNeighbor =
        !deferStepHighlight &&
        referenceHighlight.team === "empath-neighbors" &&
        referenceHighlight.playerIndexes.includes(index);
      const isDimmed =
        !deferStepHighlight &&
        isStorytellerPrivate &&
        referenceHighlight.playerIndexes.length > 0 &&
        !isCurrent &&
        !isTarget &&
        !isRefDemon &&
        !isRefMinion &&
        !isVigormortisCandidate &&
        !isRefEmpathNeighbor;
      const isDimmedLocked = isDimmed && Boolean(referenceHighlight.lockedDim);
      return {
        "storyteller-current": isCurrent,
        "storyteller-ref-demon": isRefDemon,
        "storyteller-ref-minion": isRefMinion && !referenceHighlight.spotlightOnly,
        "storyteller-dimmed": isDimmed,
        "storyteller-dimmed-locked": isDimmedLocked,
        "storyteller-selectable": isSelectable,
        "storyteller-token-locked": isTokenLocked && !isSelectable,
        "storyteller-target": isTarget,
        "storyteller-voting-mode": Boolean(vote),
        "storyteller-voted":
          isStorytellerPrivate && !!vote && vote.voterKeys.includes(playerKey),
        "storyteller-voteless":
          isStorytellerPrivate && !!vote && player.isDead && player.isVoteless,
        "storyteller-nominating-mode": isNominatingDay,
        "storyteller-nom-can-initiate": canInitiateNomination,
        "storyteller-nom-dragging": isNomDragging,
        "storyteller-nom-source": isNomSource,
        "storyteller-nom-target": isNomTarget,
        "storyteller-nom-eligible-target": isNomEligibleTarget,
        "storyteller-nom-used-target": isNomUsedTarget,
        "storyteller-nom-used-nominator": isNomUsedNominator,
        "storyteller-nom-used-nominee": isNomUsedNominee,
        "storyteller-status-fx-poisoned": transient?.status === "poisoned",
        "storyteller-status-fx-drunk": transient?.status === "drunk",
        "storyteller-status-fx-both": transient?.status === "both",
        "storyteller-status-fx-healthy": transient?.status === "healthy",
        "storyteller-demon-kill-waiting": demonKillAnim?.stage === "waiting",
        "storyteller-demon-kill-slash": demonKillAnim?.stage === "slash",
        "storyteller-shot-kill-slash":
          demonKillAnim?.stage === "slash" && demonKillAnim?.variant === "shot",
        "storyteller-blade-kill-slash":
          demonKillAnim?.stage === "slash" &&
          demonKillAnim?.variant === "blade",
        "storyteller-axe-kill-slash":
          demonKillAnim?.stage === "slash" && demonKillAnim?.variant === "axe",
        "storyteller-curse-kill-slash":
          demonKillAnim?.stage === "slash" &&
          demonKillAnim?.variant === "curse",
        "storyteller-demon-kill-shroud": demonKillAnim?.stage === "shroud",
        "storyteller-fake-dead": fakeDead,
        "storyteller-fake-dead-good":
          (fakeDead || Boolean(fakeDeathAnim)) && fakeDeadAlignment === "good",
        "storyteller-fake-dead-evil":
          (fakeDead || Boolean(fakeDeathAnim)) && fakeDeadAlignment !== "good",
        "storyteller-fake-death-drop-solid":
          fakeDeathAnim?.stage === "drop-solid",
        "storyteller-fake-death-reveal": fakeDeathAnim?.stage === "reveal-fake",
        "storyteller-fake-death-wait-slash":
          fakeDeathAnim?.stage === "wait-slash",
        "storyteller-fake-death-direct": fakeDeathAnim?.stage === "direct-fake",
        "storyteller-fake-death-wait-slash-true":
          fakeDeathAnim?.stage === "wait-slash-true",
        "storyteller-fake-death-snap-true":
          fakeDeathAnim?.stage === "snap-true",
        "storyteller-revival-fx": Boolean(revivalAnim),
        "storyteller-token-fx-pithag-transform":
          tokenEffectAnim?.type === "pithag-transform",
        "storyteller-token-fx-witch-curse":
          tokenEffectAnim?.type === "witch-curse",
        "storyteller-role-change-delayed":
          isRoleFlipping &&
          (roleChangeDelayMs > 0 || hasActiveDemonKillAnimation),
      };
    },

    getPlayerStyles({ store, player, index }) {
      if (!store.state.storyteller?.enabled) return {};
      const playerKey = getPlayerKey(player, index);
      const isRoleFlipping = (
        store.state.storyteller?.roleChangeAnimationKeys || []
      ).includes(playerKey);
      if (!isRoleFlipping) return {};
      const delayMs = Number(
        store.state.storyteller?.roleChangeAnimationDelays?.[playerKey] || 0,
      );
      if (delayMs <= 0) return {};
      return {
        "--storyteller-role-change-delay": `${delayMs}ms`,
      };
    },

    getPlayerVoteOrder({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const orderMap = store.getters["storyteller/activeVoteOrderByKey"];
      if (!orderMap) return null;
      const playerKey = getPlayerKey(player, index);
      return orderMap[playerKey] || null;
    },

    getPlayerStatusEffect({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const playerKey = getPlayerKey(player, index);
      const transientRaw =
        store.state.storyteller?.statusChangeAnimations?.[playerKey] || null;
      const isStatusPending = Boolean(transientRaw?.pending);
      const isRoleFlipping = (
        store.state.storyteller?.roleChangeAnimationKeys || []
      ).includes(playerKey);
      const healthStatus = getPlayerHealthStatus(player, store.state.roles);
      let effectivePersistentSource = healthStatus;
      if (isStatusPending) {
        effectivePersistentSource =
          transientRaw?.holdStatus !== undefined ? transientRaw.holdStatus : "";
      } else if (transientRaw?.displayStatus !== undefined) {
        effectivePersistentSource = transientRaw.displayStatus;
      }
      const isDrunkToken = player?.role?.id === "drunk";
      const badgeSource = isDrunkToken
        ? effectivePersistentSource === "both"
          ? "poisoned"
          : effectivePersistentSource === "drunk"
          ? ""
          : effectivePersistentSource
        : effectivePersistentSource;
      const persistent =
        !isRoleFlipping &&
        (badgeSource === "poisoned" ||
          badgeSource === "drunk" ||
          badgeSource === "both")
          ? badgeSource
          : "";
      const persistentMeta = persistent ? STATUS_EFFECT_META[persistent] : null;
      const poisonVisual = resolvePoisonVisual(player, store.state.roles);
      const resolveBadgeTitle = (status, meta) => {
        if (!meta) return "";
        if (!poisonVisual.sourceText) return meta.badgeTitle;
        if (status === "poisoned") {
          return `中毒（${poisonVisual.sourceText}）`;
        }
        if (status === "both") {
          return `中毒（${poisonVisual.sourceText}） + 醉酒`;
        }
        return meta.badgeTitle;
      };
      const persistentIcon =
        persistent === "poisoned"
          ? poisonVisual.icon
          : persistentMeta?.icon || "";
      const activeTransient =
        transientRaw && !transientRaw.pending ? transientRaw : null;
      const transientMeta = activeTransient
        ? STATUS_EFFECT_META[activeTransient.status]
        : null;
      const resolveTransientLabel = (transient, meta) => {
        if (transient.status === "healthy") {
          if (transient.prevStatus === "poisoned") return "✨ 恢复健康";
          if (transient.prevStatus === "drunk") return "✨ 恢复清醒";
        }
        return meta.label;
      };
      const transientIcon =
        activeTransient?.status === "poisoned"
          ? poisonVisual.icon
          : transientMeta?.icon || "";
      if (!persistent && !activeTransient) return null;
      return {
        persistent,
        persistentLabel: resolveBadgeTitle(persistent, persistentMeta),
        persistentIcon,
        persistentPoisonIcon: poisonVisual.icon,
        persistentGlyph: persistentMeta?.glyph || "",
        transient:
          activeTransient && transientMeta
            ? {
                status: activeTransient.status,
                seq: activeTransient.seq,
                icon: transientIcon,
                poisonIcon: poisonVisual.icon,
                label: resolveTransientLabel(activeTransient, transientMeta),
              }
            : null,
      };
    },

    getPlayerKillEffect({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const playerKey = getPlayerKey(player, index);
      const entry =
        store.state.storyteller?.demonKillAnimations?.[playerKey] || null;
      if (!entry || entry.stage === "waiting") return null;
      return {
        seq: entry.seq,
        stage: entry.stage,
        variant: entry.variant || "claw",
      };
    },

    getPlayerFakeDeathEffect({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const playerKey = getPlayerKey(player, index);
      const fakeDead = isPlayerFakeDead(player, store.state.roles);
      const transient =
        store.state.storyteller?.fakeDeathAnimations?.[playerKey] || null;
      if (!fakeDead && !transient) return null;
      const alignment =
        transient?.alignment ||
        (getPlayerAlignment(player, store.state.roles) === "good"
          ? "good"
          : "evil");
      return {
        active: fakeDead,
        alignment,
        transient: transient
          ? {
              seq: transient.seq,
              mode: transient.mode,
              stage: transient.stage,
              alignment: transient.alignment || alignment,
            }
          : null,
      };
    },

    getPlayerRevivalEffect({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const playerKey = getPlayerKey(player, index);
      const entry =
        store.state.storyteller?.revivalAnimations?.[playerKey] || null;
      if (!entry) return null;
      return {
        seq: entry.seq,
      };
    },

    getPlayerTokenEffect({ store, player, index }) {
      if (
        !store.state.storyteller?.enabled ||
        store.state.session?.isSpectator ||
        store.state.grimoire?.isPublic
      ) {
        return null;
      }
      const playerKey = getPlayerKey(player, index);
      const entry =
        store.state.storyteller?.tokenEffectAnimations?.[playerKey] || null;
      if (!entry) return null;
      return {
        seq: entry.seq,
        type: entry.type,
      };
    },

    shouldAnimateRoleChange({ store, player, index }) {
      const keys = store.state.storyteller?.roleChangeAnimationKeys || [];
      return keys.includes(getPlayerKey(player, index));
    },

    onPlayerTokenClick({ store, index }) {
      const storyteller = store.state.storyteller;
      const enabled = Boolean(storyteller?.enabled);
      if (!enabled || store.state.session?.isSpectator) return false;
      if (storyteller?.phaseTransitioning) {
        return true;
      }
      if (store.getters["storyteller/isSlayerPanelActive"]) {
        store.dispatch("storyteller/selectPlayer", index);
        return true;
      }
      if (store.getters["storyteller/activeVote"]) {
        store.dispatch("storyteller/toggleVoteForActiveNomination", index);
        return true;
      }
      if (store.getters["storyteller/isNominatingDay"]) {
        return true;
      }
      const canSelect = store.getters["storyteller/canSelectPlayer"];
      const activeEvilTwinTask =
        store.getters["storyteller/activeEvilTwinTask"];
      const activeRedHerringTask =
        store.getters["storyteller/activeRedHerringTask"];
      const isRoleEditLocked = Boolean(storyteller?.roleEditLocked);
      const isVigormortisPoisonActive = Boolean(
        store.getters["storyteller/vigormortisPoisonStepActive"],
      );
      if (
        isRoleEditLocked ||
        Boolean(storyteller?.selectingRedHerring) ||
        Boolean(storyteller?.selectingGrandchild) ||
        Boolean(storyteller?.selectingBountyEvil) ||
        Boolean(storyteller?.selectingBountyKnown) ||
        Boolean(storyteller?.selectingLunaticMinions) ||
        activeEvilTwinTask?.stage === "reconfigure" ||
        Boolean(activeRedHerringTask) ||
        isVigormortisPoisonActive
      ) {
        if (canSelect && canSelect(index)) {
          store.dispatch("storyteller/selectPlayer", index);
        }
        return true;
      }
      if (!canSelect || !canSelect(index)) return false;
      store.dispatch("storyteller/selectPlayer", index);
      return true;
    },

    onShowBluffsFullscreen({ store, bluffs }) {
      if (
        !hasDemonBluffs({
          players: store?.state?.players?.players,
          edition: store?.state?.edition,
        })
      ) {
        return true;
      }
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
        text: `${formatPlayerLabel(player, playerIndex)}：${status}`,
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
        });
        if (ended) {
          commit("toggleNight", false);
        }
      } else if (
        !isNight &&
        ["firstNight", "otherNight"].includes(state.storyteller.phase)
      ) {
        dispatch("storyteller/beginDay");
      }
    },

    onBeforeRestartGame: handleBeforeRestartGame,

    onAfterRestartGame: handleAfterRestartGame,

    onBeforeSwitchEdition({ commit }) {
      commit("storyteller/restart");
    },

    onAfterSwitchEdition({ commit, edition }) {
      commit("storyteller/notifyEditionSwitched", edition);
    },

    onBeforeBulkRoleChange({ state, commit, assignments, lilMonstaInPlay }) {
      assignments.forEach(({ playerIndex }) => {
        const player = state.players.players[playerIndex];
        if (!player) return;
        clearNobleSetup(state, commit, getPlayerKey(player, playerIndex));
        commit(
          "storyteller/clearPlayerRoleState",
          getPlayerKey(player, playerIndex),
        );
      });
      if (typeof lilMonstaInPlay === "boolean") {
        commit("storyteller/setLilMonstaInPlay", lilMonstaInPlay);
      }
    },

    onAfterRoleChange({ state, commit, player, playerIndex }) {
      if (!player) return;
      clearNobleSetup(state, commit, getPlayerKey(player, playerIndex));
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
      if (st.editionRevealActive) return false;
      if (store.state.session?.isSpectator) return false;
      if (store.state.session?.nomination) return false;
      return true;
    },

    canActivateCenter({ store }) {
      const st = store.state.storyteller;
      if (!st || !st.enabled || !st.collapsed) return false;
      if (st.editionRevealActive) return false;
      if (store.state.session?.isSpectator) return false;
      if (store.state.session?.nomination) return false;
      return true;
    },

    onCenterClick({ store }) {
      const st = store.state.storyteller;
      if (!st || !st.enabled || !st.collapsed) return false;
      if (store.state.session?.isSpectator) return false;
      if (store.state.session?.nomination) return false;
      store.commit("storyteller/setCollapsed", false);
      return true;
    },

    onPlayerMenuOpen({ store }) {
      const st = store.state.storyteller;
      if (!st || !st.enabled || st.collapsed) return;
      if (store.state.session?.isSpectator) return;
      store.commit("storyteller/setCollapsed", true);
    },

    resolvePlayerSourceRoleId({ player, roles }) {
      return getPlayerSourceRoleId(player, roles);
    },

    shouldKeepReminderOnRoleChange({ reminder, roles }) {
      return reminderHasEffect(reminder, "killedByDemon", roles);
    },
  },
};
