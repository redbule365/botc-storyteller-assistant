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
import defaultCardsJSON from "../plugins/storyteller-assistant/cue/cards.json";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { resolveCannibalDerivedRole } from "../plugins/storyteller-assistant/engine/roles/cannibal";
import { applyCannibalExecutionEffect } from "../plugins/storyteller-assistant/store/helpers/reminders";

Vue.use(Vuex);

const buildRolesMap = (editionId = "snv") => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (roleIds = []) => {
  const roles = buildRolesMap("snv");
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
      edition: { id: "snv", name: "梦殒春宵" },
      grimoire: { isNight: false, isPublic: false },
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

const advanceToStep = (store, roleId) => {
  let guard = 0;
  while (guard < 25) {
    const step = store.getters["storyteller/currentStep"];
    if (!step || step.roleId === roleId) return step;
    store.dispatch("storyteller/skipNightStep", step);
    guard += 1;
  }
  return store.getters["storyteller/currentStep"];
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

test("1. Sober healthy Snake Charmer selecting Demon immediately swaps roles, triggers animations, stays on step, and renders both cue cards", () => {
  const store = createTestStore([
    "snakecharmer",
    "clockmaker",
    "dreamer",
    "witch",
    "fanggu",
  ]);
  store.dispatch("storyteller/startGame");
  const step = advanceToStep(store, "snakecharmer");
  assert.equal(step?.roleId, "snakecharmer");
  assert.equal(step?.abilityActive, true);

  // Before selecting Demon, cue cards are hidden
  const beforeCards = buildStepPresetCards({
    step,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(beforeCards.length, 0);

  // Selecting non-demon does not trigger swap or cards
  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "fanggu");
  assert.equal(store.state.storyteller.roleChangeAnimationKeys.length, 0);
  const nonDemonCards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(nonDemonCards.length, 0);

  // Selecting Demon immediately swaps without clicking Next/Complete
  store.dispatch("storyteller/selectPlayer", 4);

  const actor = store.state.players.players[0];
  const target = store.state.players.players[4];
  assert.equal(actor.role.id, "fanggu");
  assert.equal(actor.alignment, "evil");
  assert.equal(target.role.id, "snakecharmer");
  assert.equal(target.alignment, "good");
  assert.equal(
    target.reminders.some((r) => r.storytellerKey === "snakecharmer-poisoned"),
    true,
  );

  // Role-change animation keys include both swapped players
  const actorKey = getPlayerKey(actor, 0);
  const targetKey = getPlayerKey(target, 4);
  assert.equal(
    store.state.storyteller.roleChangeAnimationKeys.includes(actorKey),
    true,
  );
  assert.equal(
    store.state.storyteller.roleChangeAnimationKeys.includes(targetKey),
    true,
  );

  // Stays on current step (Screen 1) for new-Demon cue card display and locks further selection
  const currentStep = store.getters["storyteller/currentStep"];
  const progressScreen1 = { ...store.getters["storyteller/progress"] };
  assert.equal(currentStep?.id, step.id);
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), false);

  // Screen 1 cue cards show ONLY new-Demon notification card
  const screen1Cards = buildStepPresetCards({
    step: currentStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen1Cards.length, 1);
  assert.equal(screen1Cards[0].roles[0]?.id, "fanggu");
  assert.match(screen1Cards[0].content, /邪恶/);
  assert.match(screen1Cards[0].content, /方古/);

  // First Complete transitions to Screen 2 (wake original Demon) without +1 progress
  store.dispatch("storyteller/completeNightStep", currentStep);
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "snakecharmer",
  );
  assert.deepEqual(
    store.getters["storyteller/progress"],
    progressScreen1,
    "Top-left progress must not +1 on Snake Charmer screen 2",
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [4]);

  // Screen 2 cue cards show ONLY old-Demon -> poisoned Snake Charmer card
  const screen2Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2Cards.length, 1);
  assert.equal(screen2Cards[0].roles[0]?.id, "snakecharmer");
  assert.match(screen2Cards[0].content, /善良/);
  assert.match(screen2Cards[0].content, /舞蛇人/);
  assert.equal(/中毒/.test(screen2Cards[0].content), false);

  // Undo on Screen 2 returns to Screen 1 while keeping swapped roles
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify,
    null,
  );
  assert.ok(store.getters["storyteller/currentSelection"].snakeCharmerResolved);

  // Re-enter Screen 2 and click Complete to advance without swapping back or waking the new Snake Charmer
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "snakecharmer",
  );
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[4].role.id, "snakecharmer");
  const nextStep = store.getters["storyteller/currentStep"];
  assert.notEqual(nextStep?.roleId, "snakecharmer");
});

