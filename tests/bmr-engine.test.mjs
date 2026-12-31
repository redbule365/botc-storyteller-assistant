import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import bmrZhCN from "@/locales/bmr.zh-CN";
import { adjustCompositionForRoles } from "@/roleComposition";
import { canDropPerceivedRoleTarget } from "@/bluffs";
import playersModule from "@/store/modules/players";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import { calculateChambermaidInfo } from "../plugins/storyteller-assistant/engine/roles/chambermaid";
import {
  isSupportedEdition,
  SUPPORTED_EDITION_IDS,
} from "../plugins/storyteller-assistant/editions";
import { DEFAULT_ROLE_COPY_MAP } from "../plugins/storyteller-assistant/copy/defaults";
import {
  getPlayerAlignment,
  getReminderDefinition,
  isPlayerDrunk,
  isPlayerExorcised,
  isPlayerPoisoned,
  isPlayerProtectedByInnkeeper,
  isPlayerProtectedByTeaLady,
  isPlayerSurvivesExecution,
  isZombuulFakeDead,
} from "../plugins/storyteller-assistant/engine/rules";
import {
  didLunaticChooseNoTargetTonight,
  evaluateLunaticNight,
  getLunaticAttackIndexes,
} from "../plugins/storyteller-assistant/engine/roles/lunatic";
import { isPoCharged } from "../plugins/storyteller-assistant/engine/roles/bmrDemons";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { getProjectCueConfig } from "../plugins/storyteller-assistant/cue/storage";

Vue.use(Vuex);

const buildBmrRolesMap = () => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === "bmr")
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createBmrStore = (roleIds = []) => {
  const roles = buildBmrRolesMap();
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
      edition: { id: "bmr", name: "黯月初升", isOfficial: true },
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
      isMarked: false,
    }));
    store.commit("players/set", players);
    store.commit("players/initializeAlignments");
  }
  return store;
};

const advanceUntilRole = (store, roleId) => {
  let guard = 0;
  while (guard < 40) {
    const step = store.getters["storyteller/currentStep"];
    if (!step) return null;
    if (step.roleId === roleId) return step;
    store.dispatch("storyteller/skipNightStep", step);
    guard += 1;
  }
  return null;
};

const executeDayPlayer = (store, targetIndex, options = {}) => {
  store.dispatch("storyteller/beginDayExecution");
  store.dispatch("storyteller/selectPlayer", targetIndex);
  store.dispatch("storyteller/confirmDayExecution", options);
};

