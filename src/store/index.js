import Vue from "vue";
import Vuex from "vuex";
import persistence from "./persistence";
import socket from "./socket";
import players from "./modules/players";
import session from "./modules/session";
import pluginHost from "../pluginHost";
import plugins from "../../plugins";
import editionJSON from "../editions.json";
import {
  getEditions,
  getEditionById,
  subscribeEditionsStorage,
} from "../editionsStorage";
import rolesJSON from "../roles.json";
import fabledJSON from "../fabled.json";
import jinxesJSON from "../hatred.json";
import { localizeRole } from "../locales";

Vue.use(Vuex);

const getRolesByEdition = (edition = editionJSON[0]) => {
  return new Map(
    rolesJSON
      .filter((r) => r.edition === edition.id || edition.roles.includes(r.id))
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );
};

const getTravelersNotInEdition = (edition = editionJSON[0]) => {
  return new Map(
    rolesJSON
      .filter(
        (r) =>
          r.team === "traveler" &&
          r.edition !== edition.id &&
          !edition.roles.includes(r.id),
      )
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );
};

const set =
  (key) =>
  ({ grimoire }, val) => {
    grimoire[key] = val;
  };

const toggle =
  (key) =>
  ({ grimoire }, val) => {
    if (val === true || val === false) {
      grimoire[key] = val;
    } else {
      grimoire[key] = !grimoire[key];
    }
  };

const clean = (id) => id.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");

// global data maps
const editionJSONbyId = new Map(
  editionJSON.map((edition) => [edition.id, edition]),
);
const rawRolesJSONbyId = new Map(rolesJSON.map((role) => [role.id, role]));
let rolesJSONbyId = new Map(
  rolesJSON.map((role) => [role.id, localizeRole(role)]),
);
const fabled = new Map(fabledJSON.map((role) => [role.id, role]));

// jinxes
let jinxes = {};
try {
  // Note: can't fetch live list due to lack of CORS headers
  // fetch("https://bloodontheclocktower.com/script/data/hatred.json")
  //   .then(res => res.json())
  //   .then(jinxesJSON => {
  jinxes = new Map(
    jinxesJSON.map(({ id, hatred }) => [
      clean(id),
      new Map(hatred.map(({ id, reason }) => [clean(id), reason])),
    ]),
  );
  // });
} catch (e) {
  console.error("couldn't load jinxes", e);
}

// base definition for custom roles
const customRole = {
  id: "",
  name: "",
  image: "",
  ability: "",
  edition: "custom",
  firstNight: 0,
  firstNightReminder: "",
  otherNight: 0,
  otherNightReminder: "",
  reminders: [],
  remindersGlobal: [],
  setup: false,
  team: "townsfolk",
  isCustom: true,
};