test("2. Undo after immediate Snake Charmer hit restores roles, alignments, reminders, and selection", () => {
  const store = createTestStore([
    "snakecharmer",
    "clockmaker",
    "dreamer",
    "witch",
    "fanggu",
  ]);
  store.dispatch("storyteller/startGame");
  const step = advanceToStep(store, "snakecharmer");

  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[4].role.id, "snakecharmer");

  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "fanggu");
  assert.equal(store.state.players.players[4].reminders.length, 0);
  assert.equal(
    store.getters["storyteller/currentSelection"].snakeCharmerResolved,
    null,
  );
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), true);
});

test("3. Poisoned Snake Charmer selecting Demon does not swap, animate, or show swap cards", () => {
  const store = createTestStore([
    "snakecharmer",
    "clockmaker",
    "dreamer",
    "witch",
    "nodashii",
  ]);
  store.dispatch("storyteller/startGame");
  const step = advanceToStep(store, "snakecharmer");
  assert.equal(step?.abilityActive, false);

  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "nodashii");
  assert.equal(store.state.storyteller.roleChangeAnimationKeys.length, 0);
  assert.equal(
    store.getters["storyteller/currentSelection"].snakeCharmerResolved,
    null,
  );

  const cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(cards.length, 0);
});

test("4. Philosopher with Snake Charmer ability immediately swaps with Demon and renders Philosopher card for old Demon", () => {
  const store = createTestStore([
    "philosopher",
    "clockmaker",
    "dreamer",
    "witch",
    "vortox",
  ]);
  store.commit("players/setGainedRole", {
    playerIndex: 0,
    role: store.state.roles.get("snakecharmer"),
  });
  store.dispatch("storyteller/startGame");
  const step = advanceToStep(store, "snakecharmer");
  assert.equal(step?.sourceRoleId, "philosopher");
  assert.equal(step?.abilityActive, true);

  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.players.players[0].role.id, "vortox");
  assert.equal(store.state.players.players[0].alignment, "evil");
  assert.equal(store.state.players.players[4].role.id, "philosopher");
  assert.equal(store.state.players.players[4].alignment, "good");
  assert.equal(
    store.state.players.players[4].reminders.some(
      (r) => r.storytellerKey === "snakecharmer-poisoned",
    ),
    true,
  );
  // Stays on current step instead of vanishing when philosopher loses gainedRole
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  const progressScreen1 = { ...store.getters["storyteller/progress"] };

  const screen1Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen1Cards.length, 1);
  assert.equal(screen1Cards[0].roles[0]?.id, "vortox");

  // Confirm Screen 1 -> Screen 2 (wake old Demon as poisoned Philosopher) without +1 progress
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.deepEqual(store.getters["storyteller/progress"], progressScreen1);
  const screen2Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2Cards.length, 1);
  assert.equal(screen2Cards[0].roles[0]?.id, "philosopher");
  assert.match(screen2Cards[0].content, /哲学家/);
});

