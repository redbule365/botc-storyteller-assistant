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

test("1. Sober healthy Snake Charmer uses 3-screen flow: select -> Confirm (swap + notify new Demon A) -> Confirm (wake old Demon B) -> Confirm (advance)", () => {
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

  // Screen 1: Selecting Demon does NOT swap, animate, lock selection, or show cue cards before Confirm
  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "fanggu");
  assert.equal(store.state.storyteller.roleChangeAnimationKeys.length, 0);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify,
    null,
  );
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true);
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [0]);

  const currentStep = store.getters["storyteller/currentStep"];
  const progressScreen1 = { ...store.getters["storyteller/progress"] };
  assert.equal(currentStep?.id, step.id);
  const screen1Cards = buildStepPresetCards({
    step: currentStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen1Cards.length, 0);

  // Confirm Screen 1 -> swaps roles, triggers animations, enters Screen 2 (notify new Demon A) without +1 progress
  store.dispatch("storyteller/completeNightStep", currentStep);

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

  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "snakecharmer",
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "newDemon",
  );
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), false);
  assert.deepEqual(
    store.getters["storyteller/progress"],
    progressScreen1,
    "Top-left progress must not +1 on Snake Charmer screen 2",
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [0]);
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], []);

  // Screen 2 cue cards show ONLY new-Demon notification card for A
  const screen2Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2Cards.length, 1);
  assert.equal(screen2Cards[0].roles[0]?.id, "fanggu");
  assert.match(screen2Cards[0].content, /邪恶/);
  assert.match(screen2Cards[0].content, /方古/);

  // Confirm Screen 2 -> enters Screen 3 (wake original Demon B) without +1 progress
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "snakecharmer",
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "oldDemon",
  );
  assert.deepEqual(
    store.getters["storyteller/progress"],
    progressScreen1,
    "Top-left progress must not +1 on Snake Charmer screen 3",
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [4]);
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], []);

  // Screen 3 cue cards show ONLY old-Demon -> poisoned Snake Charmer card for B
  const screen3Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen3Cards.length, 1);
  assert.equal(screen3Cards[0].roles[0]?.id, "snakecharmer");
  assert.match(screen3Cards[0].content, /善良/);
  assert.match(screen3Cards[0].content, /舞蛇人/);
  assert.equal(/中毒/.test(screen3Cards[0].content), false);

  // Undo on Screen 3 returns to Screen 2 while keeping swapped roles
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "newDemon",
  );
  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[4].role.id, "snakecharmer");

  // Re-confirm Screen 2 -> Screen 3, then Confirm Screen 3 -> advances without swapping back or waking new Snake Charmer
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "oldDemon",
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

test("2. Undo after confirmed Snake Charmer hit restores roles, alignments, reminders, and selection", () => {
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
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "fanggu");

  store.dispatch("storyteller/completeNightStep", step);
  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[4].role.id, "snakecharmer");

  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "fanggu");
  assert.equal(store.state.players.players[4].reminders.length, 0);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify,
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
    store.getters["storyteller/currentSelection"].followUpNotify,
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

  // Confirm advances normally without swapping or entering Screen 2
  store.dispatch("storyteller/completeNightStep", step);
  assert.equal(store.state.players.players[0].role.id, "snakecharmer");
  assert.equal(store.state.players.players[4].role.id, "nodashii");
  assert.notEqual(store.getters["storyteller/currentStep"]?.id, step.id);
});

test("4. Philosopher with Snake Charmer ability swaps with Demon on Confirm and renders Philosopher card for old Demon", () => {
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
  // Not swapped yet before Confirm, no cue card yet
  assert.equal(store.state.players.players[0].role.id, "philosopher");
  assert.equal(store.state.players.players[4].role.id, "vortox");
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  const progressScreen1 = { ...store.getters["storyteller/progress"] };

  const screen1Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen1Cards.length, 0);

  // Confirm Screen 1 -> swaps roles and enters Screen 2 (notify new Demon A) without +1 progress
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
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
  assert.equal(
    store.getters["storyteller/progress"].current,
    progressScreen1.current,
  );
  const screen2Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2Cards.length, 1);
  assert.equal(screen2Cards[0].roles[0]?.id, "vortox");

  // Confirm Screen 2 -> enters Screen 3 (wake old Demon B as poisoned Philosopher) without +1 progress
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(store.getters["storyteller/currentStep"]?.id, step.id);
  assert.equal(
    store.getters["storyteller/progress"].current,
    progressScreen1.current,
  );
  const screen3Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen3Cards.length, 1);
  assert.equal(screen3Cards[0].roles[0]?.id, "philosopher");
  assert.match(screen3Cards[0].content, /哲学家/);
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

  // Philosopher uses derived Snake Charmer on Demon -> swaps on Confirm & real Cannibal sobers up
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/completeNightStep", scStep);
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