const store = new Vuex.Store({
  modules: {
    players,
    session,
  },
  state: {
    grimoire: {
      isNight: false,
      isNightOrder: false,
      isRemindersHidden: false,
      isPublic: true,
      isMenuOpen: false,
      isStatic: false,
      isMuted: false,
      isImageOptIn: false,
      zoom: 0,
      background: "",
    },
    modals: {
      edition: false,
      fabled: false,
      gameState: false,
      nightOrder: false,
      reference: false,
      reminder: false,
      role: false,
      roles: false,
      scriptSheet: false,
      voteHistory: false,
    },
    edition: getEditionById("tb") || getEditions()[0] || editionJSONbyId.get("tb"),
    isEditionSelected: false,
    roles: getRolesByEdition(),
    otherTravelers: getTravelersNotInEdition(),
    fabled,
    jinxes,
  },
  getters: {
    /**
     * Return all custom roles, with default values and non-essential data stripped.
     * Role object keys will be replaced with a numerical index to conserve bandwidth.
     * @param roles
     * @returns {[]}
     */
    customRolesStripped: ({ roles }) => {
      const customRoles = [];
      const customKeys = Object.keys(customRole);
      const strippedProps = [
        "firstNightReminder",
        "otherNightReminder",
        "isCustom",
      ];
      roles.forEach((role) => {
        if (!role.isCustom) {
          customRoles.push({ id: role.id });
        } else {
          const strippedRole = {};
          for (let prop in role) {
            if (strippedProps.includes(prop)) {
              continue;
            }
            const value = role[prop];
            if (customKeys.includes(prop) && value !== customRole[prop]) {
              strippedRole[customKeys.indexOf(prop)] = value;
            }
          }
          customRoles.push(strippedRole);
        }
      });
      return customRoles;
    },
    rolesJSONbyId: () => rolesJSONbyId,
  },
  actions: {
    restartGame({ state, commit }) {
      pluginHost.notify("onBeforeRestartGame", { state, commit });
      commit("players/resetGameState");
      commit("session/resetGameState");
      pluginHost.notify("onAfterRestartGame", { state, commit });
      commit("toggleNight", false);
      commit("toggleRemindersHidden", false);
    },
    switchEdition({ state, commit, dispatch }, edition) {
      if (!edition || !edition.id) return false;
      const previousEditionId = state.edition?.id;
      const isSameOfficialEdition =
        previousEditionId === edition.id && edition.id !== "custom";
      commit("setEdition", edition);
      if (isSameOfficialEdition) {
        return false;
      }
      pluginHost.notify("onBeforeSwitchEdition", {
        state,
        commit,
        dispatch,
        edition: state.edition,
      });
      dispatch("players/clearRoles");
      if (state.edition?.id !== "custom") {
        const defaultFabled = Array.isArray(state.edition?.fabled)
          ? state.edition.fabled
              .map((id) => state.fabled.get(id))
              .filter(Boolean)
          : [];
        commit("players/setFabled", { fabled: defaultFabled });
      }
      commit("session/resetGameState");
      commit("toggleNight", false);
      commit("toggleRemindersHidden", false);
      pluginHost.notify("onAfterSwitchEdition", {
        state,
        commit,
        dispatch,
        edition: state.edition,
      });
      return true;
    },
    bulkAssignPlayerRoles(
      { state, commit },
      { assignments = [], lilMonstaInPlay },
    ) {
      const resolvedAssignments = assignments
        .map(({ playerIndex, roleId, gainedRoleId = "" }) => ({
          playerIndex,
          role: state.roles.get(roleId),
          gainedRole: gainedRoleId ? state.roles.get(gainedRoleId) || null : null,
        }))
        .filter(({ playerIndex, role, gainedRole }) => {
          const player = state.players.players[playerIndex];
          if (!player || !role) return false;
          const nextGainedId = gainedRole?.id || "";
          const prevGainedId = player.gainedRole?.id || "";
          return player.role?.id !== role.id || prevGainedId !== nextGainedId;
        });

      pluginHost.notify("onBeforeBulkRoleChange", {
        state,
        commit,
        assignments: resolvedAssignments,
        lilMonstaInPlay,
      });

      commit("players/bulkChangeRoles", {
        assignments: resolvedAssignments,
        preserveAlignment: pluginHost.isGameInProgress(state),
        roles: state.roles,
        shouldKeepReminder: (reminder, roles) =>
          pluginHost.shouldKeepReminderOnRoleChange(reminder, roles),
      });

      return resolvedAssignments.length;
    },
    changePlayerRole(
      { state, commit },
      { playerIndex, role, gainedRole = null, preserveAlignment },
    ) {
      const resolvedPreserveAlignment =
        typeof preserveAlignment === "boolean"
          ? preserveAlignment
          : pluginHost.isGameInProgress(state);
      const currentPlayer = state.players.players[playerIndex];
      const sourceRoleId = pluginHost.resolvePlayerSourceRoleId(
        currentPlayer,
        state.roles,
      );
      commit("players/changeRole", {
        playerIndex,
        role,
        gainedRole,
        preserveAlignment: resolvedPreserveAlignment,
        sourceRoleId:
          sourceRoleId && sourceRoleId !== currentPlayer?.role?.id
            ? sourceRoleId
            : "",
        roles: state.roles,
        shouldKeepReminder: (reminder, roles) =>
          pluginHost.shouldKeepReminderOnRoleChange(reminder, roles),
      });
      const player = state.players.players[playerIndex];
      pluginHost.notify("onAfterRoleChange", {
        state,
        commit,
        playerIndex,
        player,
      });
    },
    applyPerceivedRoleReminder(
      { state, commit, dispatch },
      { playerIndex, roleId },
    ) {
      const FALLBACK_GLOBAL_NAMES = {
        drunk: ["是酒鬼", "Drunk"],
        marionette: ["是提线木偶", "Is the Marionette"],
        lunatic: ["是疯子", "Is the Lunatic"],
        wudaozhe: ["是悟道者", "Is the Wudaozhe"],
      };
      const fallbackNames = FALLBACK_GLOBAL_NAMES[roleId];
      const player = state.players.players[playerIndex];
      const targetRole = state.roles.get(roleId);
      if (!fallbackNames || !player || !targetRole) return false;
      const globalNames = targetRole.remindersGlobal || [];
      const isMatchingGlobalReminder = (item) =>
        item &&
        item.role === roleId &&
        (globalNames.includes(item.name) || fallbackNames.includes(item.name));
      const filteredReminders = (player.reminders || []).filter(
        (item) => !isMatchingGlobalReminder(item),
      );
      if (filteredReminders.length !== (player.reminders || []).length) {
        commit("players/update", {
          player,
          property: "reminders",
          value: filteredReminders,
        });
      }
      const previousRole = player.role;
      if (previousRole?.id !== roleId) {
        const shouldResetAlignment =
          roleId === "marionette" || roleId === "lunatic";
        state.players.players.forEach((other, otherIndex) => {
          if (otherIndex === playerIndex) return;
          if (other?.role?.id !== roleId) return;
          if (!other.gainedRole || !other.gainedRole.id) return;
          dispatch("changePlayerRole", {
            playerIndex: otherIndex,
            role: other.gainedRole,
            gainedRole: null,
            preserveAlignment: shouldResetAlignment ? false : undefined,
          });
        });
        dispatch("changePlayerRole", {
          playerIndex,
          role: targetRole,
          gainedRole: previousRole?.id ? previousRole : null,
          preserveAlignment: shouldResetAlignment ? false : undefined,
        });
      }
      return true;
    },
    transferLilMonstaHolder({ state, commit }, { targetIndex }) {
      const players = state.players.players || [];
      const target = players[targetIndex];
      const lilMonstaRole = state.roles.get("lilmonsta");
      if (!target) return false;
      const globalName = lilMonstaRole?.remindersGlobal?.[0] || "是恶魔";
      const isHolderReminder = (item) =>
        item &&
        item.role === "lilmonsta" &&
        (item.effect === "isLilMonsta" ||
          item.storytellerKey === "lilmonsta-0" ||
          item.name === globalName ||
          ["Is the Demon", "是恶魔"].includes(item.name));
      let existingReminder = null;
      players.forEach((p) => {
        const current = p.reminders || [];
        const match = current.find(isHolderReminder);
        if (match && !existingReminder) {
          existingReminder = match;
        }
        const next = current.filter((item) => !isHolderReminder(item));
        if (next.length !== current.length) {
          commit("players/update", {
            player: p,
            property: "reminders",
            value: next,
          });
        }
      });
      const reminder = existingReminder
        ? { ...existingReminder }
        : {
            role: "lilmonsta",
            imageAlt: "lilmonsta",
            name: globalName,
            lifecycle: "identity",
            effect: "isLilMonsta",
            storytellerKey: "lilmonsta-0",
          };
      commit("players/update", {
        player: target,
        property: "reminders",
        value: [...(target.reminders || []), reminder],
      });
      return true;
    },
    async setNight(
      { state, commit, dispatch },
      { isNight, deadPlayerIndexes = [] },
    ) {
      commit("toggleNight", isNight);
      await pluginHost.notifyAsync("onNightChanged", {
        state,
        commit,
        dispatch,
        isNight,
        deadPlayerIndexes,
      });
    },
  },
  mutations: {
    setZoom: set("zoom"),
    setBackground: set("background"),
    toggleMuted: toggle("isMuted"),
    toggleMenu: toggle("isMenuOpen"),
    toggleNightOrder: toggle("isNightOrder"),
    toggleRemindersHidden: toggle("isRemindersHidden"),
    toggleStatic: toggle("isStatic"),
    toggleNight: toggle("isNight"),
    toggleGrimoire: toggle("isPublic"),
    toggleImageOptIn: toggle("isImageOptIn"),
    toggleModal({ modals, grimoire }, name) {
      if (name) {
        modals[name] = !modals[name];
        if (modals[name]) {
          grimoire.isMenuOpen = false;
        }
      }
      for (let modal in modals) {
        if (modal === name) continue;
        modals[modal] = false;
      }
    },
    /**
     * Store custom roles
     * @param state
     * @param roles Array of role IDs or full role definitions
     */
    setCustomRoles(state, roles) {
      const processedRoles = roles
        // replace numerical role object keys with matching key names
        .map((role) => {
          if (role[0]) {
            const customKeys = Object.keys(customRole);
            const mappedRole = {};
            for (let prop in role) {
              if (customKeys[prop]) {
                mappedRole[customKeys[prop]] = role[prop];
              }
            }
            return mappedRole;
          } else {
            return role;
          }
        })
        // clean up role.id
        .map((role) => {
          role.id = clean(role.id);
          return role;
        })
        // map existing roles to base definition or pre-populate custom roles to ensure all properties
        .map(
          (role) =>
            rolesJSONbyId.get(role.id) ||
            state.roles.get(role.id) ||
            Object.assign({}, customRole, role),
        )
        // default empty icons and placeholders, clean up firstNight / otherNight
        .map((role) => {
          if (rawRolesJSONbyId.get(role.id)) return role;
          role.imageAlt = // map team to generic icon
            {
              townsfolk: "good",
              outsider: "outsider",
              minion: "minion",
              demon: "evil",
              fabled: "fabled",
            }[role.team] || "custom";
          role.firstNight = Math.abs(role.firstNight);
          role.otherNight = Math.abs(role.otherNight);
          return role;
        })
        // filter out roles that don't match an existing role and also don't have name/ability/team
        .filter((role) => role.name && role.ability && role.team)
        // sort by team
        .sort((a, b) => b.team.localeCompare(a.team));
      // convert to Map without Fabled
      state.roles = new Map(
        processedRoles
          .filter((role) => role.team !== "fabled")
          .map((role) => [role.id, role]),
      );
      // update Fabled to include custom Fabled from this script
      state.fabled = new Map([
        ...processedRoles
          .filter((r) => r.team === "fabled")
          .map((r) => [r.id, r]),
        ...fabledJSON.map((role) => [role.id, role]),
      ]);
      // update extraTravelers map to only show travelers not in this script
      state.otherTravelers = new Map(
        rolesJSON
          .filter(
            (r) => r.team === "traveler" && !roles.some((i) => i.id === r.id),
          )
          .map((role) => localizeRole(role))
          .map((role) => [role.id, role]),
      );
    },
    setEdition(state, edition) {
      const resolvedEdition =
        edition && edition.id && edition.id !== "custom"
          ? getEditionById(edition.id) || editionJSONbyId.get(edition.id)
          : null;
      if (resolvedEdition) {
        state.edition = resolvedEdition;
        state.roles = getRolesByEdition(state.edition);
        state.otherTravelers = getTravelersNotInEdition(state.edition);
      } else {
        state.edition = edition;
      }
      state.isEditionSelected = true;
      state.modals.edition = false;
    },
    refreshRoleLocalizations(state) {
      rolesJSONbyId = new Map(
        rolesJSON.map((role) => [role.id, localizeRole(role)]),
      );
      const refreshMap = (map) => {
        let changed = false;
        const next = new Map();
        map.forEach((role, id) => {
          const base = rawRolesJSONbyId.get(id) || role;
          const localized = localizeRole(base);
          if (
            role.ability !== localized.ability ||
            role.name !== localized.name
          ) {
            changed = true;
            next.set(id, {
              ...role,
              name: localized.name,
              ability: localized.ability,
            });
          } else {
            next.set(id, role);
          }
        });
        return changed ? next : map;
      };
      const nextRoles = refreshMap(state.roles);
      if (nextRoles !== state.roles) {
        state.roles = nextRoles;
      }
      const nextOtherTravelers = refreshMap(state.otherTravelers);
      if (nextOtherTravelers !== state.otherTravelers) {
        state.otherTravelers = nextOtherTravelers;
      }
      if (state.players && Array.isArray(state.players.players)) {
        state.players.players.forEach((player) => {
          if (player.role && player.role.id) {
            const updated =
              state.roles.get(player.role.id) ||
              state.otherTravelers.get(player.role.id) ||
              rolesJSONbyId.get(player.role.id);
            if (
              updated &&
              (player.role.ability !== updated.ability ||
                player.role.name !== updated.name)
            ) {
              player.role = updated;
            }
          }
          if (player.gainedRole && player.gainedRole.id) {
            const updatedGained =
              state.roles.get(player.gainedRole.id) ||
              rolesJSONbyId.get(player.gainedRole.id);
            if (
              updatedGained &&
              (player.gainedRole.ability !== updatedGained.ability ||
                player.gainedRole.name !== updatedGained.name)
            ) {
              player.gainedRole = updatedGained;
            }
          }
        });
      }
    },
    syncCurrentEditionFromStorage(state) {
      if (!state.edition || !state.edition.id || state.edition.id === "custom") {
        return;
      }
      const latest = getEditionById(state.edition.id);
      if (!latest) return;
      state.edition = {
        ...state.edition,
        scriptImages: latest.scriptImages ? { ...latest.scriptImages } : undefined,
        coverImage: latest.coverImage,
        themeColor: latest.themeColor,
        jinxes: Array.isArray(latest.jinxes) ? [...latest.jinxes] : undefined,
      };
    },
  },
  plugins: [persistence, socket],
});

subscribeEditionsStorage(() => {
  store.commit("syncCurrentEditionFromStorage");
});

pluginHost.registerAll(plugins);
pluginHost.installStore(store);

export default store;
