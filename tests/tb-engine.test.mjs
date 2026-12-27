import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import tbZhCN from "@/locales/tb.zh-CN";
import { adjustCompositionForRoles } from "@/roleComposition";
import playersModule from "@/store/modules/players";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import storytellerRuntime from "../plugins/storyteller-assistant/store/runtime";
import {
  getInformationPolicy,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  INFORMATION_POLICY,
  isPlayerDrunk,
  isPlayerPoisoned,
  isPlayerProtectedByMonk,
  isPlayerTheDrunk,
} from "../plugins/storyteller-assistant/engine/rules";
import {
  calculateChefPairs,
  calculateEmpathInfo,
  calculateFortuneTellerInfo,
  computeTbInfoHelper,
} from "../plugins/storyteller-assistant/engine/roles/tbInfo";
import {
  checkMayorPeacefulDayWin,
  checkSaintExecutionLoss,
  computeTbDayStatusBadges,
  evaluateSlayerShot,
  evaluateVirginNomination,
} from "../plugins/storyteller-assistant/engine/roles/tbDay";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import cueCardsJSON from "../plugins/storyteller-assistant/cue/cards.json";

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
      grimoire: { isNight: false, isPublic: false },
      roles,
      fabled: new Map(),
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

  if (roleIds.length) {
    const players = roleIds.map((roleId, idx) => ({
      name: `玩家${idx + 1}`,
      id: `p${idx + 1}`,
      storytellerId: `st-${idx + 1}`,
      role: roles.get(roleId) || {},
      reminders: [],
      isDead: false,
      isVoteless: false,
    }));
    store.commit("players/set", players);
  }

  return store;
};

const findStep = (store, roleId) =>
  store.getters["storyteller/nightSteps"].find((s) => s.roleId === roleId);

const advanceToStep = (store, roleId) => {
  let guard = 0;
  while (guard < 30) {
    const cur = store.getters["storyteller/currentStep"];
    if (!cur) return null;
    if (cur.roleId === roleId) return cur;
    store.dispatch("storyteller/skipNightStep", cur);
    guard += 1;
  }
  return null;
};

test("1. TB localization covers all 27 roles & Baron +2 outsiders composition", () => {
  const tbRoles = rolesJSON.filter((r) => r.edition === "tb");
  assert.equal(tbRoles.length, 27);
  tbRoles.forEach((role) => {
    const entry = tbZhCN[role.id];
    assert.ok(entry, `Missing localization for ${role.id}`);
    assert.ok(entry.name, `Missing name for ${role.id}`);
    assert.ok(entry.ability, `Missing ability for ${role.id}`);
  });
  assert.deepEqual(tbZhCN.drunk.remindersGlobal, ["是酒鬼"]);

  const base7 = { townsfolk: 5, outsider: 0, minion: 1, demon: 1 };
  const withBaron = adjustCompositionForRoles(base7, { baron: 1 });
  assert.deepEqual(withBaron, {
    townsfolk: 3,
    outsider: 2,
    minion: 1,
    demon: 1,
  });
});

test("2. Drunk setup disguise, manual reminder recognition, info policy, and Virgin exclusion", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "drunk",
    "virgin",
    "poisoner",
    "imp",
  ]);

  // Configure Drunk seat (index 1) to disguise as Empath
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 1,
    disguiseRoleId: "empath",
  });

  const drunkPlayer = store.state.players.players[1];
  assert.equal(drunkPlayer.role.id, "drunk");
  assert.equal(drunkPlayer.gainedRole.id, "empath");
  assert.equal(
    drunkPlayer.reminders.some((r) => r.role === "drunk"),
    false,
  );
  assert.equal(isPlayerTheDrunk(drunkPlayer, store.state.roles), true);
  assert.equal(isPlayerDrunk(drunkPlayer, store.state.roles), true);
  assert.equal(getPlayerRealTeam(drunkPlayer, store.state.roles), "outsider");
  assert.equal(getPlayerRealRoleId(drunkPlayer, store.state.roles), "drunk");

  // Information policy for Drunk is ARBITRARY (even if Vortox were active)
  assert.equal(
    getInformationPolicy({
      actor: drunkPlayer,
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    INFORMATION_POLICY.ARBITRARY,
  );

  // Drunk nominating Virgin must NOT trigger execution
  const virginEval = evaluateVirginNomination({
    virgin: store.state.players.players[2],
    nominator: store.state.players.players[1],
    roles: store.state.roles,
  });
  assert.equal(virginEval.triggersExecution, false);

  // Undo restores Drunk gainedRole cleanly
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[1].role.id, "drunk");
  assert.equal(store.state.players.players[1].gainedRole?.id || "", "");

  // Re-configure Drunk as Empath and verify First Night wakes at Empath's order with abilityActive = false
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 1,
    disguiseRoleId: "empath",
  });
  store.dispatch("storyteller/startGame");
  const empathStep = findStep(store, "empath");
  assert.ok(empathStep);
  assert.equal(empathStep.sourceRoleId, "drunk");
  assert.equal(empathStep.sourcePlayerIndex, 1);
  assert.equal(empathStep.abilityActive, false);

  // Manual tabletop reminder "是酒鬼" on any Townsfolk also works
  const washer = store.state.players.players[0];
  washer.reminders.push({ role: "drunk", name: "是酒鬼" });
  assert.equal(isPlayerTheDrunk(washer, store.state.roles), true);
  assert.equal(isPlayerDrunk(washer, store.state.roles), true);

  // Applying "是酒鬼" via changeRole swaps role to drunk and preserves previous role as gainedRole
  const chefStore = createTestStore("tb", [
    "washerwoman",
    "chef",
    "monk",
    "poisoner",
    "imp",
  ]);
  const prevRole = chefStore.state.players.players[1].role;
  chefStore.commit("players/changeRole", {
    playerIndex: 1,
    role: chefStore.state.roles.get("drunk"),
    gainedRole: prevRole,
    roles: chefStore.state.roles,
  });
  const converted = chefStore.state.players.players[1];
  assert.equal(converted.role.id, "drunk");
  assert.equal(converted.gainedRole.id, "chef");
  assert.equal(converted.reminders.length, 0);
  assert.equal(isPlayerTheDrunk(converted, chefStore.state.roles), true);
});

