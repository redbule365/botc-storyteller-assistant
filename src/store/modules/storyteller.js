const ROLE_ACTIONS = {
  dreamer: { players: 1, excludeSelf: true, excludeTravelers: true },
  snakecharmer: { players: 1, aliveOnly: true },
  seamstress: { players: 2, excludeSelf: true },
  philosopher: { characters: 1, characterTeams: ["townsfolk", "outsider"] },
  klutz: { players: 1, aliveOnly: true },
  barber: { players: 2 },
  witch: { players: 1, reminderIndex: 0, uniqueReminder: true },
  cerenovus: {
    players: 1,
    characters: 1,
    characterTeams: ["townsfolk", "outsider"],
    reminderIndex: 0,
    uniqueReminder: true,
  },
  pithag: { players: 1, characters: 1, characterNotInPlay: true },
  fanggu: { players: 1, reminderIndex: 0 },
  vigormortis: { players: 1, reminderIndex: 0 },
  nodashii: { players: 1, reminderIndex: 0 },
  vortox: { players: 1, reminderIndex: 0 },
};

const DEMON_KILLERS = new Set(["fanggu", "vigormortis", "nodashii", "vortox"]);

const emptySelection = () => ({
  stepId: "",
  playerIndexes: [],
  characterId: "",
});

const initialState = () => ({
  enabled: false,
  phase: "setup",
  day: 0,
  night: 0,
  stepIndex: 0,
  completedStepIds: [],
  skippedStepIds: [],
  events: [],
  history: [],
  startedAt: "",
  winner: "",
  resultReason: "",
  setup: {
    evilTwinPlayerIndex: -1,
  },
  selection: emptySelection(),
  manualStep: null,
  nightDeadPlayerIndexes: [],
});

const makeEvent = (type, text, details = {}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  type,
  text,
  details,
  timestamp: new Date().toISOString(),
});

const buildNightSteps = (state, rootState) => {
  if (!["firstNight", "otherNight"].includes(state.phase)) return [];
  const orderKey = state.phase === "firstNight" ? "firstNight" : "otherNight";
  const reminderKey =
    state.phase === "firstNight" ? "firstNightReminder" : "otherNightReminder";
  const steps = [];

  if (state.phase === "firstNight" && rootState.players.players.length > 6) {
    steps.push(
      {
        id: "firstNight-minion-info",
        order: 5,
        roleId: "minion-info",
        roleName: "爪牙信息",
        team: "minion",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role.team === "minion" ? index : -1))
          .filter((index) => index >= 0),
        reminder: "唤醒所有爪牙，让他们互相确认；向他们指出恶魔。",
      },
      {
        id: "firstNight-demon-info",
        order: 8,
        roleId: "demon-info",
        roleName: "恶魔信息与伪装",
        team: "demon",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role.team === "demon" ? index : -1))
          .filter((index) => index >= 0),
        reminder:
          "唤醒恶魔，指出所有爪牙，并展示三个不在场的善良角色作为伪装。",
      },
    );
  }

  rootState.players.players.forEach((player, index) => {
    const role = player.role || {};
    if (!role[orderKey]) return;
    const killedByDemonTonight = (player.reminders || []).some(
      (reminder) =>
        DEMON_KILLERS.has(reminder.role) &&
        reminder.storytellerNight === state.night,
    );
    if (role.id === "sage" && !killedByDemonTonight) return;
    const wasDeadAtNightStart = state.nightDeadPlayerIndexes.includes(index);
    if (wasDeadAtNightStart && !["barber", "sage"].includes(role.id)) return;
    if (role.id === "barber" && !wasDeadAtNightStart) return;
    const configuredTwinIndex = state.setup.evilTwinPlayerIndex;
    const actorIndexes =
      role.id === "barber"
        ? rootState.players.players
            .map((candidate, candidateIndex) =>
              candidate.role.team === "demon" &&
              !state.nightDeadPlayerIndexes.includes(candidateIndex)
                ? candidateIndex
                : -1,
            )
            .filter((candidateIndex) => candidateIndex >= 0)
        : [index];
    const playerIndexes = [...actorIndexes];
    if (
      state.phase === "firstNight" &&
      role.id === "eviltwin" &&
      configuredTwinIndex >= 0 &&
      configuredTwinIndex < rootState.players.players.length &&
      configuredTwinIndex !== index
    ) {
      playerIndexes.push(configuredTwinIndex);
    }
    steps.push({
      id: `${state.phase}-${role.id}-${index}`,
      order: role[orderKey],
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes,
      playerNames: [player.name],
      isDead: player.isDead,
      skipDead: player.isDead && !["barber", "sage"].includes(role.id),
      ability: role.ability,
      reminder: role[reminderKey] || "",
      actorIndexes,
      action: ROLE_ACTIONS[role.id] || null,
    });
  });

  rootState.players.fabled.forEach((role) => {
    if (!role[orderKey]) return;
    steps.push({
      id: `${state.phase}-${role.id}-fabled`,
      order: role[orderKey],
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes: [],
      ability: role.ability,
      reminder: role[reminderKey] || "",
    });
  });

  return steps.sort((a, b) => a.order - b.order);
};

