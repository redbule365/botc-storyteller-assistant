import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import editionJSON from "@/editions.json";
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import {
  SUPPORTED_EDITIONS,
  getSupportedEditionsForRole,
  isSupportedEdition,
  isTeensyvilleEdition,
} from "../plugins/storyteller-assistant/editions";
import {
  countNonTravelers,
  hasDemonBluffs,
  hasEvilRecognition,
  isTeensyvilleGame,
} from "@/teensyville";
import {
  DEFAULT_ROLE_COPY_ITEMS,
  DEFAULT_SYSTEM_STEPS,
} from "../plugins/storyteller-assistant/copy/defaults";
import { isPlayerPoisoned } from "../plugins/storyteller-assistant/engine/rules";
import { calculateChambermaidInfo } from "../plugins/storyteller-assistant/engine/roles/chambermaid";
import { getBalloonistCandidates } from "../plugins/storyteller-assistant/engine/roles/balloonist";
import { evaluateLunaticNight } from "../plugins/storyteller-assistant/engine/roles/lunatic";
import { getWidowKnowsPlayerIndex } from "../plugins/storyteller-assistant/engine/roles/widow";
import { hasGoblinClaimed } from "../plugins/storyteller-assistant/engine/roles/goblin";
import {
  countLeviathanGoodExecutions,
  getLeviathanDayFromPlayers,
} from "../plugins/storyteller-assistant/engine/roles/leviathan";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { DEFAULT_CUE_CARDS } from "../plugins/storyteller-assistant/cue/storage";

Vue.use(Vuex);