test("1. BMR edition registration, 25 base roles localization, copy defaults, and Godfather composition", () => {
  assert.ok(isSupportedEdition("bmr"));
  assert.ok(SUPPORTED_EDITION_IDS.includes("bmr"));

  const bmrBaseRoles = rolesJSON.filter(
    (r) => r.edition === "bmr" && r.team !== "traveler",
  );
  assert.equal(bmrBaseRoles.length, 25);

  bmrBaseRoles.forEach((raw) => {
    const localized = localizeRole(raw);
    assert.ok(bmrZhCN[raw.id], `Missing zh-CN locale for ${raw.id}`);
    assert.ok(
      /[\u4e00-\u9fa5]/.test(localized.name),
      `BMR role ${raw.id} should have Chinese name`,
    );
    if (raw.firstNight || raw.otherNight) {
      assert.ok(
        DEFAULT_ROLE_COPY_MAP[raw.id],
        `BMR night role ${raw.id} should appear in DEFAULT_ROLE_COPY_MAP`,
      );
    }
  });

  // Godfather adjusts outsiders (-1 when >0, +1 when 0)
  const comp7 = adjustCompositionForRoles(
    { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
    { godfather: 1 },
  );
  assert.equal(comp7.outsider, 1);
  assert.equal(comp7.townsfolk, 4);

  const comp8 = adjustCompositionForRoles(
    { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
    { godfather: 1 },
  );
  assert.equal(comp8.outsider, 0);
  assert.equal(comp8.townsfolk, 6);
});

test("2. Grandmother first-night grandchild, cue card, and other-night demon-kill cascade", () => {
  const store = createBmrStore([
    "grandmother",
    "pacifist",
    "chambermaid",
    "gossip",
    "fool",
    "godfather",
    "shabaloth",
  ]);
  store.dispatch("storyteller/startGame");

  const gmFN = advanceUntilRole(store, "grandmother");
  assert.ok(gmFN);
  store.dispatch("storyteller/selectPlayer", 1); // Pacifist is Grandchild
  const cueCards = buildStepPresetCards({
    step: gmFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.ok(cueCards.some((c) => c.id === "preset_grandmother_grandchild"));
  assert.equal(cueCards[0].roles[0].id, "pacifist");

  store.dispatch("storyteller/completeNightStep", gmFN);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );

  // Night 2: Shabaloth kills Grandchild (1) & Chambermaid (2) -> Grandmother (0) dies immediately with delayed animation, no otherNight step!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  const shabStep = advanceUntilRole(store, "shabaloth");
  assert.ok(shabStep);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/completeNightStep", shabStep);
  assert.equal(store.state.players.players[1].isDead, true);
  assert.equal(store.state.players.players[2].isDead, true);
  assert.equal(store.state.players.players[0].isDead, true);
  assert.ok(
    store.state.players.players[0].reminders.some(
      (r) => r.role === "grandmother" && r.effect === "grandmotherDead",
    ),
  );
  const gmKey =
    store.state.players.players[0].storytellerId ||
    store.state.players.players[0].id ||
    "0";
  const gcKey =
    store.state.players.players[1].storytellerId ||
    store.state.players.players[1].id ||
    "1";
  assert.equal(
    store.state.storyteller.demonKillAnimations[gcKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.demonKillAnimations[gmKey]?.stage,
    "waiting",
  );

  const gmON = store.getters["storyteller/nightSteps"].find(
    (s) => s.roleId === "grandmother",
  );
  assert.equal(gmON, undefined, "Grandmother should not have an otherNight step");
  store.commit("storyteller/clearDemonKillAnimations");
});

test("3. Sailor drunk self/target choice & death immunity (night and execution)", () => {
  const store = createBmrStore([
    "sailor",
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Night 1: Sailor chooses Pacifist (good -> default target drunk)
  const sailorFN = advanceUntilRole(store, "sailor");
  assert.ok(sailorFN);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.getters["storyteller/currentSelection"].bmrOption, "target");
  store.dispatch("storyteller/completeNightStep", sailorFN);
  assert.equal(isPlayerDrunk(store.state.players.players[1], store.state.roles), true);
  assert.equal(isPlayerDrunk(store.state.players.players[0], store.state.roles), false);

  // Day 1: Executing sober Sailor -> Sailor survives execution!
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 0);
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.state.storyteller.dayExecutions.length, 1);

  // Night 2: Sailor picks Po (evil -> default self drunk), then Po kills drunk Sailor -> dies!
  store.dispatch("storyteller/beginNight");
  // Previous dusk expired sailor drunk on Pacifist
  assert.equal(isPlayerDrunk(store.state.players.players[1], store.state.roles), false);

  const sailorN2 = advanceUntilRole(store, "sailor");
  store.dispatch("storyteller/selectPlayer", 6); // evil Po -> Sailor becomes drunk
  assert.equal(store.getters["storyteller/currentSelection"].bmrOption, "self");
  store.dispatch("storyteller/completeNightStep", sailorN2);
  assert.equal(isPlayerDrunk(store.state.players.players[0], store.state.roles), true);

  const poN2 = advanceUntilRole(store, "po");
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", poN2);
  assert.equal(
    store.state.players.players[0].isDead,
    true,
    "Drunk Sailor should die when attacked by Demon",
  );
});

test("4. Innkeeper 2 protections + 1 drunk & Tea Lady dynamic neighbor protection", () => {
  const store = createBmrStore([
    "pacifist",
    "tealady",
    "innkeeper",
    "gossip",
    "gambler",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Tea Lady (1) has good neighbors Pacifist (0) and Innkeeper (2) -> both protected!
  assert.equal(isPlayerProtectedByTeaLady(store.state.players.players[0], store.state.roles), true);
  assert.equal(isPlayerProtectedByTeaLady(store.state.players.players[2], store.state.roles), true);

  store.dispatch("storyteller/beginDay");
  // Executing Tea Lady protected neighbor Pacifist (0) -> survives!
  executeDayPlayer(store, 0);
  assert.equal(store.state.players.players[0].isDead, false);

  // Night 2: Innkeeper (2) protects Gossip (3) & Gambler (4), makes Gambler (4) drunk
  store.dispatch("storyteller/beginNight");
  const ikStep = advanceUntilRole(store, "innkeeper");
  assert.ok(ikStep);
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/selectPlayer", 4);
  store.commit("storyteller/setSelectionBmrSecondaryIndex", {
    stepId: ikStep.id,
    playerIndex: 4,
  });
  store.dispatch("storyteller/completeNightStep", ikStep);

  assert.equal(isPlayerProtectedByInnkeeper(store.state.players.players[3], store.state.roles), true);
  assert.equal(isPlayerProtectedByInnkeeper(store.state.players.players[4], store.state.roles), true);
  assert.equal(isPlayerDrunk(store.state.players.players[4], store.state.roles), true);

  // Po attacks Innkeeper-protected Gossip (3) -> survives!
  const poStep = advanceUntilRole(store, "po");
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/completeNightStep", poStep);
  assert.equal(store.state.players.players[3].isDead, false);

  // Dawn clears Innkeeper protection; drunk lasts until dusk
  store.dispatch("storyteller/beginDay");
  assert.equal(isPlayerProtectedByInnkeeper(store.state.players.players[3], store.state.roles), false);
  assert.equal(isPlayerDrunk(store.state.players.players[4], store.state.roles), true);
});

test("5. Exorcist different-from-last-night, suppresses Demon wake, and Chambermaid wake count", () => {
  const store = createBmrStore([
    "exorcist",
    "chambermaid",
    "pacifist",
    "gossip",
    "tinker",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  // Exorcist picks Demon Po (6)
  const exStep = advanceUntilRole(store, "exorcist");
  assert.ok(exStep);
  const progressBeforeExorcist = { ...store.getters["storyteller/progress"] };
  store.dispatch("storyteller/selectPlayer", 6);
  const screen1Cues = buildStepPresetCards({
    step: exStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.equal(screen1Cues.length, 0, "Screen 1 should not show Demon notify card yet");

  // First confirm transitions to Screen 2 (wake Demon to inform who Exorcist is) without +1 progress
  store.dispatch("storyteller/completeNightStep", exStep);
  assert.equal(store.getters["storyteller/currentStep"]?.id, exStep.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "exorcist",
  );
  assert.equal(
    store.getters["storyteller/progress"].current,
    progressBeforeExorcist.current,
    "Top-left progress.current must not +1 on Exorcist screen 2",
  );
  assert.ok(
    store.getters["storyteller/progress"].total <= progressBeforeExorcist.total,
    "Top-left progress.total must not +1 on Exorcist screen 2",
  );
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [6]);
  assert.deepEqual(
    store.getters["storyteller/referenceHighlight"].playerIndexes,
    [0],
  );
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), false);
  const exCues = buildStepPresetCards({
    step: store.getters["storyteller/currentStep"],
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.ok(exCues.some((c) => c.id === "preset_exorcist_notify_demon"));

  // Undo on Screen 2 returns to Screen 1 cleanly
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.getters["storyteller/currentStep"]?.id, exStep.id);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify,
    null,
  );
  assert.equal(isPlayerExorcised(store.state.players.players[6], store.state.roles), false);

  // Re-confirm Screen 1 -> Screen 2, then confirm Screen 2 to finish Exorcist step
  store.dispatch("storyteller/completeNightStep", exStep);
  assert.equal(
    store.getters["storyteller/currentSelection"].followUpNotify?.kind,
    "exorcist",
  );
  store.dispatch(
    "storyteller/completeNightStep",
    store.getters["storyteller/currentStep"],
  );
  assert.notEqual(store.getters["storyteller/currentStep"]?.id, exStep.id);

  assert.equal(isPlayerExorcised(store.state.players.players[6], store.state.roles), true);

  // Po (6) should NOT appear in remaining night steps!
  const remainingRoles = store.getters["storyteller/remainingNightSteps"].map((s) => s.roleId);
  assert.ok(!remainingRoles.includes("po"), "Exorcised Demon must not wake tonight");

  // Complete passive ST step (Gossip skip); Tinker is now an instant event, not a night step
  const gossipStep = advanceUntilRole(store, "gossip");
  store.dispatch("storyteller/skipNightStep", gossipStep);
  assert.ok(
    !store.getters["storyteller/remainingNightSteps"].some(
      (s) => s.roleId === "tinker",
    ),
    "Tinker should not appear in otherNight steps",
  );

  // Chambermaid: Exorcist (0) woke, Po (6) did NOT wake due to own ability!
  const woke = store.getters["storyteller/wokeTonightPlayerIndexes"];
  assert.ok(woke.includes(0), "Exorcist woke tonight");
  assert.ok(!woke.includes(6), "Exorcised Demon did not wake for own ability");
  assert.ok(!woke.includes(3), "Gossip passive step must not count as waking");

  // Night 3: Exorcist cannot pick Po (6) two nights in a row!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  const exN3 = advanceUntilRole(store, "exorcist");
  assert.ok(exN3);
  assert.equal(store.getters["storyteller/canSelectPlayer"](6), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
});

test("6. Gambler right vs wrong guess & Gossip day statement + night kill", () => {
  const store = createBmrStore([
    "gambler",
    "gossip",
    "pacifist",
    "fool",
    "chambermaid",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Mark Gossip statement true during Day 1
  store.dispatch("storyteller/toggleGossipStatement", true);
  assert.equal(store.state.storyteller.gossipStatementTrue, true);

  store.dispatch("storyteller/beginNight");
  // Gambler guesses Pacifist (2) wrongly as "fool" -> Gambler (0) dies!
  const gamblerStep = advanceUntilRole(store, "gambler");
  assert.ok(gamblerStep);
  store.dispatch("storyteller/selectPlayer", 2);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: gamblerStep.id,
    characterId: "fool",
  });
  store.dispatch("storyteller/completeNightStep", gamblerStep);
  assert.equal(store.state.players.players[0].isDead, true);

  // Gossip confirms statement true & picks Fool (3) -> Fool uses first-death immunity & survives!
  const gossipStep = advanceUntilRole(store, "gossip");
  assert.ok(gossipStep);
  store.commit("storyteller/confirmSelectionAbility", gossipStep.id);
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/completeNightStep", gossipStep);
  assert.equal(store.state.players.players[3].isDead, false);
  assert.ok(
    store.state.players.players[3].reminders.some(
      (r) => r.role === "fool" && r.name === "失去能力",
    ),
  );
});

test("7. Courtier 3-night/3-day drunk countdown & Professor resurrection", () => {
  const store = createBmrStore([
    "courtier",
    "professor",
    "pacifist",
    "gossip",
    "chambermaid",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Night 1: Courtier chooses "po" -> Po gets 醉酒3 and Courtier gets 失去能力
  const courtierStep = advanceUntilRole(store, "courtier");
  assert.ok(courtierStep);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: courtierStep.id,
    characterId: "po",
  });
  store.dispatch("storyteller/completeNightStep", courtierStep);

  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), true);
  assert.ok(store.state.players.players[6].reminders.some((r) => r.name === "醉酒3"));
  assert.ok(store.state.players.players[0].reminders.some((r) => r.name === "失去能力"));

  // Day 1: Execute Pacifist (2) so Professor can resurrect them on Night 2
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 2);
  assert.equal(store.state.players.players[2].isDead, true);

  // Night 2: Courtier drunk ticks 3 -> 2; Courtier does NOT wake again
  store.dispatch("storyteller/beginNight");
  assert.ok(store.state.players.players[6].reminders.some((r) => r.name === "醉酒2"));
  assert.ok(
    !store.getters["storyteller/nightSteps"].some((s) => s.roleId === "courtier"),
  );

  // Professor resurrects dead Townsfolk Pacifist (2)
  const profStep = advanceUntilRole(store, "professor");
  assert.ok(profStep);
  store.commit("storyteller/confirmSelectionAbility", profStep.id);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), false); // alive not selectable
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/completeNightStep", profStep);
  assert.equal(store.state.players.players[2].isDead, false);

  // Night 3: ticks 2 -> 1
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  assert.ok(store.state.players.players[6].reminders.some((r) => r.name === "醉酒1"));

  // Night 4: expires! Po is sober again!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), false);
});

test("8. Minstrel Minion execution -> everyone else drunk until dusk tomorrow; Pacifist & DA execution survival", () => {
  const store = createBmrStore([
    "minstrel",
    "pacifist",
    "chambermaid",
    "gossip",
    "devilsadvocate",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Night 1: DA protects Godfather (5)
  const daStep = advanceUntilRole(store, "devilsadvocate");
  store.dispatch("storyteller/selectPlayer", 5);
  store.dispatch("storyteller/completeNightStep", daStep);
  assert.equal(isPlayerSurvivesExecution(store.state.players.players[5], store.state.roles), true);

  // Day 1: Execute DA-protected Godfather (5) -> survives! Minstrel does NOT trigger!
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 5);
  assert.equal(store.state.players.players[5].isDead, false);
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), false);

  // Night 2 -> Day 2: Execute Pacifist-saved Chambermaid (2) -> survives!
  store.dispatch("storyteller/beginNight");
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 2, { pacifistSaves: true });
  assert.equal(store.state.players.players[2].isDead, false);

  // Night 3 -> Day 3: Execute Godfather (5) WITHOUT DA protection -> dies & Minstrel triggers!
  store.dispatch("storyteller/beginNight");
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 5);
  assert.equal(store.state.players.players[5].isDead, true);
  assert.equal(isPlayerDrunk(store.state.players.players[0], store.state.roles), false); // Minstrel sober!
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), true); // Po drunk!
  assert.equal(isPlayerDrunk(store.state.players.players[2], store.state.roles), true); // Chambermaid drunk!

  // Night 4 (same night after execution): still drunk!
  store.dispatch("storyteller/beginNight");
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), true);

  // Day 4: still drunk!
  store.dispatch("storyteller/beginDay");
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), true);

  // Night 5 (dusk tomorrow): Minstrel drunk expires!
  store.dispatch("storyteller/beginNight");
  assert.equal(isPlayerDrunk(store.state.players.players[6], store.state.roles), false);
});