test("3. Fortune Teller Red Herring setup, calculation, and Recluse/Spy interference", () => {
  const store = createTestStore("tb", [
    "fortuneteller",
    "chef",
    "recluse",
    "spy",
    "imp",
  ]);

  store.dispatch("storyteller/beginRedHerringConfiguration");
  assert.equal(store.state.storyteller.selectingRedHerring, true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true); // good
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false); // evil

  store.dispatch("storyteller/selectPlayer", 1); // Chef becomes Red Herring
  assert.equal(store.state.storyteller.selectingRedHerring, false);

  const players = store.state.players.players;
  const roles = store.state.roles;

  // Hit Red Herring -> true
  const hitRH = calculateFortuneTellerInfo(players, [0, 1], roles);
  assert.equal(hitRH.baseAnswer, true);
  assert.equal(hitRH.hitRedHerring, true);
  assert.equal(hitRH.hitDemon, false);

  // Hit Demon -> true
  const hitDemon = calculateFortuneTellerInfo(players, [0, 4], roles);
  assert.equal(hitDemon.baseAnswer, true);
  assert.equal(hitDemon.hitDemon, true);

  // Hit Recluse + Spy -> base false, but both interferences reported!
  const hitInterf = calculateFortuneTellerInfo(players, [2, 3], roles);
  assert.equal(hitInterf.baseAnswer, false);
  assert.equal(hitInterf.interferences.length, 2);
});

test("4. Poisoner poison active, switching target, sourceBound clear on death, and dusk expiration", () => {
  const store = createTestStore("tb", [
    "empath",
    "chef",
    "monk",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");

  // 5-player TB skips minion/demon info and starts directly on Poisoner
  assert.equal(
    store.getters["storyteller/currentStep"]?.roleId,
    "poisoner",
  );

  const poisonerStep = findStep(store, "poisoner");
  assert.ok(poisonerStep);

  // Poison Empath (0) on Night 1
  store.commit("storyteller/setSelectionPlayers", {
    stepId: poisonerStep.id,
    playerIndexes: [0],
  });
  store.dispatch("storyteller/completeNightStep", poisonerStep);
  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    true,
  );

  // Enter Day 1 -> still poisoned during Day 1
  store.dispatch("storyteller/beginDay");
  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    true,
  );

  // Enter Night 2 -> nextDusk expires Night 1 poison
  store.dispatch("storyteller/beginNight", []);
  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    false,
  );

  // Poison Chef (1) on Night 2, then kill Poisoner (3) -> sourceBound clears poison!
  const poisonerStep2 = findStep(store, "poisoner");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: poisonerStep2.id,
    playerIndexes: [1],
  });
  store.dispatch("storyteller/completeNightStep", poisonerStep2);
  assert.equal(
    isPlayerPoisoned(store.state.players.players[1], store.state.roles),
    true,
  );

  // Simulate Poisoner dying & reconcile
  store.commit("players/update", {
    player: store.state.players.players[3],
    property: "isDead",
    value: true,
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
    previousPlayers: [],
  });
  assert.equal(
    isPlayerPoisoned(store.state.players.players[1], store.state.roles),
    false,
  );
});