const buildRolesMapForEdition = (editionId) => {
  const edition = editionJSON.find((e) => e.id === editionId);
  assert.ok(edition, `Edition ${editionId} must exist in editions.json`);
  const map = new Map();
  rolesJSON
    .filter(
      (role) => role.edition === edition.id || edition.roles.includes(role.id),
    )
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (editionId, roleIds = []) => {
  const edition = editionJSON.find((e) => e.id === editionId);
  const roles = buildRolesMapForEdition(editionId);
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
      edition,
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

const executeDayPlayer = (store, playerIndex) => {
  store.dispatch("storyteller/beginDayExecution");
  store.dispatch("storyteller/selectPlayer", playerIndex);
  store.dispatch("storyteller/confirmDayExecution");
};

test("1. NGJ (无上愉悦) and LUF (窃窃私语) editions, localization, and copy defaults", () => {
  assert.ok(isSupportedEdition("ngj"));
  assert.ok(isSupportedEdition("luf"));
  assert.ok(isTeensyvilleEdition("ngj"));
  assert.ok(isTeensyvilleEdition("luf"));
  assert.equal(SUPPORTED_EDITIONS.length, 15);

  const ngj = editionJSON.find((e) => e.id === "ngj");
  const luf = editionJSON.find((e) => e.id === "luf");
  assert.equal(ngj.name, "无上愉悦");
  assert.equal(luf.name, "窃窃私语");
  assert.equal(ngj.maxPlayers, 6);
  assert.equal(luf.maxPlayers, 6);
  assert.equal(ngj.roles.length, 11);
  assert.equal(luf.roles.length, 11);

  const ngjRoles = buildRolesMapForEdition("ngj");
  assert.equal(ngjRoles.size, 11);
  ngjRoles.forEach((role) => {
    assert.ok(
      /[\u4e00-\u9fa5]/.test(role.name),
      `NGJ role ${role.id} should have Chinese name, got: ${role.name}`,
    );
    assert.ok(
      /[\u4e00-\u9fa5]/.test(role.ability),
      `NGJ role ${role.id} should have Chinese ability`,
    );
  });

  const lufRoles = buildRolesMapForEdition("luf");
  assert.equal(lufRoles.size, 11);
  lufRoles.forEach((role) => {
    assert.ok(
      /[\u4e00-\u9fa5]/.test(role.name),
      `LUF role ${role.id} should have Chinese name, got: ${role.name}`,
    );
    assert.ok(
      /[\u4e00-\u9fa5]/.test(role.ability),
      `LUF role ${role.id} should have Chinese ability`,
    );
  });

  const copyIds = new Set(DEFAULT_ROLE_COPY_ITEMS.map((item) => item.id));
  [
    "chambermaid",
    "balloonist",
    "amnesiac",
    "lunatic",
    "widow",
    "leviathan",
  ].forEach((id) => {
    assert.ok(copyIds.has(id), `DEFAULT_ROLE_COPY_ITEMS should include ${id}`);
  });

  const chambermaidRaw = rolesJSON.find((r) => r.id === "chambermaid");
  assert.deepEqual(getSupportedEditionsForRole(chambermaidRaw), [
    "bmr",
    "ngj",
    "jcjc",
  ]);

  const teensySystemStep = DEFAULT_SYSTEM_STEPS.find(
    (item) => item.id === "teensyville-info",
  );
  assert.ok(
    teensySystemStep,
    "DEFAULT_SYSTEM_STEPS should include teensyville-info",
  );
  assert.equal(teensySystemStep.order, 0.5);
  assert.equal(teensySystemStep.team, "system");
});

test("2. Teensyville 5-6 players skips teensyville-info step and minion/demon info; Chambermaid counts tonight wakers", () => {
  const store = createTestStore("ngj", [
    "clockmaker",
    "empath",
    "chambermaid",
    "klutz",
    "scarletwoman",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  const steps = store.getters["storyteller/nightSteps"];
  const roleIds = steps.map((s) => s.roleId);
  assert.ok(
    !roleIds.includes("teensyville-info"),
    "teensyville-info is shown in transition overlay, not nightSteps",
  );
  assert.ok(
    !roleIds.includes("minion-info"),
    "6-player game skips minion-info",
  );
  assert.ok(!roleIds.includes("demon-info"), "6-player game skips demon-info");
  assert.deepEqual(roleIds, ["empath", "clockmaker", "chambermaid"]);
  assert.deepEqual(store.getters["storyteller/wokeTonightPlayerIndexes"], []);

  // Complete Empath (idx 1) and Clockmaker (idx 0)
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  const woke = store.getters["storyteller/wokeTonightPlayerIndexes"];
  assert.ok(woke.includes(0));
  assert.ok(woke.includes(1));
  assert.ok(!woke.includes(3));

  const cmStep = store.getters["storyteller/currentStep"];
  assert.equal(cmStep.roleId, "chambermaid");

  const info = calculateChambermaidInfo({
    players: store.state.players.players,
    targetIndexes: [0, 3],
    wokePlayerIndexes: woke,
    roles: store.state.roles,
  });
  assert.equal(info.count, 1);

  const presets = buildStepPresetCards({
    step: cmStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: { stepId: cmStep.id, playerIndexes: [0, 3] },
    wokeTonightPlayerIndexes: woke,
  });
  assert.equal(presets.length, 1);
  assert.equal(presets[0].id, "preset_chambermaid_num");
  assert.ok(presets[0].content.includes(">1<"));
  assert.equal(presets[0].defaultActive, true);
});

test("3. LUF Balloonist moves single Seen reminder and requires different type than last night", () => {
  const store = createTestStore("luf", [
    "balloonist",
    "savant",
    "mutant",
    "widow",
    "leviathan",
  ]);
  store.dispatch("storyteller/startGame");

  // Skip widow (18) to reach balloonist (45)
  let guard = 0;
  while (
    store.getters["storyteller/currentStep"] &&
    store.getters["storyteller/currentStep"].roleId !== "balloonist" &&
    guard < 10
  ) {
    store.dispatch("storyteller/skipNightStep", {
      step: store.getters["storyteller/currentStep"],
    });
    guard += 1;
  }
  assert.equal(store.getters["storyteller/currentStep"]?.roleId, "balloonist");

  const before = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(before.lastSeen, null);
  assert.equal(before.lastSeenTeam, null);
  assert.deepEqual(before.availableTeams, [
    "townsfolk",
    "outsider",
    "minion",
    "demon",
  ]);

  // Night 1: select mutant (idx 2, outsider)
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  const afterNight1 = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(afterNight1.lastSeenTeam, "outsider");
  assert.equal(afterNight1.lastSeen?.playerIndex, 2);
  assert.ok(!afterNight1.availableTeams.includes("outsider"));
  assert.ok(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "balloonist" && r.name === "得知",
    ),
  );

  // Advance to Night 2 and reach balloonist again
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  guard = 0;
  while (
    store.getters["storyteller/currentStep"] &&
    store.getters["storyteller/currentStep"].roleId !== "balloonist" &&
    guard < 10
  ) {
    store.dispatch("storyteller/skipNightStep", {
      step: store.getters["storyteller/currentStep"],
    });
    guard += 1;
  }
  assert.equal(store.getters["storyteller/currentStep"]?.roleId, "balloonist");

  // Night 2: select savant (idx 1, townsfolk) -> moves "得知" reminder from idx 2 to idx 1
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  const afterNight2 = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(afterNight2.lastSeenTeam, "townsfolk");
  assert.equal(afterNight2.lastSeen?.playerIndex, 1);
  assert.ok(afterNight2.availableTeams.includes("outsider"));
  assert.ok(!afterNight2.availableTeams.includes("townsfolk"));
  assert.ok(
    !store.state.players.players[2].reminders.some(
      (r) => r.role === "balloonist",
    ),
    "Previous player's Seen reminder should be moved away",
  );
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "balloonist" && r.name === "得知",
    ),
    "New target should hold the single Seen reminder",
  );
});

test("3b. Balloonist remembers last night's team when seen player changes role (e.g. Pit-Hag to good Cerenovus)", () => {
  const store = createTestStore("luf", [
    "balloonist",
    "savant",
    "mutant",
    "widow",
    "leviathan",
  ]);
  store.dispatch("storyteller/startGame");

  let guard = 0;
  while (
    store.getters["storyteller/currentStep"] &&
    store.getters["storyteller/currentStep"].roleId !== "balloonist" &&
    guard < 10
  ) {
    store.dispatch("storyteller/skipNightStep", {
      step: store.getters["storyteller/currentStep"],
    });
    guard += 1;
  }
  assert.equal(store.getters["storyteller/currentStep"]?.roleId, "balloonist");

  // Night 1: Balloonist learns idx 1 (savant, townsfolk)
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  // Night 2: idx 1 is turned into Cerenovus (minion) while keeping good alignment
  const cerenovusRole = {
    id: "cerenovus",
    name: "洗脑师",
    team: "minion",
  };
  store.commit("players/changeRole", {
    playerIndex: 1,
    role: cerenovusRole,
    preserveAlignment: true,
    roles: store.state.roles,
  });

  const infoBeforeNight2 = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(infoBeforeNight2.lastSeenTeam, "townsfolk");
  assert.equal(infoBeforeNight2.lastSeen?.teamLabel, "镇民");
  assert.ok(
    infoBeforeNight2.availableTeams.includes("minion"),
    "Minion should be available tonight since last seen was townsfolk",
  );
  assert.ok(
    (infoBeforeNight2.byTeam.minion || []).some((c) => c.playerIndex === 1),
    "Player A (now good Cerenovus) should be a valid minion candidate tonight",
  );

  // Advance to Night 2 and let Balloonist learn idx 1 again (now minion)
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  guard = 0;
  while (
    store.getters["storyteller/currentStep"] &&
    store.getters["storyteller/currentStep"].roleId !== "balloonist" &&
    guard < 10
  ) {
    store.dispatch("storyteller/skipNightStep", {
      step: store.getters["storyteller/currentStep"],
    });
    guard += 1;
  }
  assert.equal(store.getters["storyteller/currentStep"]?.roleId, "balloonist");

  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  const infoAfterNight2 = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.equal(infoAfterNight2.lastSeenTeam, "minion");
  assert.equal(infoAfterNight2.lastSeen?.teamLabel, "爪牙");
});

test("4. LUF Widow two-screen flow, sourceBound poison & self-poison skips notify", () => {
  const store = createTestStore("luf", [
    "balloonist",
    "savant",
    "mutant",
    "widow",
    "leviathan",
  ]);
  store.dispatch("storyteller/startGame");
  const widowStep = store.getters["storyteller/currentStep"];
  assert.equal(widowStep.roleId, "widow");

  // Screen 1: only widow_grimoire cue card is shown (both fallback & bound library)
  const screen1Cards = buildStepPresetCards({
    step: widowStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.deepEqual(
    screen1Cards.map((c) => c.id),
    ["preset_widow_grimoire"],
  );
  const screen1BoundCards = buildStepPresetCards({
    step: widowStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: DEFAULT_CUE_CARDS,
  });
  assert.deepEqual(
    screen1BoundCards.map((c) => c.sourceCardId),
    ["widow_grimoire"],
  );

  // Poison balloonist (idx 0) -> enters screen 2 (followUpNotify: widow)
  // and clears screen 1 target selection so poisoned seat is no longer selected
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", widowStep);

  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    true,
  );
  assert.equal(store.getters["storyteller/currentStep"]?.id, widowStep.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "widow",
  );
  assert.deepEqual(
    store.getters["storyteller/currentSelection"].playerIndexes,
    [],
  );
  assert.equal(store.getters["storyteller/isActionComplete"], false);
  // Only good players are selectable on screen 2
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), false);

  // Screen 2 without choosing good player cannot complete
  store.dispatch("storyteller/completeNightStep", widowStep);
  assert.equal(store.getters["storyteller/currentStep"]?.id, widowStep.id);

  // Screen 2: only widow_in_play cue card is shown (both fallback & bound library)
  const screen2Cards = buildStepPresetCards({
    step: widowStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.deepEqual(
    screen2Cards.map((c) => c.id),
    ["preset_widow_in_play"],
  );
  const screen2BoundCards = buildStepPresetCards({
    step: widowStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: DEFAULT_CUE_CARDS,
  });
  assert.deepEqual(
    screen2BoundCards.map((c) => c.sourceCardId),
    ["widow_in_play"],
  );

  // Pick savant (idx 1) via standard target selection (green box) & complete screen 2
  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.getters["storyteller/isActionComplete"], true);
  assert.deepEqual(
    store.getters["storyteller/currentSelection"].playerIndexes,
    [1],
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], []);
  assert.deepEqual(store.getters["storyteller/referenceHighlight"], {
    team: "",
    playerIndexes: [],
  });

  store.dispatch("storyteller/completeNightStep", widowStep);
  assert.notEqual(store.getters["storyteller/currentStep"]?.id, widowStep.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify,
    null,
  );
  assert.equal(
    getWidowKnowsPlayerIndex(store.state.players.players, store.state.roles),
    1,
  );

  // Poison survives dusk into night 2
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    true,
  );

  // If Widow dies, sourceBound poison clears
  store.commit("players/update", {
    player: store.state.players.players[3],
    property: "isDead",
    value: true,
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });
  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    false,
  );

  // Self-poison case: Widow chooses herself (idx 3) -> skips screen 2, nobody knows
  const selfPoisonStore = createTestStore("luf", [
    "balloonist",
    "savant",
    "mutant",
    "widow",
    "leviathan",
  ]);
  selfPoisonStore.dispatch("storyteller/startGame");
  const selfStep = selfPoisonStore.getters["storyteller/currentStep"];
  assert.equal(selfStep.roleId, "widow");

  selfPoisonStore.dispatch("storyteller/selectPlayer", 3);
  selfPoisonStore.dispatch("storyteller/completeNightStep", selfStep);

  assert.equal(
    isPlayerPoisoned(
      selfPoisonStore.state.players.players[3],
      selfPoisonStore.state.roles,
    ),
    true,
  );
  assert.notEqual(
    selfPoisonStore.getters["storyteller/currentStep"]?.id,
    selfStep.id,
  );
  assert.equal(
    selfPoisonStore.getters["storyteller/currentSelection"].followUpNotify,
    null,
  );
  assert.equal(
    getWidowKnowsPlayerIndex(
      selfPoisonStore.state.players.players,
      selfPoisonStore.state.roles,
    ),
    -1,
  );
});