test("9. Tinker day/night death, Moonchild public choice -> good target dies tonight, and Godfather outsider death trigger", () => {
  const store = createBmrStore([
    "tinker",
    "moonchild",
    "pacifist",
    "chambermaid",
    "gossip",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Godfather FN cue card lists Tinker & Moonchild
  const gfFN = advanceUntilRole(store, "godfather");
  assert.ok(gfFN);
  const gfCues = buildStepPresetCards({
    step: gfFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.equal(gfCues[0].roles.length, 2);
  const gfBoundCues = buildStepPresetCards({
    step: gfFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: [
      {
        id: "godfather_outsiders",
        title: "教父得知在场外来者",
        content: "在场外来者：\n{{outsiderRoles}}",
        boundRoles: ["godfather"],
        showTokens: true,
        tokenRoles: [],
      },
    ],
  });
  assert.equal(gfBoundCues[0].roles.length, 2);
  assert.match(gfBoundCues[0].content, /修补匠/);
  assert.match(gfBoundCues[0].content, /月之子/);
  store.dispatch("storyteller/completeNightStep", gfFN);

  // Day 1: Tinker dies during Day via instant event -> triggers Godfather's 死于今日!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/openTinkerPanel");
  assert.equal(store.getters["storyteller/isTinkerPanelActive"], true);
  store.dispatch("storyteller/confirmTinkerDeath");
  assert.equal(store.state.players.players[0].isDead, true);

  // Execute Moonchild (1) -> Moonchild publicly picks good Pacifist (2)
  executeDayPlayer(store, 1);
  assert.equal(store.state.players.players[1].isDead, true);
  store.dispatch("storyteller/beginDayMoonchild", 1);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/confirmDayMoonchild");

  // Night 2: Godfather wakes (because Outsider died today) AND Moonchild resolves killing Pacifist (2)
  store.dispatch("storyteller/beginNight");
  const gfN2 = advanceUntilRole(store, "godfather");
  assert.ok(gfN2, "Godfather should wake after Outsider died today");
  store.dispatch("storyteller/selectPlayer", 3); // kill Chambermaid (3)
  store.dispatch("storyteller/completeNightStep", gfN2);
  assert.equal(store.state.players.players[3].isDead, true);

  const mcN2 = advanceUntilRole(store, "moonchild");
  assert.ok(mcN2, "Moonchild should resolve target tonight");
  assert.equal(mcN2.playerWoke, false);
  store.dispatch("storyteller/completeNightStep", mcN2);
  assert.equal(store.state.players.players[2].isDead, true);
});

test("10. Goon first-chooser drunk + alignment flip + Assassin still kills Goon (and bypasses Sailor/Fool/Zombuul)", () => {
  const store = createBmrStore([
    "goon",
    "sailor",
    "fool",
    "pacifist",
    "chambermaid",
    "assassin",
    "zombuul",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  // Assassin (5) targets Goon (0) -> Goon triggers (Assassin becomes drunk, Goon turns EVIL), AND Assassin still kills Goon!
  const assassinStep = advanceUntilRole(store, "assassin");
  assert.ok(assassinStep);
  store.commit("storyteller/confirmSelectionAbility", assassinStep.id);
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", assassinStep);

  assert.equal(store.state.players.players[0].isDead, true, "Assassin kills Goon even though Goon makes Assassin drunk");
  assert.ok(
    store.state.players.players[0].reminders.some(
      (r) => r.role === "assassin" && r.name === "死亡",
    ),
  );
  assert.equal(getPlayerAlignment(store.state.players.players[0]), "evil");
  assert.equal(isPlayerDrunk(store.state.players.players[5], store.state.roles), true);
  assert.ok(
    store.state.players.players[5].reminders.some(
      (r) => r.role === "assassin" && r.name === "失去能力",
    ),
  );

  // Test Assassin bypassing Sailor protection in a fresh game
  const store2 = createBmrStore([
    "sailor",
    "fool",
    "pacifist",
    "chambermaid",
    "gossip",
    "assassin",
    "zombuul",
  ]);
  store2.dispatch("storyteller/startGame");
  store2.dispatch("storyteller/beginDay");
  store2.dispatch("storyteller/beginNight");

  const ass2 = advanceUntilRole(store2, "assassin");
  store2.commit("storyteller/confirmSelectionAbility", ass2.id);
  store2.dispatch("storyteller/selectPlayer", 0); // sober Sailor
  store2.dispatch("storyteller/completeNightStep", ass2);
  assert.equal(
    store2.state.players.players[0].isDead,
    true,
    "Assassin must bypass Sailor immunity",
  );
});

test("11. Zombuul first fake death, counts as alive demon, wakes only when no one died today, dies truly on 2nd execution + Mastermind extra day", () => {
  const store = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "fool",
    "mastermind",
    "zombuul",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Day 1: Execute Zombuul (6) first time -> enters fake death! Game does NOT end, Mastermind does NOT trigger!
  executeDayPlayer(store, 6);
  assert.equal(store.state.players.players[6].isDead, true);
  assert.equal(isZombuulFakeDead(store.state.players.players[6], store.state.roles), true);
  assert.notEqual(store.state.storyteller.phase, "ended");
  assert.equal(store.getters["storyteller/isMastermindActive"], false);

  // Night 2: Someone died today (Zombuul fake death counts!) -> Zombuul does NOT wake!
  store.dispatch("storyteller/beginNight");
  assert.ok(
    !store.getters["storyteller/nightSteps"].some((s) => s.roleId === "zombuul"),
    "Zombuul should not wake after someone died today",
  );

  // Day 2: Peaceful day -> Night 3: Fake-dead Zombuul WAKES and kills Gambler (3)!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  const zStep = advanceUntilRole(store, "zombuul");
  assert.ok(zStep, "Fake-dead Zombuul should wake when no one died today");
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/completeNightStep", zStep);
  assert.equal(store.state.players.players[3].isDead, true);

  // Day 3: Execute fake-dead Zombuul (6) a SECOND time -> truly dies -> Mastermind triggers!
  store.dispatch("storyteller/beginDay");
  executeDayPlayer(store, 6);
  assert.equal(isZombuulFakeDead(store.state.players.players[6], store.state.roles), false);
  assert.notEqual(store.state.storyteller.phase, "ended", "Mastermind keeps game alive for 1 extra day");
  assert.equal(store.getters["storyteller/isMastermindActive"], true);

  // Extra Night 4 -> Mastermind Day 4
  store.dispatch("storyteller/beginNight");
  store.dispatch("storyteller/beginDay");
  assert.equal(store.getters["storyteller/isMastermindDay"], true);

  // Test Branch A: Executing a Good player on Mastermind Day -> Evil wins!
  executeDayPlayer(store, 0);
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "邪恶");
  assert.match(store.state.storyteller.resultReason, /主谋日/);

  // Undo reverts Mastermind Day execution cleanly!
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.storyteller.phase, "day");
  assert.equal(store.getters["storyteller/isMastermindDay"], true);

  // Test Branch B: Peaceful Mastermind Day entering night -> Good wins!
  store.dispatch("storyteller/beginNight");
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "善良");
});

test("12. Pukka FN poison + ON kill previous (kills poisoned Sailor, blocked by Tea Lady) & Shabaloth 2 kills + regurgitation", () => {
  // Pukka vs Sailor
  const storeP = createBmrStore([
    "sailor",
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "godfather",
    "pukka",
  ]);
  storeP.dispatch("storyteller/startGame");
  const pukkaFN = advanceUntilRole(storeP, "pukka");
  assert.ok(pukkaFN);
  storeP.dispatch("storyteller/selectPlayer", 0); // poison Sailor
  storeP.dispatch("storyteller/completeNightStep", pukkaFN);
  assert.equal(isPlayerPoisoned(storeP.state.players.players[0], storeP.state.roles), true);
  assert.equal(storeP.state.players.players[0].isDead, false);

  storeP.dispatch("storyteller/beginDay");
  storeP.dispatch("storyteller/beginNight");
  const pukkaN2 = advanceUntilRole(storeP, "pukka");
  storeP.dispatch("storyteller/selectPlayer", 1); // poison Pacifist -> poisoned Sailor dies & becomes healthy!
  storeP.dispatch("storyteller/completeNightStep", pukkaN2);
  assert.equal(storeP.state.players.players[0].isDead, true, "Poisoned Sailor should die to Pukka");
  assert.equal(isPlayerPoisoned(storeP.state.players.players[0], storeP.state.roles), false);
  assert.equal(isPlayerPoisoned(storeP.state.players.players[1], storeP.state.roles), true);

  // Shabaloth 2 kills + next-night regurgitation
  const storeS = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "fool",
    "godfather",
    "shabaloth",
  ]);
  storeS.dispatch("storyteller/startGame");
  storeS.dispatch("storyteller/beginDay");
  storeS.dispatch("storyteller/beginNight");

  const shabN2 = advanceUntilRole(storeS, "shabaloth");
  storeS.dispatch("storyteller/selectPlayer", 0);
  storeS.dispatch("storyteller/selectPlayer", 1);
  storeS.dispatch("storyteller/completeNightStep", shabN2);
  assert.equal(storeS.state.players.players[0].isDead, true);
  assert.equal(storeS.state.players.players[1].isDead, true);

  storeS.dispatch("storyteller/beginDay");
  storeS.dispatch("storyteller/beginNight");
  const shabN3 = advanceUntilRole(storeS, "shabaloth");
  // Regurgitate player 0 while killing players 2 & 3
  storeS.commit("storyteller/setSelectionBmrSecondaryIndex", {
    stepId: shabN3.id,
    playerIndex: 0,
  });
  storeS.dispatch("storyteller/selectPlayer", 2);
  storeS.dispatch("storyteller/selectPlayer", 3);
  storeS.dispatch("storyteller/completeNightStep", shabN3);
  assert.equal(storeS.state.players.players[0].isDead, false, "Regurgitated player should revive");
  assert.equal(storeS.state.players.players[2].isDead, true);
  assert.equal(storeS.state.players.players[3].isDead, true);
});

test("13. Po charge -> 3 kills & Lunatic BMR 7+ night attack markers cleared after real Demon acts", () => {
  const store = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "lunatic",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // First Night: Lunatic should wake BEFORE demon-info (order 7.5 < 8)
  const fnOrder = store.getters["storyteller/nightSteps"].map((s) => s.roleId);
  assert.ok(
    fnOrder.indexOf("lunatic") < fnOrder.indexOf("demon-info"),
    "Lunatic should wake before demon-info on First Night",
  );

  // Night 2: Lunatic (perceiving uncharged Po) chooses 1 target (never kills them!), real Demon Po chooses to CHARGE
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  const lunaticN2 = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticN2);
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", lunaticN2);

  assert.equal(store.state.players.players[0].isDead, false, "Lunatic must not kill");
  assert.deepEqual(getLunaticAttackIndexes(store.state.players.players, store.state.roles), [0]);

  // Po step sees Lunatic attack cue preset & chooses charge!
  const poN2 = advanceUntilRole(store, "po");
  assert.ok(poN2);
  const poCues = buildStepPresetCards({
    step: poN2,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.ok(poCues.some((c) => c.sourceCardId === "lunatic_attack_to_demon"));
  const poAttackCard = poCues.find((c) => c.sourceCardId === "lunatic_attack_to_demon");
  assert.ok(poAttackCard.content.includes("疯子选择了"));
  assert.ok(!poAttackCard.content.includes("今晚"));

  store.commit("storyteller/setSelectionBmrOption", {
    stepId: poN2.id,
    option: "charge",
  });
  assert.equal(store.getters["storyteller/isActionComplete"], true);
  store.dispatch("storyteller/completeNightStep", poN2);

  assert.equal(isPoCharged(store.state.players.players[6], store.state.roles), true);
  assert.deepEqual(
    getLunaticAttackIndexes(store.state.players.players, store.state.roles),
    [],
    "Lunatic attack markers should clear after real Demon finishes",
  );

  // Night 3: Charged Po requires 3 targets and kills all 3, then clears charge!
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  const poN3 = advanceUntilRole(store, "po");
  assert.equal(poN3.poCharged, true);
  assert.equal(poN3.action.players, 3);
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.getters["storyteller/isActionComplete"], false);
  store.dispatch("storyteller/selectPlayer", 2);
  assert.equal(store.getters["storyteller/isActionComplete"], true);
  store.dispatch("storyteller/completeNightStep", poN3);

  assert.equal(store.state.players.players[0].isDead, true);
  assert.equal(store.state.players.players[1].isDead, true);
  assert.equal(store.state.players.players[2].isDead, true);
  assert.equal(isPoCharged(store.state.players.players[6], store.state.roles), false);
});

test("14. Grandmother setup grandchild selection, good-only constraint, and first-night prefill", () => {
  const store = createBmrStore([
    "grandmother",
    "pacifist",
    "chambermaid",
    "gossip",
    "fool",
    "godfather",
    "shabaloth",
  ]);
  store.dispatch("storyteller/beginGrandchildConfiguration");
  assert.equal(store.state.storyteller.selectingGrandchild, true);

  const canSelect = store.getters["storyteller/canSelectPlayer"];
  assert.equal(canSelect(0), false, "Grandmother cannot select self");
  assert.equal(canSelect(1), true, "Good townsfolk is selectable");
  assert.equal(canSelect(5), false, "Evil minion is not selectable in setup");
  assert.equal(canSelect(6), false, "Evil demon is not selectable in setup");

  store.dispatch("storyteller/selectPlayer", 5);
  assert.equal(store.state.storyteller.selectingGrandchild, true, "Invalid evil target is ignored");

  store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.state.storyteller.selectingGrandchild, false);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );

  store.dispatch("storyteller/startGame");
  const gmFN = advanceUntilRole(store, "grandmother");
  assert.ok(gmFN);
  assert.deepEqual(store.getters["storyteller/currentSelection"].playerIndexes, [1]);

  const cueCards = buildStepPresetCards({
    step: gmFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.ok(cueCards.some((c) => c.id === "preset_grandmother_grandchild"));
  assert.equal(cueCards[0].roles[0].id, "pacifist");

  store.dispatch("storyteller/completeNightStep", gmFN);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );
});

