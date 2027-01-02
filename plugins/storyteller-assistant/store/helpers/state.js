import { loadCopyOverrides } from "../../copy/storage";
import { emptySelection } from "./nightSteps";

export const SHROUD_DROP_SETTLE_MS = 350;
export const DEMON_KILL_SHROUD_DELAY_MS = 550;
export const DEMON_KILL_ANIMATION_DURATION_MS = 1000;
export const DEMON_KILL_SETTLE_MS = 900;
export const PRE_ROLE_STATUS_BEAT_MS = 900;
export const ROLE_CHANGE_FLIP_DURATION_MS = 450;
export const REVIVAL_ANIMATION_DURATION_MS = 1150;
export const PITHAG_TRANSFORM_DURATION_MS = 1280;
export const WITCH_CURSE_DURATION_MS = 1180;

export const pendingDemonKillTimers = new Set();

export const clearPendingDemonKillTimers = () => {
  pendingDemonKillTimers.forEach((timerId) => clearTimeout(timerId));
  pendingDemonKillTimers.clear();
};

export const pendingFakeDeathTimers = new Set();

export const clearPendingFakeDeathTimers = () => {
  pendingFakeDeathTimers.forEach((timerId) => clearTimeout(timerId));
  pendingFakeDeathTimers.clear();
};

export const pendingRoleChangeTimers = new Set();

export const clearPendingRoleChangeTimers = () => {
  pendingRoleChangeTimers.forEach((timerId) => clearTimeout(timerId));
  pendingRoleChangeTimers.clear();
};

export const pendingRevivalTimers = new Set();

export const clearPendingRevivalTimers = () => {
  pendingRevivalTimers.forEach((timerId) => clearTimeout(timerId));
  pendingRevivalTimers.clear();
};

export const pendingTokenEffectTimers = new Set();

export const clearPendingTokenEffectTimers = () => {
  pendingTokenEffectTimers.forEach((timerId) => clearTimeout(timerId));
  pendingTokenEffectTimers.clear();
};

export const initialState = () => ({
  enabled: true,
  collapsed: false,
  roleEditLocked: false,
  phase: "setup",
  initialOutsiderCount: 0,
  lilMonstaInPlay: false,
  pendingLilMonstaKey: "",
  day: 0,
  night: 0,
  stepIndex: 0,
  completedStepIds: [],
  skippedStepIds: [],
  wokeSkippedStepIds: [],
  events: [],
  startedAt: "",
  winner: "",
  resultReason: "",
  setup: {
    evilTwinPlayerIndex: -1,
    initialRoleIds: [],
    initialAlignments: [],
    tbIntroConfigs: {},
    lunaticMinionIndexes: [],
    lunaticMarionetteIndex: -1,
    lunaticBluffIds: [],
  },
  selection: emptySelection(),
  manualStep: null,
  nightDeadPlayerIndexes: [],
  lastNightDeathIndexes: [],
  lastNightRevivalIndexes: [],
  dayExecutions: [],
  dayNominations: [],
  activeVoteEntryId: null,
  previousDayNominations: [],
  nominationMode: false,
  nominationDrag: null,
  roleStates: {},
  specialWinCandidates: [],
  stepTransactions: {},
  stepHistoryIds: [],
  undoStack: [],
  nightCursorOrder: 0,
  endUndo: null,
  arbitraryDeathsTonight: false,
  arbitraryDeathScenario: "",
  arbitraryDeathRecommendation: "",
  arbitraryDeathPanelOpen: false,
  arbitraryDeathSelection: [],
  arbitraryDeathPanelKilledKeys: [],
  arbitraryDeathNoDeathConfirmed: false,
  arbitraryDeathClosingPrompted: false,
  sweetheartPanelOpen: false,
  sweetheartSelection: -1,
  sweetheartHandledRecords: {},
  boomStage: "",
  boomSelection: [],
  pixiePending: "",
  klutzPanelOpen: false,
  klutzSelection: -1,
  klutzHandledRecords: {},
  madnessPanelOpen: false,
  madnessSelectionKey: "",
  alsaahirPanelOpen: false,
  artistPanelOpen: false,
  dayInfoPanel: "",
  jugglerDraftGuesses: [],
  jugglerPickRequest: null,
  amnesiacPanelOpen: false,
  amnesiacGuessRecords: {},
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
  philosopherInstantMode: false,
  reviewStep: null,
  isApplyingTransaction: false,
  roleChangeAnimationKeys: [],
  roleChangeAnimationDelays: {},
  statusChangeAnimations: {},
  demonKillAnimations: {},
  fakeDeathAnimations: {},
  revivalAnimations: {},
  tokenEffectAnimations: {},
  phaseTransitioning: false,
  editionRevealActive: false,
  pendingEvilTwinTask: null,
  pendingRedHerringTask: null,
  preStartSnapshot: null,
  selectingRedHerring: false,
  selectingGrandchild: false,
  selectingBountyEvil: false,
  selectingBountyKnown: false,
  selectingLunaticMinions: false,
  tbIntroDraft: null,
  artistNote: "",
  amnesiacNote: "",
  gossipStatementTrue: false,
  gossipNote: "",
  mastermindState: null,
  fangguJumpUsed: false,
  copyOverrides: loadCopyOverrides(),
});

export const makeEvent = (type, text, details = {}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  type,
  text,
  details,
  timestamp: new Date().toISOString(),
});

export const cloneState = (value) => JSON.parse(JSON.stringify(value));

export const getPhaseInstanceKey = (state) => {
  if (state.phase === "day") return `day:${state.day}`;
  if (state.phase === "firstNight" || state.phase === "otherNight") {
    return `night:${state.night}`;
  }
  return state.phase || "setup";
};
