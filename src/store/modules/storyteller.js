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
    const configuredTwinIndex = state.setup.evilTwinPlayerIndex;
    const playerIndexes = [index];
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
      ability: role.ability,
      reminder: role[reminderKey] || role.ability,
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
      reminder: role[reminderKey] || role.ability,
    });
  });

  return steps.sort((a, b) => a.order - b.order);
};

const state = initialState;

const getters = {
  nightSteps: (state, getters, rootState) => buildNightSteps(state, rootState),
  currentStep: (state, getters) => getters.nightSteps[state.stepIndex] || null,
  highlightedPlayerIndexes: (state, getters) =>
    getters.currentStep ? getters.currentStep.playerIndexes : [],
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
  start(state) {
    state.enabled = true;
    state.phase = "firstNight";
    state.day = 0;
    state.night = 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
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
  },
  beginDay(state) {
    state.phase = "day";
    state.day += 1;
    state.stepIndex = 0;
    state.events.push(makeEvent("phase", `进入第 ${state.day} 天白天`));
  },
  beginNight(state) {
    state.phase = "otherNight";
    state.night += 1;
    state.stepIndex = 0;
    state.completedStepIds = [];
    state.skippedStepIds = [];
    state.events.push(makeEvent("phase", `进入第 ${state.night} 个夜晚`));
  },
  completeStep(state, stepId) {
    if (stepId && !state.completedStepIds.includes(stepId)) {
      state.completedStepIds.push(stepId);
    }
    state.stepIndex += 1;
  },
  skipStep(state, stepId) {
    if (stepId && !state.skippedStepIds.includes(stepId)) {
      state.skippedStepIds.push(stepId);
    }
    state.stepIndex += 1;
  },
  previousStep(state) {
    state.stepIndex = Math.max(0, state.stepIndex - 1);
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

export default { namespaced: true, state, getters, mutations };