test("15. Drunk disguised as Grandmother can configure grandchild in setup", () => {
  const store = createBmrStore([
    "pacifist",
    "pacifist",
    "chambermaid",
    "gossip",
    "fool",
    "godfather",
    "shabaloth",
  ]);
  const rawDrunk = rolesJSON.find((r) => r.id === "drunk");
  const drunkRole = localizeRole(rawDrunk);
  store.state.roles.set("drunk", drunkRole);
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "role",
    value: drunkRole,
  });
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "grandmother",
  });

  store.dispatch("storyteller/beginGrandchildConfiguration");
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
  assert.equal(
    store.getters["storyteller/canSelectPlayer"](5),
    true,
    "Drunk Grandmother can select evil non-traveler for false info",
  );

  store.dispatch("storyteller/selectPlayer", 5);
  assert.equal(store.state.storyteller.selectingGrandchild, false);
  assert.ok(
    store.state.players.players[5].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );

  // Re-clicking the currently selected Grandchild clears the reminder
  store.dispatch("storyteller/beginGrandchildConfiguration");
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], [
    5,
  ]);
  store.dispatch("storyteller/selectPlayer", 5);
  assert.equal(store.state.storyteller.selectingGrandchild, false);
  assert.equal(
    store.state.players.players[5].reminders.some(
      (r) => r.role === "grandmother",
    ),
    false,
  );

  // Changing Drunk disguise away from Grandmother clears any placed Grandchild reminder
  store.dispatch("storyteller/beginGrandchildConfiguration");
  store.dispatch("storyteller/selectPlayer", 2);
  assert.ok(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );
  store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "fool",
  });
  assert.equal(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "grandmother",
    ),
    false,
  );
});