test("5. LUF Cannibal gains good executee ability and becomes poisoned on evil executee", () => {
  const store = createTestStore("luf", [
    "cannibal",
    "balloonist",
    "widow",
    "mutant",
    "leviathan",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Execute Balloonist (idx 1, good)
  executeDayPlayer(store, 1);

  const cannibal = store.state.players.players[0];
  assert.equal(cannibal.gainedRole?.id, "balloonist");
  assert.equal(isPlayerPoisoned(cannibal, store.state.roles), false);

  // Next night: Cannibal wakes as Balloonist!
  store.dispatch("storyteller/beginNight");
  const steps = store.getters["storyteller/nightSteps"];
  assert.ok(
    steps.some(
      (s) => s.sourceRoleId === "cannibal" && s.roleId === "balloonist",
    ),
    "Cannibal should wake with Balloonist night step",
  );

  // Next day: execute Widow (idx 2, evil) -> Cannibal becomes poisoned and loses gainedRole
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 2);

  assert.equal(isPlayerPoisoned(cannibal, store.state.roles), true);
  assert.ok(!cannibal.gainedRole?.id);
});

test("6. LUF Goblin claim + execution wins for Evil; unclaimed execution does not", () => {
  const store = createTestStore("luf", [
    "savant",
    "fisherman",
    "mutant",
    "goblin",
    "leviathan",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Unclaimed Goblin executed -> Evil does NOT win
  executeDayPlayer(store, 3);
  assert.notEqual(store.state.storyteller.phase, "ended");

  // Undo execution, then claim Goblin, then execute -> Evil wins!
  store.dispatch("storyteller/undoLastAction");
  store.dispatch("storyteller/toggleGoblinClaim", 3);
  assert.equal(
    hasGoblinClaimed(store.state.players.players[3], store.state.roles),
    true,
  );
  executeDayPlayer(store, 3);
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "邪恶");
  assert.match(store.state.storyteller.resultReason, /哥布林/);
});

test("7. LUF Leviathan day counter, 2nd good execution Evil win, and Day 5 dusk Evil win", () => {
  // Part A: 2nd good execution triggers Evil win
  const storeA = createTestStore("luf", [
    "savant",
    "fisherman",
    "mutant",
    "goblin",
    "leviathan",
  ]);
  storeA.dispatch("storyteller/startGame");
  // Starts directly on Leviathan first night step (teensyville-info is in transition overlay)
  assert.equal(storeA.getters["storyteller/currentStep"]?.roleId, "leviathan");
  storeA.dispatch(
    "storyteller/completeNightStep",
    storeA.getters["storyteller/currentStep"],
  );
  assert.equal(
    getLeviathanDayFromPlayers(
      storeA.state.players.players,
      storeA.state.roles,
    ),
    1,
  );

  storeA.dispatch("storyteller/beginDay");
  // 1st good player executed (idx 0)
  executeDayPlayer(storeA, 0);
  assert.equal(
    countLeviathanGoodExecutions(
      storeA.state.players.players,
      storeA.state.roles,
    ),
    1,
  );
  assert.notEqual(storeA.state.storyteller.phase, "ended");

  // Day 2: 2nd good player executed (idx 1) -> Evil wins!
  storeA.dispatch("storyteller/beginNight");
  assert.ok(
    !storeA.getters["storyteller/nightSteps"].some(
      (s) => s.roleId === "teensyville-info",
    ),
    "teensyville-info should not appear on Night 2+",
  );
  storeA.dispatch(
    "storyteller/completeNightStep",
    storeA.getters["storyteller/currentStep"],
  );
  assert.equal(
    getLeviathanDayFromPlayers(
      storeA.state.players.players,
      storeA.state.roles,
    ),
    2,
  );
  storeA.dispatch("storyteller/beginDay");
  executeDayPlayer(storeA, 1);
  assert.equal(storeA.state.storyteller.phase, "ended");
  assert.equal(storeA.state.storyteller.winner, "邪恶");
  assert.match(storeA.state.storyteller.resultReason, /利维坦/);

  // Part B: Day 5 ends with Leviathan alive -> Evil wins!
  const storeB = createTestStore("luf", [
    "savant",
    "fisherman",
    "mutant",
    "goblin",
    "leviathan",
  ]);
  storeB.dispatch("storyteller/startGame");
  for (let d = 1; d <= 5; d += 1) {
    storeB.dispatch(
      "storyteller/completeNightStep",
      storeB.getters["storyteller/currentStep"],
    );
    storeB.dispatch("storyteller/beginDay");
    assert.equal(storeB.state.storyteller.day, d);
    if (d < 5) {
      storeB.dispatch("storyteller/beginNight");
      assert.notEqual(storeB.state.storyteller.phase, "ended");
    }
  }
  storeB.dispatch("storyteller/beginNight");
  assert.equal(storeB.state.storyteller.phase, "ended");
  assert.equal(storeB.state.storyteller.winner, "邪恶");
  assert.match(storeB.state.storyteller.resultReason, /第五个白天/);
});

test("8. LUF Lunatic Teensyville/Leviathan behavior, Amnesiac, Fisherman, and Artist actions", () => {
  const store = createTestStore("luf", [
    "amnesiac",
    "fisherman",
    "artist",
    "lunatic",
    "leviathan",
  ]);
  const evalN1 = evaluateLunaticNight({
    players: store.state.players.players,
    night: 1,
    nonTravelers: 5,
  });
  assert.equal(evalN1.isTeensyville, true);
  assert.equal(evalN1.isLeviathanGame, true);
  assert.equal(evalN1.showFakeMinionsAndBluffs, false);
  assert.equal(evalN1.needsNightAttackChoice, false);

  store.dispatch("storyteller/startGame");
  const n1Roles = store.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(
    n1Roles.includes("lunatic"),
    "Lunatic wakes on N1 so Demon learns them",
  );
  assert.ok(n1Roles.includes("amnesiac"));

  store.dispatch("storyteller/beginDay");
  // Amnesiac note & guess
  store.dispatch("storyteller/updateAmnesiacNote", "每晚得知邻座阵营");
  assert.equal(store.state.storyteller.amnesiacNote, "每晚得知邻座阵营");
  store.dispatch("storyteller/recordAmnesiacGuess", {
    playerIndex: 0,
    ratingLabel: "热（非常接近）",
  });
  assert.ok(
    store.state.storyteller.events.some((e) =>
      e.text.includes("热（非常接近）"),
    ),
  );

  // Fisherman & Artist once-per-game
  store.dispatch("storyteller/useFishermanAbility", 1);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "fisherman" && r.name === "失去能力",
    ),
  );
  store.dispatch("storyteller/useArtistAbility", 2);
  const artistUsedName = store.state.roles.get("artist").reminders[0];
  assert.ok(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "artist" && r.name === artistUsedName,
    ),
  );

  // Night 2: Lunatic skips in Leviathan game
  store.dispatch("storyteller/beginNight");
  const n2Roles = store.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(
    !n2Roles.includes("lunatic"),
    "Lunatic should not wake on otherNight in Leviathan game",
  );
});