test("5. Chef circular seating pairs & Empath alive neighbors skipping dead players", () => {
  // Seat 0: Imp (evil), Seat 1: Empath (good), Seat 2: Chef (good), Seat 3: Recluse (good), Seat 4: Poisoner (evil)
  // Wrap-around pair: Seat 4 (evil) and Seat 0 (evil) -> 1 pair!
  const store = createTestStore("tb", [
    "imp",
    "empath",
    "chef",
    "recluse",
    "poisoner",
  ]);
  const players = store.state.players.players;
  const roles = store.state.roles;

  const chef = calculateChefPairs(players, roles);
  assert.equal(chef.baseCount, 1);
  assert.equal(chef.minCount, 1);
  assert.equal(chef.maxCount, 2); // Recluse (3) next to Poisoner (4) can register as evil -> 2 pairs
  assert.equal(chef.interferences.length, 1);

  // Empath at seat 1: alive neighbors are 0 (Imp - evil) and 2 (Chef - good) -> 1 evil
  const empath1 = calculateEmpathInfo(players, 1, roles);
  assert.deepEqual(empath1.neighborIndexes, [0, 2]);
  assert.equal(empath1.baseCount, 1);

  // Kill Seat 2 (Chef) and Seat 3 (Recluse) -> Empath's alive neighbors become 0 (Imp) and 4 (Poisoner) -> 2 evil!
  players[2].isDead = true;
  players[3].isDead = true;
  const empath2 = calculateEmpathInfo(players, 1, roles);
  assert.deepEqual(empath2.neighborIndexes, [0, 4]);
  assert.equal(empath2.baseCount, 2);
});

test("6. Washerwoman / Librarian (0 outsiders) / Investigator reminders & cue presets", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "librarian",
    "investigator",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");

  // Washerwoman selects seats 1 & 3, role librarian -> places 镇民 on seat 1, 错误 on seat 3
  const wwStep = advanceToStep(store, "washerwoman");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: wwStep.id,
    playerIndexes: [3, 1],
  });
  store.commit("storyteller/setSelectionCharacter", {
    stepId: wwStep.id,
    characterId: "librarian",
  });
  const wwCards = buildStepPresetCards({
    step: wwStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.equal(wwCards.length, 1);
  assert.equal(wwCards[0].roles[0].id, "librarian");

  store.dispatch("storyteller/completeNightStep", wwStep);
  assert.ok(
    store.state.players.players[1].reminders.some((r) => r.name === "镇民"),
  );
  assert.ok(
    store.state.players.players[3].reminders.some((r) => r.name === "错误"),
  );

  // Librarian 0-outsiders mode
  const libStep = advanceToStep(store, "librarian");
  const libHelper = computeTbInfoHelper({
    step: libStep,
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(libHelper.zeroOutsidersSuggested, true);
  store.commit("storyteller/setSelectionLibrarianZeroOutsiders", {
    stepId: libStep.id,
    enabled: true,
  });
  assert.equal(store.getters["storyteller/isActionComplete"], true);
});

test("7. Monk protection, Soldier immunity, and Mayor 3-branch resolution (bounce / killMayor / noDeath)", () => {
  const store = createTestStore("tb", [
    "monk",
    "soldier",
    "mayor",
    "ravenkeeper",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  // Monk (0) protects Ravenkeeper (3)
  const monkStep = advanceToStep(store, "monk");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: monkStep.id,
    playerIndexes: [3],
  });
  store.dispatch("storyteller/completeNightStep", monkStep);
  assert.equal(
    isPlayerProtectedByMonk(store.state.players.players[3], store.state.roles),
    true,
  );

  // Imp (5) attacks Monk-protected Ravenkeeper (3) -> survives!
  const impStep = advanceToStep(store, "imp");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [3],
  });
  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[3].isDead, false);

  // Undo Imp step -> attack Soldier (1) -> survives!
  store.dispatch("storyteller/undoLastAction");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [1],
  });
  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[1].isDead, false);

  // Undo Imp step -> attack Mayor (2), branch 1: bounce to Ravenkeeper (3) who is Monk-protected -> survives!
  store.dispatch("storyteller/undoLastAction");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [2],
  });
  store.commit("storyteller/setSelectionImpDecision", {
    stepId: impStep.id,
    decision: "bounce",
  });
  store.commit("storyteller/setSelectionImpSecondaryIndex", {
    stepId: impStep.id,
    playerIndex: 0, // bounce to Monk (0)
  });
  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[2].isDead, false);
  assert.equal(store.state.players.players[0].isDead, true);

  // Undo Imp step -> branch 2: noDeath -> nobody dies
  store.dispatch("storyteller/undoLastAction");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [2],
  });
  store.commit("storyteller/setSelectionImpDecision", {
    stepId: impStep.id,
    decision: "noDeath",
  });
  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[2].isDead, false);
  assert.equal(store.state.players.players[0].isDead, false);

  // Undo Imp step -> branch 3: killMayor -> Mayor dies
  store.dispatch("storyteller/undoLastAction");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [2],
  });
  store.commit("storyteller/setSelectionImpDecision", {
    stepId: impStep.id,
    decision: "killMayor",
  });
  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[2].isDead, true);

  // Enter Day -> Monk protection expires at dawn!
  store.dispatch("storyteller/beginDay");
  assert.equal(
    isPlayerProtectedByMonk(store.state.players.players[3], store.state.roles),
    false,
  );
});