test("16. Lunatic cognitive override setup keeps Lunatic step (never executes real Demon kill/poison)", () => {
  const store = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "lunatic",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "pukka",
  });
  const lunaticPlayer = store.state.players.players[4];
  assert.equal(lunaticPlayer.role.id, "lunatic");
  assert.equal(lunaticPlayer.gainedRole.id, "pukka");

  // Undo restores Lunatic gainedRole cleanly
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[4].gainedRole?.id || "", "");

  // Re-configure Lunatic to perceive self as Pukka
  store.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "pukka",
  });
  store.dispatch("storyteller/startGame");

  const fnSteps = store.getters["storyteller/nightSteps"];
  const lunaticFN = fnSteps.find((s) => s.sourcePlayerIndex === 4);
  assert.ok(lunaticFN, "Lunatic should have a First Night step");
  assert.equal(lunaticFN.roleId, "lunatic", "Must remain lunatic step, not pukka");
  assert.equal(lunaticFN.roleName, "疯子（普卡）");
  assert.equal(lunaticFN.action?.selectionMode, "lunatic");
  assert.equal(lunaticFN.action?.players, 1);

  // Lunatic picks target 0 on N1: must only place lunatic attack marker, NOT Pukka poison!
  const stepN1 = advanceUntilRole(store, "lunatic");
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", stepN1);
  assert.deepEqual(
    getLunaticAttackIndexes(store.state.players.players, store.state.roles),
    [0],
  );
  assert.equal(
    store.state.players.players[0].reminders.some((r) => r.role === "pukka"),
    false,
    "Lunatic must never apply real Pukka poison",
  );
  assert.equal(store.state.players.players[0].isDead, false);

  // Night 2: Lunatic still runs as lunatic step, not Pukka
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  const lunaticN2 = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticN2);
  assert.equal(lunaticN2.roleId, "lunatic");
  assert.equal(lunaticN2.roleName, "疯子（普卡）");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/completeNightStep", lunaticN2);
  assert.equal(store.state.players.players[1].isDead, false, "Lunatic must not kill");
  assert.equal(
    store.state.players.players[1].reminders.some((r) => r.role === "pukka"),
    false,
  );
  assert.deepEqual(
    getLunaticAttackIndexes(store.state.players.players, store.state.roles),
    [1],
  );
});

test("17. Lunatic setup fake minions & bluffs + First Night reveal-to-demon cue cards", () => {
  const store = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "lunatic",
    "godfather",
    "po",
  ]);
  const libraryCards = getProjectCueConfig().cards;

  // Configure fake minions via board selection
  store.dispatch("storyteller/beginLunaticMinionsConfiguration");
  assert.equal(store.state.storyteller.selectingLunaticMinions, true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false, "Lunatic cannot select self");
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.deepEqual(store.state.storyteller.setup.lunaticMinionIndexes, [1]);
  store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
  assert.equal(store.state.storyteller.selectingLunaticMinions, false);

  // Configure fake bluffs (up to 3 good roles; evil roles filtered out)
  store.dispatch("storyteller/configureLunaticBluffs", [
    "sailor",
    "innkeeper",
    "fool",
    "po",
  ]);
  assert.deepEqual(store.state.storyteller.setup.lunaticBluffIds, [
    "sailor",
    "innkeeper",
    "fool",
  ]);

  store.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "pukka",
  });
  store.dispatch("storyteller/startGame");

  // 1) Lunatic First Night step: 2 cards (fake minions -> fake bluffs); reveal/choice cards belong in demon phase
  const lunaticStep = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticStep);
  assert.deepEqual(
    store.getters["storyteller/referenceHighlight"],
    { team: "minion", playerIndexes: [1] },
    "Lunatic First Night (7+ players) should spotlight configured fake minions",
  );
  // First Night fine-tuning of Lunatic fake minions via round table selection
  store.dispatch("storyteller/beginLunaticMinionsConfiguration");
  assert.equal(store.state.storyteller.selectingLunaticMinions, true);
  assert.deepEqual(
    store.getters["storyteller/referenceHighlight"],
    { team: "", playerIndexes: [] },
    "Spotlight pauses while picking Lunatic fake minions on First Night",
  );
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false);
  store.dispatch("storyteller/selectPlayer", 2);
  assert.deepEqual(store.state.storyteller.setup.lunaticMinionIndexes, [2]);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.deepEqual(store.state.storyteller.setup.lunaticMinionIndexes, [1]);
  store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
  assert.deepEqual(
    store.getters["storyteller/referenceHighlight"],
    { team: "minion", playerIndexes: [1] },
    "Spotlight resumes after finishing Lunatic fake minion adjustment",
  );
  store.dispatch("storyteller/selectPlayer", 0);
  const lunaticCards = buildStepPresetCards({
    step: lunaticStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards,
    edition: store.state.edition,
    setup: store.state.storyteller.setup,
  });
  assert.equal(lunaticCards.length, 2);
  assert.equal(lunaticCards[0].sourceCardId, "lunatic_to_demon");
  assert.ok(lunaticCards[0].content.includes("玩家2"), "Fake minion seat should be interpolated");
  assert.equal(lunaticCards[1].sourceCardId, "lunatic_fake_bluffs");
  assert.deepEqual(
    lunaticCards[1].roles.map((r) => r.id),
    ["sailor", "innkeeper", "fool"],
  );
  store.dispatch("storyteller/completeNightStep", lunaticStep);

  // 2) Demon-info First Night step: reveal-to-demon card is 3rd, and perceived Pukka choice card is 4th
  const demonInfoStep = advanceUntilRole(store, "demon-info");
  assert.ok(demonInfoStep);
  const demonInfoCards = buildStepPresetCards({
    step: demonInfoStep,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards,
    edition: store.state.edition,
    setup: store.state.storyteller.setup,
  });
  assert.equal(demonInfoCards.length, 4);
  assert.equal(demonInfoCards[2].sourceCardId, "lunatic_reveal_to_demon");
  assert.equal(demonInfoCards[2].defaultActive, false);
  assert.ok(demonInfoCards[2].content.includes("玩家5"));
  assert.ok(!demonInfoCards[2].content.includes("玩家1"));
  assert.equal(demonInfoCards[3].sourceCardId, "lunatic_attack_to_demon");
  assert.equal(demonInfoCards[3].defaultActive, false);
  assert.ok(demonInfoCards[3].content.includes("疯子选择了"));
  assert.ok(demonInfoCards[3].content.includes("玩家1"));
  assert.deepEqual(
    demonInfoCards[3].roles.map((r) => r.id),
    ["lunatic"],
  );

  // 2b) Night 2 Lunatic step should NOT show First Night spotlight or demon-reveal card
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");
  const lunaticN2 = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticN2);
  assert.deepEqual(
    store.getters["storyteller/referenceHighlight"],
    { team: "", playerIndexes: [] },
    "Lunatic otherNight should not spotlight fake minions",
  );
  const lunaticN2Cards = buildStepPresetCards({
    step: lunaticN2,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards,
    edition: store.state.edition,
    setup: store.state.storyteller.setup,
  });
  assert.equal(lunaticN2Cards.length, 0, "Lunatic otherNight should not show demon-facing cards");

  // 3) 6-player (Teensyville) game: Lunatic First Night shows no demon-facing cards and no spotlight
  const smallStore = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "lunatic",
    "godfather",
    "po",
  ]);
  smallStore.commit("storyteller/setLunaticMinionIndexes", [1]);
  smallStore.dispatch("storyteller/startGame");
  const smallLunaticStep = advanceUntilRole(smallStore, "lunatic");
  assert.ok(smallLunaticStep);
  assert.deepEqual(
    smallStore.getters["storyteller/referenceHighlight"],
    { team: "", playerIndexes: [] },
    "Teensyville / <=6 players Lunatic First Night should not spotlight fake minions",
  );
  const smallLunaticCards = buildStepPresetCards({
    step: smallLunaticStep,
    players: smallStore.state.players.players,
    roles: smallStore.state.roles,
    selection: smallStore.getters["storyteller/currentSelection"],
    libraryCards,
    edition: smallStore.state.edition,
    setup: smallStore.state.storyteller.setup,
  });
  assert.equal(smallLunaticCards.length, 0);
});

