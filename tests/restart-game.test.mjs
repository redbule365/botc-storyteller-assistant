import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import editionJSON from "@/editions.json";
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import { createPluginHost } from "@/pluginHost";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import storytellerRuntime from "../plugins/storyteller-assistant/store/runtime";
import {
  handleAfterRestartGame,
  handleBeforeRestartGame,
} from "../plugins/storyteller-assistant/store/helpers/restart";

Vue.use(Vuex);

const editionJSONbyId = new Map(editionJSON.map((ed) => [ed.id, ed]));

const getRolesByEdition = (edition = editionJSON[0]) =>
  new Map(
    rolesJSON
      .filter((r) => r.edition === edition.id || edition.roles.includes(r.id))
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );

const createTestStore = (initialEditionId = "tb") => {
  const pluginHost = createPluginHost();
  pluginHost.register({
    id: "storyteller-assistant",
    storeNamespace: "storyteller",
    storeModule: {
      ...storytellerModule,
      state: storytellerModule.state(),
    },
    installStore(store) {
      storytellerRuntime(store);
    },
    hooks: {
      onBeforeRestartGame: handleBeforeRestartGame,
      onAfterRestartGame: handleAfterRestartGame,
    },
  });

  const initialEdition = editionJSONbyId.get(initialEditionId);
  const store = new Vuex.Store({
    modules: {
      players: {
        ...playersModule,
        state: playersModule.state(),
      },
      session: {
        ...sessionModule,
        state: sessionModule.state(),
      },
    },
    state: {
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      edition: initialEdition,
      roles: getRolesByEdition(initialEdition),
      fabled: new Map(),
    },
    mutations: {
      toggleNight(state, value) {
        state.grimoire.isNight =
          typeof value === "boolean" ? value : !state.grimoire.isNight;
      },
      toggleGrimoire() {},
    },
    actions: {
      restartGame({ state, commit }) {
        pluginHost.notify("onBeforeRestartGame", { state, commit });
        commit("players/resetGameState");
        commit("session/resetGameState");
        pluginHost.notify("onAfterRestartGame", { state, commit });
        commit("toggleNight", false);
      },
    },
  });

  pluginHost.installStore(store);

  return store;
};

test("restartGame restores pre-game character, disguise, reminder, bluff, and setup configs", async () => {
  const store = createTestStore("tb");
  const roles = store.state.roles;

  store.commit("players/set", [
    { name: "Alice", role: roles.get("washerwoman") },
    { name: "Bob", role: roles.get("fortuneteller") },
    { name: "Carol", role: roles.get("drunk") },
    { name: "Dave", role: roles.get("scarletwoman") },
    { name: "Eve", role: roles.get("imp") },
  ]);

  // Pre-game configurations:
  // 1. Drunk disguise
  await store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 2,
    disguiseRoleId: "chef",
  });
  // 2. Fortune Teller Red Herring reminder
  store.commit("players/setManagedReminder", {
    playerIndex: 0,
    reminder: {
      role: "fortuneteller",
      name: "红鲱鱼",
      storytellerKey: "red-herring",
    },
  });
  // 3. TB intro config
  store.commit("storyteller/setTbIntroConfig", {
    playerKey: store.state.players.players[0].storytellerId,
    config: {
      playerIndexes: [1, 2],
      characterId: "fortuneteller",
      zeroOutsiders: false,
    },
  });
  // 4. Demon bluffs
  store.commit("players/setBluff", { index: 0, role: roles.get("empath") });
  store.commit("players/setBluff", { index: 1, role: roles.get("monk") });
  store.commit("players/setBluff", { index: 2, role: roles.get("slayer") });

  // Start game
  await store.dispatch("storyteller/startGame");
  assert.equal(store.state.storyteller.phase, "firstNight");
  assert.equal(store.state.grimoire.isNight, true);

  // Mutate in-game state: rename a player, kill a player, star-pass Imp -> Scarlet Woman, add in-game reminder, vote state
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "name",
    value: "Alice-Renamed",
  });
  store.commit("players/update", {
    player: store.state.players.players[4],
    property: "isDead",
    value: true,
  });
  store.commit("players/changeRole", {
    player: store.state.players.players[3],
    role: roles.get("imp"),
  });
  store.commit("players/setManagedReminder", {
    playerIndex: 1,
    reminder: {
      role: "poisoner",
      name: "中毒",
      storytellerKey: "poisoner-poison",
    },
  });
  store.commit("session/setMarkedPlayer", 1);

  // Restart game from menu
  await store.dispatch("restartGame");

  // Returned to setup phase, night off, undoStack cleared
  assert.equal(store.state.storyteller.phase, "setup");
  assert.equal(store.state.storyteller.roleEditLocked, false);
  assert.equal(store.state.grimoire.isNight, false);
  assert.equal(store.state.storyteller.undoStack.length, 0);
  assert.equal(store.state.storyteller.preStartSnapshot, null);
  assert.equal(store.state.session.markedPlayer, -1);

  // Original roles & alignments restored (Scarlet Woman is back to scarletwoman, Eve alive), while player names are preserved
  const players = store.state.players.players;
  assert.equal(players[0].name, "Alice-Renamed");
  assert.equal(players[0].role.id, "washerwoman");
  assert.equal(players[1].role.id, "fortuneteller");
  assert.equal(players[2].role.id, "drunk");
  assert.equal(players[3].role.id, "scarletwoman");
  assert.equal(players[4].role.id, "imp");
  assert.equal(players[4].isDead, false);

  // Pre-game configs preserved
  assert.equal(players[2].gainedRole.id, "chef");
  assert.deepEqual(
    players[0].reminders.map((r) => r.storytellerKey),
    ["red-herring"],
  );
  assert.deepEqual(players[1].reminders, []);
  assert.deepEqual(
    store.state.storyteller.setup.tbIntroConfigs[players[0].storytellerId],
    {
      playerIndexes: [1, 2],
      characterId: "fortuneteller",
      zeroOutsiders: false,
    },
  );
  assert.deepEqual(
    store.state.players.bluffs.map((b) => b.id),
    ["empath", "monk", "slayer"],
  );
});

test("restartGame while still in setup phase preserves pre-game configs and clears shrouds", async () => {
  const store = createTestStore("tb");
  const roles = store.state.roles;

  store.commit("players/set", [
    { name: "Alice", role: roles.get("drunk") },
    { name: "Bob", role: roles.get("imp") },
  ]);
  await store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "investigator",
  });
  store.commit("players/setBluff", { index: 0, role: roles.get("monk") });
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isDead",
    value: true,
  });
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isVoteless",
    value: true,
  });

  await store.dispatch("restartGame");

  assert.equal(store.state.storyteller.phase, "setup");
  assert.equal(store.state.players.players[0].gainedRole.id, "investigator");
  assert.equal(store.state.players.bluffs[0].id, "monk");
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.state.players.players[0].isVoteless, false);
});

test("restartGame clears shrouds placed before starting the game", async () => {
  const store = createTestStore("tb");
  const roles = store.state.roles;

  store.commit("players/set", [
    { name: "Alice", role: roles.get("washerwoman") },
    { name: "Bob", role: roles.get("imp") },
  ]);
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isDead",
    value: true,
  });

  await store.dispatch("storyteller/startGame");
  await store.dispatch("restartGame");

  assert.equal(store.state.storyteller.phase, "setup");
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.state.players.players[1].isDead, false);
});