test("8. Imp Starpass to alive minion + Scarlet Woman takeover (>=5 alive vs <=4 alive)", () => {
  // Part A: Starpass
  const store = createTestStore("tb", [
    "chef",
    "empath",
    "monk",
    "poisoner",
    "scarletwoman",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  const impStep = advanceToStep(store, "imp");
  // Imp (5) selects self (5) -> auto-prefers Scarlet Woman (4)
  store.dispatch("storyteller/selectPlayer", 5);
  assert.equal(store.state.storyteller.selection.impDecision, "starpass");
  assert.equal(store.state.storyteller.selection.impSecondaryIndex, 4);

  store.dispatch("storyteller/completeNightStep", impStep);
  assert.equal(store.state.players.players[5].isDead, true);
  assert.equal(store.state.players.players[4].role.id, "imp");
  assert.notEqual(store.state.storyteller.phase, "ended");

  // Part B: Scarlet Woman takeover on daytime Imp execution when 5 alive
  const store5 = createTestStore("tb", [
    "chef",
    "empath",
    "monk",
    "scarletwoman",
    "imp",
  ]);
  store5.dispatch("storyteller/startGame");
  store5.dispatch("storyteller/beginDay");

  // Execute Imp (4) when 5 players alive -> Scarlet Woman (3) becomes Imp!
  store5.dispatch("storyteller/beginDayExecution");
  store5.dispatch("storyteller/selectPlayer", 4);
  store5.dispatch("storyteller/confirmDayExecution");
  assert.equal(store5.state.storyteller.phase, "day"); // Good did NOT win!
  assert.equal(store5.state.players.players[3].role.id, "imp");

  // Enter Night 2 -> Scarlet Woman notification step appears at order 19 BEFORE Imp at 24!
  store5.dispatch("storyteller/beginNight", [4]);
  const swNotify = findStep(store5, "scarletwoman");
  const impNight2 = findStep(store5, "imp");
  assert.ok(swNotify);
  assert.ok(impNight2);
  assert.ok(swNotify.order < impNight2.order);

  // Part C: <=4 alive when Demon dies -> Scarlet Woman does NOT take over, Good wins!
  const store4 = createTestStore("tb", [
    "chef",
    "empath",
    "monk",
    "scarletwoman",
    "imp",
  ]);
  store4.dispatch("storyteller/startGame");
  store4.dispatch("storyteller/beginDay");
  store4.state.players.players[0].isDead = true; // only 4 alive now

  store4.dispatch("storyteller/beginDayExecution");
  store4.dispatch("storyteller/selectPlayer", 4);
  store4.dispatch("storyteller/confirmDayExecution");
  assert.equal(store4.state.storyteller.phase, "ended");
  assert.equal(store4.state.storyteller.winner, "善良");
  assert.equal(store4.state.players.players[3].role.id, "scarletwoman");
});

test("9. Ravenkeeper wakes only when killed tonight (and reads real Drunk role)", () => {
  const store = createTestStore("tb", [
    "ravenkeeper",
    "drunk",
    "chef",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 1,
    disguiseRoleId: "empath",
  });
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);

  // Before Imp kills Ravenkeeper, Ravenkeeper is not in nightSteps
  assert.equal(findStep(store, "ravenkeeper"), undefined);

  // Imp (4) kills Ravenkeeper (0)
  const impStep = advanceToStep(store, "imp");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: impStep.id,
    playerIndexes: [0],
  });
  store.dispatch("storyteller/completeNightStep", impStep);

  // Now Ravenkeeper wakes!
  const rkStep = findStep(store, "ravenkeeper");
  assert.ok(rkStep);
  const rkHelper = computeTbInfoHelper({
    step: rkStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: { playerIndexes: [1] },
  });
  assert.ok(rkHelper.headline.includes("酒鬼"));

  // Bound cue card resolves targetRole and token dynamically
  const rkEmptyCards = buildStepPresetCards({
    step: rkStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: { playerIndexes: [] },
    libraryCards: cueCardsJSON.cards,
  });
  assert.equal(rkEmptyCards.length, 1);
  assert.ok(rkEmptyCards[0].content.includes("（请先点选目标）"));
  assert.equal(rkEmptyCards[0].roles.length, 0);

  const rkCards = buildStepPresetCards({
    step: rkStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: { playerIndexes: [1] },
    libraryCards: cueCardsJSON.cards,
  });
  assert.equal(rkCards.length, 1);
  assert.ok(rkCards[0].content.includes("酒鬼"));
  assert.ok(!rkCards[0].content.includes("请填写角色"));
  assert.equal(rkCards[0].roles.length, 1);
  assert.equal(rkCards[0].roles[0].id, "drunk");
  assert.ok(rkCards[0].storytellerNote.includes("酒鬼"));

  // Next night: Ravenkeeper died previously, must NOT wake again
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", [0]);
  assert.equal(findStep(store, "ravenkeeper"), undefined);
});