test("18. Lunatic night selection count matches perceived demon (Shabaloth=2, Po=0/1/3, Pukka=1)", () => {
  // 1) Perceived Shabaloth -> must pick 2 players on Night 2
  const shabStore = createBmrStore([
    "sailor",
    "innkeeper",
    "gambler",
    "fool",
    "lunatic",
    "godfather",
    "shabaloth",
  ]);
  shabStore.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "shabaloth",
  });
  shabStore.dispatch("storyteller/startGame");
  shabStore.dispatch("storyteller/beginDay");
  shabStore.dispatch("storyteller/beginNight");

  const shabLunaticN2 = advanceUntilRole(shabStore, "lunatic");
  assert.ok(shabLunaticN2);
  assert.equal(shabLunaticN2.action.players, 2);
  assert.equal(shabStore.getters["storyteller/isActionComplete"], false);
  shabStore.dispatch("storyteller/selectPlayer", 0);
  assert.equal(shabStore.getters["storyteller/isActionComplete"], false);
  shabStore.dispatch("storyteller/selectPlayer", 1);
  assert.equal(shabStore.getters["storyteller/isActionComplete"], true);
  shabStore.dispatch("storyteller/selectPlayer", 2);
  assert.deepEqual(
    shabStore.getters["storyteller/currentSelection"].playerIndexes,
    [0, 1],
    "Shabaloth Lunatic caps selection at 2",
  );

  // 2) Perceived Po -> Night 2 can charge (0) or pick 1; after charge, Night 3 picks 3; Night 4 resets
  const poStore = createBmrStore([
    "sailor",
    "innkeeper",
    "gambler",
    "fool",
    "lunatic",
    "godfather",
    "po",
  ]);
  poStore.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "po",
  });
  poStore.dispatch("storyteller/startGame");
  poStore.dispatch("storyteller/beginDay");
  poStore.dispatch("storyteller/beginNight");

  const poLunaticN2 = advanceUntilRole(poStore, "lunatic");
  assert.ok(poLunaticN2);
  assert.equal(poLunaticN2.action.poMode, true);
  assert.equal(poLunaticN2.action.poCharged, false);
  assert.equal(poLunaticN2.action.players, 1);
  assert.equal(poStore.getters["storyteller/isActionComplete"], false);

  // Toggle charge (空刀蓄力)
  poStore.commit("storyteller/setSelectionBmrOption", {
    stepId: poLunaticN2.id,
    option: "charge",
  });
  assert.equal(poStore.getters["storyteller/isActionComplete"], true);
  poStore.dispatch("storyteller/completeNightStep", poLunaticN2);

  // Night 3: charged -> must pick 3 players
  poStore.dispatch("storyteller/beginDay");
  poStore.dispatch("storyteller/beginNight");
  const poLunaticN3 = advanceUntilRole(poStore, "lunatic");
  assert.ok(poLunaticN3);
  assert.equal(poLunaticN3.action.poMode, true);
  assert.equal(poLunaticN3.action.poCharged, true);
  assert.equal(poLunaticN3.action.players, 3);
  assert.equal(poStore.getters["storyteller/isActionComplete"], false);
  poStore.dispatch("storyteller/selectPlayer", 0);
  poStore.dispatch("storyteller/selectPlayer", 1);
  assert.equal(poStore.getters["storyteller/isActionComplete"], false);
  poStore.dispatch("storyteller/selectPlayer", 2);
  assert.equal(poStore.getters["storyteller/isActionComplete"], true);
  poStore.dispatch("storyteller/completeNightStep", poLunaticN3);

  // Night 4: charge cleared -> back to 1 or charge
  poStore.dispatch("storyteller/beginDay");
  poStore.dispatch("storyteller/beginNight");
  const poLunaticN4 = advanceUntilRole(poStore, "lunatic");
  assert.ok(poLunaticN4);
  assert.equal(poLunaticN4.action.poCharged, false);
  assert.equal(poLunaticN4.action.players, 1);

  // 3) Perceived Pukka -> requires 1 player on Night 1 and Night 2
  const pukkaStore = createBmrStore([
    "sailor",
    "innkeeper",
    "gambler",
    "fool",
    "lunatic",
    "godfather",
    "pukka",
  ]);
  pukkaStore.dispatch("storyteller/configureLunaticDemon", {
    playerIndex: 4,
    demonRoleId: "pukka",
  });
  pukkaStore.dispatch("storyteller/startGame");
  const pukkaLunaticN1 = advanceUntilRole(pukkaStore, "lunatic");
  assert.ok(pukkaLunaticN1);
  assert.equal(pukkaLunaticN1.action.players, 1);
  assert.equal(pukkaStore.getters["storyteller/isActionComplete"], false);
  pukkaStore.dispatch("storyteller/selectPlayer", 0);
  assert.equal(pukkaStore.getters["storyteller/isActionComplete"], true);
});

test("19. '是疯子' reminder definition and lunatic cognitive override conversion", () => {
  const store = createBmrStore([
    "sailor",
    "innkeeper",
    "gambler",
    "fool",
    "pukka",
    "godfather",
    "po",
  ]);
  const roles = store.state.roles;

  assert.deepEqual(
    getReminderDefinition({ role: "lunatic", name: "是疯子" }, roles),
    { lifecycle: "identity", effect: "isLunatic" },
  );
  assert.deepEqual(
    getReminderDefinition({ role: "lunatic", name: "Is the Lunatic" }, roles),
    { lifecycle: "identity", effect: "isLunatic" },
  );

  const target = store.state.players.players[4];
  const prevRole = target.role;
  assert.equal(prevRole.id, "pukka");
  assert.equal(target.alignment, "evil");

  store.commit("players/changeRole", {
    playerIndex: 4,
    role: roles.get("lunatic"),
    gainedRole: prevRole,
    preserveAlignment: false,
    roles,
  });

  assert.equal(target.role.id, "lunatic");
  assert.equal(target.gainedRole.id, "pukka");
  assert.equal(target.alignment, "good");
  const evalInfo = evaluateLunaticNight({
    players: store.state.players.players,
    night: 1,
    nonTravelers: 7,
    edition: { id: "bmr" },
    roles,
  });
  assert.equal(evalInfo.lunaticIndex, 4);
  assert.equal(evalInfo.perceivedDemonId, "pukka");

  // Auto-transfer: moving lunatic from seat 4 (lunatic/pukka) to seat 6 (po)
  // restores seat 4 to real pukka (evil) and converts seat 6 to lunatic/po (good)
  const seat6PrevRole = store.state.players.players[6].role;
  const seat4PerceivedRole = target.gainedRole;
  store.commit("players/changeRole", {
    playerIndex: 4,
    role: seat4PerceivedRole,
    gainedRole: null,
    preserveAlignment: false,
    roles,
  });
  store.commit("players/changeRole", {
    playerIndex: 6,
    role: roles.get("lunatic"),
    gainedRole: seat6PrevRole,
    preserveAlignment: false,
    roles,
  });

  assert.equal(store.state.players.players[4].role.id, "pukka");
  assert.equal(store.state.players.players[4].gainedRole.id, undefined);
  assert.equal(store.state.players.players[4].alignment, "evil");
  assert.equal(store.state.players.players[6].role.id, "lunatic");
  assert.equal(store.state.players.players[6].gainedRole.id, "po");
  assert.equal(store.state.players.players[6].alignment, "good");
});