const state = initialState;

const getters = {
  nightSteps: (state, getters, rootState) => buildNightSteps(state, rootState),
  currentStep: (state, getters) => getters.nightSteps[state.stepIndex] || null,
  activeActionStep: (state, getters) => getters.currentStep || state.manualStep,
  currentSelection: (state, getters) => {
    const step = getters.activeActionStep;
    return step && state.selection.stepId === step.id
      ? state.selection
      : emptySelection();
  },
  selectedTargetPlayerIndexes: (state, getters) =>
    getters.currentSelection.playerIndexes,
  canSelectPlayer: (state, getters, rootState) => (playerIndex) => {
    const step = getters.activeActionStep;
    const action = step && step.action;
    const player = rootState.players.players[playerIndex];
    if (!action || !action.players || !player) return false;
    if (action.aliveOnly && player.isDead) return false;
    if (action.excludeTravelers && player.role.team === "traveler")
      return false;
    if (
      action.excludeSelf &&
      (step.actorIndexes || step.playerIndexes || []).includes(playerIndex)
    )
      return false;
    return true;
  },
  isActionComplete: (state, getters) => {
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action) return true;
    const selection = getters.currentSelection;
    return (
      selection.playerIndexes.length === (action.players || 0) &&
      (!action.characters || Boolean(selection.characterId))
    );
  },
  highlightedPlayerIndexes: (state, getters) =>
    getters.activeActionStep && !getters.activeActionStep.skipDead
      ? getters.activeActionStep.playerIndexes
      : [],
  progress: (state, getters) => ({
    current: getters.nightSteps.length
      ? Math.min(state.stepIndex + 1, getters.nightSteps.length)
      : 0,
    total: getters.nightSteps.length,
  }),
  potentialEnd: (state, getters, rootState) => {
    const players = rootState.players.players;
    if (!players.length || state.phase === "setup" || state.phase === "ended")
      return "";
    const alive = players.filter((player) => !player.isDead);
    const demonDead = players.some(
      (player) => player.role.team === "demon" && player.isDead,
    );
    const hasEvilTwin = players.some((player) => player.role.id === "eviltwin");
    if (demonDead) {
      return hasEvilTwin
        ? "恶魔已死亡，但镜像双子可能影响胜负，请由说书人确认。"
        : "恶魔已死亡，可能满足善良阵营胜利条件，请确认特殊能力。";
    }
    if (alive.length <= 2) {
      return "仅剩两名玩家存活，可能满足邪恶阵营胜利条件，请确认特殊能力。";
    }
    return "";
  },
};