test("5. Philosopher gaining Cannibal derives Snake Charmer, updates on executions, and restores Cannibal on Demon swap", () => {
  const store = createTestStore([
    "philosopher",
    "clockmaker",
    "snakecharmer",
    "witch",
    "vortox",
  ]);
  // Inject Cannibal and Empath into the custom roles map
  ["cannibal", "empath"].forEach((id) => {
    const raw = rolesJSON.find((r) => r.id === id);
    if (raw) store.state.roles.set(id, localizeRole(raw));
  });
  // Seat 1 is Cannibal; Seat 2 is dead Snake Charmer executed by Cannibal
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "role",
    value: store.state.roles.get("cannibal"),
  });
  store.commit("players/update", {
    player: store.state.players.players[2],
    property: "isDead",
    value: true,
  });
  applyCannibalExecutionEffect(store.commit, {
    players: store.state.players.players,
    targetIndex: 2,
    target: store.state.players.players[2],
    roles: store.state.roles,
  });
  assert.equal(store.state.players.players[1].gainedRole?.id, "snakecharmer");

  // Philosopher gains Cannibal -> original Cannibal becomes drunk, Philosopher derives Snake Charmer
  store.commit("players/setGainedRole", {
    playerIndex: 0,
    role: store.state.roles.get("cannibal"),
  });
  store.dispatch("storyteller/syncPhilosopherDrunk");

  const phil = store.state.players.players[0];
  const realCannibal = store.state.players.players[1];
  assert.equal(
    realCannibal.reminders.some((r) => r.role === "philosopher" && r.effect === "drunk"),
    true,
  );
  assert.equal(
    resolveCannibalDerivedRole({
      player: phil,
      players: store.state.players.players,
      roles: store.state.roles,
    })?.id,
    "snakecharmer",
  );
  // Drunk real Cannibal has no active derived role
  assert.equal(
    resolveCannibalDerivedRole({
      player: realCannibal,
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    null,
  );

  // Night step resolves chained Philosopher -> Cannibal -> Snake Charmer
  store.dispatch("storyteller/startGame");
  const scStep = advanceToStep(store, "snakecharmer");
  assert.equal(scStep?.roleId, "snakecharmer");
  assert.equal(scStep?.sourceRoleId, "philosopher");
  assert.equal(scStep?.sourcePlayerIndex, 0);
  assert.equal(scStep?.abilityActive, true);

  // Executing an evil player poisons Philosopher without overwriting gainedRole=cannibal
  applyCannibalExecutionEffect(store.commit, {
    players: store.state.players.players,
    targetIndex: 3,
    target: store.state.players.players[3],
    roles: store.state.roles,
  });
  assert.equal(phil.gainedRole?.id, "cannibal");
  assert.equal(
    phil.reminders.some((r) => r.role === "cannibal" && r.effect === "poisoned"),
    true,
  );
  assert.equal(
    resolveCannibalDerivedRole({
      player: phil,
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    null,
  );

  // Executing dead Snake Charmer again restores derived Snake Charmer cleanly
  applyCannibalExecutionEffect(store.commit, {
    players: store.state.players.players,
    targetIndex: 2,
    target: store.state.players.players[2],
    roles: store.state.roles,
  });
  assert.equal(
    phil.reminders.some((r) => r.role === "cannibal" && r.effect === "poisoned"),
    false,
  );
  assert.equal(
    resolveCannibalDerivedRole({
      player: phil,
      players: store.state.players.players,
      roles: store.state.roles,
    })?.id,
    "snakecharmer",
  );

  // Philosopher uses derived Snake Charmer on Demon -> swaps & real Cannibal sobers up
  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.players.players[0].role.id, "vortox");
  assert.equal(store.state.players.players[4].role.id, "philosopher");
  assert.equal(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "philosopher" && r.effect === "drunk",
    ),
    false,
  );
  assert.equal(
    resolveCannibalDerivedRole({
      player: store.state.players.players[1],
      players: store.state.players.players,
      roles: store.state.roles,
    })?.id,
    "snakecharmer",
  );
});