test("6. Philosopher choosing in-play Snake Charmer makes Snake Charmer drunk without losing Philosopher's Snake Charmer step", () => {
  const seatOrders = [
    ["snakecharmer", "philosopher", "dreamer", "witch", "fanggu"],
    ["philosopher", "snakecharmer", "dreamer", "witch", "fanggu"],
  ];

  seatOrders.forEach((seatRoles) => {
    const store = createTestStore(seatRoles);
    const scSeat = seatRoles.indexOf("snakecharmer");
    const philSeat = seatRoles.indexOf("philosopher");

    store.dispatch("storyteller/startGame");
    const philStep = advanceToStep(store, "philosopher");
    assert.equal(philStep?.roleId, "philosopher");

    // Philosopher chooses in-play Snake Charmer
    store.commit("storyteller/setSelectionCharacter", {
      stepId: philStep.id,
      characterId: "snakecharmer",
    });
    store.dispatch("storyteller/completeNightStep", philStep);

    // Real Snake Charmer is now drunk
    assert.equal(
      store.state.players.players[scSeat].reminders.some(
        (r) => r.role === "philosopher" && r.effect === "drunk",
      ),
      true,
    );

    // Advance to Snake Charmer order: drunk real Snake Charmer wakes first
    const drunkScStep = advanceToStep(store, "snakecharmer");
    assert.equal(drunkScStep?.roleId, "snakecharmer");
    assert.equal(drunkScStep?.sourceRoleId, "snakecharmer");
    assert.equal(drunkScStep?.sourcePlayerIndex, scSeat);
    assert.equal(drunkScStep?.abilityActive, false);

    // Completing drunk Snake Charmer must NOT drop Philosopher's Snake Charmer step
    store.dispatch("storyteller/selectPlayer", 4);
    store.dispatch("storyteller/completeNightStep", drunkScStep);

    const philScStep = store.getters["storyteller/currentStep"];
    assert.equal(philScStep?.roleId, "snakecharmer");
    assert.equal(philScStep?.sourceRoleId, "philosopher");
    assert.equal(philScStep?.sourcePlayerIndex, philSeat);
    assert.equal(philScStep?.abilityActive, true);

    // Philosopher misses Demon on Night 1 -> verify Night 2 still keeps both steps
    store.dispatch("storyteller/selectPlayer", 2);
    store.dispatch("storyteller/completeNightStep", philScStep);
    assert.notEqual(
      store.getters["storyteller/currentStep"]?.roleId,
      "snakecharmer",
    );

    // Advance to Night 2
    store.dispatch("storyteller/beginDay");
    store.dispatch("storyteller/beginNight", []);

    const night2DrunkSc = advanceToStep(store, "snakecharmer");
    assert.equal(night2DrunkSc?.sourceRoleId, "snakecharmer");
    assert.equal(night2DrunkSc?.abilityActive, false);
    store.dispatch("storyteller/selectPlayer", 4);
    store.dispatch("storyteller/completeNightStep", night2DrunkSc);

    const night2PhilSc = store.getters["storyteller/currentStep"];
    assert.equal(night2PhilSc?.roleId, "snakecharmer");
    assert.equal(night2PhilSc?.sourceRoleId, "philosopher");
    assert.equal(night2PhilSc?.sourcePlayerIndex, philSeat);
    assert.equal(night2PhilSc?.abilityActive, true);

    // Philosopher hits Demon on Night 2 -> swaps roles on Confirm, passes Screen 2 & Screen 3, doesn't wake Snake Charmer again
    store.dispatch("storyteller/selectPlayer", 4);
    assert.equal(store.state.players.players[philSeat].role.id, "philosopher");
    assert.equal(store.state.players.players[4].role.id, "fanggu");
    store.dispatch(
      "storyteller/completeNightStep",
      store.getters["storyteller/currentStep"],
    );
    assert.equal(store.state.players.players[philSeat].role.id, "fanggu");
    assert.equal(store.state.players.players[4].role.id, "philosopher");
    store.dispatch(
      "storyteller/completeNightStep",
      store.getters["storyteller/currentStep"],
    );
    store.dispatch(
      "storyteller/completeNightStep",
      store.getters["storyteller/currentStep"],
    );
    assert.notEqual(
      store.getters["storyteller/currentStep"]?.roleId,
      "snakecharmer",
    );
  });
});