test("10. Virgin, Slayer, Saint, Mayor 3-alive peaceful win, Undertaker, and Undo", () => {
  const store = createTestStore("tb", [
    "virgin",
    "slayer",
    "undertaker",
    "saint",
    "spy",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Virgin nominated by Slayer (real Townsfolk) -> Slayer executed & Undertaker marked!
  store.dispatch("storyteller/beginDayVirgin", 0);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/confirmDayVirgin");
  assert.equal(store.state.players.players[1].isDead, true);
  assert.ok(
    store.state.players.players[0].reminders.some((r) => r.name === "失去能力"),
  );
  assert.ok(
    store.state.players.players[1].reminders.some((r) => r.name === "死于今日"),
  );

  // Undo Virgin via undoLastDayExecution -> Slayer alive again, Virgin ability & Undertaker reminder both restored!
  store.dispatch("storyteller/undoLastDayExecution");
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(
    store.state.players.players[0].reminders.some((r) => r.name === "失去能力"),
    false,
  );
  assert.equal(
    store.state.players.players[1].reminders.some((r) => r.name === "死于今日"),
    false,
  );

  // Virgin nominated by Spy with registerSpyAsTownsfolk = true -> Spy executed!
  store.dispatch("storyteller/beginDayVirgin", 0);
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/confirmDayVirgin", {
    registerSpyAsTownsfolk: true,
  });
  assert.equal(store.state.players.players[4].isDead, true);

  // Enter Night 2 -> Undertaker wakes and reads Spy!
  store.dispatch("storyteller/beginNight", [4]);
  const utStep = findStep(store, "undertaker");
  assert.ok(utStep);
  const utHelper = computeTbInfoHelper({
    step: utStep,
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.ok(utHelper.headline.includes("间谍"));

  // Next Day -> Undertaker reminder cleared
  store.dispatch("storyteller/beginDay");
  assert.equal(
    store.state.players.players[4].reminders.some((r) => r.name === "死于今日"),
    false,
  );

  // Slayer shoots Imp (5) -> Imp dies -> Good wins!
  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 5);
  store.dispatch("storyteller/confirmSlayerShot");
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "善良");

  assert.equal(Object.values(store.state.storyteller.demonKillAnimations)[0]?.variant, "shot");

  // Undo Slayer shot -> back to Day, Imp alive!
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.storyteller.phase, "day");
  assert.equal(store.state.players.players[5].isDead, false);

  // Execute healthy Saint (3) -> Evil wins!
  store.dispatch("storyteller/beginDayExecution");
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/confirmDayExecution");
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "邪恶");

  // Undo Saint execution -> poison Saint -> execute -> game continues!
  store.dispatch("storyteller/undoLastAction");
  store.state.players.players[3].reminders.push({
    role: "poisoner",
    name: "中毒",
    lifecycle: "duration",
    effect: "poisoned",
  });
  assert.equal(
    checkSaintExecutionLoss({
      target: store.state.players.players[3],
      roles: store.state.roles,
    }),
    null,
  );

  // Mayor 3-alive peaceful day win
  const storeMayor = createTestStore("tb", [
    "mayor",
    "chef",
    "empath",
    "poisoner",
    "imp",
  ]);
  storeMayor.dispatch("storyteller/startGame");
  storeMayor.dispatch("storyteller/beginDay");
  storeMayor.state.players.players[1].isDead = true;
  storeMayor.state.players.players[2].isDead = true; // 3 alive: Mayor, Poisoner, Imp

  const badges = computeTbDayStatusBadges({
    players: storeMayor.state.players.players,
    roles: storeMayor.state.roles,
    hasExecutionToday: false,
  });
  assert.ok(badges.some((b) => b.id === "mayor-win"));
  assert.ok(
    checkMayorPeacefulDayWin({
      players: storeMayor.state.players.players,
      hasExecutionToday: false,
      roles: storeMayor.state.roles,
    }),
  );

  storeMayor.dispatch("storyteller/beginNight", [1, 2]);
  assert.equal(storeMayor.state.storyteller.phase, "ended");
  assert.equal(storeMayor.state.storyteller.winner, "善良");
});