test("20. Perceived badge drag target validation for drunk, lunatic, wudaozhe, and marionette", () => {
  const players = [
    { role: { id: "chef", team: "townsfolk" } }, // 0: adjacent to demon (seat 5)
    { role: { id: "empath", team: "townsfolk" } }, // 1: non-adjacent townsfolk
    { role: { id: "butler", team: "outsider" } }, // 2: non-adjacent outsider
    { role: { id: "poisoner", team: "minion" } }, // 3: minion
    { role: { id: "recluse", team: "outsider" } }, // 4: adjacent to demon (seat 5)
    { role: { id: "imp", team: "demon" } }, // 5: demon
  ];

  // Drunk: townsfolk only
  assert.equal(canDropPerceivedRoleTarget("drunk", players, 2, 0), true);
  assert.equal(canDropPerceivedRoleTarget("drunk", players, 2, 1), true);
  assert.equal(canDropPerceivedRoleTarget("drunk", players, 2, 4), false);
  assert.equal(canDropPerceivedRoleTarget("drunk", players, 2, 3), false);
  assert.equal(canDropPerceivedRoleTarget("drunk", players, 2, 5), false);

  // Lunatic: demon only
  assert.equal(canDropPerceivedRoleTarget("lunatic", players, 2, 5), true);
  assert.equal(canDropPerceivedRoleTarget("lunatic", players, 2, 0), false);
  assert.equal(canDropPerceivedRoleTarget("lunatic", players, 2, 3), false);

  // Wudaozhe: outsider only (excluding perceived roles)
  assert.equal(canDropPerceivedRoleTarget("wudaozhe", players, 0, 2), true);
  assert.equal(canDropPerceivedRoleTarget("wudaozhe", players, 0, 4), true);
  assert.equal(canDropPerceivedRoleTarget("wudaozhe", players, 0, 1), false);
  assert.equal(canDropPerceivedRoleTarget("wudaozhe", players, 0, 5), false);

  // Marionette: good (townsfolk or outsider) adjacent to demon
  assert.equal(canDropPerceivedRoleTarget("marionette", players, 3, 0), true);
  assert.equal(canDropPerceivedRoleTarget("marionette", players, 3, 4), true);
  assert.equal(canDropPerceivedRoleTarget("marionette", players, 3, 1), false);
  assert.equal(canDropPerceivedRoleTarget("marionette", players, 3, 2), false);
  assert.equal(canDropPerceivedRoleTarget("marionette", players, 3, 5), false);

  // Marionette without demon on board: allows any good (townsfolk/outsider)
  const noDemonPlayers = players.slice(0, 5);
  assert.equal(
    canDropPerceivedRoleTarget("marionette", noDemonPlayers, 3, 1),
    true,
  );
  assert.equal(
    canDropPerceivedRoleTarget("marionette", noDemonPlayers, 3, 2),
    true,
  );
  assert.equal(
    canDropPerceivedRoleTarget("marionette", noDemonPlayers, 3, 3),
    false,
  );
});

test("Chambermaid counts Professor and Assassin when woken and skipping ability (woke: true)", () => {
  const store = createBmrStore([
    "professor",
    "chambermaid",
    "pacifist",
    "gossip",
    "tinker",
    "assassin",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  // Kill a player so Professor is able to wake on Night 2 if desired
  store.commit("players/update", {
    player: store.state.players.players[2],
    property: "isDead",
    value: true,
  });

  const assassinStep = advanceUntilRole(store, "assassin");
  assert.ok(assassinStep, "Assassin step should exist on Night 2");
  store.dispatch("storyteller/skipNightStep", {
    step: assassinStep,
    woke: true,
  });

  const professorStep = advanceUntilRole(store, "professor");
  assert.ok(professorStep, "Professor step should exist on Night 2");
  store.dispatch("storyteller/skipNightStep", {
    step: professorStep,
    woke: true,
  });

  const woke = store.getters["storyteller/wokeTonightPlayerIndexes"];
  assert.equal(woke.includes(5), true, "Assassin woken without using ability should count for Chambermaid");
  assert.equal(woke.includes(0), true, "Professor woken without using ability should count for Chambermaid");

  const info = calculateChambermaidInfo({
    players: store.state.players.players,
    targetIndexes: [0, 5],
    wokePlayerIndexes: woke,
    roles: store.state.roles,
  });
  assert.equal(info.count, 2);

  // Automatic skip should NOT count as woken
  const chambermaidStep = advanceUntilRole(store, "chambermaid");
  assert.ok(chambermaidStep);
  store.dispatch("storyteller/skipNightStep", {
    step: chambermaidStep,
    woke: true,
    automatic: true,
  });
  assert.equal(
    store.getters["storyteller/wokeTonightPlayerIndexes"].includes(1),
    false,
    "Automatic skip must not count as woken",
  );
});

test("22. Lunatic Po charge shows '没有选择目标' cue card on real Demon step and clears after Demon acts", () => {
  const store = createBmrStore([
    "pacifist",
    "chambermaid",
    "gossip",
    "gambler",
    "lunatic",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // Advance to Night 2 where Lunatic (perceiving uncharged Po) chooses to charge (憋刀)
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  const lunaticN2 = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticN2);
  assert.equal(lunaticN2.action?.poMode, true);
  assert.equal(lunaticN2.action?.poCharged, false);

  store.commit("storyteller/setSelectionBmrOption", {
    stepId: lunaticN2.id,
    option: "charge",
  });
  store.dispatch("storyteller/completeNightStep", lunaticN2);

  assert.deepEqual(
    getLunaticAttackIndexes(store.state.players.players, store.state.roles),
    [],
  );
  assert.equal(
    didLunaticChooseNoTargetTonight({
      players: store.state.players.players,
      roles: store.state.roles,
      roleStates: store.state.storyteller.roleStates,
      night: store.state.storyteller.night,
    }),
    true,
  );

  // Real Demon Po step should receive the lunatic_attack_to_demon card showing "没有选择目标"
  const poN2 = advanceUntilRole(store, "po");
  assert.ok(poN2);
  const projectCards = getProjectCueConfig().cards;
  const poCuesWithLibrary = buildStepPresetCards({
    step: poN2,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: projectCards,
    roleStates: store.state.storyteller.roleStates,
    night: store.state.storyteller.night,
  });
  const cardFromLibrary = poCuesWithLibrary.find(
    (c) => c.sourceCardId === "lunatic_attack_to_demon",
  );
  assert.ok(cardFromLibrary, "Real Demon step should show lunatic target card when Lunatic Po charges");
  assert.ok(cardFromLibrary.content.includes("没有选择目标"));
  assert.ok(!cardFromLibrary.content.includes("疯子选择了"));

  // Fallback path (without library cards) also renders "没有选择目标"
  const poCuesFallback = buildStepPresetCards({
    step: poN2,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    roleStates: store.state.storyteller.roleStates,
    night: store.state.storyteller.night,
  });
  const cardFallback = poCuesFallback.find(
    (c) => c.sourceCardId === "lunatic_attack_to_demon",
  );
  assert.ok(cardFallback);
  assert.ok(cardFallback.content.includes("没有选择目标"));
  assert.ok(!cardFallback.content.includes("疯子选择了"));

  // Completing real Demon step clears lunaticNoTargetNight
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", poN2);
  assert.equal(
    didLunaticChooseNoTargetTonight({
      players: store.state.players.players,
      roles: store.state.roles,
      roleStates: store.state.storyteller.roleStates,
      night: store.state.storyteller.night,
    }),
    false,
    "lunaticNoTargetNight should clear after real Demon finishes",
  );

  // Night 3: Lunatic is now charged (3 targets); selecting 3 targets restores normal target list
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight");

  const lunaticN3 = advanceUntilRole(store, "lunatic");
  assert.ok(lunaticN3);
  assert.equal(lunaticN3.action?.poCharged, true);
  assert.equal(lunaticN3.action?.players, 3);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/completeNightStep", lunaticN3);

  const poN3 = advanceUntilRole(store, "po");
  const poCuesN3 = buildStepPresetCards({
    step: poN3,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: projectCards,
    roleStates: store.state.storyteller.roleStates,
    night: store.state.storyteller.night,
  });
  const cardN3 = poCuesN3.find(
    (c) => c.sourceCardId === "lunatic_attack_to_demon",
  );
  assert.ok(cardN3);
  assert.ok(cardN3.content.includes("疯子选择了"));
  assert.ok(!cardN3.content.includes("没有选择目标"));
});

test("Grandmother drunk/poisoned on First Night keeps grandchild reminder and allows arbitrary player+character", () => {
  const store = createBmrStore([
    "grandmother",
    "pacifist",
    "chambermaid",
    "gossip",
    "fool",
    "godfather",
    "pukka",
  ]);
  // Configure Grandchild (seat 1: Pacifist) in setup
  store.dispatch("storyteller/beginGrandchildConfiguration");
  store.dispatch("storyteller/selectPlayer", 1);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
  );

  // Start First Night: Pukka (order 28) poisons Grandmother (seat 0) before Grandmother wakes (order 39)
  store.dispatch("storyteller/startGame");
  const pukkaFN = advanceUntilRole(store, "pukka");
  assert.ok(pukkaFN);
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", pukkaFN);

  // Grandchild reminder MUST NOT be removed when Grandmother is poisoned
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
    "Grandchild reminder stays on original grandchild even when Grandmother is poisoned",
  );

  const gmFN = advanceUntilRole(store, "grandmother");
  assert.ok(gmFN);
  assert.equal(gmFN.abilityActive, false);
  assert.equal(gmFN.action?.characters, 1);

  // Default prefill: correct grandchild (1) + correct role ("pacifist")
  assert.deepEqual(
    store.getters["storyteller/currentSelection"].playerIndexes,
    [1],
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].characterId,
    "pacifist",
  );

  // Wrong grandchild (seat 2) + keep original role ("pacifist")
  store.dispatch("storyteller/selectPlayer", 2);
  assert.deepEqual(
    store.getters["storyteller/currentSelection"].playerIndexes,
    [2],
  );
  assert.equal(
    store.getters["storyteller/currentSelection"].characterId,
    "pacifist",
  );

  // Wrong grandchild (seat 2) + wrong role ("gossip")
  store.commit("storyteller/setSelectionCharacter", {
    stepId: gmFN.id,
    characterId: "gossip",
  });
  const presetCues = buildStepPresetCards({
    step: gmFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
  });
  assert.equal(presetCues[0].roles[0].id, "gossip");
  assert.ok(presetCues[0].content.includes("玩家3"));

  const boundCues = buildStepPresetCards({
    step: gmFN,
    players: store.state.players.players,
    roles: store.state.roles,
    selection: store.getters["storyteller/currentSelection"],
    libraryCards: getProjectCueConfig().cards,
  });
  const boundCard = boundCues.find(
    (c) => c.sourceCardId === "grandmother_grandchild",
  );
  assert.ok(boundCard);
  assert.equal(boundCard.roles[0].id, "gossip");
  assert.ok(boundCard.content.includes("玩家3"));

  // Completing the step while poisoned MUST NOT move or remove the original grandchild reminder
  store.dispatch("storyteller/completeNightStep", gmFN);
  assert.ok(
    store.state.players.players[1].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
    "Original grandchild keeps reminder after poisoned Grandmother step",
  );
  assert.equal(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "grandmother" && r.name === "孙子",
    ),
    false,
    "Wrong grandchild must not receive reminder",
  );

  // Legacy persisted grandchild reminder with sourceBound: true must also survive poisoning (e.g. Widow)
  const gcReminder = store.state.players.players[1].reminders.find(
    (r) => r.role === "grandmother" && r.name === "孙子",
  );
  gcReminder.sourceBound = true;
  store.dispatch("storyteller/reconcileGameState");
  const afterLegacyReconcile = store.state.players.players[1].reminders.find(
    (r) => r.role === "grandmother" && r.name === "孙子",
  );
  assert.ok(
    afterLegacyReconcile,
    "Legacy sourceBound:true grandchild reminder must not be cleared when Grandmother is poisoned",
  );
  assert.equal(afterLegacyReconcile.sourceBound, false);
});