test("7. Cannibal gaining Snake Charmer hits Demon: second follow-up screen shows Cannibal copy and Cannibal logo", () => {
  const store = createTestStore([
    "clockmaker",
    "snakecharmer",
    "dreamer",
    "witch",
    "vortox",
  ]);
  const cannibalRaw = rolesJSON.find((r) => r.id === "cannibal");
  if (cannibalRaw) store.state.roles.set("cannibal", localizeRole(cannibalRaw));

  // Seat 0 is Cannibal; Seat 1 is dead Snake Charmer executed by Cannibal
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "role",
    value: store.state.roles.get("cannibal"),
  });
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "isDead",
    value: true,
  });
  applyCannibalExecutionEffect(store.commit, {
    players: store.state.players.players,
    targetIndex: 1,
    target: store.state.players.players[1],
    roles: store.state.roles,
  });
  assert.equal(store.state.players.players[0].gainedRole?.id, "snakecharmer");

  store.dispatch("storyteller/startGame");
  const scStep = advanceToStep(store, "snakecharmer");
  assert.equal(scStep?.roleId, "snakecharmer");
  assert.equal(scStep?.sourceRoleId, "cannibal");
  assert.equal(scStep?.sourcePlayerIndex, 0);
  assert.equal(scStep?.abilityActive, true);

  // Cannibal selects Demon (seat 4, Vortox) and confirms -> Screen 2 (newDemon)
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/completeNightStep", scStep);

  assert.equal(store.state.players.players[0].role.id, "vortox");
  assert.equal(store.state.players.players[4].role.id, "cannibal");
  assert.equal(store.state.players.players[4].alignment, "good");
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "snakecharmer",
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "newDemon",
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify
      ?.newCharmerRoleId,
    "cannibal",
  );

  const screen2Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2Cards.length, 1);
  assert.equal(screen2Cards[0].roles[0]?.id, "vortox");
  assert.match(screen2Cards[0].storytellerNote, /原食人族/);

  // Confirm Screen 2 -> Screen 3 (oldDemon)
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.stage,
    "oldDemon",
  );

  const screen3Cards = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen3Cards.length, 1);
  assert.equal(screen3Cards[0].title, "中毒的食人族");
  assert.equal(screen3Cards[0].roles[0]?.id, "cannibal");
  assert.match(screen3Cards[0].content, /善良/);
  assert.match(screen3Cards[0].content, /食人族/);
  assert.equal(/舞蛇人/.test(screen3Cards[0].content), false);
});

test("8. Fang Gu jump is once per game across all Fang Gus (Drunk conversion + Snake Charmer swap + Sweetheart kill)", () => {
  const store = createTestStore([
    "snakecharmer", // 0: C
    "dreamer", // 1: B (the Drunk wearing Dreamer token)
    "sweetheart", // 2: Sweetheart
    "witch", // 3: Minion
    "fanggu", // 4: A (original Fang Gu)
  ]);
  const drunkRaw = rolesJSON.find((r) => r.id === "drunk");
  if (drunkRaw) store.state.roles.set("drunk", localizeRole(drunkRaw));
  const drunkRole = store.state.roles.get("drunk");

  // Mark seat 1 (B) as the Drunk (disguised as Dreamer)
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "reminders",
    value: [
      {
        role: "drunk",
        imageAlt: "drunk",
        name: drunkRole.reminders[0],
        lifecycle: "identity",
        effect: "drunk",
      },
    ],
  });

  store.dispatch("storyteller/startGame");
  // Night 1 -> Day 1 -> Night 2
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  // Night 2: Snake Charmer C picks Dreamer/Drunk B (not Demon)
  const scNight2 = advanceToStep(store, "snakecharmer");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/completeNightStep", scNight2);

  // Night 2: Fang Gu A picks Drunk B -> converts B into evil Fang Gu, A dies
  const fgNight2 = advanceToStep(store, "fanggu");
  assert.equal(fgNight2?.roleId, "fanggu");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/completeNightStep", fgNight2);

  assert.equal(store.state.players.players[4].isDead, true);
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(store.state.players.players[1].role.id, "fanggu");
  assert.equal(store.state.players.players[1].alignment, "evil");
  assert.equal(
    store.state.players.players[1].reminders.some((r) => r.role === "drunk"),
    false,
  );
  assert.equal(store.state.storyteller.fangguJumpUsed, true);
  assert.equal(
    store.state.players.players[1].reminders.some(
      (r) => r.storytellerKey === "fanggu-jump-used",
    ),
    true,
  );

  // Day 2 -> Night 3
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  // Night 3: Snake Charmer C picks Fang Gu B -> C becomes evil Fang Gu, B becomes good poisoned Snake Charmer
  const scNight3 = advanceToStep(store, "snakecharmer");
  store.dispatch("storyteller/selectPlayer", 1);
  // Screen 1 -> Confirm swap
  store.dispatch("storyteller/completeNightStep", scNight3);
  // Screen 2 (newDemon) -> Screen 3 (oldDemon) -> done
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[0].alignment, "evil");
  assert.equal(store.state.players.players[1].role.id, "snakecharmer");
  assert.equal(store.state.players.players[1].alignment, "good");
  assert.equal(store.state.storyteller.fangguJumpUsed, true);
  assert.equal(
    store.state.players.players[1].reminders.some(
      (r) => r.storytellerKey === "fanggu-jump-used",
    ),
    true,
  );

  // Night 3: New Fang Gu C picks Sweetheart -> Sweetheart dies, NO second conversion
  const fgNight3 = advanceToStep(store, "fanggu");
  assert.equal(fgNight3?.roleId, "fanggu");
  assert.deepEqual(fgNight3?.actorIndexes, [0]);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/completeNightStep", fgNight3);

  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.state.players.players[0].role.id, "fanggu");
  assert.equal(store.state.players.players[2].isDead, true);
  assert.equal(store.state.players.players[2].role.id, "sweetheart");
  assert.equal(store.state.players.players[2].alignment, "good");
  // Second outsider kill must NOT enter two-screen follow-up
  assert.equal(store.getters["storyteller/currentSelection"].followUpNotify, null);
});