test("11. Poisoned Slayer shot has no effect & Butler master reminder", () => {
  const store = createTestStore("tb", [
    "slayer",
    "butler",
    "chef",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");

  // Poison Slayer (0)
  const poisonerStep = advanceToStep(store, "poisoner");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: poisonerStep.id,
    playerIndexes: [0],
  });
  store.dispatch("storyteller/completeNightStep", poisonerStep);

  // Butler selects seat 2 as Master (order 39, after Poisoner 17)
  const butlerStep = advanceToStep(store, "butler");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: butlerStep.id,
    playerIndexes: [2],
  });
  store.dispatch("storyteller/completeNightStep", butlerStep);
  assert.ok(
    store.state.players.players[2].reminders.some((r) => r.name === "主人"),
  );
  store.dispatch("storyteller/beginDay");

  const shotEval = evaluateSlayerShot({
    slayer: store.state.players.players[0],
    target: store.state.players.players[4],
    roles: store.state.roles,
  });
  assert.equal(shotEval.killsTarget, false);

  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/confirmSlayerShot");
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
  assert.equal(store.getters["storyteller/slayerWindowInfo"].handled, true);
  assert.equal(store.state.players.players[4].isDead, false);
  assert.equal(store.state.storyteller.phase, "day");
});

test("12. SNV regression: Vortox false policy, peaceful day win, and Fang Gu jump", () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "sweetheart",
    "witch",
    "vortox",
  ]);
  store.dispatch("storyteller/startGame");

  // Vortox forces FALSE info policy on Townsfolk
  assert.equal(
    getInformationPolicy({
      actor: store.state.players.players[0],
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    INFORMATION_POLICY.FALSE,
  );

  // Townsfolk protected by Monk is safe from Vortox's forced-false effect
  store.commit("players/setManagedReminder", {
    playerIndex: 0,
    reminder: {
      role: "monk",
      imageAlt: "monk",
      name: "安全",
      lifecycle: "duration",
      effect: "monkProtected",
      sourceBound: false,
      expires: "nextDawn",
      storytellerKey: "test-monk-vortox-safe",
    },
  });
  assert.equal(
    getInformationPolicy({
      actor: store.state.players.players[0],
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    INFORMATION_POLICY.TRUE,
  );
  // Unprotected Townsfolk still gets FALSE
  assert.equal(
    getInformationPolicy({
      actor: store.state.players.players[1],
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    INFORMATION_POLICY.FALSE,
  );
  // Monk-protected Townsfolk who is poisoned by another source gets ARBITRARY (not FALSE)
  store.commit("players/setManagedReminder", {
    playerIndex: 0,
    reminder: {
      role: "poisoner",
      imageAlt: "poisoner",
      name: "中毒",
      lifecycle: "duration",
      effect: "poisoned",
      sourceBound: false,
      expires: "nextNight",
      storytellerKey: "test-poison-monk-vortox",
    },
  });
  assert.equal(
    getInformationPolicy({
      actor: store.state.players.players[0],
      players: store.state.players.players,
      roles: store.state.roles,
    }),
    INFORMATION_POLICY.ARBITRARY,
  );

  // Peaceful day with Vortox -> Evil wins on beginNight
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", []);
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "邪恶");

  // Fang Gu jump to Outsider
  const storeFg = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "sweetheart",
    "witch",
    "fanggu",
  ]);
  storeFg.dispatch("storyteller/startGame");
  storeFg.dispatch("storyteller/beginDay");
  storeFg.dispatch("storyteller/beginNight", []);
  const fgStep = advanceToStep(storeFg, "fanggu");
  storeFg.commit("storyteller/setSelectionPlayers", {
    stepId: fgStep.id,
    playerIndexes: [2], // Sweetheart (outsider)
  });
  storeFg.dispatch("storyteller/completeNightStep", fgStep);
  assert.equal(storeFg.state.players.players[4].isDead, true);
  assert.equal(storeFg.state.players.players[2].role.id, "fanggu");
  assert.equal(storeFg.state.players.players[2].alignment, "evil");
});

test("13. TB intro roles (Washerwoman/Librarian/Investigator + Drunk disguise) setup config & First Night handoff", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "librarian",
    "investigator",
    "drunk",
    "poisoner",
    "imp",
  ]);

  // Initially 3 TB intro items need setup (seats 0, 1, 2)
  assert.equal(store.getters["storyteller/tbIntroSetupItems"].length, 3);
  assert.equal(store.getters["storyteller/isTbIntroConfigured"], false);

  // Configure Drunk (seat 3) to think they are Washerwoman -> adds a 4th TB intro item marked isDrunkDisguise
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 3,
    disguiseRoleId: "washerwoman",
  });
  const itemsWithDrunk = store.getters["storyteller/tbIntroSetupItems"];
  assert.equal(itemsWithDrunk.length, 4);
  const drunkWwItem = itemsWithDrunk.find((item) => item.playerIndex === 3);
  assert.ok(drunkWwItem);
  assert.equal(drunkWwItem.roleId, "washerwoman");
  assert.equal(drunkWwItem.isDrunkDisguise, true);

  // Configure seat 0 (Washerwoman): click seat 1 (Librarian -> auto-prefills "librarian") and seat 4 (Poisoner)
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 0 });
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false); // cannot select self
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.state.storyteller.tbIntroDraft.characterId, "librarian");
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/confirmTbIntroConfiguration");

  // Setup immediately places 镇民 on seat 1 and 错误 on seat 4
  assert.ok(
    store.state.players.players[1].reminders.some((r) => r.name === "镇民"),
  );
  assert.ok(
    store.state.players.players[4].reminders.some((r) => r.name === "错误"),
  );

  // Configure seat 1 (Librarian) with 0 outsiders toggle
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 1 });
  store.dispatch("storyteller/toggleTbIntroDraftZeroOutsiders");
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), false);
  store.dispatch("storyteller/confirmTbIntroConfiguration");

  // Configure seat 2 (Investigator) -> Poisoner (4) + Imp (5)
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 2 });
  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.storyteller.tbIntroDraft.characterId, "poisoner");
  store.dispatch("storyteller/selectPlayer", 5);
  store.dispatch("storyteller/confirmTbIntroConfiguration");

  // Drunk Washerwoman (seat 3) is optional and does not block isTbIntroConfigured
  assert.equal(store.getters["storyteller/isTbIntroConfigured"], true);

  // Configure seat 3 (Drunk pretending to be Washerwoman) with arbitrary false info -> seats 0 & 5 as Chef
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 3 });
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/selectPlayer", 5);
  store.dispatch("storyteller/setTbIntroDraftCharacter", "chef");
  store.dispatch("storyteller/confirmTbIntroConfiguration");

  assert.equal(
    store.getters["storyteller/tbIntroSetupItems"].find(
      (item) => item.playerIndex === 3,
    )?.configured,
    true,
  );
  // Clearing Drunk TB intro config removes saved config & reminders while keeping isTbIntroConfigured true
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 3 });
  store.dispatch("storyteller/clearTbIntroConfiguration");
  assert.equal(
    store.getters["storyteller/tbIntroSetupItems"].find(
      (item) => item.playerIndex === 3,
    )?.configured,
    false,
  );
  assert.equal(
    store.state.players.players[0].reminders.some(
      (r) => r.role === "washerwoman",
    ),
    false,
  );
  assert.equal(store.getters["storyteller/isTbIntroConfigured"], true);

  // Start First Night -> Washerwoman (seat 0) should pre-fill selection from setup config
  store.dispatch("storyteller/startGame");
  const wwStep = advanceToStep(store, "washerwoman");
  assert.ok(wwStep);
  assert.equal(wwStep.sourcePlayerIndex, 0);
  const prefilled = store.getters["storyteller/currentSelection"];
  assert.deepEqual(prefilled.playerIndexes, [1, 4]);
  assert.equal(prefilled.characterId, "librarian");
  assert.equal(store.getters["storyteller/isActionComplete"], true);

  // Temporary edit on First Night (e.g. poisoned -> swap seat 4 to seat 2) replaces old setup reminder cleanly
  store.dispatch("storyteller/selectPlayer", 4); // deselect seat 4
  store.dispatch("storyteller/selectPlayer", 2); // select seat 2
  assert.equal(
    store.getters["storyteller/currentSelection"].characterId,
    "librarian",
  );
  store.dispatch("storyteller/completeNightStep", wwStep);
  assert.ok(
    store.state.players.players[1].reminders.some((r) => r.name === "镇民"),
  );
  assert.ok(
    store.state.players.players[2].reminders.some((r) => r.name === "错误"),
  );
  assert.equal(
    store.state.players.players[4].reminders.some(
      (r) => r.role === "washerwoman",
    ),
    false,
  );
});

