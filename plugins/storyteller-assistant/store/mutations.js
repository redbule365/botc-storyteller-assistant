import { getRoleBehavior } from "../engine/roles";
import { loadCopyOverrides, normalizeCopyOverrides } from "../copy/storage";
import { SUSPENDED_EFFECTS_KEY } from "./helpers/reminders";
import { normalizeEvilTwinTask } from "./helpers/evilTwin";
import { normalizeRedHerringTask } from "./helpers/redHerring";
import { emptySelection } from "./helpers/nightSteps";
import {
  clearPendingDemonKillTimers,
  clearPendingFakeDeathTimers,
  clearPendingRevivalTimers,
  clearPendingRoleChangeTimers,
  clearPendingTokenEffectTimers,
  initialState,
  makeEvent,
  cloneState,
} from "./helpers/state";

const resetSlayer = (state) => {
  state.slayerPanelOpen = false;
  state.slayerSelection = -1;
  state.slayerRegisterRecluse = false;
};

const closeAllInstantPanels = (state) => {
  resetSlayer(state);
  state.arbitraryDeathPanelOpen = false;
  state.arbitraryDeathSelection = [];
  state.sweetheartPanelOpen = false;
  state.sweetheartSelection = -1;
  state.klutzPanelOpen = false;
  state.klutzSelection = -1;
  state.madnessPanelOpen = false;
  state.madnessSelectionKey = "";
  state.alsaahirPanelOpen = false;
  state.artistPanelOpen = false;
  state.dayInfoPanel = "";
  state.jugglerPickRequest = null;
  state.amnesiacPanelOpen = false;
  state.damselPanelOpen = false;
  state.damselSelection = -1;
  state.psychopathPanelOpen = false;
  state.psychopathSelection = -1;
  state.tinkerPanelOpen = false;
  state.moonchildPanelOpen = false;
  state.moonchildSelection = -1;
  state.fishermanPanelOpen = false;
  state.gossipPanelOpen = false;
  state.goblinPanelOpen = false;
  state.mezephelesPanelOpen = false;
  state.mezephelesSelection = -1;
  state.philosopherInstantMode = false;
};