test("9. <=6 players and Teensyville scripts hide demon bluffs and skip minion/demon mutual recognition", () => {
  const tb = editionJSON.find((e) => e.id === "tb");
  const ngj = editionJSON.find((e) => e.id === "ngj");
  const luf = editionJSON.find((e) => e.id === "luf");
  const makeSeats = (count, travelerCount = 0) => [
    ...Array.from({ length: count }, (_, idx) => ({
      name: `玩家${idx + 1}`,
      role: { id: "washerwoman", team: "townsfolk" },
    })),
    ...Array.from({ length: travelerCount }, (_, idx) => ({
      name: `旅行者${idx + 1}`,
      role: { id: "scapegoat", team: "traveler" },
    })),
  ];

  // Standard edition: <=6 non-travelers has no bluffs and no evil recognition
  for (const count of [0, 5, 6]) {
    const seats = makeSeats(count);
    assert.equal(isTeensyvilleGame({ players: seats, edition: tb }), true);
    assert.equal(hasDemonBluffs({ players: seats, edition: tb }), false);
    assert.equal(hasEvilRecognition({ players: seats, edition: tb }), false);
  }

  // 6 non-travelers + 1 traveler = 7 seats total, still Teensyville rules
  const sixPlusTraveler = makeSeats(6, 1);
  assert.equal(countNonTravelers(sixPlusTraveler), 6);
  assert.equal(
    hasDemonBluffs({ players: sixPlusTraveler, edition: tb }),
    false,
  );
  assert.equal(
    hasEvilRecognition({ players: sixPlusTraveler, edition: tb }),
    false,
  );

  // 7+ non-travelers on standard edition: has bluffs and evil recognition
  const sevenPlayers = makeSeats(7);
  assert.equal(
    isTeensyvilleGame({ players: sevenPlayers, edition: tb }),
    false,
  );
  assert.equal(hasDemonBluffs({ players: sevenPlayers, edition: tb }), true);
  assert.equal(
    hasEvilRecognition({ players: sevenPlayers, edition: tb }),
    true,
  );

  // Teensyville editions (NGJ, LUF, custom maxPlayers<=6 or Teensyville name):
  // never have demon bluffs or evil recognition, even if 7 seats exist
  for (const edition of [
    ngj,
    luf,
    { id: "custom", name: "On Thin Ice (Teensyville)" },
    { id: "custom", name: "自定义汀西维尔剧本" },
    { id: "custom", name: "Mini", maxPlayers: 6 },
  ]) {
    assert.equal(isTeensyvilleEdition(edition), true);
    assert.equal(hasDemonBluffs({ players: sevenPlayers, edition }), false);
    assert.equal(hasEvilRecognition({ players: sevenPlayers, edition }), false);
  }

  // Night steps on TB: 6 players skips teensyville-info & recognition; 7 players includes recognition only
  const tb6 = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "butler",
    "poisoner",
    "imp",
  ]);
  tb6.dispatch("storyteller/startGame");
  const tb6Roles = tb6.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(!tb6Roles.includes("teensyville-info"));
  assert.ok(!tb6Roles.includes("minion-info"));
  assert.ok(!tb6Roles.includes("demon-info"));
  assert.equal(tb6Roles[0], "poisoner");

  // With a traveler (firstNight: 1), traveler wakes first directly
  const tb6WithTraveler = createTestStore("tb", [
    "bureaucrat",
    "washerwoman",
    "empath",
    "chef",
    "butler",
    "poisoner",
    "imp",
  ]);
  tb6WithTraveler.dispatch("storyteller/startGame");
  const tb6TravelerRoles = tb6WithTraveler.getters[
    "storyteller/nightSteps"
  ].map((s) => s.roleId);
  assert.ok(!tb6TravelerRoles.includes("teensyville-info"));
  assert.equal(tb6TravelerRoles[0], "bureaucrat");

  const tb7 = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "fortuneteller",
    "butler",
    "poisoner",
    "imp",
  ]);
  tb7.dispatch("storyteller/startGame");
  const tb7Roles = tb7.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(!tb7Roles.includes("teensyville-info"));
  assert.ok(tb7Roles.includes("minion-info"));
  assert.ok(tb7Roles.includes("demon-info"));

  // Teensyville edition even with 7 non-traveler seats never emits minion/demon info or static teensyville-info
  const ngj7 = createTestStore("ngj", [
    "clockmaker",
    "empath",
    "chambermaid",
    "artist",
    "klutz",
    "scarletwoman",
    "imp",
  ]);
  ngj7.dispatch("storyteller/startGame");
  const ngj7Roles = ngj7.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(!ngj7Roles.includes("teensyville-info"));
  assert.ok(!ngj7Roles.includes("minion-info"));
  assert.ok(!ngj7Roles.includes("demon-info"));

  // Lunatic on Teensyville edition never shows fake minions/bluffs
  const evalLuf7 = evaluateLunaticNight({
    players: sevenPlayers,
    night: 1,
    nonTravelers: 7,
    edition: luf,
  });
  assert.equal(evalLuf7.isTeensyville, true);
  assert.equal(evalLuf7.showFakeMinionsAndBluffs, false);
});