test("14. Drunk Fortune Teller optional Red Herring setup: allows any non-traveler, toggle-clear, and disguise switch cleanup", () => {
  const store = createTestStore("tb", [
    "drunk",
    "chef",
    "empath",
    "monk",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "fortuneteller",
  });

  // Drunk FT can optionally select an evil non-traveler as Red Herring
  store.dispatch("storyteller/beginRedHerringConfiguration");
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), true);
  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.storyteller.selectingRedHerring, false);
  assert.ok(
    store.state.players.players[4].reminders.some(
      (r) => r.role === "fortuneteller" && r.effect === "redHerring",
    ),
  );

  // Clicking the currently selected Red Herring again clears it
  store.dispatch("storyteller/beginRedHerringConfiguration");
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], [
    4,
  ]);
  store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.storyteller.selectingRedHerring, false);
  assert.equal(
    store.state.players.players[4].reminders.some(
      (r) => r.role === "fortuneteller",
    ),
    false,
  );

  // Setting Red Herring then changing Drunk disguise away from Fortune Teller cleans up reminder
  store.dispatch("storyteller/beginRedHerringConfiguration");
  store.dispatch("storyteller/selectPlayer", 1);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "fortuneteller",
    ),
  );
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "slayer",
  });
  assert.equal(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "fortuneteller",
    ),
    false,
  );
});