test("Lunatic puppet uses a neighbor and one fake minion slot without changing roles", () => {
  const store = createBmrStore([
    "lunatic", "chambermaid", "gossip", "gambler", "pacifist", "godfather", "po",
  ]);
  const { roles, players, storyteller, edition } = store.state;
  const pick = (i) => store.dispatch("storyteller/selectPlayer", i);
  const begin = () => store.dispatch("storyteller/beginLunaticMinionsConfiguration", "marionette");
  begin();
  assert.equal(storyteller.selectingLunaticMinions, false);
  roles.set("marionette", { id: "marionette", name: "提线木偶", team: "minion" });
  store.commit("storyteller/setLunaticMinionIndexes", [3]);
  begin();
  const canPick = store.getters["storyteller/canSelectPlayer"];
  assert.equal(canPick(1), true);
  assert.equal(canPick(6), true);
  assert.equal(canPick(3), false);
  pick(3);
  assert.equal(storyteller.setup.lunaticMarionetteIndex, -1);
  pick(6);
  assert.deepEqual(storyteller.setup.lunaticMinionIndexes, []);
  assert.equal(storyteller.setup.lunaticMarionetteIndex, 6);
  assert.equal(players.players[6].role.id, "po");
  assert.deepEqual(players.players[6].reminders, []);
  store.dispatch("storyteller/undoLastAction");
  assert.equal(storyteller.setup.lunaticMarionetteIndex, -1);
  assert.deepEqual(storyteller.setup.lunaticMinionIndexes, [3]);
  begin();
  pick(1);
  pick(1);
  assert.equal(storyteller.setup.lunaticMarionetteIndex, -1);
  pick(1);
  store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
  store.dispatch("storyteller/autoConfigureSetup");
  assert.deepEqual(storyteller.setup.lunaticMinionIndexes, []);
  assert.equal(storyteller.setup.lunaticMarionetteIndex, 1);
  const library = getProjectCueConfig().cards;
  const puppetCard = library.find((c) => c.id === "lunatic_marionette");
  assert.equal(puppetCard.isDefault, true);
  const cards = (phase = "firstNight") => buildStepPresetCards({
    step: { id: phase + "-lunatic", roleId: "lunatic", playerIndexes: [0] },
    players: players.players, roles, edition, setup: storyteller.setup,
    libraryCards: [...library.filter((c) => c !== puppetCard), puppetCard],
  });
  assert.deepEqual(cards().map((c) => c.sourceCardId), ["lunatic_marionette", "lunatic_fake_bluffs"]);
  assert.match(cards()[0].content, /玩家2/);
  assert.deepEqual(cards()[0].roles.map((r) => r.id), ["marionette"]);
  assert.equal(cards("otherNight").length, 0);
  players.players[4].role = roles.get("godfather");
  players.players[5].role = roles.get("marionette");
  players.players[5].gainedRole = roles.get("pacifist");
  store.dispatch("storyteller/beginLunaticMinionsConfiguration");
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), false);
  pick(2);
  assert.deepEqual(cards().map((c) => c.sourceCardId),
    ["lunatic_to_demon", "lunatic_marionette", "lunatic_fake_bluffs"]);
  assert.match(cards()[0].content, /玩家3/);
  store.dispatch("storyteller/cancelLunaticMinionsConfiguration");
  store.dispatch("storyteller/startGame");
  const reveal = store.getters["storyteller/nightSteps"].find((step) => step.roleId === "marionette");
  assert.equal(reveal.marionetteIndex, 5);
  assert.deepEqual(reveal.playerIndexes, [6]);
  const realCards = buildStepPresetCards({
    step: reveal, players: players.players, roles, edition, setup: storyteller.setup,
    libraryCards: library,
  });
  assert.match(realCards[0].content, /玩家6/);
  assert.doesNotMatch(realCards[0].content, /玩家2/);
  assert.ok(advanceUntilRole(store, "lunatic"));
  begin();
  pick(6);
  assert.match(cards()[1].content, /玩家7/);
  players.players.pop();
  assert.equal(cards().length, 0);
  assert.deepEqual(store.getters["storyteller/lunaticTeam"].neighbors, []);
  store.commit("storyteller/restart");
  assert.equal(storyteller.setup.lunaticMarionetteIndex, -1);
});
