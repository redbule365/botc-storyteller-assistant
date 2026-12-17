import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import storytellerModule from "../plugins/storyteller-assistant/store/module";

Vue.use(Vuex);

const buildRolesMap = (editionId = "tb") => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (editionId = "tb", roleIds = []) => {
  const roles = buildRolesMap(editionId);
  const store = new Vuex.Store({
    modules: {
      players: {
        ...playersModule,
        state: playersModule.state(),
      },
      session: {
        namespaced: true,
        state: () => ({
          isSpectator: false,
          markedPlayer: -1,
          nomination: false,
        }),
        mutations: {
          setMarkedPlayer(state, idx) {
            state.markedPlayer = idx;
          },
        },
      },
      storyteller: {
        ...storytellerModule,
        state: storytellerModule.state(),
      },
    },
    state: {
      edition: {
        id: editionId,
        name: editionId === "tb" ? "暗流涌动" : "梦殒春宵",
      },
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      roles,
    },
    mutations: {
      toggleNight(state, value) {
        state.grimoire.isNight =
          typeof value === "boolean" ? value : !state.grimoire.isNight;
      },
    },
  });

  roleIds.forEach((roleId, idx) => {
    store.commit("players/add", `玩家${idx + 1}`);
    const role = roles.get(roleId);
    if (role) {
      store.commit("players/update", {
        player: store.state.players.players[idx],
        property: "role",
        value: role,
      });
    }
  });
  store.commit("storyteller/start", { roleIds });
  store.commit("storyteller/beginDay", []);
  return store;
};

test("1. Day nomination mode toggles, records nominations, marks execution, and warns on duplicates/dead", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "imp",
    "monk",
    "mayor",
    "soldier",
  ]);

  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);
  await store.dispatch("storyteller/toggleNominationMode");
  assert.equal(store.getters["storyteller/isNominatingDay"], true);
  assert.equal(store.state.storyteller.collapsed, true);

  // 2号 (index 1) nominates 8号 (index 7) -> stays in nomination mode and re-opens assistant
  const first = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 1,
    nomineeIndex: 7,
  });
  assert.equal(first.warnings.length, 0);
  assert.equal(first.triggeredVirgin, false);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);
  assert.equal(store.state.session.nomination, false);
  assert.equal(store.getters["storyteller/isNominatingDay"], true);
  assert.equal(store.state.storyteller.collapsed, false);

  // Mark 8号 for execution
  await store.dispatch("storyteller/toggleMarkNomineeForExecution", 7);
  assert.equal(store.state.session.markedPlayer, 7);
  assert.equal(store.getters["storyteller/dayNominationEntries"][0].isMarked, true);

  // Duplicate nominator & duplicate nominee are blocked without adding a record
  store.commit("storyteller/setCollapsed", true);
  const blocked = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 1,
    nomineeIndex: 7,
  });
  assert.equal(blocked.blocked, true);
  assert.match(blocked.reason, /今日已发起过提名/);
  assert.match(blocked.reason, /今日已被提名过/);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);
  assert.equal(store.state.storyteller.collapsed, true);

  // Dead nominator warning on an eligible nomination
  store.commit("players/update", {
    player: store.state.players.players[5],
    property: "isDead",
    value: true,
  });
  const second = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 5,
    nomineeIndex: 6,
  });
  assert.equal(second.blocked, false);
  assert.ok(second.warnings.includes("已死亡玩家发起提名"));
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 2);

  // Self-nomination
  const selfNom = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 2,
    nomineeIndex: 2,
  });
  assert.equal(selfNom.entry.isSelf, true);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 3);

  // Undo latest nomination
  await store.dispatch("storyteller/removeDayNomination", selfNom.entry.id);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 2);

  // Canceling nomination mode re-opens assistant; entering execution auto-exits nomination mode
  await store.dispatch("storyteller/toggleNominationMode", true);
  assert.equal(store.state.storyteller.collapsed, true);
  await store.dispatch("storyteller/toggleNominationMode", false);
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);

  await store.dispatch("storyteller/toggleNominationMode", true);
  await store.dispatch("storyteller/beginDayExecution");
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
});

test("2. Dragging onto an available Virgin auto-triggers Virgin resolution with preselected nominator", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "virgin",
    "chef",
    "poisoner",
    "imp",
  ]);

  await store.dispatch("storyteller/toggleNominationMode", true);
  assert.equal(store.state.storyteller.collapsed, true);
  const res = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 1,
  });

  assert.equal(res.triggeredVirgin, true);
  assert.equal(store.state.storyteller.manualStep?.kind, "virgin");
  assert.deepEqual(store.state.storyteller.selection.playerIndexes, [0]);
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);
});

test("3. Witch cursed nominator dies on drag nomination and revives when undone", async () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "witch",
    "fanggu",
    "sage",
  ]);
  const witchRole = store.state.roles.get("witch");
  const cursedName = witchRole.reminders[0];
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "reminders",
    value: [{ role: "witch", name: cursedName }],
  });

  const res = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 1,
  });

  assert.equal(res.witchKilled, true);
  assert.equal(store.state.players.players[0].isDead, true);

  // Removing latest nomination uses undo and revives the Witch-cursed nominator
  await store.dispatch("storyteller/removeDayNomination", res.entry.id);
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 0);
});