test("15. Monk protection blocks non-Imp demons (No Dashii / Vortox / Fang Gu / Vigormortis)", () => {
  const cases = [
    {
      demonId: "nodashii",
      roles: ["clockmaker", "artist", "sweetheart", "witch", "nodashii"],
      targetIndex: 1,
    },
    {
      demonId: "vortox",
      roles: ["clockmaker", "artist", "sweetheart", "witch", "vortox"],
      targetIndex: 1,
      executeIndex: 0,
    },
    {
      demonId: "fanggu",
      roles: ["clockmaker", "dreamer", "sweetheart", "witch", "fanggu"],
      targetIndex: 2,
    },
    {
      demonId: "vigormortis",
      roles: ["clockmaker", "artist", "sweetheart", "witch", "vigormortis"],
      targetIndex: 3,
      extraTargetIndex: 0,
    },
  ];
  for (const {
    demonId,
    roles,
    targetIndex,
    extraTargetIndex,
    executeIndex,
  } of cases) {
    const store = createTestStore("snv", roles);
    store.dispatch("storyteller/startGame");
    store.dispatch("storyteller/beginDay");
    if (executeIndex !== undefined) {
      store.dispatch("storyteller/beginDayExecution");
      store.dispatch("storyteller/selectPlayer", executeIndex);
      store.dispatch("storyteller/confirmDayExecution");
    }
    store.dispatch("storyteller/beginNight", []);
    const demonStep = advanceToStep(store, demonId);
    store.commit("players/setManagedReminder", {
      playerIndex: targetIndex,
      reminder: {
        role: "monk",
        imageAlt: "monk",
        name: "安全",
        lifecycle: "duration",
        effect: "monkProtected",
        sourceBound: false,
        expires: "nextDawn",
        storytellerKey: "test-monk-protected",
      },
    });
    const selected =
      extraTargetIndex !== undefined
        ? [targetIndex, extraTargetIndex]
        : [targetIndex];
    assert.equal(
      isPlayerProtectedByMonk(
        store.state.players.players[targetIndex],
        store.state.roles,
      ),
      true,
      `target ${targetIndex} should be monkProtected before ${demonId} acts`,
    );
    store.commit("storyteller/setSelectionPlayers", {
      stepId: demonStep.id,
      playerIndexes: selected,
    });
    store.dispatch("storyteller/completeNightStep", demonStep);
    assert.equal(
      store.state.players.players[targetIndex].isDead,
      false,
      `${demonId} must not kill a Monk-protected target`,
    );
    assert.equal(
      store.state.players.players[4].isDead,
      false,
      `${demonId} must not die (e.g. Fang Gu jump) when target is Monk-protected`,
    );
    assert.equal(
      store.state.players.players[targetIndex].reminders.some(
        (r) => r.effect === "killedByDemon",
      ),
      false,
      `${demonId} must not place killedByDemon reminder on Monk-protected target`,
    );
  }
});

test("Player rename is excluded from undo stack and preserved across undo", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "chef",
    "empath",
    "poisoner",
    "imp",
  ]);
  storytellerRuntime(store);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  const undoCountBeforeRename = store.state.storyteller.undoStack.length;
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "name",
    value: "张三",
  });
  assert.equal(
    store.state.storyteller.undoStack.length,
    undoCountBeforeRename,
    "renaming a player must not push an undo entry",
  );

  // Execute player 1, then rename player 1 and player 0, then undo execution
  store.dispatch("storyteller/beginDayExecution");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/confirmDayExecution");
  assert.equal(store.state.players.players[1].isDead, true);

  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "name",
    value: "李四",
  });
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "name",
    value: "王五",
  });

  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(
    store.state.players.players[0].name,
    "王五",
    "undo must preserve renamed player 0 name",
  );
  assert.equal(
    store.state.players.players[1].name,
    "李四",
    "undo must preserve renamed player 1 name",
  );

  // Remove player 0, rename the remaining player (previously index 1, now index 0), then undo removal
  await Promise.resolve();
  store.commit("players/remove", 0);
  await Promise.resolve();
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "name",
    value: "赵六",
  });

  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players.length, 5);
  assert.equal(
    store.state.players.players[0].name,
    "王五",
    "restored removed player must keep its own name rather than inheriting shifted index 0 name",
  );
  assert.equal(
    store.state.players.players[1].name,
    "赵六",
    "existing player renamed after removal must keep its new name across undo",
  );
});
