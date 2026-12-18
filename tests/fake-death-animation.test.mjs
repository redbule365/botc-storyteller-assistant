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
import { isPlayerFakeDead } from "../plugins/storyteller-assistant/engine/rules";

Vue.use(Vuex);

const buildRolesMap = (editionId = "bmr") => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === editionId)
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
        name: "暗月初升",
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

test("1. Daytime execution triggers 2-stage fake-death entry and undo clears it cleanly", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "sailor",
    "chambermaid",
    "godfather",
    "zombuul",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  store.dispatch("storyteller/executeDayTarget", { targetIndex: 4 });

  const zombuul = store.state.players.players[4];
  const zombuulKey = getPlayerKey(zombuul, 4);
  assert.equal(zombuul.isDead, true);
  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), true);
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.mode,
    "enter",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.stage,
    "drop-solid",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.alignment,
    "evil",
  );

  // Undo immediately clears fake-death animation and restores alive state
  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.fakeDeathAnimations, {});
  assert.equal(store.state.players.players[4].isDead, false);
  assert.equal(
    isPlayerFakeDead(store.state.players.players[4], store.state.roles),
    false,
  );
});

test("2. Good-aligned Zombuul uses good alignment color and second execution snaps to true dead", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "sailor",
    "chambermaid",
    "godfather",
    "zombuul",
  ]);
  const zombuul = store.state.players.players[4];
  store.dispatch("storyteller/startGame");
  store.commit("players/update", {
    player: zombuul,
    property: "alignment",
    value: "good",
  });
  store.dispatch("storyteller/beginDay");

  // First execution -> enters fake death with good alignment
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 4 });
  const zombuulKey = getPlayerKey(zombuul, 4);
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.alignment,
    "good",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.stage,
    "drop-solid",
  );
  store.commit("storyteller/clearFakeDeathAnimations");

  // Second execution -> snaps from fake death to true death
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 4 });

  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), false);
  assert.equal(zombuul.isDead, true);
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.mode,
    "true-dead",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.stage,
    "snap-true",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.alignment,
    "good",
  );

  store.commit("storyteller/clearFakeDeathAnimations");
});

test("3. Night Demon kill coordinates blood claw-slash with direct fake-death entry and true-death snap", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "sailor",
    "chambermaid",
    "godfather",
    "zombuul",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });

  // First night kill: Zombuul kills self -> slash + wait-slash (then direct-fake)
  const firstZombuulStep = advanceToOtherNightStep(store, "zombuul");
  assert.equal(firstZombuulStep?.roleId, "zombuul");
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/completeNightStep", firstZombuulStep);

  const zombuul = store.state.players.players[4];
  const zombuulKey = getPlayerKey(zombuul, 4);
  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), true);
  assert.equal(
    store.state.storyteller.demonKillAnimations[zombuulKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.mode,
    "enter",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.stage,
    "wait-slash",
  );

  store.commit("storyteller/clearDemonKillAnimations");
  store.commit("storyteller/clearFakeDeathAnimations");

  // Next night (no one died in day): fake-dead Zombuul kills self again -> slash + wait-slash-true
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });
  const secondZombuulStep = advanceToOtherNightStep(store, "zombuul");
  assert.equal(secondZombuulStep?.roleId, "zombuul");
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/completeNightStep", secondZombuulStep);

  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), false);
  assert.equal(
    store.state.storyteller.demonKillAnimations[zombuulKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.mode,
    "true-dead",
  );
  assert.equal(
    store.state.storyteller.fakeDeathAnimations[zombuulKey]?.stage,
    "wait-slash-true",
  );

  store.commit("storyteller/clearDemonKillAnimations");
  store.commit("storyteller/clearFakeDeathAnimations");
});

test("4. Manually removing fake-death reminder does not trigger snap shake animation", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "sailor",
    "chambermaid",
    "godfather",
    "zombuul",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 4 });
  store.commit("storyteller/clearFakeDeathAnimations");

  const zombuul = store.state.players.players[4];
  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), true);

  // Storyteller manually removes the fake-death reminder token
  const remaining = (zombuul.reminders || []).filter(
    (reminder) => reminder.effect !== "zombuulFakeDead",
  );
  store.commit("players/update", {
    player: zombuul,
    property: "reminders",
    value: remaining,
  });

  assert.equal(isPlayerFakeDead(zombuul, store.state.roles), false);
  assert.deepEqual(store.state.storyteller.fakeDeathAnimations, {});
});