const mutations = {
  restore(state, saved = {}) {
    Object.assign(state, initialState(), saved, {
      history: Array.isArray(saved.history) ? saved.history : [],
      events: Array.isArray(saved.events) ? saved.events : [],
      setup: {
        ...initialState().setup,
        ...(saved.setup || {}),
      },
      selection: {
        ...emptySelection(),
        ...(saved.selection || {}),
      },
      manualStep: saved.manualStep || null,
    });
  },
  toggle(state, value) {
    state.enabled = typeof value === "boolean" ? value : !state.enabled;
  },
  setEvilTwinPlayer(state, playerIndex) {
    state.setup.evilTwinPlayerIndex = Number.isInteger(playerIndex)
      ? playerIndex
      : -1;
  },
  setSelectionPlayers(state, { stepId, playerIndexes }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.playerIndexes = playerIndexes;
  },
  setSelectionCharacter(state, { stepId, characterId }) {
    if (state.selection.stepId !== stepId) {
      state.selection = { ...emptySelection(), stepId };
    }
    state.selection.characterId = characterId;
  },
  clearSelection(state) {
    state.selection = emptySelection();
  },
  triggerManualRole(state, { role, playerIndex }) {
    const action = ROLE_ACTIONS[role.id];
    if (!action) return;
    state.manualStep = {
      id: `manual-${role.id}-${playerIndex}`,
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
  finishManualRole(state) {
    state.manualStep = null;
    state.selection = emptySelection();
  },
  start(state) {
    state.enabled = true;
    state.phase = "firstNight";
    state.day = 0;
    state.night = 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.nightDeadPlayerIndexes = [];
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
    state.selection = emptySelection();
    state.manualStep = null;
  },
  beginDay(state) {
    state.phase = "day";
    state.day += 1;
    state.stepIndex = 0;
    state.selection = emptySelection();
    state.manualStep = null;
    state.events.push(makeEvent("phase", `进入第 ${state.day} 天白天`));
  },
  beginNight(state, deadPlayerIndexes = []) {
    state.phase = "otherNight";
    state.night += 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.selection = emptySelection();
    state.manualStep = null;
    state.nightDeadPlayerIndexes = deadPlayerIndexes;
    state.events.push(makeEvent("phase", `进入第 ${state.night} 个夜晚`));
  },
  completeStep(state, stepId) {
    if (stepId && !state.completedStepIds.includes(stepId)) {
      state.completedStepIds.push(stepId);
    }
    state.stepIndex += 1;
    state.selection = emptySelection();
  },
  skipStep(state, stepId) {
    if (stepId && !state.skippedStepIds.includes(stepId)) {
      state.skippedStepIds.push(stepId);
    }
    state.stepIndex += 1;
    state.selection = emptySelection();
  },
  previousStep(state) {
    state.stepIndex = Math.max(0, state.stepIndex - 1);
    state.selection = emptySelection();
  },
  addEvent(state, { type = "note", text, details = {} }) {
    if (text) state.events.push(makeEvent(type, text, details));
  },
  removeEvent(state, eventId) {
    state.events = state.events.filter((event) => event.id !== eventId);
  },
  finish(state, { winner, reason, players, edition }) {
    const endedAt = new Date().toISOString();
    const result = {
      id: endedAt,
      edition,
      startedAt: state.startedAt,
      endedAt,
      days: state.day,
      nights: state.night,
      winner,
      reason,
      players,
      events: [
        ...state.events,
        makeEvent("result", `${winner}阵营获胜：${reason}`),
      ],
    };
    state.history.unshift(result);
    state.history = state.history.slice(0, 20);
    state.phase = "ended";
    state.winner = winner;
    state.resultReason = reason;
    state.events = result.events;
  },
  newGame(state) {
    const history = state.history;
    Object.assign(state, initialState(), { history, enabled: true });
  },
  clearHistory(state) {
    state.history = [];
  },
};

const actions = {
  selectPlayer({ state, getters, rootState, commit }, playerIndex) {
    const step = getters.activeActionStep;
    if (!step || !getters.canSelectPlayer(playerIndex)) return;
    const action = step.action;
    const selected =
      state.selection.stepId === step.id
        ? [...state.selection.playerIndexes]
        : [];
    const existing = selected.indexOf(playerIndex);
    if (existing >= 0) selected.splice(existing, 1);
    else if (selected.length < action.players) selected.push(playerIndex);
    else if (action.players === 1) selected.splice(0, 1, playerIndex);
    else return;

    commit("setSelectionPlayers", { stepId: step.id, playerIndexes: selected });
    commit(
      "players/clearStorytellerReminder",
      { key: step.id, role: action.uniqueReminder ? step.roleId : "" },
      { root: true },
    );
    if (action.reminderIndex !== undefined) {
      const actor = rootState.players.players[step.actorIndexes[0]];
      const reminderName = actor.role.reminders[action.reminderIndex];
      selected.forEach((index) => {
        commit(
          "players/setStorytellerReminder",
          {
            playerIndex: index,
            reminder: {
              role: step.roleId,
              imageAlt: step.roleId,
              name: reminderName,
              storytellerKey: step.id,
              storytellerNight: state.night,
            },
          },
          { root: true },
        );
      });
    }
  },
};

export default { namespaced: true, state, getters, mutations, actions };
