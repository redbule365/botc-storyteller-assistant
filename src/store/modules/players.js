import { getEditionMaxPlayers } from "../../teensyville";

const GOOD_TEAMS = new Set(["townsfolk", "outsider"]);
const EVIL_TEAMS = new Set(["minion", "demon"]);

const defaultAlignmentForRole = (role = {}) => {
  if (GOOD_TEAMS.has(role.team)) return "good";
  if (EVIL_TEAMS.has(role.team)) return "evil";
  return role.team === "traveler" ? "traveler" : "";
};

const makeStorytellerId = () =>
  `st-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const NEWPLAYER = {
  name: "",
  id: "",
  role: {},
  gainedRole: {},
  reminders: [],
  isVoteless: false,
  isDead: false,
  pronouns: "",
  alignment: "",
  storytellerId: "",
};

const getEffectiveNightRole = (player = {}) =>
  player.gainedRole && player.gainedRole.id
    ? player.gainedRole
    : player.role || {};

const state = () => ({
  players: [],
  fabled: [],
  bluffs: [],
});

const getters = {
  alive({ players }) {
    return players.filter((player) => !player.isDead).length;
  },
  nonTravelers({ players }) {
    const nonTravelers = players.filter(
      (player) => player.role.team !== "traveler",
    );
    return Math.min(nonTravelers.length, 15);
  },
  // calculate a Map of player => night order
  nightOrder({ players, fabled }) {
    const firstNight = [0];
    const otherNight = [0];
    players.forEach((player) => {
      const role = getEffectiveNightRole(player);
      if (role.firstNight && !firstNight.includes(role.firstNight)) {
        firstNight.push(role.firstNight);
      }
      if (role.otherNight && !otherNight.includes(role.otherNight)) {
        otherNight.push(role.otherNight);
      }
    });
    fabled.forEach((role) => {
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
    players.forEach((player) => {
      const role = getEffectiveNightRole(player);
      const first = Math.max(firstNight.indexOf(role.firstNight), 0);
      const other = Math.max(otherNight.indexOf(role.otherNight), 0);
      nightOrder.set(player, { first, other });
    });
    fabled.forEach((role) => {
      const first = Math.max(firstNight.indexOf(role.firstNight), 0);
      const other = Math.max(otherNight.indexOf(role.otherNight), 0);
      nightOrder.set(role, { first, other });
    });
    return nightOrder;
  },
};

const actions = {
  randomize({ state, commit }) {
    const players = state.players
      .map((a) => [Math.random(), a])
      .sort((a, b) => a[0] - b[0])
      .map((a) => a[1]);
    commit("set", players);
  },
  clearRoles({ state, commit, rootState }) {
    let players;
    if (rootState.session.isSpectator) {
      players = state.players.map((player) => {
        if (player.role.team !== "traveler") {
          player.role = {};
          player.gainedRole = {};
        }
        player.reminders = [];
        return player;
      });
    } else {
      const maxPlayers = getEditionMaxPlayers(rootState.edition);
      const retainedPlayers =
        state.players.length > maxPlayers
          ? state.players.slice(0, maxPlayers)
          : state.players;
      players = retainedPlayers.map(({ name, id, pronouns }) => ({
        ...NEWPLAYER,
        name,
        id,
        pronouns,
      }));
      commit("setFabled", { fabled: [] });
    }
    commit("set", players);
    commit("setBluff");
  },
};

const mutations = {
  clear(state) {
    state.players = [];
    state.bluffs = [];
    state.fabled = [];
  },
  resetGameState(state) {
    state.players.forEach((player) => {
      player.gainedRole = {};
      player.reminders = [];
      player.isDead = false;
      player.isVoteless = false;
      player.alignment = defaultAlignmentForRole(player.role || {});
    });
  },
  set(state, players = []) {
    state.players = players.map((player) => ({
      ...NEWPLAYER,
      ...player,
      gainedRole: player.gainedRole || {},
      alignment: player.alignment || defaultAlignmentForRole(player.role || {}),
      storytellerId: player.storytellerId || player.id || makeStorytellerId(),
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
      player.alignment = defaultAlignmentForRole(player.role || {});
    });
    state.players.splice(0, 0);
  },
  changeRole(
    state,
    {
      playerIndex,
      role,
      gainedRole = null,
      preserveAlignment = true,
      sourceRoleId = "",
      abilityProjection = false,
      roles,
      shouldKeepReminder = () => false,
    },
  ) {
    const player = state.players[playerIndex];
    if (!player || !role) return;
    const previousRoleId = sourceRoleId || player.role?.id;
    if (!abilityProjection && previousRoleId && previousRoleId !== role.id) {
      state.players.forEach((candidate) => {
        candidate.reminders = (candidate.reminders || []).filter(
          (reminder) =>
            reminder.role !== previousRoleId ||
            shouldKeepReminder(reminder, roles),
        );
      });
    }
    player.role = role;
    if (!abilityProjection) {
      player.gainedRole = gainedRole && gainedRole.id ? gainedRole : {};
    }
    if (!preserveAlignment) {
      player.alignment = defaultAlignmentForRole(role);
    }
    state.players.splice(0, 0);
  },
  setGainedRole(state, { playerIndex, role }) {
    const player = state.players[playerIndex];
    if (!player) return;
    player.gainedRole = role && role.id ? role : {};
    state.players.splice(0, 0);
  },
  bulkChangeRoles(
    state,
    {
      assignments = [],
      preserveAlignment = true,
      roles,
      shouldKeepReminder = () => false,
    },
  ) {
    const changedAssignments = assignments.filter(
      ({ playerIndex, role, gainedRole = null }) => {
        const player = state.players[playerIndex];
        if (!player || !role) return false;
        const nextGainedId = gainedRole?.id || "";
        const prevGainedId = player.gainedRole?.id || "";
        return player.role?.id !== role.id || prevGainedId !== nextGainedId;
      },
    );
    const departingRoleIds = new Set(
      changedAssignments
        .filter(({ playerIndex, role }) => {
          const player = state.players[playerIndex];
          return player && player.role?.id !== role.id;
        })
        .map(({ playerIndex }) => state.players[playerIndex].role?.id)
        .filter(Boolean),
    );

    if (departingRoleIds.size) {
      state.players.forEach((player) => {
        player.reminders = (player.reminders || []).filter(
          (reminder) =>
            !departingRoleIds.has(reminder.role) ||
            shouldKeepReminder(reminder, roles),
        );
      });
    }

    changedAssignments.forEach(({ playerIndex, role, gainedRole = null }) => {
      const player = state.players[playerIndex];
      player.role = role;
      player.gainedRole = gainedRole && gainedRole.id ? gainedRole : {};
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
      shouldKeepReminder = () => false,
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
            shouldKeepReminder(reminder, roles),
        );
      });
    }
    firstPlayer.role = secondPlayer.role;
    secondPlayer.role = firstRole;
    firstPlayer.gainedRole = {};
    secondPlayer.gainedRole = {};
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
        player.gainedRole = {};
        player.alignment = alignments[index] || defaultAlignmentForRole(role);
      }
    });
    state.players.splice(0, 0);
  },
  restoreSnapshot(state, { snapshot, roles, preserveNames = false }) {
    if (!Array.isArray(snapshot)) return;
    state.players = snapshot.map((saved, index) => {
      const matchedById = saved.storytellerId
        ? state.players.find(
            (player) => player.storytellerId === saved.storytellerId,
          )
        : null;
      const fallbackByIndex =
        !saved.storytellerId || !state.players[index]?.storytellerId
          ? state.players[index]
          : null;
      const existing = matchedById || fallbackByIndex || {};
      const role = saved.roleId
        ? roles.get(saved.roleId) || existing.role || {}
        : {};
      const gainedRole = saved.gainedRoleId
        ? roles.get(saved.gainedRoleId) || {}
        : {};
      return {
        ...NEWPLAYER,
        ...existing,
        id: saved.id !== undefined ? saved.id : existing.id || "",
        storytellerId:
          saved.storytellerId || existing.storytellerId || makeStorytellerId(),
        name: preserveNames
          ? existing.name !== undefined
            ? existing.name
            : saved.name || ""
          : saved.name !== undefined
          ? saved.name
          : existing.name || "",
        pronouns:
          saved.pronouns !== undefined
            ? saved.pronouns
            : existing.pronouns || "",
        role,
        gainedRole,
        alignment: saved.alignment,
        isDead: Boolean(saved.isDead),
        isVoteless: Boolean(saved.isVoteless),
        isMarked: Boolean(saved.isMarked),
        reminders: (saved.reminders || []).map((reminder) => ({
          ...reminder,
        })),
      };
    });
  },
  setManagedReminder(
    state,
    { playerIndex, reminder, matchKey = "storytellerKey" },
  ) {
    const player = state.players[playerIndex];
    if (!player || !reminder || !reminder.name) return;
    const reminders = (player.reminders || []).filter(
      (item) => !reminder[matchKey] || item[matchKey] !== reminder[matchKey],
    );
    player.reminders = [...reminders, reminder];
  },
  addReminderIfMissing(
    state,
    { playerIndex, reminder, matchKey = "storytellerKey" },
  ) {
    const player = state.players[playerIndex];
    if (!player || !reminder || !reminder.name) return;
    const exists = (player.reminders || []).some(
      (item) =>
        item.role === reminder.role &&
        item.name === reminder.name &&
        item[matchKey] === reminder[matchKey],
    );
    if (!exists) player.reminders = [...(player.reminders || []), reminder];
  },
  filterAllReminders(state, predicate) {
    if (typeof predicate !== "function") return;
    state.players.forEach((player, index) => {
      player.reminders = (player.reminders || []).filter((reminder) =>
        predicate(reminder, player, index),
      );
    });
  },
  mapAllReminders(state, mapper) {
    if (typeof mapper !== "function") return;
    state.players.forEach((player, index) => {
      player.reminders = (player.reminders || []).map((reminder) =>
        mapper(reminder, player, index),
      );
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
      state.players[from],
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
  },
};

export default {
  namespaced: true,
  state,
  getters,
  actions,
  mutations,
};
