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

const buildRolesMap = (editionId = "all") => {
  const map = new Map();
  rolesJSON
    .filter((role) => editionId === "all" || role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (editionId = "bmr", roleIds = []) => {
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
        name: editionId === "bmr" ? "暗月初升" : "自定义剧本",
      },
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      roles,
    },
    mutations: {
      toggleNight(state, val) {
        state.grimoire.isNight =
          typeof val === "boolean" ? val : !state.grimoire.isNight;
      },
      toggleGrimoire(state, val) {
        state.grimoire.isPublic =
          typeof val === "boolean" ? val : !state.grimoire.isPublic;
      },
    },
  });

  roleIds.forEach((roleId, idx) => {
    store.commit("players/add", `玩家${idx + 1}`);
    const player = store.state.players.players[idx];
    store.commit("players/update", {
      player,
      property: "role",
      value: roles.get(roleId) || {},
    });
  });

  return store;
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

const advanceToOtherNightStep = (store, roleId) => {
  let guard = 0;
  while (guard < 25) {
    const step = store.getters["storyteller/currentStep"];
    if (!step || step.roleId === roleId) return step;
    store.dispatch("storyteller/skipNightStep", step);
    guard += 1;
  }
  return store.getters["storyteller/currentStep"];
};

test("1. Professor reviving a Townsfolk triggers revival animation, auto-clears, and clears on undo", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore("bmr", [
    "professor",
    "grandmother",
    "goon",
    "assassin",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 1 });
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [1] });

  const profStep = advanceToOtherNightStep(store, "professor");
  assert.equal(profStep?.roleId, "professor");

  store.commit("storyteller/confirmSelectionAbility", profStep.id);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/completeNightStep", profStep);

  const target = store.state.players.players[1];
  const targetKey = getPlayerKey(target, 1);
  assert.equal(target.isDead, false);
  assert.ok(store.state.storyteller.revivalAnimations[targetKey]?.seq > 0);

  // Undo immediately clears the revival animation and restores dead state
  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
  assert.equal(store.state.players.players[1].isDead, true);

  // Re-run and verify auto-cleanup timer clears animation after duration
  store.dispatch("storyteller/completeNightStep", profStep);
  assert.ok(store.state.storyteller.revivalAnimations[targetKey]?.seq > 0);

  t.mock.timers.tick(1200);
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
});

test("2. Professor targeting a non-Townsfolk fails without triggering revival animation", () => {
  const store = createTestStore("bmr", [
    "professor",
    "grandmother",
    "goon",
    "assassin",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  // Execute Outsider (goon at index 2)
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 2 });
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [2] });

  const profStep = advanceToOtherNightStep(store, "professor");
  assert.equal(profStep?.roleId, "professor");

  store.commit("storyteller/confirmSelectionAbility", profStep.id);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/completeNightStep", profStep);

  assert.equal(store.state.players.players[2].isDead, true);
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
});

test("3. Shabaloth regurgitate revival triggers revival animation alongside demon kill animation", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "chambermaid",
    "gossip",
    "godfather",
    "shabaloth",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });

  // Night 2: Shabaloth kills players 0 and 1
  const shabStep1 = advanceToOtherNightStep(store, "shabaloth");
  assert.equal(shabStep1?.roleId, "shabaloth");
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/completeNightStep", shabStep1);
  store.commit("storyteller/clearDemonKillAnimations");

  // Night 3: Shabaloth regurgitates player 0 and kills players 2 and 3
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });
  const shabStep2 = advanceToOtherNightStep(store, "shabaloth");
  assert.equal(shabStep2?.roleId, "shabaloth");

  store.commit("storyteller/setSelectionBmrSecondaryIndex", {
    stepId: shabStep2.id,
    playerIndex: 0,
  });
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/completeNightStep", shabStep2);

  const revivedPlayer = store.state.players.players[0];
  const killedPlayer = store.state.players.players[2];
  const revivedKey = getPlayerKey(revivedPlayer, 0);
  const killedKey = getPlayerKey(killedPlayer, 2);

  assert.equal(revivedPlayer.isDead, false);
  assert.equal(killedPlayer.isDead, true);
  assert.ok(store.state.storyteller.revivalAnimations[revivedKey]?.seq > 0);
  assert.equal(
    store.state.storyteller.demonKillAnimations[killedKey]?.stage,
    "slash",
  );

  // Undo clears both animations
  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
  assert.equal(store.state.players.players[0].isDead, true);
});

test("4. Al-Hadikhia triggers revival animation for dead players choosing live, and not when all live kills all", () => {
  const store = createTestStore("all", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "alhadikhia",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  // Execute player 0 so they start night 2 dead
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 0 });
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [0] });

  const alhStep = advanceToOtherNightStep(store, "alhadikhia");
  assert.equal(alhStep?.roleId, "alhadikhia");

  // Choose 0 (dead -> live), 1 (alive -> die), 2 (alive -> live)
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/selectPlayer", 2);
  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 0,
    choice: "live",
  });
  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 1,
    choice: "die",
  });
  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 2,
    choice: "live",
  });
  store.dispatch("storyteller/completeNightStep", alhStep);

  const p0Key = getPlayerKey(store.state.players.players[0], 0);
  const p1Key = getPlayerKey(store.state.players.players[1], 1);
  const p2Key = getPlayerKey(store.state.players.players[2], 2);

  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.state.players.players[1].isDead, true);
  assert.ok(store.state.storyteller.revivalAnimations[p0Key]?.seq > 0);
  assert.equal(store.state.storyteller.revivalAnimations[p2Key], undefined);
  assert.equal(
    store.state.storyteller.demonKillAnimations[p1Key]?.stage,
    "slash",
  );

  // Undo and test all-live-kills-all -> no revival animation
  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
  assert.equal(store.state.players.players[0].isDead, true);

  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 0,
    choice: "live",
  });
  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 1,
    choice: "live",
  });
  store.commit("storyteller/setSelectionAlhadikhiaChoice", {
    stepId: alhStep.id,
    slotIndex: 2,
    choice: "live",
  });
  store.dispatch("storyteller/completeNightStep", alhStep);

  assert.equal(store.state.players.players[0].isDead, true);
  assert.equal(store.state.players.players[1].isDead, true);
  assert.equal(store.state.players.players[2].isDead, true);
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});

  store.commit("storyteller/clearDemonKillAnimations");
});

test("5. Manual revival toggle does not trigger revival animation", () => {
  const store = createTestStore("bmr", [
    "professor",
    "grandmother",
    "goon",
    "assassin",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 1 });
  assert.equal(store.state.players.players[1].isDead, true);

  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "isDead",
    value: false,
  });
  assert.equal(store.state.players.players[1].isDead, false);
  assert.deepEqual(store.state.storyteller.revivalAnimations, {});
});
