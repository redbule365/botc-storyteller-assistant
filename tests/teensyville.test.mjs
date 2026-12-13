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
import { DEFAULT_ROLE_COPY_ITEMS } from "../plugins/storyteller-assistant/copy/defaults";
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
  assert.equal(SUPPORTED_EDITIONS.length, 4);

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
  assert.deepEqual(getSupportedEditionsForRole(chambermaidRaw), ["ngj"]);
});

test("2. Teensyville 5-6 players skips minion-info & demon-info; Chambermaid counts tonight wakers", () => {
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
  assert.ok(!roleIds.includes("minion-info"), "6-player game skips minion-info");
  assert.ok(!roleIds.includes("demon-info"), "6-player game skips demon-info");
  assert.deepEqual(roleIds, ["empath", "clockmaker", "chambermaid"]);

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
  assert.equal(presets.length, 3);
  assert.ok(presets.find((c) => c.id === "preset_chambermaid_1")?.defaultActive);
});

test("3. LUF Balloonist tracks seen character types and places Seen reminders", () => {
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
  assert.deepEqual(before.seenTeams, []);
  assert.deepEqual(before.unseenTeams, [
    "townsfolk",
    "outsider",
    "minion",
    "demon",
  ]);

  // Select mutant (idx 2, outsider)
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );

  const after = getBalloonistCandidates({
    players: store.state.players.players,
    roles: store.state.roles,
  });
  assert.deepEqual(after.seenTeams, ["outsider"]);
  assert.ok(!after.unseenTeams.includes("outsider"));
  assert.ok(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "balloonist" && r.name === "得知外来者",
    ),
  );
});

test("4. LUF Widow permanent sourceBound poison & Knows good player", () => {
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

  // Poison balloonist (idx 0) and mark savant (idx 1) as Knows
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/setWidowKnowsPlayer", 1);
  store.dispatch("storyteller/completeNightStep", widowStep);

  assert.equal(
    isPlayerPoisoned(store.state.players.players[0], store.state.roles),
    true,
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
  // Complete Leviathan first night step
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
  assert.ok(n1Roles.includes("lunatic"), "Lunatic wakes on N1 so Demon learns them");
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
    store.state.storyteller.events.some((e) => e.text.includes("热（非常接近）")),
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