export default {
  restore(state, saved = {}) {
    const restored = { ...saved };
    delete restored.history;
    delete restored.copyOverrides;
    delete restored.pendingEvilTwinConfiguration;
    delete restored.daySignals;
    delete state.history;
    delete state.daySignals;
    const copyOverrides = state.copyOverrides || loadCopyOverrides();
    Object.assign(state, initialState(), restored, {
      copyOverrides,
      roleEditLocked:
        typeof saved.roleEditLocked === "boolean"
          ? saved.roleEditLocked
          : Boolean(saved.phase && saved.phase !== "setup"),
      events: Array.isArray(saved.events) ? saved.events : [],
      setup: {
        ...initialState().setup,
        ...(saved.setup || {}),
        tbIntroConfigs:
          saved.setup?.tbIntroConfigs &&
          typeof saved.setup.tbIntroConfigs === "object"
            ? { ...saved.setup.tbIntroConfigs }
            : {},
        lunaticMinionIndexes: Array.isArray(saved.setup?.lunaticMinionIndexes)
          ? saved.setup.lunaticMinionIndexes.filter((idx) =>
              Number.isInteger(idx),
            )
          : [],
        lunaticBluffIds: Array.isArray(saved.setup?.lunaticBluffIds)
          ? saved.setup.lunaticBluffIds.filter(
              (id) => typeof id === "string" && id,
            )
          : [],
      },
      selection: {
        ...emptySelection(),
        ...(saved.selection || {}),
        characterSlots:
          saved.selection?.characterSlots &&
          typeof saved.selection.characterSlots === "object"
            ? { ...saved.selection.characterSlots }
            : {},
      },
      manualStep: saved.manualStep || null,
      dayExecutions: Array.isArray(saved.dayExecutions)
        ? saved.dayExecutions
        : [],
      dayNominations: Array.isArray(saved.dayNominations)
        ? saved.dayNominations.map((entry) => ({
            isExile: false,
            voteStatus: "skipped",
            voterKeys: [],
            voteCount: 0,
            threshold: 0,
            spentGhostVoterKeys: [],
            ...entry,
          }))
        : [],
      previousDayNominations: Array.isArray(saved.previousDayNominations)
        ? cloneState(saved.previousDayNominations)
        : [],
      activeVoteEntryId:
        saved.phase === "day" && Array.isArray(saved.dayNominations)
          ? saved.dayNominations.find(
              (e) =>
                e.id === saved.activeVoteEntryId && e.voteStatus === "voting",
            )?.id || null
          : null,
      nominationMode: false,
      nominationDrag: null,
      undoStack: Array.isArray(saved.undoStack) ? saved.undoStack : [],
      roleStates:
        saved.roleStates && typeof saved.roleStates === "object"
          ? saved.roleStates
          : {},
      pendingEvilTwinTask: normalizeEvilTwinTask(
        saved.pendingEvilTwinTask,
        saved.pendingEvilTwinConfiguration,
      ),
      pendingRedHerringTask: normalizeRedHerringTask(
        saved.pendingRedHerringTask,
      ),
      arbitraryDeathScenario:
        typeof saved.arbitraryDeathScenario === "string"
          ? saved.arbitraryDeathScenario
          : "",
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      arbitraryDeathPanelKilledKeys: Array.isArray(
        saved.arbitraryDeathPanelKilledKeys,
      )
        ? saved.arbitraryDeathPanelKilledKeys
        : [],
      arbitraryDeathNoDeathConfirmed: Boolean(
        saved.arbitraryDeathNoDeathConfirmed,
      ),
      arbitraryDeathClosingPrompted: Boolean(
        saved.arbitraryDeathClosingPrompted,
      ),
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      sweetheartHandledRecords:
        saved.sweetheartHandledRecords &&
        typeof saved.sweetheartHandledRecords === "object"
          ? saved.sweetheartHandledRecords
          : {},
      klutzPanelOpen: false,
      klutzSelection: -1,
      klutzHandledRecords:
        saved.klutzHandledRecords &&
        typeof saved.klutzHandledRecords === "object"
          ? saved.klutzHandledRecords
          : {},
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      alsaahirPanelOpen: false,
      artistPanelOpen: false,
      dayInfoPanel: "",
      jugglerDraftGuesses: [],
      jugglerPickRequest: null,
      amnesiacPanelOpen: false,
      amnesiacGuessRecords:
        saved.amnesiacGuessRecords &&
        typeof saved.amnesiacGuessRecords === "object"
          ? cloneState(saved.amnesiacGuessRecords)
          : {},
      damselPanelOpen: false,
      damselSelection: -1,
      slayerPanelOpen: false,
      slayerSelection: -1,
      slayerRegisterRecluse: false,
      psychopathPanelOpen: false,
      psychopathSelection: -1,
      tinkerPanelOpen: false,
      moonchildPanelOpen: false,
      moonchildSelection: -1,
      fishermanPanelOpen: false,
      gossipPanelOpen: false,
      goblinPanelOpen: false,
      mezephelesPanelOpen: false,
      mezephelesSelection: -1,
      roleChangeAnimationKeys: [],
      roleChangeAnimationDelays: {},
      statusChangeAnimations: {},
      demonKillAnimations: {},
      fakeDeathAnimations: {},
      revivalAnimations: {},
      tokenEffectAnimations: {},
      phaseTransitioning: false,
      editionRevealActive: false,
      artistNote:
        typeof saved.artistNote === "string" ? saved.artistNote : "",
      amnesiacNote:
        typeof saved.amnesiacNote === "string" ? saved.amnesiacNote : "",
      gossipStatementTrue: Boolean(saved.gossipStatementTrue),
      gossipNote: typeof saved.gossipNote === "string" ? saved.gossipNote : "",
      mastermindState:
        saved.mastermindState && typeof saved.mastermindState === "object"
          ? cloneState(saved.mastermindState)
          : null,
    });
  },
  setArtistNote(state, note) {
    state.artistNote = typeof note === "string" ? note : "";
  },
  setAmnesiacNote(state, note) {
    state.amnesiacNote = typeof note === "string" ? note : "";
  },
  setGossipStatementTrue(state, value) {
    state.gossipStatementTrue = Boolean(value);
  },
  setGossipNote(state, note) {
    state.gossipNote = typeof note === "string" ? note : "";
  },
  setMastermindState(state, payload) {
    state.mastermindState = payload ? cloneState(payload) : null;
  },
  patchRoleState(state, { playerKey, patch }) {
    if (!playerKey || !patch || typeof patch !== "object") return;
    const current = state.roleStates[playerKey] || {};
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        ...cloneState(patch),
      },
    };
  },
  setCopyOverrides(state, overrides) {
    state.copyOverrides = normalizeCopyOverrides(overrides);
  },
  toggle(state, value) {
    state.enabled = typeof value === "boolean" ? value : !state.enabled;
    if (state.enabled) {
      state.collapsed = false;
    }
  },
  setBoomStage(state, stage) {
    state.boomStage = stage;
    state.boomSelection = [];
  },
  setBoomSelection(state, indexes) {
    state.boomSelection = indexes;
  },
  setPixiePending(state, roleId) {
    state.pixiePending = roleId;
  },
  setCollapsed(state, value) {
    state.collapsed = typeof value === "boolean" ? value : !state.collapsed;
  },
  setRoleEditLocked(state, value) {
    state.roleEditLocked =
      typeof value === "boolean" ? value : !state.roleEditLocked;
  },
  setEvilTwinPlayer(state, playerIndex) {
    state.setup.evilTwinPlayerIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setEvilTwinTask(state, payload) {
    state.pendingEvilTwinTask = normalizeEvilTwinTask(payload);
    state.selection = emptySelection();
  },
  finishEvilTwinTask(state) {
    state.pendingEvilTwinTask = null;
    state.selection = emptySelection();
  },
  setRedHerringTask(state, payload) {
    state.pendingRedHerringTask = normalizeRedHerringTask(payload);
    state.selection = emptySelection();
  },
  finishRedHerringTask(state) {
    state.pendingRedHerringTask = null;
    state.selection = emptySelection();
  },
  setSelectingRedHerring(state, value) {
    state.selectingRedHerring = Boolean(value);
  },
  setSelectingGrandchild(state, value) {
    state.selectingGrandchild = Boolean(value);
  },
  setSelectingBountyEvil(state, value) {
    state.selectingBountyEvil = Boolean(value);
  },
  setSelectingBountyKnown(state, value) {
    state.selectingBountyKnown = Boolean(value);
  },
  setSelectingLunaticMinions(state, value) {
    state.selectingLunaticMinions = value === "marionette" ? value : Boolean(value);
  },
  setLunaticMarionetteIndex(state, index) {
    state.setup.lunaticMarionetteIndex = Number.isInteger(index) ? index : -1;
  },
  setLunaticMinionIndexes(state, indexes) {
    state.setup.lunaticMinionIndexes = Array.isArray(indexes)
      ? indexes.filter((idx) => Number.isInteger(idx) && idx >= 0)
      : [];
  },
  setLunaticBluffIds(state, roleIds) {
    state.setup.lunaticBluffIds = Array.isArray(roleIds)
      ? roleIds.filter((id) => typeof id === "string" && id.trim()).slice(0, 3)
      : [];
  },
  setTbIntroDraft(state, draft) {
    state.tbIntroDraft = draft ? cloneState(draft) : null;
  },
  setTbIntroConfig(state, { playerKey, config }) {
    if (!playerKey) return;
    if (!state.setup.tbIntroConfigs) {
      state.setup.tbIntroConfigs = {};
    }
    state.setup.tbIntroConfigs = {
      ...state.setup.tbIntroConfigs,
      [playerKey]: cloneState(config),
    };
  },
  removeTbIntroConfig(state, playerKey) {
    if (!playerKey || !state.setup?.tbIntroConfigs) return;
    const next = { ...state.setup.tbIntroConfigs };
    delete next[playerKey];
    state.setup.tbIntroConfigs = next;
  },
  clearTbIntroConfigs(state) {
    state.setup.tbIntroConfigs = {};
  },
  setScarletWomanNotifyPending(state, { playerKey, pending }) {
    if (!playerKey) return;
    const current = state.roleStates[playerKey] || {};
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        scarletWomanNotifyPending: Boolean(pending),
      },
    };
  },
  addSpecialWinCandidate(state, candidate) {
    if (!candidate || !candidate.team) return;
    state.specialWinCandidates.push(candidate);
  },
  clearSpecialWinCandidates(state) {
    state.specialWinCandidates = [];
  },
  restoreSpecialWinCandidates(state, candidates) {
    state.specialWinCandidates = Array.isArray(candidates) ? candidates : [];
  },
  setEndUndo(state, payload) {
    state.endUndo = payload || null;
  },
  setApplyingTransaction(state, value) {
    state.isApplyingTransaction = Boolean(value);
  },
  startRoleChangeAnimation(state, payload) {
    const isArrayPayload = Array.isArray(payload);
    const playerKeys = isArrayPayload ? payload : payload?.playerKeys || [];
    const delayMs = isArrayPayload
      ? 0
      : Math.max(0, Number(payload?.delayMs) || 0);
    state.roleChangeAnimationKeys = [
      ...new Set([...state.roleChangeAnimationKeys, ...playerKeys]),
    ];
    const nextDelays = { ...(state.roleChangeAnimationDelays || {}) };
    playerKeys.forEach((playerKey) => {
      if (delayMs > 0) {
        nextDelays[playerKey] = delayMs;
      } else {
        delete nextDelays[playerKey];
      }
    });
    state.roleChangeAnimationDelays = nextDelays;
  },
  finishRoleChangeAnimation(state, playerKeys) {
    const finished = new Set(playerKeys || []);
    state.roleChangeAnimationKeys = state.roleChangeAnimationKeys.filter(
      (playerKey) => !finished.has(playerKey),
    );
    const nextDelays = { ...(state.roleChangeAnimationDelays || {}) };
    finished.forEach((playerKey) => {
      delete nextDelays[playerKey];
    });
    state.roleChangeAnimationDelays = nextDelays;
  },
  setPhaseTransitioning(state, active) {
    state.phaseTransitioning = Boolean(active);
  },
  setEditionRevealActive(state, active) {
    state.editionRevealActive = Boolean(active);
  },
  notifyEditionSwitched() {},
  setStatusChangeAnimations(state, entries = {}) {
    state.statusChangeAnimations = {
      ...state.statusChangeAnimations,
      ...entries,
    };
  },
  clearStatusChangeAnimations(state, entries) {
    if (!entries) {
      state.statusChangeAnimations = {};
      return;
    }
    const next = { ...state.statusChangeAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.statusChangeAnimations = next;
    }
  },
  setDemonKillAnimations(state, entries = {}) {
    state.demonKillAnimations = {
      ...state.demonKillAnimations,
      ...entries,
    };
  },
  advanceDemonKillAnimations(state, { entries = {}, stage = "shroud" } = {}) {
    const next = { ...state.demonKillAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (next[playerKey] && next[playerKey].seq === seq) {
        next[playerKey] = { ...next[playerKey], stage };
        changed = true;
      }
    });
    if (changed) {
      state.demonKillAnimations = next;
    }
  },
  clearDemonKillAnimations(state, entries) {
    if (!entries) {
      clearPendingDemonKillTimers();
      state.demonKillAnimations = {};
      return;
    }
    const next = { ...state.demonKillAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.demonKillAnimations = next;
    }
  },
  setFakeDeathAnimations(state, entries = {}) {
    state.fakeDeathAnimations = {
      ...state.fakeDeathAnimations,
      ...entries,
    };
  },
  advanceFakeDeathAnimations(state, { entries = {}, stage = "" } = {}) {
    const next = { ...state.fakeDeathAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (next[playerKey] && next[playerKey].seq === seq) {
        next[playerKey] = { ...next[playerKey], stage };
        changed = true;
      }
    });
    if (changed) {
      state.fakeDeathAnimations = next;
    }
  },
  setRevivalAnimations(state, entries = {}) {
    state.revivalAnimations = {
      ...state.revivalAnimations,
      ...entries,
    };
  },
  clearRevivalAnimations(state, entries) {
    if (!entries) {
      clearPendingRevivalTimers();
      state.revivalAnimations = {};
      return;
    }
    const next = { ...state.revivalAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.revivalAnimations = next;
    }
  },
  clearFakeDeathAnimations(state, entries) {
    if (!entries) {
      clearPendingFakeDeathTimers();
      state.fakeDeathAnimations = {};
      return;
    }
    const next = { ...state.fakeDeathAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.fakeDeathAnimations = next;
    }
  },
  setTokenEffectAnimations(state, entries = {}) {
    state.tokenEffectAnimations = {
      ...state.tokenEffectAnimations,
      ...entries,
    };
  },
  clearTokenEffectAnimations(state, entries) {
    if (!entries) {
      clearPendingTokenEffectTimers();
      state.tokenEffectAnimations = {};
      return;
    }
    const next = { ...state.tokenEffectAnimations };
    let changed = false;
    Object.entries(entries).forEach(([playerKey, seq]) => {
      if (
        next[playerKey] &&
        (seq === undefined || next[playerKey].seq === seq)
      ) {
        delete next[playerKey];
        changed = true;
      }
    });
    if (changed) {
      state.tokenEffectAnimations = next;
    }
  },
  saveStepTransaction(
    state,
    { step, before, after, beforeStepState, afterStepState, selection, result },
  ) {
    state.stepTransactions = {
      ...state.stepTransactions,
      [step.id]: {
        step,
        before,
        after,
        beforeStepState,
        afterStepState,
        selection,
        result,
      },
    };
  },
  restoreStepTransaction(state, { snapshot, step }) {
    if (!snapshot || !step) return;
    clearPendingDemonKillTimers();
    clearPendingFakeDeathTimers();
    clearPendingRevivalTimers();
    clearPendingRoleChangeTimers();
    clearPendingTokenEffectTimers();
    const transactions = state.stepTransactions;
    const undoStack = state.undoStack;
    Object.assign(state, cloneState(snapshot), {
      stepTransactions: transactions,
      undoStack,
      reviewStep: step,
      isApplyingTransaction: false,
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      klutzPanelOpen: false,
      klutzSelection: -1,
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      alsaahirPanelOpen: false,
      artistPanelOpen: false,
      dayInfoPanel: "",
      jugglerDraftGuesses: [],
      jugglerPickRequest: null,
      amnesiacPanelOpen: false,
      damselPanelOpen: false,
      damselSelection: -1,
      slayerPanelOpen: false,
      slayerSelection: -1,
      slayerRegisterRecluse: false,
      psychopathPanelOpen: false,
      psychopathSelection: -1,
      tinkerPanelOpen: false,
      moonchildPanelOpen: false,
      moonchildSelection: -1,
      fishermanPanelOpen: false,
      gossipPanelOpen: false,
      goblinPanelOpen: false,
      mezephelesPanelOpen: false,
      mezephelesSelection: -1,
      roleChangeAnimationKeys: [],
      roleChangeAnimationDelays: {},
      statusChangeAnimations: {},
      demonKillAnimations: {},
      fakeDeathAnimations: {},
      revivalAnimations: {},
      tokenEffectAnimations: {},
      phaseTransitioning: false,
      editionRevealActive: false,
    });
  },
  pushUndoEntry(state, entry) {
    if (!entry || !entry.before) return;
    state.undoStack = [...(state.undoStack || []), entry];
  },
  popUndoEntry(state) {
    if (!Array.isArray(state.undoStack) || !state.undoStack.length) return;
    state.undoStack = state.undoStack.slice(0, -1);
  },
  clearUndoStack(state) {
    state.undoStack = [];
  },
  setPreStartSnapshot(state, snapshot) {
    state.preStartSnapshot = snapshot ? cloneState(snapshot) : null;
  },
  restoreUndoSnapshot(state, { snapshot, reviewStep = null }) {
    if (!snapshot) return;
    clearPendingDemonKillTimers();
    clearPendingFakeDeathTimers();
    clearPendingRevivalTimers();
    clearPendingRoleChangeTimers();
    clearPendingTokenEffectTimers();
    const undoStack = state.undoStack;
    const transactions = state.stepTransactions;
    const nextRoleEditLocked =
      snapshot.phase === "setup" ? false : state.roleEditLocked;
    state.activeVoteEntryId = null;
    state.previousDayNominations = [];
    Object.assign(state, cloneState(snapshot), {
      undoStack,
      stepTransactions: transactions,
      roleEditLocked: nextRoleEditLocked,
      reviewStep: reviewStep || snapshot.reviewStep || null,
      isApplyingTransaction: true,
      arbitraryDeathPanelOpen: false,
      arbitraryDeathSelection: [],
      sweetheartPanelOpen: false,
      sweetheartSelection: -1,
      klutzPanelOpen: false,
      klutzSelection: -1,
      madnessPanelOpen: false,
      madnessSelectionKey: "",
      alsaahirPanelOpen: false,
      artistPanelOpen: false,
      dayInfoPanel: "",
      jugglerDraftGuesses: [],
      jugglerPickRequest: null,
      amnesiacPanelOpen: false,
      damselPanelOpen: false,
      damselSelection: -1,
      slayerPanelOpen: false,
      slayerSelection: -1,
      slayerRegisterRecluse: false,
      psychopathPanelOpen: false,
      psychopathSelection: -1,
      tinkerPanelOpen: false,
      moonchildPanelOpen: false,
      moonchildSelection: -1,
      fishermanPanelOpen: false,
      gossipPanelOpen: false,
      goblinPanelOpen: false,
      mezephelesPanelOpen: false,
      mezephelesSelection: -1,
      roleChangeAnimationKeys: [],
      roleChangeAnimationDelays: {},
      statusChangeAnimations: {},
      demonKillAnimations: {},
      fakeDeathAnimations: {},
      revivalAnimations: {},
      tokenEffectAnimations: {},
      phaseTransitioning: false,
      editionRevealActive: false,
    });
  },
  restoreRoleStates(state, roleStates) {
    state.roleStates = roleStates ? JSON.parse(JSON.stringify(roleStates)) : {};
  },
  setSuspendedContinuousEffects(state, effects) {
    const next = { ...state.roleStates };
    if (effects && Object.keys(effects).length) {
      next[SUSPENDED_EFFECTS_KEY] = effects;
    } else {
      delete next[SUSPENDED_EFFECTS_KEY];
    }
    state.roleStates = next;
  },
  expireSuspendedContinuousEffects(state, { timing, night, roles = null }) {
    const suspended = state.roleStates[SUSPENDED_EFFECTS_KEY];
    if (!suspended) return;
    const courtierRole = roles?.get?.("courtier");
    const courtierNames = courtierRole?.reminders || [
      "醉酒1",
      "醉酒2",
      "醉酒3",
      "失去能力",
    ];
    const next = {};
    Object.entries(suspended).forEach(([roleId, entries]) => {
      const current = [];
      entries.forEach((entry) => {
        const reminder = entry.reminder;
        if (!reminder) return;
        if (timing === "night" && reminder.role === "courtier") {
          const days = Number.isInteger(reminder.courtierDays)
            ? reminder.courtierDays
            : reminder.name === courtierNames[2]
            ? 3
            : reminder.name === courtierNames[1]
            ? 2
            : reminder.name === courtierNames[0]
            ? 1
            : 0;
          if (
            days > 0 &&
            (!reminder.storytellerNight || reminder.storytellerNight < night)
          ) {
            if (days <= 1) return;
            const nextDays = days - 1;
            current.push({
              ...entry,
              reminder: {
                ...reminder,
                courtierDays: nextDays,
                name: courtierNames[nextDays - 1] || `醉酒${nextDays}`,
              },
            });
            return;
          }
        }
        if (reminder.storytellerNight) {
          if (
            timing === "dawn" &&
            reminder.expires === "nextDawn" &&
            reminder.storytellerNight <= night
          )
            return;
          if (
            timing === "dawn" &&
            reminder.expires === "secondDawn" &&
            reminder.storytellerNight < night
          )
            return;
          if (
            timing === "night" &&
            ["dusk", "nextDusk"].includes(reminder.expires) &&
            reminder.storytellerNight < night
          )
            return;
        }
        current.push(entry);
      });
      if (current.length) next[roleId] = current;
    });
    const roleStates = { ...state.roleStates };
    if (Object.keys(next).length) roleStates[SUSPENDED_EFFECTS_KEY] = next;
    else delete roleStates[SUSPENDED_EFFECTS_KEY];
    state.roleStates = roleStates;
  },
  clearPlayerRoleState(state, playerKey) {
    if (!playerKey || !state.roleStates[playerKey]) return;
    const next = { ...state.roleStates };
    delete next[playerKey];
    state.roleStates = next;
  },
  markDeathHandled(state, { playerKey, roleId }) {
    const current = state.roleStates[playerKey] || {};
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        deathHandled: true,
        deathHandledRoleId: roleId,
      },
    };
  },
  clearDeathHandled(state, playerKey) {
    const current = state.roleStates[playerKey];
    if (!current?.deathHandled) return;
    state.roleStates = {
      ...state.roleStates,
      [playerKey]: {
        ...current,
        deathHandled: false,
        deathHandledRoleId: "",
      },
    };
  },
  setArbitraryDeathsTonight(
    state,
    { active, scenario = "", recommendation = "" },
  ) {
    state.arbitraryDeathsTonight = Boolean(active);
    state.arbitraryDeathScenario = active ? scenario : "";
    state.arbitraryDeathRecommendation = active ? recommendation : "";
    if (!active) {
      state.arbitraryDeathPanelOpen = false;
      state.arbitraryDeathSelection = [];
      state.arbitraryDeathPanelKilledKeys = [];
      state.arbitraryDeathNoDeathConfirmed = false;
      state.arbitraryDeathClosingPrompted = false;
    }
  },
  setArbitraryDeathPanelOpen(state, open) {
    const nextOpen = Boolean(
      open && state.phase === "otherNight" && state.arbitraryDeathsTonight,
    );
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.arbitraryDeathPanelOpen = true;
    } else {
      state.arbitraryDeathPanelOpen = false;
      state.arbitraryDeathSelection = [];
    }
  },
  setSweetheartPanelOpen(state, open) {
    const nextOpen = Boolean(open);
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.sweetheartPanelOpen = true;
    } else {
      state.sweetheartPanelOpen = false;
      state.sweetheartSelection = -1;
    }
  },
  setSweetheartSelection(state, playerIndex) {
    state.sweetheartSelection =
      Number.isInteger(playerIndex) && playerIndex >= 0 ? playerIndex : -1;
  },
  setSweetheartHandledRecord(state, { playerKey, record }) {
    if (!playerKey || !record) return;
    state.sweetheartHandledRecords = {
      ...(state.sweetheartHandledRecords || {}),
      [playerKey]: record,
    };
  },
  clearSweetheartHandledRecord(state, playerKey) {
    if (!playerKey || !state.sweetheartHandledRecords) return;
    const next = { ...state.sweetheartHandledRecords };
    delete next[playerKey];
    state.sweetheartHandledRecords = next;
  },
  setKlutzPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.klutzPanelOpen = true;
    } else {
      state.klutzPanelOpen = false;
      state.klutzSelection = -1;
    }
  },
  setKlutzSelection(state, playerIndex) {
    state.klutzSelection =
      Number.isInteger(playerIndex) && playerIndex >= 0 ? playerIndex : -1;
  },
  setKlutzHandledRecord(state, { playerKey, record }) {
    if (!playerKey || !record) return;
    state.klutzHandledRecords = {
      ...(state.klutzHandledRecords || {}),
      [playerKey]: record,
    };
  },
  clearKlutzHandledRecord(state, playerKey) {
    if (!playerKey || !state.klutzHandledRecords) return;
    const next = { ...state.klutzHandledRecords };
    delete next[playerKey];
    state.klutzHandledRecords = next;
  },
  setMadnessPanelOpen(state, open) {
    const nextOpen = Boolean(
      open && ["firstNight", "otherNight", "day"].includes(state.phase),
    );
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.madnessPanelOpen = true;
    } else {
      state.madnessPanelOpen = false;
      state.madnessSelectionKey = "";
    }
  },
  setMadnessSelectionKey(state, key) {
    state.madnessSelectionKey = typeof key === "string" ? key : "";
  },
  setAlsaahirPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.alsaahirPanelOpen = true;
    } else {
      state.alsaahirPanelOpen = false;
    }
  },
  setDayInfoPanel(state, roleId) {
    if (roleId && state.phase === "day") {
      closeAllInstantPanels(state);
      state.dayInfoPanel = roleId;
    } else {
      state.dayInfoPanel = "";
      state.jugglerPickRequest = null;
      state.philosopherInstantMode = false;
    }
  },
  setJugglerDraftGuesses(state, guesses) {
    state.jugglerDraftGuesses = Array.isArray(guesses)
      ? guesses
          .filter(
            (g) =>
              g &&
              Number.isInteger(g.index) &&
              g.index >= 0 &&
              typeof g.roleId === "string" &&
              g.roleId,
          )
          .slice(0, 5)
          .map((g) => ({ index: g.index, roleId: g.roleId }))
      : [];
  },
  setJugglerPickRequest(state, req) {
    if (
      req &&
      Number.isInteger(req.playerIndex) &&
      req.playerIndex >= 0
    ) {
      state.jugglerPickRequest = {
        playerIndex: req.playerIndex,
        editIndex: Number.isInteger(req.editIndex) ? req.editIndex : -1,
      };
    } else {
      state.jugglerPickRequest = null;
    }
  },
  setArtistPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.artistPanelOpen = true;
    } else {
      state.artistPanelOpen = false;
    }
  },
  setAmnesiacPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.amnesiacPanelOpen = true;
    } else {
      state.amnesiacPanelOpen = false;
    }
  },
  setAmnesiacGuessRecord(state, { playerKey, record }) {
    if (!playerKey || !record) return;
    state.amnesiacGuessRecords = {
      ...(state.amnesiacGuessRecords || {}),
      [playerKey]: record,
    };
  },
  clearAmnesiacGuessRecord(state, playerKey) {
    if (!playerKey || !state.amnesiacGuessRecords) return;
    const next = { ...state.amnesiacGuessRecords };
    delete next[playerKey];
    state.amnesiacGuessRecords = next;
  },
  setArbitraryDeathSelection(state, playerIndexes) {
    state.arbitraryDeathSelection = Array.isArray(playerIndexes)
      ? [...playerIndexes]
      : [];
  },
  addArbitraryDeathPanelKilledKey(state, playerKey) {
    if (
      playerKey &&
      !(state.arbitraryDeathPanelKilledKeys || []).includes(playerKey)
    ) {
      state.arbitraryDeathPanelKilledKeys = [
        ...(state.arbitraryDeathPanelKilledKeys || []),
        playerKey,
      ];
    }
  },
  removeArbitraryDeathPanelKilledKey(state, playerKey) {
    state.arbitraryDeathPanelKilledKeys = (
      state.arbitraryDeathPanelKilledKeys || []
    ).filter((key) => key !== playerKey);
  },
  clearArbitraryDeathPanelKilledKeys(state) {
    state.arbitraryDeathPanelKilledKeys = [];
  },
  setArbitraryDeathNoDeathConfirmed(state, confirmed) {
    state.arbitraryDeathNoDeathConfirmed = Boolean(confirmed);
  },
  setArbitraryDeathClosingPrompted(state, prompted) {
    state.arbitraryDeathClosingPrompted = Boolean(prompted);
  },
  resumeFromEnd(state, { phase }) {
    if (state.phase !== "ended") return;
    state.phase = phase || "day";
    state.winner = "";
    state.resultReason = "";
    state.endUndo = null;
    const lastResultIndex = state.events
      .map((event) => event.type)
      .lastIndexOf("result");
    if (lastResultIndex >= 0) state.events.splice(lastResultIndex, 1);
  },
  setSelectionPlayers(state, { stepId, playerIndexes }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.playerIndexes = playerIndexes;
  },
  setReviewStep(state, step) {
    state.reviewStep = step ? cloneState(step) : null;
  },
  setSelectionFollowUpNotify(state, { stepId, notify }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.followUpNotify = notify ? { ...notify } : null;
  },
  setSelectionCharacter(state, { stepId, characterId }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterId = characterId;
  },
  setSelectionCharacterSlot(state, { stepId, slotKey, characterId }) {
    if (!slotKey) return;
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterSlots = {
      ...(state.selection.characterSlots || {}),
      [slotKey]: characterId || "",
    };
  },
  setSelectionCharacterSlots(state, { stepId, characterSlots }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterSlots =
      characterSlots && typeof characterSlots === "object"
        ? { ...characterSlots }
        : {};
  },
  setSelectionDemonKillDecision(state, { stepId, decision }) {
    const normalized = decision === "allow" ? "allow" : "block";
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.demonKillDecision = normalized;
    if (normalized === "block" && state.selection.playerIndexes.length > 1) {
      state.selection.playerIndexes = state.selection.playerIndexes.slice(0, 1);
    }
  },
  setSelectionImpDecision(state, { stepId, decision }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.impDecision = decision || "";
  },
  setSelectionImpSecondaryIndex(state, { stepId, playerIndex }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.impSecondaryIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setSelectionLibrarianZeroOutsiders(state, { stepId, enabled }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.librarianZeroOutsiders = Boolean(enabled);
    if (enabled) {
      state.selection.playerIndexes = [];
      state.selection.characterId = "";
    }
  },
  setSelectionBmrOption(state, { stepId, option }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.bmrOption = option || "";
    if (option === "charge") {
      state.selection.playerIndexes = [];
    }
  },
  setSelectionBmrSecondaryIndex(state, { stepId, playerIndex, playerIndexes }) {
    if (state.selection.stepId !== stepId) {
      state.selection = {
        ...emptySelection(),
        stepId,
        playerIndexes: Array.isArray(playerIndexes) ? [...playerIndexes] : [],
      };
    }
    state.selection.bmrSecondaryIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setSelectionAlhadikhiaChoice(state, { stepId, slotIndex, choice }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    const next = Array.isArray(state.selection.alhadikhiaChoices)
      ? [...state.selection.alhadikhiaChoices]
      : ["", "", ""];
    while (next.length < 3) next.push("");
    if (slotIndex >= 0 && slotIndex < 3) {
      next[slotIndex] = choice === "live" || choice === "die" ? choice : "";
    }
    state.selection.alhadikhiaChoices = next;
  },
  setSelectionEngineerTargetTeam(state, { stepId, team }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.engineerTargetTeam =
      team === "demon" || team === "minion" ? team : "";
    state.selection.characterId = "";
    state.selection.engineerCharacterIds = [];
  },
  setSelectionEngineerCharacterIds(state, { stepId, characterIds }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.engineerCharacterIds = Array.isArray(characterIds)
      ? [...characterIds]
      : [];
  },
  setSelectionDamselTargetIndex(state, { stepId, playerIndex }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.damselTargetIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setSelectionSecretWord(state, { stepId, secretWord }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.secretWord = String(secretWord || "");
  },
  setDamselPanelOpen(state, open) {
    if (open) {
      closeAllInstantPanels(state);
      state.damselPanelOpen = true;
    } else {
      state.damselPanelOpen = false;
      state.damselSelection = -1;
    }
  },
  setDamselSelection(state, playerIndex) {
    state.damselSelection = Number.isInteger(playerIndex) ? playerIndex : -1;
  },
  setSlayerPanelOpen(state, open) {
    resetSlayer(state);
    if (!open || state.phase !== "day") return;
    closeAllInstantPanels(state);
    state.slayerPanelOpen = true;
  },
  setSlayerSelection(state, index) {
    state.slayerSelection = Number.isInteger(index) ? index : -1;
    state.slayerRegisterRecluse = false;
  },
  setSlayerRegisterRecluse(state, value) {
    state.slayerRegisterRecluse = Boolean(value);
  },
  setPsychopathPanelOpen(state, open) {
    if (open) {
      closeAllInstantPanels(state);
      state.psychopathPanelOpen = true;
    } else {
      state.psychopathPanelOpen = false;
      state.psychopathSelection = -1;
    }
  },
  setPsychopathSelection(state, playerIndex) {
    state.psychopathSelection = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setTinkerPanelOpen(state, open) {
    const nextOpen = Boolean(
      open && ["firstNight", "otherNight", "day"].includes(state.phase),
    );
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.tinkerPanelOpen = true;
    } else {
      state.tinkerPanelOpen = false;
    }
  },
  setMoonchildPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.moonchildPanelOpen = true;
    } else {
      state.moonchildPanelOpen = false;
      state.moonchildSelection = -1;
    }
  },
  setMoonchildSelection(state, playerIndex) {
    state.moonchildSelection =
      Number.isInteger(playerIndex) && playerIndex >= 0 ? playerIndex : -1;
  },
  setFishermanPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.fishermanPanelOpen = true;
    } else {
      state.fishermanPanelOpen = false;
    }
  },
  setGossipPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.gossipPanelOpen = true;
    } else {
      state.gossipPanelOpen = false;
    }
  },
  setGoblinPanelOpen(state, open) {
    const nextOpen = Boolean(open && state.phase === "day");
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.goblinPanelOpen = true;
    } else {
      state.goblinPanelOpen = false;
    }
  },
  setMezephelesPanelOpen(state, open) {
    const nextOpen = Boolean(
      open && ["day", "otherNight"].includes(state.phase),
    );
    if (nextOpen) {
      closeAllInstantPanels(state);
      state.mezephelesPanelOpen = true;
    } else {
      state.mezephelesPanelOpen = false;
      state.mezephelesSelection = -1;
    }
  },
  setMezephelesSelection(state, playerIndex) {
    state.mezephelesSelection =
      Number.isInteger(playerIndex) && playerIndex >= 0 ? playerIndex : -1;
  },
  confirmSelectionAbility(state, stepId) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.abilityConfirmed = true;
  },
  cancelSelectionAbility(state, stepId) {
    state.selection = { ...emptySelection(), stepId };
  },
  clearSelection(state) {
    state.selection = emptySelection();
  },
  useRoleAbility(
    state,
    {
      playerIndex,
      playerKey = "",
      roleId,
      characterId = "",
      night = 0,
      perceivedRoleUsed = "",
      scope = "base",
    },
  ) {
    const key = playerKey || String(playerIndex);
    const current = state.roleStates[key] || {};
    state.roleStates = {
      ...state.roleStates,
      [key]:
        scope === "gained"
          ? {
              ...current,
              ...(perceivedRoleUsed ? { perceivedRoleUsed } : {}),
              gainedAbilityUsed: true,
              gainedAbilityUsedNight: night,
            }
          : {
              ...current,
              roleId,
              used: true,
              usedNight: night,
              selectedCharacterId:
                characterId || current.selectedCharacterId || "",
            },
    };
  },
  setPhilosopherInstantMode(state, value) {
    state.philosopherInstantMode = Boolean(value);
  },
  clearRoleAbilityUsed(state, { playerIndex, playerKey = "", scope = "base" }) {
    const key = playerKey || String(playerIndex);
    const current = state.roleStates[key];
    if (!current) return;
    state.roleStates = {
      ...state.roleStates,
      [key]:
        scope === "gained"
          ? {
              ...current,
              gainedAbilityUsed: false,
              gainedAbilityUsedNight: 0,
            }
          : {
              ...current,
              used: false,
              usedNight: 0,
            },
    };
  },
  triggerManualRole(state, { role, playerIndex }) {
    const action = getRoleBehavior(role.id).action;
    if (!action) return;
    state.manualStep = {
      id: `manual-${role.id}-${playerIndex}`,
      kind: "role",
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes: [playerIndex],
      actorIndexes: [playerIndex],
      reminder: role.ability,
      action,
    };
    state.selection = { ...emptySelection(), stepId: state.manualStep.id };
  },
  beginDayExecutionStep(state, preselectedPlayerIndex = -1) {
    const stepId = `day-execution-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "execution",
      roleId: "execution",
      roleName: "执行处决",
      team: "demon",
      playerIndexes: [],
      actorIndexes: [],
      reminder: "",
      action: { players: 1, excludeTravelers: true },
    };
    state.selection = {
      ...emptySelection(),
      stepId,
      playerIndexes:
        Number.isInteger(preselectedPlayerIndex) && preselectedPlayerIndex >= 0
          ? [preselectedPlayerIndex]
          : [],
    };
  },
  beginDayExileStep(state, preselectedPlayerIndex = -1) {
    const stepId = `day-exile-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "exile",
      roleId: "exile",
      roleName: "发起流放",
      team: "traveler",
      playerIndexes: [],
      actorIndexes: [],
      reminder: "",
      action: { players: 1, aliveOnly: true, travelersOnly: true },
    };
    state.selection = {
      ...emptySelection(),
      stepId,
      playerIndexes:
        Number.isInteger(preselectedPlayerIndex) && preselectedPlayerIndex >= 0
          ? [preselectedPlayerIndex]
          : [],
    };
  },
  beginDayVirginStep(state, payload) {
    const virginIndex =
      typeof payload === "number" ? payload : payload?.virginIndex;
    const preselectedNominatorIndex =
      typeof payload === "object" && payload !== null
        ? payload.preselectedNominatorIndex
        : -1;
    const stepId = `day-virgin-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "virgin",
      roleId: "virgin",
      roleName: "贞洁者能力",
      team: "townsfolk",
      playerIndexes: [virginIndex],
      actorIndexes: [virginIndex],
      reminder: "选择提名贞洁者的玩家",
      action: { players: 1 },
    };
    state.selection = {
      ...emptySelection(),
      stepId,
      playerIndexes:
        Number.isInteger(preselectedNominatorIndex) &&
        preselectedNominatorIndex >= 0
          ? [preselectedNominatorIndex]
          : [],
    };
  },
  beginDayMoonchildStep(state, moonchildIndex) {
    const stepId = `day-moonchild-${state.day}-${Date.now()}`;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.manualStep = {
      id: stepId,
      kind: "moonchild",
      roleId: "moonchild",
      roleName: "月之子公开选择",
      team: "outsider",
      playerIndexes: [moonchildIndex],
      actorIndexes: [moonchildIndex],
      reminder: "选择月之子公开指向的一名存活玩家（若为善良，今晚死亡）",
      action: { players: 1, aliveOnly: true },
    };
    state.selection = { ...emptySelection(), stepId };
  },
  setNominationMode(state, active) {
    state.nominationMode = Boolean(active);
    if (!state.nominationMode) {
      state.nominationDrag = null;
    }
  },
  setNominationDrag(state, payload) {
    state.nominationDrag = payload ? { ...payload } : null;
  },
  addDayNomination(state, entry) {
    if (!entry) return;
    state.dayNominations = [...(state.dayNominations || []), entry];
  },
  updateVote(state, { id, ...changes }) {
    const entry = state.dayNominations.find((item) => item.id === id);
    if (!entry) return;
    Object.assign(entry, changes);
    if (entry.voteStatus === "voting") state.activeVoteEntryId = id;
    else if (state.activeVoteEntryId === id) state.activeVoteEntryId = null;
  },
  removeDayNominationById(state, entryId) {
    if (state.activeVoteEntryId === entryId) state.activeVoteEntryId = null;
    if (!entryId) return;
    state.dayNominations = (state.dayNominations || []).filter(
      (entry) => entry.id !== entryId,
    );
  },
  restoreDayNominations(state, nominations) {
    state.dayNominations = Array.isArray(nominations)
      ? cloneState(nominations)
      : [];
  },
  addDayExecution(state, entry) {
    if (!entry) return;
    state.dayExecutions = [...(state.dayExecutions || []), entry];
  },
  popDayExecution(state) {
    if (!state.dayExecutions?.length) return;
    state.dayExecutions = state.dayExecutions.slice(0, -1);
  },
  restoreDayExecutions(state, executions) {
    state.dayExecutions = Array.isArray(executions)
      ? cloneState(executions)
      : [];
  },
  finishManualRole(state, { endsNomination = false, voterKeys = null } = {}) {
    if (state.manualStep?.kind === "virgin") {
      const entry = state.dayNominations.find(
        (item) =>
          item.voteStatus === "pending" &&
          item.nomineeIndex === state.manualStep.actorIndexes[0],
      );
      if (entry) {
        entry.endsNomination = endsNomination;
        entry.voteStatus = endsNomination ? "skipped" : "voting";
        if (endsNomination) {
          entry.voterKeys = [];
          entry.voteCount = 0;
        } else if (Array.isArray(voterKeys)) {
          entry.voterKeys = [...voterKeys];
          entry.voteCount = voterKeys.length;
        }
        state.activeVoteEntryId = endsNomination ? null : entry.id;
      }
    }
    state.manualStep = null;
    state.selection = emptySelection();
  },
  setPendingLilMonsta(state, key) {
    state.pendingLilMonstaKey = key;
  },
  setInitialOutsiders(state, count) {
    state.initialOutsiderCount = count;
  },
  setLilMonstaInPlay(state, value) {
    state.lilMonstaInPlay = Boolean(value);
  },
  start(state, initialSetup = []) {
    state.pendingLilMonstaKey = "";
    state.initialOutsiderCount = initialSetup.initialOutsiderCount || 0;
    const initialRoleIds = Array.isArray(initialSetup)
      ? initialSetup
      : initialSetup.roleIds || [];
    const initialAlignments = Array.isArray(initialSetup)
      ? []
      : initialSetup.alignments || [];
    state.enabled = true;
    state.collapsed = false;
    state.roleEditLocked = true;
    state.phase = "firstNight";
    state.day = 0;
    state.night = 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.wokeSkippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.pendingRedHerringTask = null;
    state.selectingRedHerring = false;
    state.selectingGrandchild = false;
    state.selectingBountyEvil = false;
    state.selectingBountyKnown = false;
    state.selectingLunaticMinions = false;
    state.tbIntroDraft = null;
    state.nightDeadPlayerIndexes = [];
    state.lastNightDeathIndexes = [];
    state.lastNightRevivalIndexes = [];
    state.dayExecutions = [];
    state.activeVoteEntryId = null;
    state.previousDayNominations = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.boomStage = "";
    state.boomSelection = [];
    state.pixiePending = "";
    state.roleStates = {};
    state.fangguJumpUsed = false;
    state.stepTransactions = {};
    state.stepHistoryIds = [];
    state.undoStack = [];
    state.nightCursorOrder = 0;
    state.reviewStep = null;
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.arbitraryDeathClosingPrompted = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.sweetheartHandledRecords = {};
    state.klutzPanelOpen = false;
    state.klutzSelection = -1;
    state.klutzHandledRecords = {};
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    resetSlayer(state);
    state.alsaahirPanelOpen = false;
    state.artistPanelOpen = false;
    state.dayInfoPanel = "";
    state.jugglerDraftGuesses = [];
    state.jugglerPickRequest = null;
    state.amnesiacPanelOpen = false;
    state.tinkerPanelOpen = false;
    closeAllInstantPanels(state);
    state.amnesiacGuessRecords = {};
    state.artistNote = "";
    state.gossipStatementTrue = false;
    state.gossipNote = "";
    state.mastermindState = null;
    state.setup.initialRoleIds = Array.isArray(initialRoleIds)
      ? initialRoleIds
      : [];
    state.setup.initialAlignments = Array.isArray(initialAlignments)
      ? initialAlignments
      : [];
    state.events = [makeEvent("game", "对局开始")];
    state.startedAt = new Date().toISOString();
    state.winner = "";
    state.resultReason = "";
  },
  setPhase(state, phase) {
    state.phase = phase;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.wokeSkippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.pendingRedHerringTask = null;
    state.selectingRedHerring = false;
    state.selectingGrandchild = false;
    state.selectingBountyEvil = false;
    state.selectingBountyKnown = false;
    state.selectingLunaticMinions = false;
    state.tbIntroDraft = null;
    state.dayExecutions = [];
    state.activeVoteEntryId = null;
    state.previousDayNominations = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.arbitraryDeathClosingPrompted = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.klutzPanelOpen = false;
    state.klutzSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    resetSlayer(state);
    state.alsaahirPanelOpen = false;
    state.artistPanelOpen = false;
    state.dayInfoPanel = "";
    state.jugglerDraftGuesses = [];
    state.jugglerPickRequest = null;
    state.amnesiacPanelOpen = false;
    state.tinkerPanelOpen = false;
    closeAllInstantPanels(state);
    state.gossipStatementTrue = false;
    state.gossipNote = "";
    state.mastermindState = null;
  },
  beginDay(state, payload = []) {
    const newDeathIndexes = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.deathIndexes)
      ? payload.deathIndexes
      : [];
    const newRevivalIndexes = Array.isArray(payload?.revivalIndexes)
      ? payload.revivalIndexes
      : [];
    state.phase = "day";
    state.day += 1;
    state.stepIndex = 0;
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.pendingRedHerringTask = null;
    state.selectingRedHerring = false;
    state.selectingGrandchild = false;
    state.selectingBountyEvil = false;
    state.selectingBountyKnown = false;
    state.selectingLunaticMinions = false;
    state.tbIntroDraft = null;
    state.dayExecutions = [];
    state.activeVoteEntryId = null;
    state.previousDayNominations = [];
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.lastNightDeathIndexes = [...newDeathIndexes];
    state.lastNightRevivalIndexes = [...newRevivalIndexes];
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.arbitraryDeathClosingPrompted = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.klutzPanelOpen = false;
    state.klutzSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    resetSlayer(state);
    state.alsaahirPanelOpen = false;
    state.artistPanelOpen = false;
    state.dayInfoPanel = "";
    state.jugglerDraftGuesses = [];
    state.jugglerPickRequest = null;
    state.amnesiacPanelOpen = false;
    state.tinkerPanelOpen = false;
    closeAllInstantPanels(state);
    state.gossipStatementTrue = false;
    state.gossipNote = "";
    state.events.push(makeEvent("phase", `进入第 ${state.day} 天白天`));
  },
  beginNight(state, deadPlayerIndexes = []) {
    state.phase = "otherNight";
    state.night += 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.wokeSkippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.pendingEvilTwinTask = null;
    state.pendingRedHerringTask = null;
    state.selectingRedHerring = false;
    state.selectingGrandchild = false;
    state.selectingBountyEvil = false;
    state.selectingBountyKnown = false;
    state.selectingLunaticMinions = false;
    state.tbIntroDraft = null;
    state.nightDeadPlayerIndexes = deadPlayerIndexes;
    state.lastNightDeathIndexes = [];
    state.lastNightRevivalIndexes = [];
    state.dayExecutions = [];
    state.activeVoteEntryId = null;
    state.previousDayNominations = cloneState(state.dayNominations);
    state.dayNominations = [];
    state.nominationMode = false;
    state.nominationDrag = null;
    state.reviewStep = null;
    state.nightCursorOrder = 0;
    state.stepHistoryIds = [];
    state.stepTransactions = {};
    state.arbitraryDeathsTonight = false;
    state.arbitraryDeathScenario = "";
    state.arbitraryDeathRecommendation = "";
    state.arbitraryDeathPanelOpen = false;
    state.arbitraryDeathSelection = [];
    state.arbitraryDeathPanelKilledKeys = [];
    state.arbitraryDeathNoDeathConfirmed = false;
    state.arbitraryDeathClosingPrompted = false;
    state.sweetheartPanelOpen = false;
    state.sweetheartSelection = -1;
    state.klutzPanelOpen = false;
    state.klutzSelection = -1;
    state.madnessPanelOpen = false;
    state.madnessSelectionKey = "";
    resetSlayer(state);
    state.alsaahirPanelOpen = false;
    state.artistPanelOpen = false;
    state.dayInfoPanel = "";
    state.jugglerDraftGuesses = [];
    state.jugglerPickRequest = null;
    state.amnesiacPanelOpen = false;
    state.tinkerPanelOpen = false;
    closeAllInstantPanels(state);
    state.events.push(makeEvent("phase", `进入第 ${state.night} 个夜晚`));
  },
  completeStep(state, step) {
    const stepId = typeof step === "string" ? step : step?.id;
    if (stepId && !state.completedStepIds.includes(stepId)) {
      state.completedStepIds.push(stepId);
    }
    if (stepId && !state.stepHistoryIds.includes(stepId)) {
      state.stepHistoryIds.push(stepId);
    }
    if (step?.order !== undefined) {
      state.nightCursorOrder = Math.max(
        state.nightCursorOrder,
        step.order + 0.0001,
      );
    }
    state.stepIndex = state.stepHistoryIds.length;
    state.reviewStep = null;
    state.selection = emptySelection();
  },
  skipStep(state, payload) {
    const step = payload?.step || payload;
    const woke = Boolean(payload?.step && payload?.woke);
    const stepId = typeof step === "string" ? step : step?.id;
    if (stepId && !state.skippedStepIds.includes(stepId)) {
      state.skippedStepIds.push(stepId);
    }
    if (woke && stepId) {
      if (!Array.isArray(state.wokeSkippedStepIds)) {
        state.wokeSkippedStepIds = [];
      }
      if (!state.wokeSkippedStepIds.includes(stepId)) {
        state.wokeSkippedStepIds.push(stepId);
      }
    }
    if (stepId && !state.stepHistoryIds.includes(stepId)) {
      state.stepHistoryIds.push(stepId);
    }
    if (step?.order !== undefined) {
      state.nightCursorOrder = Math.max(
        state.nightCursorOrder,
        step.order + 0.0001,
      );
    }
    state.stepIndex = state.stepHistoryIds.length;
    state.reviewStep = null;
    state.selection = emptySelection();
  },
  addEvent(state, { type = "note", text, details = {} }) {
    if (text) state.events.push(makeEvent(type, text, details));
  },
  removeEvent(state, eventId) {
    state.events = state.events.filter((event) => event.id !== eventId);
  },
  finish(state, { winner, reason, players, edition }) {
    resetSlayer(state);
    state.phase = "ended";
    state.activeVoteEntryId = null;
    state.winner = winner;
    state.resultReason = reason;
    state.pendingEvilTwinTask = null;
    state.pendingRedHerringTask = null;
    state.nominationMode = false;
    state.nominationDrag = null;
    state.events = [
      ...state.events,
      makeEvent("result", `${winner}阵营获胜：${reason}`, {
        edition,
        players,
      }),
    ];
  },
  setFangguJumpUsed(state, value) {
    state.fangguJumpUsed = Boolean(value);
  },
  restart(state) {
    const enabled = state.enabled;
    const copyOverrides = state.copyOverrides || loadCopyOverrides();
    clearPendingDemonKillTimers();
    clearPendingFakeDeathTimers();
    clearPendingRevivalTimers();
    clearPendingRoleChangeTimers();
    clearPendingTokenEffectTimers();
    Object.assign(state, initialState(), { enabled, copyOverrides });
  },
};
