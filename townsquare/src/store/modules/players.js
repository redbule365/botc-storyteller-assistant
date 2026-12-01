import {
  defaultAlignmentForRole,
  getReminderDefinition,
  isSourceBoundReminder,
  reminderHasEffect,
} from "../../storyteller/rules";

const makeStorytellerId = () =>
  `st-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const NEWPLAYER = {
  name: "",
  id: "",
  role: {},
  reminders: [],
  isVoteless: false,
  isDead: false,
  pronouns: "",
  alignment: "",
  storytellerId: "",
};

const state = () => ({
  players: [],
  fabled: [],
  bluffs: []
});

const getters = {
  alive({ players }) {
    return players.filter(player => !player.isDead).length;
  },
  nonTravelers({ players }) {
    const nonTravelers = players.filter(
      player => player.role.team !== "traveler"
    );
    return Math.min(nonTravelers.length, 15);
  },
  // calculate a Map of player => night order
  nightOrder({ players, fabled }) {
    const firstNight = [0];
    const otherNight = [0];
    players.forEach(({ role }) => {
      if (role.firstNight && !firstNight.includes(role.firstNight)) {
        firstNight.push(role.firstNight);
      }
      if (role.otherNight && !otherNight.includes(role.otherNight)) {
        otherNight.push(role.otherNight);
      }
    });
    fabled.forEach(role => {
      if (role.firstNight && !firstNight.includes(role.firstNight)) {
        firstNight.push(role.firstNight);
      }
      if (role.otherNight && !otherNight.includes(role.otherNight)) {
        otherNight.push(role.otherNight);
      }
    });
    firstNight.sort((a, b) => a - b);
    otherNight.sort((a, b) => a - b);
    const nightOrder = new Map();
    players.forEach(player => {
      const first = Math.max(firstNight.indexOf(player.role.firstNight), 0);
      const other = Math.max(otherNight.indexOf(player.role.otherNight), 0);
      nightOrder.set(player, { first, other });
    });
    fabled.forEach(role => {
      const first = Math.max(firstNight.indexOf(role.firstNight), 0);
      const other = Math.max(otherNight.indexOf(role.otherNight), 0);
      nightOrder.set(role, { first, other });
    });
    return nightOrder;
  }
};

const actions = {
  randomize({ state, commit }) {
    const players = state.players
      .map(a => [Math.random(), a])
      .sort((a, b) => a[0] - b[0])
      .map(a => a[1]);
    commit("set", players);
  },
  clearRoles({ state, commit, rootState }) {
    let players;
    if (rootState.session.isSpectator) {
      players = state.players.map(player => {
        if (player.role.team !== "traveler") {
          player.role = {};
        }
        player.reminders = [];
        return player;
      });
    } else {
      players = state.players.map(({ name, id, pronouns }) => ({
        ...NEWPLAYER,
        name,
        id,
        pronouns
      }));
      commit("setFabled", { fabled: [] });
    }
    commit("set", players);
    commit("setBluff");
  }
};

const mutations = {
  clear(state) {
    state.players = [];
    state.bluffs = [];
    state.fabled = [];
  },
  resetGameState(state) {
    state.players.forEach(player => {
      player.reminders = [];
      player.isDead = false;
      player.isVoteless = false;
    });
  },
  set(state, players = []) {
    state.players = players.map((player) => ({
      ...NEWPLAYER,
      ...player,
      alignment:
        player.alignment || defaultAlignmentForRole(player.role || {}),
      storytellerId:
        player.storytellerId || player.id || makeStorytellerId(),
    }));
  },
  /**
  The update mutation also has a property for isFromSockets
  this property can be addded to payload object for any mutations
  then can be used to prevent infinite loops when a property is
  able to be set from multiple different session on websockets.
  An example of this is in the sendPlayerPronouns and _updatePlayerPronouns
  in socket.js.
   */
  update(state, { player, property, value }) {
    const index = state.players.indexOf(player);
    if (index >= 0) {
      state.players[index][property] = value;
    }
  },
  initializeAlignments(state) {
    state.players.forEach((player) => {
      if (!player.alignment || player.alignment === "traveler") {
        player.alignment = defaultAlignmentForRole(player.role || {});
      }
    });
    state.players.splice(0, 0);
  },
  changeRole(
    state,
    {
      playerIndex,
      role,
      preserveAlignment = true,
      sourceRoleId = "",
      abilityProjection = false,
      roles,
    },
  ) {
    const player = state.players[playerIndex];
    if (!player || !role) return;
    const previousRoleId = sourceRoleId || player.role?.id;
    if (
      !abilityProjection &&
      previousRoleId &&
      previousRoleId !== role.id
    ) {
      state.players.forEach((candidate) => {
        candidate.reminders = (candidate.reminders || []).filter(
          (reminder) =>
            reminder.role !== previousRoleId ||
            reminderHasEffect(reminder, "killedByDemon", roles),
        );
      });
    }
    player.role = role;
    if (!preserveAlignment) {
      player.alignment = defaultAlignmentForRole(role);
    }
    state.players.splice(0, 0);
  },
  bulkChangeRoles(
    state,
    { assignments = [], preserveAlignment = true, roles },
  ) {
    const changedAssignments = assignments.filter(({ playerIndex, role }) => {
      const player = state.players[playerIndex];
      return player && role && player.role?.id !== role.id;
    });
    const departingRoleIds = new Set(
      changedAssignments
        .map(({ playerIndex }) => state.players[playerIndex].role?.id)
        .filter(Boolean),
    );

    if (departingRoleIds.size) {
      state.players.forEach((player) => {
        player.reminders = (player.reminders || []).filter(
          (reminder) =>
            !departingRoleIds.has(reminder.role) ||
            reminderHasEffect(reminder, "killedByDemon", roles),
        );
      });
    }

    changedAssignments.forEach(({ playerIndex, role }) => {
      const player = state.players[playerIndex];
      player.role = role;
      if (!preserveAlignment) {
        player.alignment = defaultAlignmentForRole(role);
      }
    });

    if (changedAssignments.length) state.players.splice(0, 0);
  },
  swapRoles(
    state,
    {
      firstPlayerIndex,
      secondPlayerIndex,
      swapAlignments = false,
      roles,
      sourceRoleIds = [],
    },
  ) {
    const firstPlayer = state.players[firstPlayerIndex];
    const secondPlayer = state.players[secondPlayerIndex];
    if (!firstPlayer || !secondPlayer) return;
    const firstRole = firstPlayer.role;
    const firstRoleId = firstPlayer.role?.id;
    const secondRoleId = secondPlayer.role?.id;
    const departingRoleIds = new Set(
      sourceRoleIds.length
        ? sourceRoleIds.filter(Boolean)
        : [firstRoleId, secondRoleId].filter(Boolean),
    );
    if (departingRoleIds.size) {
      state.players.forEach((candidate) => {
        candidate.reminders = (candidate.reminders || []).filter(
          (reminder) =>
            !departingRoleIds.has(reminder.role) ||
            reminderHasEffect(reminder, "killedByDemon", roles),
        );
      });
    }
    firstPlayer.role = secondPlayer.role;
    secondPlayer.role = firstRole;
    if (swapAlignments) {
      const firstAlignment = firstPlayer.alignment;
      firstPlayer.alignment = secondPlayer.alignment;
      secondPlayer.alignment = firstAlignment;
    }
    state.players.splice(0, 0);
  },
  restoreRoles(state, { roleIds, alignments = [], roles }) {
    if (!Array.isArray(roleIds) || roleIds.length !== state.players.length)
      return;
    state.players.forEach((player, index) => {
      const role = roles.get(roleIds[index]);
      if (role) {
        player.role = role;
        player.alignment =
          alignments[index] || defaultAlignmentForRole(role);
      }
    });
    state.players.splice(0, 0);
  },
  restoreSnapshot(state, { snapshot, roles }) {
    if (!Array.isArray(snapshot) || snapshot.length !== state.players.length)
      return;
    state.players.forEach((player, index) => {
      const saved = snapshot[index];
      const role = roles.get(saved.roleId);
      if (role) player.role = role;
      player.alignment = saved.alignment;
      player.isDead = saved.isDead;
      player.isVoteless = saved.isVoteless;
      player.isMarked = saved.isMarked;
      player.reminders = (saved.reminders || []).map((reminder) => ({
        ...reminder,
      }));
    });
    state.players.splice(0, 0);
  },
  setStorytellerReminder(state, { playerIndex, reminder }) {
    const player = state.players[playerIndex];
    if (!player || !reminder || !reminder.name) return;
    const reminders = (player.reminders || []).filter(
      item => item.storytellerKey !== reminder.storytellerKey
    );
    player.reminders = [...reminders, reminder];
  },
  restoreSuspendedReminder(state, { playerIndex, reminder }) {
    const player = state.players[playerIndex];
    if (!player || !reminder || !reminder.name) return;
    const exists = (player.reminders || []).some(
      (item) =>
        item.role === reminder.role &&
        item.name === reminder.name &&
        item.storytellerKey === reminder.storytellerKey,
    );
    if (!exists) player.reminders = [...(player.reminders || []), reminder];
  },
  clearStorytellerReminder(state, { key, role }) {
    state.players.forEach(player => {
      player.reminders = (player.reminders || []).filter(
        reminder =>
          reminder.storytellerKey !== key &&
          (!role || reminder.role !== role || !reminder.storytellerKey)
      );
    });
  },
  clearRoleReminder(state, { role, name = "" }) {
    state.players.forEach(player => {
      player.reminders = (player.reminders || []).filter(
        reminder =>
          reminder.role !== role || (name && reminder.name !== name)
      );
    });
  },
  clearInactiveContinuousReminders(state, { inactiveRoleIds, roles }) {
    const inactive = new Set(inactiveRoleIds || []);
    state.players.forEach((player) => {
      player.reminders = (player.reminders || []).filter(
        (reminder) =>
          !inactive.has(reminder.role) ||
          !isSourceBoundReminder(reminder, roles),
      );
    });
  },
  normalizeReminderMetadata(state, { roles, night }) {
    state.players.forEach((player) => {
      player.reminders = (player.reminders || []).map((reminder) => {
        const definition = getReminderDefinition(reminder, roles);
        if (!definition.lifecycle && !definition.effect) return reminder;
        return {
          ...reminder,
          ...definition,
          storytellerNight:
            reminder.storytellerNight ||
            (definition.lifecycle === "duration" ||
            definition.effect === "killedByDemon"
              ? night
              : undefined),
        };
      });
    });
  },
  expireRoleReminders(state, { timing, night, roles }) {
    state.players.forEach((player) => {
      player.reminders = (player.reminders || []).filter((reminder) => {
        const definition = getReminderDefinition(reminder, roles);
        if (!reminder.storytellerNight) return true;
        if (
          timing === "dawn" &&
          definition.expires === "secondDawn" &&
          reminder.storytellerNight < night
        ) {
          return false;
        }
        if (
          timing === "night" &&
          definition.expires === "nextDusk" &&
          reminder.storytellerNight < night
        ) {
          return false;
        }
        return true;
      });
    });
  },
  add(state, name) {
    state.players.push({
      ...NEWPLAYER,
      name,
      storytellerId: makeStorytellerId(),
    });
  },
  remove(state, index) {
    state.players.splice(index, 1);
  },
  swap(state, [from, to]) {
    [state.players[from], state.players[to]] = [
      state.players[to],
      state.players[from]
    ];
    // hack: "modify" the array so that Vue notices something changed
    state.players.splice(0, 0);
  },
  move(state, [from, to]) {
    state.players.splice(to, 0, state.players.splice(from, 1)[0]);
  },
  setBluff(state, { index, role } = {}) {
    if (index !== undefined) {
      state.bluffs.splice(index, 1, role);
    } else {
      state.bluffs = [];
    }
  },
  setFabled(state, { index, fabled } = {}) {
    if (index !== undefined) {
      state.fabled.splice(index, 1);
    } else if (fabled) {
      if (!Array.isArray(fabled)) {
        state.fabled.push(fabled);
      } else {
        state.fabled = fabled;
      }
    }
  }
};

export default {
  namespaced: true,
  state,
  getters,
  actions,
  mutations
};