test("9. Fang Gu first outsider transformation uses two-screen wake-notify flow and supports undo", () => {
  const store = createTestStore([
    "clockmaker", // 0: Townsfolk
    "dreamer", // 1: Townsfolk
    "sweetheart", // 2: Outsider
    "witch", // 3: Minion
    "fanggu", // 4: Fang Gu
  ]);

  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  const fgStep = advanceToStep(store, "fanggu");
  assert.equal(fgStep?.roleId, "fanggu");
  store.dispatch("storyteller/selectPlayer", 2);

  // Screen 1: shows normal demon attack card, NOT fanggu_jump card
  const screen1CardsBound = buildStepPresetCards({
    step: fgStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(
    screen1CardsBound.some((c) => c.id === "fanggu_jump"),
    false,
  );
  assert.equal(screen1CardsBound.length, 1);

  // Confirm Screen 1 -> transforms Sweetheart (2) into evil Fang Gu, enters Screen 2
  store.dispatch("storyteller/completeNightStep", fgStep);
  assert.equal(store.state.players.players[4].isDead, true);
  assert.equal(store.state.players.players[2].isDead, false);
  assert.equal(store.state.players.players[2].role.id, "fanggu");
  assert.equal(store.state.players.players[2].alignment, "evil");
  assert.equal(store.state.storyteller.fangguJumpUsed, true);

  assert.equal(store.getters["storyteller/currentStep"]?.id, fgStep.id);
  assert.deepEqual(
    store.getters["storyteller/currentSelection"].followUpNotify,
    {
      kind: "fanggu",
      actorIndex: 4,
      targetIndex: 2,
    },
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [2]);
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], []);
  assert.equal(store.getters["storyteller/isActionComplete"], true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);

  // Screen 2 cue cards (bound & fallback) show "你现在是邪恶的方古" with Fang Gu token
  const screen2CardsBound = buildStepPresetCards({
    step: fgStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: defaultCardsJSON.cards,
  });
  assert.equal(screen2CardsBound.length, 1);
  assert.equal(screen2CardsBound[0].sourceCardId, "fanggu_jump");
  assert.equal(screen2CardsBound[0].defaultActive, true);
  assert.match(screen2CardsBound[0].content, /你现在是.*邪恶.*方古/);
  assert.equal(screen2CardsBound[0].roles[0]?.id, "fanggu");

  const screen2CardsFallback = buildStepPresetCards({
    step: fgStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: [],
  });
  assert.equal(screen2CardsFallback.length, 1);
  assert.equal(screen2CardsFallback[0].id, "preset_fanggu_jump");
  assert.match(screen2CardsFallback[0].content, /你现在是.*邪恶.*方古/);
  assert.equal(screen2CardsFallback[0].roles[0]?.id, "fanggu");

  // Undo from Screen 2 restores original Fang Gu, Sweetheart, and Screen 1 selection cleanly
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[4].isDead, false);
  assert.equal(store.state.players.players[2].role.id, "sweetheart");
  assert.equal(store.state.players.players[2].alignment, "good");
  assert.equal(store.state.storyteller.fangguJumpUsed, false);
  assert.equal(store.getters["storyteller/currentSelection"].followUpNotify, null);
  assert.deepEqual(store.getters["storyteller/currentSelection"].playerIndexes, [2]);

  // Re-run Screen 1 -> Screen 2 -> Complete Screen 2 advances past Fang Gu without re-waking new Fang Gu
  const fgStepAgain = store.getters["storyteller/currentStep"];
  assert.equal(fgStepAgain?.roleId, "fanggu");
  store.dispatch("storyteller/completeNightStep", fgStepAgain);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "fanggu",
  );
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.equal(store.getters["storyteller/currentSelection"].followUpNotify, null);
  assert.notEqual(store.getters["storyteller/currentStep"]?.roleId, "fanggu");
});
