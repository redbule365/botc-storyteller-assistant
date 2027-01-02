import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { normalizeCueCard } from "../plugins/storyteller-assistant/cue/storage";
import { snapshotPlayers } from "../plugins/storyteller-assistant/engine/rules";
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import storytellerRuntime from "../plugins/storyteller-assistant/store/runtime";

Vue.use(Vuex);

const buildRolesMap = (editionId = "snv") => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (editionId = "snv", roleIds = []) => {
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

test("Sweetheart death expands the assistant once per death", async () => {
  const store = createTestStore("snv", ["clockmaker", "sweetheart", "dreamer", "cerenovus", "vortox"]);
  store.dispatch("storyteller/startGame");
  storytellerRuntime(store);
  store.commit("storyteller/setCollapsed", true);
  const setDead = (index, value) => store.commit("players/update", {
    player: store.state.players.players[index],
    property: "isDead",
    value,
  });
  setDead(1, true);
  await Vue.nextTick();
  assert.equal(store.state.storyteller.collapsed, false);
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], true);

  store.dispatch("storyteller/closeSweetheartPanel");
  setDead(0, true);
  await Vue.nextTick();
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], false);

  setDead(1, false);
  setDead(1, true);
  await Vue.nextTick();
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], true);
});

test("1. Sweetheart death triggers instant event (not night step), persists across phases if unhandled, assigns permanent drunk, supports undo & hides next phase", () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "sweetheart",
    "dreamer",
    "cerenovus",
    "vortox",
  ]);
  store.dispatch("storyteller/startGame");

  // Kill Sweetheart during First Night
  const sweetheart = store.state.players.players[1];
  store.commit("players/update", {
    player: sweetheart,
    property: "isDead",
    value: true,
  });

  // Sweetheart must NOT appear in night step queue
  const nightSteps = store.getters["storyteller/nightSteps"];
  assert.equal(
    nightSteps.some((step) => step.roleId === "sweetheart"),
    false,
  );

  // Instant event is active & unhandled
  let info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.sweetheartIndex, 1);

  // Moving to Day without handling keeps it active & unhandled
  store.commit("storyteller/beginDay", [1]);
  info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);

  // Open panel, select target player 0 on circle, confirm drunk
  store.dispatch("storyteller/openSweetheartPanel");
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), true);

  store.dispatch("storyteller/selectPlayer", 0);
  assert.equal(
    store.getters["storyteller/sweetheartDeathWindowInfo"].pendingTargetIndex,
    0,
  );
  assert.deepEqual(
    store.getters["storyteller/selectedTargetPlayerIndexes"],
    [0],
  );

  store.dispatch("storyteller/confirmSweetheartDrunk");
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], false);

  // Target player 0 now has Sweetheart drunk reminder
  const targetReminders = store.state.players.players[0].reminders || [];
  assert.equal(
    targetReminders.some(
      (r) => r.role === "sweetheart" && r.effect === "drunk",
    ),
    true,
  );

  // Button stays visible in current phase as handled
  info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, true);
  assert.equal(info.record.mode, "drunk");
  assert.equal(info.record.targetPlayerIndex, 0);

  // Undo restores unhandled state and removes drunk reminder
  store.dispatch("storyteller/undoSweetheartHandling");
  info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(
    (store.state.players.players[0].reminders || []).some(
      (r) => r.role === "sweetheart",
    ),
    false,
  );

  // Confirm "不触发醉酒"
  store.dispatch("storyteller/confirmSweetheartNoDrunk");
  info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, true);
  assert.equal(info.record.mode, "skipped");

  // Transitioning to next night auto-hides handled Sweetheart event
  store.commit("storyteller/beginNight", [1]);
  info = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(info.active, false);
});

test("2. Madness instant event unifies Cerenovus & Mutant, records mad character, executes via day pipeline, cascades Sweetheart death, and supports undo", async () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "sweetheart",
    "mutant",
    "cerenovus",
    "vortox",
  ]);
  store.dispatch("storyteller/startGame");

  // Run Cerenovus First Night step targeting Sweetheart (index 1) as Clockmaker
  let step = store.getters["storyteller/currentStep"];
  while (step && step.roleId !== "cerenovus") {
    store.dispatch("storyteller/skipNightStep", step);
    step = store.getters["storyteller/currentStep"];
  }
  assert.equal(step?.roleId, "cerenovus");

  store.dispatch("storyteller/selectPlayer", 1);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: step.id,
    characterId: "clockmaker",
  });
  store.dispatch("storyteller/completeNightStep", step);

  // Verify Cerenovus reminder stores storytellerCharacterId
  const madReminder = (store.state.players.players[1].reminders || []).find(
    (r) => r.role === "cerenovus",
  );
  assert.ok(madReminder);
  assert.equal(madReminder.storytellerCharacterId, "clockmaker");

  // Enter Day 1
  store.commit("storyteller/beginDay", []);

  const madness = store.getters["storyteller/madnessWindowInfo"];
  assert.equal(madness.active, true);
  assert.equal(madness.handled, false);
  assert.equal(madness.candidates.length, 2);

  const cerenovusCand = madness.candidates.find(
    (c) => c.source === "cerenovus",
  );
  const mutantCand = madness.candidates.find((c) => c.source === "mutant");
  assert.ok(cerenovusCand);
  assert.equal(cerenovusCand.playerIndex, 1);
  assert.equal(cerenovusCand.madRoleId, "clockmaker");
  assert.match(cerenovusCand.detailText, /钟表匠/);

  assert.ok(mutantCand);
  assert.equal(mutantCand.playerIndex, 2);
  assert.equal(mutantCand.sourceWarning, "");

  // Open Madness panel and execute Cerenovus mad target (who is Sweetheart!)
  store.dispatch("storyteller/openMadnessPanel");
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], true);
  store.dispatch("storyteller/selectMadnessCandidate", cerenovusCand.key);
  storytellerRuntime(store);
  store.dispatch("storyteller/confirmMadnessExecution");
  await Vue.nextTick();
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], true);

  // Panel auto-closes and returns to day view
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], false);
  assert.equal(store.state.players.players[1].isDead, true);

  // Recorded in dayExecutionEntries with source & sourceLabel
  const execs = store.getters["storyteller/dayExecutionEntries"];
  assert.equal(execs.length, 1);
  assert.equal(execs[0].resolvedIndex, 1);
  assert.equal(execs[0].source, "cerenovus");
  assert.equal(execs[0].sourceLabel, "洗脑师疯狂");
  assert.equal(store.getters["storyteller/madnessWindowInfo"].handled, true);

  // Executing Sweetheart immediately activates Sweetheart death instant event!
  const swInfo = store.getters["storyteller/sweetheartDeathWindowInfo"];
  assert.equal(swInfo.active, true);
  assert.equal(swInfo.handled, false);

  // Mutual exclusion: opening Sweetheart panel closes Madness panel and vice versa
  store.dispatch("storyteller/openMadnessPanel");
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], true);
  store.dispatch("storyteller/openSweetheartPanel");
  assert.equal(store.getters["storyteller/isSweetheartPanelActive"], true);
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], false);

  // Undo madness execution revives Sweetheart and clears Sweetheart instant event
  store.dispatch("storyteller/undoLastDayExecution");
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(store.getters["storyteller/dayExecutionEntries"].length, 0);
  assert.equal(
    store.getters["storyteller/sweetheartDeathWindowInfo"].active,
    false,
  );
});

test("3. Madness instant event is active and executable at night with undo support", async () => {
  const store = createTestStore("snv", [
    "vortox",
    "mutant",
    "clockmaker",
    "dreamer",
    "sage",
  ]);
  store.dispatch("storyteller/startGame");
  store.commit("storyteller/setPhase", "otherNight");

  const madness = store.getters["storyteller/madnessWindowInfo"];
  assert.equal(madness.active, true);
  assert.equal(madness.candidates.length, 1);
  assert.equal(madness.candidates[0].source, "mutant");

  store.dispatch("storyteller/openMadnessPanel");
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], true);

  store.dispatch("storyteller/selectMadnessCandidate", madness.candidates[0].key);
  const ok = await store.dispatch("storyteller/confirmMadnessExecution");
  assert.equal(ok, true);
  assert.equal(store.state.players.players[1].isDead, true);
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], false);
  assert.equal(store.getters["storyteller/madnessWindowInfo"].handled, true);

  store.dispatch("storyteller/undoLastDayExecution");
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(store.getters["storyteller/madnessWindowInfo"].handled, false);
});

test("Juggler records distinct guesses and shows only the count that night", async () => {
  const store = createTestStore("snv", ["vortox", "juggler", "savant", "artist", "sage"]);
  const state = store.state.storyteller;
  const info = () => store.getters["storyteller/jugglerWindowInfo"];
  store.dispatch("storyteller/startGame");
  assert.equal(info().active, false);
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/openArtistPanel");
  store.dispatch("storyteller/openDayInfoPanel", "juggler");
  assert.equal(store.getters["storyteller/isArtistPanelActive"], false);
  const save = (guesses, undo = false) => store.dispatch("storyteller/saveDayInfo", {
    roleId: "juggler", playerKey: info().playerKey, guesses, undo,
  });
  const guesses = [
    { index: 1, roleId: "juggler" }, { index: 1, roleId: "artist" },
    { index: 2, roleId: "savant" },
  ];
  assert.equal(await save([]), false);
  assert.equal(await save([...guesses, ...guesses]), false);
  assert.equal(await save([guesses[0], guesses[0]]), false);
  assert.equal(await save(guesses), true);
  assert.equal(info().record.count, 2);
  store.dispatch("storyteller/openDayInfoPanel", "juggler");
  assert.equal(await save(guesses), false);
  assert.equal(await save([], true), true);
  assert.equal(info().handled, false);
  assert.equal(await save(guesses), true);
  store.commit("storyteller/beginNight", []);
  const step = store.getters["storyteller/nightSteps"].find((s) => s.roleId === "juggler");
  assert.ok(step);
  const old = normalizeCueCard({ id: "juggler_num", boundRoles: ["juggler"],
    content: '<span style="color: #d8b26e">0</span>' });
  for (const libraryCards of [[], [old]]) {
    const [card] = buildStepPresetCards({
      step, players: store.state.players.players, roles: store.state.roles,
      night: state.night, roleStates: state.roleStates, libraryCards,
    });
    assert.equal(card.content, '<span style="color: #d8b26e">2</span>');
  }
  store.commit("storyteller/beginDay");
  assert.equal(info().active, false);
});

const createTwinFromLastDemon = async () => {
  const { default: pithag } = await import("../plugins/storyteller-assistant/engine/roles/pithag");
  const store = createTestStore("snv", ["vortox", "artist", "pithag", "mutant", "sage"]);
  await store.dispatch("storyteller/startGame");
  store.commit("storyteller/beginDay");
  store.commit("storyteller/beginNight");
  const { players: { players }, roles, storyteller } = store.state;
  const previousPlayers = snapshotPlayers(players);
  const result = pithag.onUse({
    players, roles, selectedPlayerIndexes: [0], characterId: "eviltwin",
  });
  store.commit("players/changeRole", result.roleChanges[0]);
  await store.dispatch("storyteller/reconcileGameState", { previousPlayers });
  assert.equal(storyteller.phase, "otherNight");
  assert.equal(storyteller.pendingEvilTwinTask.stage, "reconfigure");
  return store;
};

test("麻脸巫婆将最后的恶魔变为镜像双子时，两名双子存活则继续游戏", async () => {
  const store = await createTwinFromLastDemon();
  const { players: { players }, storyteller } = store.state;
  await store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(storyteller.pendingEvilTwinTask.stage, "reconfigure");
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], [1]);
  await store.dispatch("storyteller/completeEvilTwinTask");
  assert.equal(storyteller.pendingEvilTwinTask.stage, "introduce");
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [0, 1]);
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], []);
  assert.deepEqual(store.getters["storyteller/referenceHighlight"], {
    team: "eviltwin-spotlight",
    spotlightOnly: true,
    playerIndexes: [0, 1],
  });
  await store.dispatch("storyteller/reconcileGameState");
  assert.equal(storyteller.phase, "otherNight");

  const beforeDeath = snapshotPlayers(players);
  store.commit("players/update", { player: players[1], property: "isDead", value: true });
  await store.dispatch("storyteller/reconcileGameState", { previousPlayers: beforeDeath });
  assert.equal(storyteller.winner, "善良");
});

test("最后的恶魔变成镜像双子后指定已死亡的对立双子，立即结算", async () => {
  const store = await createTwinFromLastDemon();
  const player = store.state.players.players[1];
  store.commit("players/update", { player, property: "isDead", value: true });
  await store.dispatch("storyteller/configureEvilTwinPlayer", 1);
  assert.equal(store.state.storyteller.winner, "善良");
});

test("A newly created Juggler waits for their own first day", () => {
  const store = createTestStore("snv", ["vortox", "artist", "pithag", "mutant", "sage"]);
  store.dispatch("storyteller/startGame");
  store.commit("storyteller/beginDay");
  store.commit("storyteller/beginNight");
  const previousPlayers = snapshotPlayers(store.state.players.players);
  store.commit("players/changeRole", { playerIndex: 1, role: store.state.roles.get("juggler") });
  store.dispatch("storyteller/reconcileGameState", { previousPlayers });
  const wakes = () => store.getters["storyteller/nightSteps"].some((s) => s.roleId === "juggler");
  assert.equal(wakes(), false);
  store.dispatch("storyteller/beginDay");
  assert.equal(store.getters["storyteller/jugglerWindowInfo"].active, true);
  store.commit("storyteller/beginNight");
  assert.equal(wakes(), true);
});

test("Savant keeps prior days private and only undoes today's pair", async () => {
  const store = createTestStore("snv", ["vortox", "savant", "artist", "mutant", "sage"]);
  const info = () => store.getters["storyteller/savantWindowInfo"];
  store.dispatch("storyteller/startGame");
  store.commit("storyteller/beginDay");
  const open = () => store.dispatch("storyteller/openDayInfoPanel", "savant");
  const save = (statements, undo = false) => store.dispatch("storyteller/saveDayInfo", {
    roleId: "savant", playerKey: info().playerKey, statements, trueIndex: 1, undo,
  });
  open();
  assert.equal(await save(["第一条", "  "]), false);
  assert.equal(await save(["第一条", "第二条"]), true);
  assert.equal(info().record.trueIndex, 1);
  assert.ok(!JSON.stringify(store.state.storyteller.events).includes("第一条"));
  store.commit("storyteller/beginNight");
  assert.equal(info().active, false);
  store.commit("storyteller/beginDay");
  assert.equal(info().handled, false);
  open();
  assert.equal(await save(["第三条", "第四条"]), true);
  open();
  assert.equal(await save([], true), true);
  assert.equal(info().history.length, 1);
  assert.equal(info().history[0].statements[0], "第一条");
  store.commit("players/update", { player: store.state.players.players[1],
    property: "isDead", value: true });
  assert.equal(info().active, false);
  assert.equal(store.getters["storyteller/activeDayInfo"], null);
});

test("4. Artist instant event activates in day, confirms once-per-game question, supports undo, and hides next day", async () => {
  const store = createTestStore("snv", [
    "vortox",
    "artist",
    "mutant",
    "dreamer",
    "sage",
  ]);
  store.dispatch("storyteller/startGame");
  store.commit("storyteller/setPhase", "day");

  const info = store.getters["storyteller/artistWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.artistIndex, 1);

  store.dispatch("storyteller/openArtistPanel");
  assert.equal(store.getters["storyteller/isArtistPanelActive"], true);
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [1]);

  // Mutual exclusion with Madness panel
  store.dispatch("storyteller/openMadnessPanel");
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], true);
  assert.equal(store.getters["storyteller/isArtistPanelActive"], false);

  store.dispatch("storyteller/openArtistPanel");
  assert.equal(store.getters["storyteller/isArtistPanelActive"], true);
  assert.equal(store.getters["storyteller/isMadnessPanelActive"], false);

  const confirmed = await store.dispatch("storyteller/confirmArtistQuestion");
  assert.equal(confirmed, true);
  assert.equal(store.getters["storyteller/isArtistPanelActive"], false);

  const afterConfirm = store.getters["storyteller/artistWindowInfo"];
  assert.equal(afterConfirm.active, true);
  assert.equal(afterConfirm.handled, true);

  store.dispatch("storyteller/undoArtistAbility");
  const afterUndo = store.getters["storyteller/artistWindowInfo"];
  assert.equal(afterUndo.active, true);
  assert.equal(afterUndo.handled, false);

  store.dispatch("storyteller/confirmArtistQuestion");
  store.commit("storyteller/beginNight", []);
  store.commit("storyteller/beginDay", []);
  assert.equal(store.getters["storyteller/artistWindowInfo"].active, false);
});

test("5. Klutz death activates instant event in day (not night), selects alive target, triggers evil win on evil pick, supports undo & hides next phase", () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "klutz",
    "dreamer",
    "cerenovus",
    "vortox",
  ]);
  store.dispatch("storyteller/startGame");

  // Kill Klutz during First Night -> player has not learned of death yet
  const klutz = store.state.players.players[1];
  store.commit("players/update", {
    player: klutz,
    property: "isDead",
    value: true,
  });
  assert.equal(store.getters["storyteller/klutzDeathWindowInfo"].active, false);

  // Enter Day -> Klutz learns of death, instant event activates
  store.commit("storyteller/beginDay", [1]);
  let info = store.getters["storyteller/klutzDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.klutzIndex, 1);

  store.dispatch("storyteller/openKlutzPanel");
  assert.equal(store.getters["storyteller/isKlutzPanelActive"], true);
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [1]);

  // Cannot select dead player (Klutz itself), can select alive player
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);

  // Pick a good alive player -> no loss, marks handled
  store.dispatch("storyteller/selectPlayer", 2);
  assert.deepEqual(
    store.getters["storyteller/selectedTargetPlayerIndexes"],
    [2],
  );
  store.dispatch("storyteller/confirmKlutzSelection");
  assert.equal(store.state.storyteller.phase, "day");
  assert.equal(store.getters["storyteller/isKlutzPanelActive"], false);
  info = store.getters["storyteller/klutzDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, true);
  assert.equal(info.record?.mode, "selected");
  assert.equal(info.record?.triggeredLoss, false);
  assert.equal(info.record?.targetPlayerIndex, 2);

  // Undo restores unhandled state & reopens panel
  store.dispatch("storyteller/undoKlutzHandling");
  info = store.getters["storyteller/klutzDeathWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(store.getters["storyteller/isKlutzPanelActive"], true);

  // Pick an evil alive player (cerenovus at index 3) -> evil wins
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/confirmKlutzSelection");
  assert.equal(store.state.storyteller.phase, "ended");
  assert.equal(store.state.storyteller.winner, "邪恶");

  // Undo game end via undoLastAction -> back to day, unhandled
  store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.storyteller.phase, "day");
  assert.equal(store.getters["storyteller/klutzDeathWindowInfo"].handled, false);

  // Skip & move to next night -> hidden
  store.dispatch("storyteller/confirmKlutzSkip");
  assert.equal(store.getters["storyteller/klutzDeathWindowInfo"].handled, true);
  store.commit("storyteller/beginNight", [1]);
  assert.equal(store.getters["storyteller/klutzDeathWindowInfo"].active, false);
  store.commit("storyteller/beginDay", []);
  assert.equal(store.getters["storyteller/klutzDeathWindowInfo"].active, false);
});

test("6. Amnesiac daytime inquiry activates as instant event, records daily guess, supports undo, resets next day & hides when dead", () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "artist",
    "cerenovus",
    "vortox",
  ]);
  const amnesiacRaw = rolesJSON.find((r) => r.id === "amnesiac");
  const amnesiacRole = amnesiacRaw
    ? localizeRole(amnesiacRaw)
    : { id: "amnesiac", name: "失忆者", team: "townsfolk" };
  store.state.roles.set("amnesiac", amnesiacRole);
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "role",
    value: amnesiacRole,
  });

  store.dispatch("storyteller/startGame");
  // Night: inactive
  assert.equal(store.getters["storyteller/amnesiacWindowInfo"].active, false);

  // Day 1: active and unhandled
  store.commit("storyteller/beginDay", []);
  let info = store.getters["storyteller/amnesiacWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.amnesiacIndex, 1);

  // Open panel -> active, highlights amnesiac seat, blocks seat selection
  store.dispatch("storyteller/openAmnesiacPanel");
  assert.equal(store.getters["storyteller/isAmnesiacPanelActive"], true);
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [1]);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);

  // Opening artist panel closes amnesiac panel (mutual exclusion)
  store.dispatch("storyteller/openArtistPanel");
  assert.equal(store.getters["storyteller/isArtistPanelActive"], true);
  assert.equal(store.getters["storyteller/isAmnesiacPanelActive"], false);

  // Re-open amnesiac panel, update note & record guess
  store.dispatch("storyteller/openAmnesiacPanel");
  store.dispatch("storyteller/updateAmnesiacNote", "每晚得知一名邪恶玩家");
  assert.equal(store.state.storyteller.amnesiacNote, "每晚得知一名邪恶玩家");

  store.dispatch("storyteller/confirmAmnesiacGuess", "热（非常接近）");
  assert.equal(store.getters["storyteller/isAmnesiacPanelActive"], false);
  info = store.getters["storyteller/amnesiacWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, true);
  assert.equal(info.todayGuessLabel, "热（非常接近）");

  // Undo restores unhandled state & reopens panel
  store.dispatch("storyteller/undoAmnesiacGuess");
  info = store.getters["storyteller/amnesiacWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.todayGuessLabel, "");
  assert.equal(store.getters["storyteller/isAmnesiacPanelActive"], true);

  // Re-confirm guess, then advance to Day 2 -> resets to unhandled
  store.dispatch("storyteller/confirmAmnesiacGuess", "宾果！（完全猜中）");
  assert.equal(store.getters["storyteller/amnesiacWindowInfo"].handled, true);
  store.commit("storyteller/beginNight", []);
  assert.equal(store.getters["storyteller/amnesiacWindowInfo"].active, false);
  store.commit("storyteller/beginDay", []);
  info = store.getters["storyteller/amnesiacWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.handled, false);
  assert.equal(info.todayGuessLabel, "");

  // When amnesiac dies -> inactive
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "isDead",
    value: true,
  });
  assert.equal(store.getters["storyteller/amnesiacWindowInfo"].active, false);
});

test("猎手仅白天待命，面板互斥且只能选中存活目标", () => {
  const store = createTestStore("tb", [
    "slayer",
    "recluse",
    "chef",
    "poisoner",
    "imp",
  ]);
  const state = store.state.storyteller;
  const players = store.state.players.players;
  const info = () => store.getters["storyteller/slayerWindowInfo"];
  store.dispatch("storyteller/startGame");
  assert.equal(info().active, false);
  store.dispatch("storyteller/beginDay");
  players[0].isDead = true;
  assert.equal(info().active, false);
  players[0].isDead = false;
  players[2].isDead = true;
  store.commit("storyteller/setArtistPanelOpen", true);
  store.dispatch("storyteller/openSlayerPanel");
  assert.equal(state.artistPanelOpen, false);
  assert.deepEqual(store.getters["storyteller/highlightedPlayerIndexes"], [0]);
  store.dispatch("storyteller/selectPlayer", 2);
  assert.equal(info().selectedIndex, -1);
  store.dispatch("storyteller/selectPlayer", 1);
  assert.deepEqual(store.getters["storyteller/selectedTargetPlayerIndexes"], [
    1,
  ]);
  assert.equal(info().evaluation.isRecluseCandidate, true);
  assert.equal(info().evaluation.killsTarget, false);
  store.commit("storyteller/setSlayerRegisterRecluse", true);
  assert.equal(info().evaluation.killsTarget, true);
  store.commit("storyteller/setDamselPanelOpen", true);
  assert.equal(state.slayerPanelOpen, false);
  assert.equal(state.slayerSelection, -1);
  assert.equal(state.slayerRegisterRecluse, false);
  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 3);
  store.dispatch("storyteller/confirmSlayerShot");
  assert.equal(state.slayerPanelOpen, false);
  assert.equal(players[3].isDead, false);
  assert.deepEqual(state.demonKillAnimations, {});
  assert.ok(
    players[0].reminders.some(
      (r) => r.storytellerKey === "ability-used-0-slayer",
    ),
  );
  players[0].isDead = true;
  assert.equal(info().handled, true);
  store.dispatch("storyteller/openSlayerPanel");
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false);
});

test("提线木偶假猎手开枪无效，仍消耗能力", () => {
  const store = createTestStore("tb", [
    "slayer",
    "recluse",
    "chef",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  const players = store.state.players.players;
  players[0].gainedRole = players[0].role;
  players[0].role = { id: "marionette", team: "minion" };
  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 4);
  const info = () => store.getters["storyteller/slayerWindowInfo"];
  assert.equal(info().evaluation.killsTarget, false);
  store.dispatch("storyteller/confirmSlayerShot");
  assert.equal(info().handled, true);
  assert.equal(players[4].isDead, false);
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
});

test("猎手面板撤销保留后续操作并恢复被射杀的目标", () => {
  const store = createTestStore("tb", [
    "slayer",
    "recluse",
    "chef",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  const state = store.state.storyteller;
  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 1);
  store.commit("storyteller/setSlayerRegisterRecluse", true);
  store.dispatch("storyteller/confirmSlayerShot");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 2 });
  assert.equal(store.state.players.players[2].isDead, true);
  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/undoSlayerShot");
  assert.equal(store.state.players.players[1].isDead, false);
  assert.equal(store.state.players.players[2].isDead, true);
  assert.equal(store.getters["storyteller/slayerWindowInfo"].handled, false);
  assert.deepEqual(state.demonKillAnimations, {});
});

test("10. Tinker instant event works across night/day, excludes night step, respects protection, supports undo, and hides on external death", () => {
  const store = createTestStore("bmr", [
    "tinker",
    "tealady",
    "pacifist",
    "gossip",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");

  // First Night: Tea Lady (1) protects good neighbors Tinker (0) & Pacifist (2)
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].handled, false);
  assert.equal(
    store.getters["storyteller/tinkerWindowInfo"].protection.dies,
    false,
  );
  assert.equal(
    store.getters["storyteller/nightSteps"].some((s) => s.roleId === "tinker"),
    false,
  );

  // Triggering while protected records non-death and keeps Tinker alive
  store.dispatch("storyteller/openTinkerPanel");
  assert.equal(store.getters["storyteller/isTinkerPanelActive"], true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);
  store.dispatch("storyteller/confirmTinkerDeath");
  assert.equal(
    store.state.players.players[0].isDead,
    false,
    "Protected Tinker should survive instant event death",
  );
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].handled, false);
  assert.equal(store.getters["storyteller/isTinkerPanelActive"], false);

  // Day 1: Execute Tea Lady (1) so Tinker loses protection -> Tinker can die on Day
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 1 });
  assert.equal(store.state.players.players[1].isDead, true);
  assert.equal(
    store.getters["storyteller/tinkerWindowInfo"].protection.dies,
    true,
  );
  store.dispatch("storyteller/openTinkerPanel");
  store.dispatch("storyteller/confirmTinkerDeath");
  assert.equal(store.state.players.players[0].isDead, true);
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].handled, true);

  // Undo death -> Tinker revives and becomes available again
  store.dispatch("storyteller/openTinkerPanel");
  store.dispatch("storyteller/undoTinkerDeath");
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].handled, false);

  // External death (without tinkerDead reminder) -> hides instant event
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isDead",
    value: true,
  });
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].active, false);

  // Revive Tinker -> instant event reappears; Night 2 excludes tinker step & supports night death + undo
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isDead",
    value: false,
  });
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].active, true);
  store.dispatch("storyteller/beginNight");
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].active, true);
  assert.equal(
    store.getters["storyteller/nightSteps"].some((s) => s.roleId === "tinker"),
    false,
  );
  store.dispatch("storyteller/openTinkerPanel");
  store.dispatch("storyteller/confirmTinkerDeath");
  assert.equal(store.state.players.players[0].isDead, true);
  assert.equal(store.getters["storyteller/tinkerWindowInfo"].handled, true);
  store.dispatch("storyteller/openTinkerPanel");
  store.dispatch("storyteller/undoTinkerDeath");
  assert.equal(store.state.players.players[0].isDead, false);
});

test("11. Moonchild, Gossip instant events work in day with selection, note, toggle, and undo", () => {
  const store = createTestStore("bmr", [
    "moonchild",
    "gossip",
    "pacifist",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Alive Moonchild is not active; alive Gossip is active
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].active, false);
  assert.equal(store.getters["storyteller/gossipWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/gossipWindowInfo"].handled, false);

  // Gossip instant event: note + toggle true/false
  store.dispatch("storyteller/openGossipPanel");
  assert.equal(store.getters["storyteller/isGossipPanelActive"], true);
  store.dispatch("storyteller/updateGossipNote", "3号是善良");
  store.dispatch("storyteller/toggleGossipStatement");
  assert.equal(store.getters["storyteller/gossipWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/gossipWindowInfo"].note, "3号是善良");
  store.dispatch("storyteller/toggleGossipStatement");
  assert.equal(store.getters["storyteller/gossipWindowInfo"].handled, false);
  store.dispatch("storyteller/closeGossipPanel");

  // Execute Moonchild (0) -> Moonchild instant event activates
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 0 });
  assert.equal(store.state.players.players[0].isDead, true);
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].handled, false);

  store.dispatch("storyteller/openMoonchildPanel");
  assert.equal(store.getters["storyteller/isMoonchildPanelActive"], true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
  store.dispatch("storyteller/selectPlayer", 2);
  store.dispatch("storyteller/confirmMoonchildChoice");
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].targetIndex, 2);
  assert.equal(
    store.getters["storyteller/moonchildWindowInfo"].targetIsGood,
    true,
  );

  // Undo Moonchild choice -> back to unhandled
  store.dispatch("storyteller/openMoonchildPanel");
  store.dispatch("storyteller/undoMoonchildChoice");
  assert.equal(store.getters["storyteller/moonchildWindowInfo"].handled, false);
});

test("12. Fisherman and Goblin instant events work in LUF day phase with confirm and undo", () => {
  const roles = new Map();
  rolesJSON
    .filter((r) =>
      ["fisherman", "goblin", "artist", "balloonist", "leviathan"].includes(
        r.id,
      ),
    )
    .map((r) => localizeRole(r))
    .forEach((r) => roles.set(r.id, r));
  const store = new Vuex.Store({
    modules: {
      players: { ...playersModule, state: playersModule.state() },
      session: {
        namespaced: true,
        state: () => ({ isSpectator: false, markedPlayer: -1, nomination: false }),
        mutations: { setMarkedPlayer(s, i) { s.markedPlayer = i; } },
      },
      storyteller: { ...storytellerModule, state: storytellerModule.state() },
    },
    state: {
      edition: { id: "luf", name: "窃窃私语", isTeensyville: true },
      grimoire: { isNight: false, isPublic: false },
      roles,
    },
    mutations: {
      toggleNight(s, v) { s.grimoire.isNight = typeof v === "boolean" ? v : !s.grimoire.isNight; },
      toggleGrimoire(s, v) { s.grimoire.isPublic = typeof v === "boolean" ? v : !s.grimoire.isPublic; },
    },
  });
  ["fisherman", "goblin", "artist", "balloonist", "leviathan"].forEach(
    (id, idx) => {
      store.commit("players/add", `玩家${idx + 1}`);
      store.commit("players/update", {
        player: store.state.players.players[idx],
        property: "role",
        value: roles.get(id),
      });
    },
  );
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Fisherman instant event: confirm & undo
  assert.equal(store.getters["storyteller/fishermanWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/fishermanWindowInfo"].handled, false);
  store.dispatch("storyteller/openFishermanPanel");
  assert.equal(store.getters["storyteller/isFishermanPanelActive"], true);
  store.dispatch("storyteller/confirmFishermanAdvice");
  assert.equal(store.getters["storyteller/fishermanWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/isFishermanPanelActive"], false);
  store.dispatch("storyteller/openFishermanPanel");
  store.dispatch("storyteller/undoFishermanAbility");
  assert.equal(store.getters["storyteller/fishermanWindowInfo"].handled, false);

  // Goblin instant event: toggle claim & cancel claim
  assert.equal(store.getters["storyteller/goblinWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/goblinWindowInfo"].claimed, false);
  store.dispatch("storyteller/openGoblinPanel");
  assert.equal(store.getters["storyteller/isGoblinPanelActive"], true);
  store.dispatch("storyteller/confirmGoblinClaimToggle");
  assert.equal(store.getters["storyteller/goblinWindowInfo"].claimed, true);
  assert.equal(store.getters["storyteller/goblinWindowInfo"].handled, true);
  store.dispatch("storyteller/openGoblinPanel");
  store.dispatch("storyteller/confirmGoblinClaimToggle");
  assert.equal(store.getters["storyteller/goblinWindowInfo"].claimed, false);
});

test("13. Mezepheles instant event tracks spoken secret word in day, restricts to good players, supports undo, and surfaces reminder in otherNight", () => {
  const roles = new Map();
  rolesJSON
    .filter((r) =>
      ["mezepheles", "noble", "farmer", "clockmaker", "imp"].includes(r.id),
    )
    .map((r) => localizeRole(r))
    .forEach((r) => roles.set(r.id, r));
  const store = new Vuex.Store({
    modules: {
      players: { ...playersModule, state: playersModule.state() },
      session: {
        namespaced: true,
        state: () => ({ isSpectator: false, markedPlayer: -1, nomination: false }),
        mutations: { setMarkedPlayer(s, i) { s.markedPlayer = i; } },
      },
      storyteller: { ...storytellerModule, state: storytellerModule.state() },
    },
    state: {
      edition: { id: "custom", name: "自定义" },
      grimoire: { isNight: false, isPublic: false },
      roles,
    },
    mutations: {
      toggleNight(s, v) { s.grimoire.isNight = typeof v === "boolean" ? v : !s.grimoire.isNight; },
      toggleGrimoire(s, v) { s.grimoire.isPublic = typeof v === "boolean" ? v : !s.grimoire.isPublic; },
    },
  });
  ["mezepheles", "noble", "farmer", "clockmaker", "imp"].forEach((id, idx) => {
    store.commit("players/add", `玩家${idx + 1}`);
    store.commit("players/update", {
      player: store.state.players.players[idx],
      property: "role",
      value: roles.get(id),
    });
  });

  store.dispatch("storyteller/startGame");
  // First night: Mezepheles instant event is not active yet; record secret word in roleState
  assert.equal(store.getters["storyteller/mezephelesWindowInfo"].active, false);
  const mezKey =
    store.state.players.players[0].storytellerId ||
    store.state.players.players[0].id ||
    "0";
  store.commit("storyteller/patchRoleState", {
    playerKey: mezKey,
    patch: { secretWord: "玫瑰" },
  });

  // Day 1: active with secretWord, only good players selectable
  store.dispatch("storyteller/beginDay");
  const info = store.getters["storyteller/mezephelesWindowInfo"];
  assert.equal(info.active, true);
  assert.equal(info.secretWord, "玫瑰");
  assert.equal(info.handled, false);

  store.dispatch("storyteller/openMezephelesPanel");
  assert.equal(store.getters["storyteller/isMezephelesPanelActive"], true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false); // evil mezepheles
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false); // evil imp
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), true); // good noble

  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/confirmMezephelesSpoken");
  assert.equal(store.getters["storyteller/mezephelesWindowInfo"].handled, true);
  assert.equal(
    store.getters["storyteller/mezephelesWindowInfo"].pendingTargetIndex,
    1,
  );

  // Undo & re-mark
  store.dispatch("storyteller/openMezephelesPanel");
  store.dispatch("storyteller/undoMezephelesSpoken");
  assert.equal(store.getters["storyteller/mezephelesWindowInfo"].handled, false);
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/confirmMezephelesSpoken");

  // Night 2: Mezepheles night step reminder mentions the spoken target & secret word
  store.dispatch("storyteller/beginNight");
  const mezStep = store.getters["storyteller/nightSteps"].find(
    (s) => s.roleId === "mezepheles",
  );
  assert.ok(mezStep);
  assert.match(mezStep.reminder, /玫瑰/);
  assert.match(mezStep.reminder, /玩家2/);
});

test("11. Fortune Teller red herring turning evil triggers immediate reconfigure task and updates red herring", () => {
  const store = createTestStore("tb", [
    "fortuneteller",
    "washerwoman",
    "empath",
    "poisoner",
    "imp",
  ]);
  // Configure player 1 (washerwoman) as red herring during setup
  store.dispatch("storyteller/beginRedHerringConfiguration");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/startGame");

  // Day 1: player 1 turns evil
  store.dispatch("storyteller/beginDay");
  const players = store.state.players.players;
  store.commit("players/update", {
    player: players[1],
    property: "alignment",
    value: "evil",
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });

  // Old red herring reminder is cleared and immediate reconfigure task is active
  const task = store.getters["storyteller/activeRedHerringTask"];
  assert.ok(task, "activeRedHerringTask should be created");
  assert.equal(task.sourcePlayerIndex, 0);
  assert.equal(task.previousRedHerringPlayerIndex, 1);
  assert.equal(
    players[1].reminders.some((r) => r.role === "fortuneteller"),
    false,
    "old evil red herring reminder should be cleared",
  );

  // Only good players (0: fortuneteller self, 2: empath) are selectable
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](1), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), false);

  // Clicking an evil player is ignored
  store.dispatch("storyteller/selectPlayer", 3);
  assert.ok(store.getters["storyteller/activeRedHerringTask"]);

  // Clicking a good player assigns the new red herring and finishes the task
  store.dispatch("storyteller/selectPlayer", 2);
  assert.equal(store.getters["storyteller/activeRedHerringTask"], null);
  assert.equal(
    players[2].reminders.some(
      (r) => r.role === "fortuneteller" && r.effect === "redHerring",
    ),
    true,
    "new good player should receive red herring reminder",
  );

  // Undo restores pending reconfigure task and clears the newly assigned reminder
  store.dispatch("storyteller/undoLastAction");
  assert.ok(store.getters["storyteller/activeRedHerringTask"]);
  assert.equal(
    store.state.players.players[2].reminders.some(
      (r) => r.role === "fortuneteller",
    ),
    false,
  );
});

test("12. Fortune Teller red herring reconfigure triggers when poisoned, ignores dead/drunk-disguise, and triggers on revival", () => {
  const store = createTestStore("tb", [
    "fortuneteller",
    "washerwoman",
    "empath",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/beginRedHerringConfiguration");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  const players = store.state.players.players;
  // Poison the Fortune Teller: should still trigger when red herring turns evil
  store.commit("players/setManagedReminder", {
    playerIndex: 0,
    reminder: {
      role: "poisoner",
      imageAlt: "poisoner",
      name: "中毒",
      effect: "poisoned",
      lifecycle: "night",
    },
  });
  store.commit("players/update", {
    player: players[1],
    property: "alignment",
    value: "evil",
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });
  assert.ok(
    store.getters["storyteller/activeRedHerringTask"],
    "poisoned Fortune Teller should still trigger red herring reconfigure",
  );

  // Reassign to player 2, then kill Fortune Teller before player 2 turns evil
  store.dispatch("storyteller/selectPlayer", 2);
  assert.equal(store.getters["storyteller/activeRedHerringTask"], null);

  store.commit("players/update", {
    player: players[0],
    property: "isDead",
    value: true,
  });
  store.commit("players/update", {
    player: players[2],
    property: "alignment",
    value: "evil",
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });
  assert.equal(
    store.getters["storyteller/activeRedHerringTask"],
    null,
    "dead Fortune Teller should not trigger red herring reconfigure",
  );

  // Revive Fortune Teller while red herring is still evil -> triggers reconfigure
  store.commit("players/update", {
    player: players[0],
    property: "isDead",
    value: false,
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });
  assert.ok(
    store.getters["storyteller/activeRedHerringTask"],
    "revived Fortune Teller with evil red herring should trigger reconfigure",
  );

  // Drunk disguised as Fortune Teller should not trigger reconfigure
  const drunkStore = createTestStore("tb", [
    "drunk",
    "washerwoman",
    "empath",
    "poisoner",
    "imp",
  ]);
  drunkStore.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "fortuneteller",
  });
  drunkStore.dispatch("storyteller/beginRedHerringConfiguration");
  drunkStore.dispatch("storyteller/selectPlayer", 1);
  drunkStore.dispatch("storyteller/startGame");
  drunkStore.dispatch("storyteller/beginDay");
  drunkStore.commit("players/update", {
    player: drunkStore.state.players.players[1],
    property: "alignment",
    value: "evil",
  });
  drunkStore.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });
  assert.equal(
    drunkStore.getters["storyteller/activeRedHerringTask"],
    null,
    "Drunk disguised as Fortune Teller should not trigger reconfigure",
  );
});

test("13. Fortune Teller red herring reconfigure allows confirming to continue when no good candidates exist", () => {
  const store = createTestStore("tb", [
    "fortuneteller",
    "washerwoman",
    "poisoner",
    "imp",
    "baron",
  ]);
  store.dispatch("storyteller/beginRedHerringConfiguration");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  const players = store.state.players.players;
  store.commit("players/update", {
    player: players[0],
    property: "alignment",
    value: "evil",
  });
  store.commit("players/update", {
    player: players[1],
    property: "alignment",
    value: "evil",
  });
  store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
  });

  const task = store.getters["storyteller/activeRedHerringTask"];
  assert.ok(task);
  assert.deepEqual(task.candidateIndexes, []);

  store.dispatch("storyteller/completeRedHerringTask");
  assert.equal(store.getters["storyteller/activeRedHerringTask"], null);
});

test("14. Philosopher gaining Artist/Savant/Fisherman exposes dedicated philosopher instant event reusing role panels and coexisting with real roles", async () => {
  const store = createTestStore("snv", [
    "philosopher",
    "artist",
    "savant",
    "witch",
    "fanggu",
  ]);
  store.dispatch("storyteller/startGame");

  // Night 1: Philosopher uses once-per-game ability to gain Artist (coexists with real Artist at seat 1)
  const philoKey = store.state.players.players[0].storytellerId || store.state.players.players[0].id || "0";
  store.commit("storyteller/useRoleAbility", {
    playerIndex: 0,
    playerKey: philoKey,
    roleId: "philosopher",
    characterId: "artist",
    night: 1,
    scope: "base",
  });
  store.commit("players/setGainedRole", {
    playerIndex: 0,
    role: store.state.roles.get("artist"),
  });
  store.dispatch("storyteller/beginDay");

  const philoInfo = store.getters["storyteller/philosopherInstantWindowInfo"];
  const realArtistInfo = store.getters["storyteller/artistWindowInfo"];
  assert.equal(philoInfo.active, true);
  assert.equal(philoInfo.eventKey, "artist");
  assert.equal(philoInfo.philosopherIndex, 0);
  assert.equal(philoInfo.handled, false);
  assert.equal(realArtistInfo.active, true);
  assert.equal(realArtistInfo.artistIndex, 1);
  assert.equal(realArtistInfo.handled, false);

  // Opening via philosopher entry reuses Artist panel bound to seat 0
  await store.dispatch("storyteller/openPhilosopherInstantPanel");
  assert.equal(store.state.storyteller.philosopherInstantMode, true);
  assert.equal(store.getters["storyteller/isArtistPanelActive"], true);
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].panelOpen, true);

  // Confirming Philosopher-Artist marks seat 0 spent (scope=gained) without affecting real Artist at seat 1
  assert.equal(await store.dispatch("storyteller/confirmArtistQuestion"), true);
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/artistWindowInfo"].handled, false);
  assert.equal(store.state.storyteller.roleStates[philoKey].used, true);
  assert.equal(store.state.storyteller.roleStates[philoKey].gainedAbilityUsed, true);

  // Undoing Philosopher-Artist keeps Philosopher's own once-per-game used=true intact
  await store.dispatch("storyteller/openPhilosopherInstantPanel");
  await store.dispatch("storyteller/undoArtistAbility");
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].handled, false);
  assert.equal(store.state.storyteller.roleStates[philoKey].used, true);
  assert.equal(store.state.storyteller.philosopherInstantMode, true);

  // Switching gained role to Savant reuses DayInfoPanel bound to Philosopher seat 0
  store.commit("players/setGainedRole", {
    playerIndex: 0,
    role: store.state.roles.get("savant"),
  });
  await store.dispatch("storyteller/openPhilosopherInstantPanel");
  const activeDay = store.getters["storyteller/activeDayInfo"];
  assert.ok(activeDay);
  assert.equal(activeDay.roleId, "savant");
  assert.equal(activeDay.index, 0);
  assert.equal(
    await store.dispatch("storyteller/saveDayInfo", {
      roleId: "savant",
      playerKey: activeDay.playerKey,
      statements: ["真信息", "假信息"],
      trueIndex: 0,
    }),
    true,
  );
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/savantWindowInfo"].handled, false);

  // Switching gained role to Fisherman (custom script with Philosopher + Fisherman) works with confirm & undo
  const fishermanRole = localizeRole(
    rolesJSON.find((r) => r.id === "fisherman"),
  );
  store.state.roles.set("fisherman", fishermanRole);
  store.commit("players/changeRole", {
    playerIndex: 1,
    role: fishermanRole,
  });
  store.commit("players/setGainedRole", {
    playerIndex: 0,
    role: fishermanRole,
  });

  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].active, true);
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].eventKey, "fisherman");
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].handled, false);
  await store.dispatch("storyteller/openPhilosopherInstantPanel");
  assert.equal(store.getters["storyteller/isFishermanPanelActive"], true);
  assert.equal(await store.dispatch("storyteller/confirmFishermanAdvice"), true);
  assert.equal(store.getters["storyteller/philosopherInstantWindowInfo"].handled, true);
  assert.equal(store.getters["storyteller/fishermanWindowInfo"].handled, false);
  assert.equal(store.state.storyteller.roleStates[philoKey].used, true);
});

test("生死无常窗口期支持多次追加判死，且恶魔步骤裁定不消红点；已处理后过窗锁定只读但可撤销", async () => {
  // snv 剧本夜杀恶魔：fanggu(29), nodashii(30), vortox(31), vigormortis(32)；pithag(17)，flowergirl(58)
  const store = createTestStore("snv", [
    "fanggu",
    "pithag",
    "flowergirl",
    "artist",
    "mutant",
  ]);
  await store.dispatch("storyteller/startGame");
  store.commit("storyteller/beginDay");
  store.commit("storyteller/beginNight");

  // 触发麻脸巫婆将 0 号方古变为涡流（原恶魔换型 → 触发 arbitraryDeathsTonight）
  const pitStep = store.getters["storyteller/currentStep"];
  assert.equal(pitStep.roleId, "pithag");
  await store.dispatch("storyteller/selectPlayer", 0);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: pitStep.id,
    characterId: "vortox",
  });
  await store.dispatch("storyteller/completeNightStep", pitStep);

  const info = () => store.getters["storyteller/arbitraryDeathWindowInfo"];
  assert.equal(info().active, true);
  assert.equal(info().panelOpen, true);
  assert.equal(info().handled, false);
  assert.equal(info().windowExpired, false);
  assert.equal(info().closingReminder, false);

  // 关闭面板（稍后处理），继续执行恶魔步骤并选择阻止死亡：不计为“已处理”
  await store.dispatch("storyteller/closeArbitraryDeathPanel");
  assert.equal(info().panelOpen, false);
  const demonStep = store.getters["storyteller/currentStep"];
  assert.equal(demonStep.roleId, "vortox");

  // 恶魔步骤前打开面板，第一次判死 3 号
  await store.dispatch("storyteller/openArbitraryDeathPanel");
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), true);
  await store.dispatch("storyteller/selectPlayer", 3);
  await store.dispatch("storyteller/confirmArbitraryDeathPanel");
  assert.equal(store.state.players.players[3].isDead, true);
  assert.equal(info().handled, true);
  assert.equal(info().windowExpired, false);

  // 窗口期内仍允许再次追加判死 4 号
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), true);
  await store.dispatch("storyteller/selectPlayer", 4);
  await store.dispatch("storyteller/confirmArbitraryDeathPanel");
  assert.equal(store.state.players.players[4].isDead, true);
  assert.equal(info().killedPlayers.length, 2);

  // 关闭面板并完成恶魔步骤，夜序推进至 flowergirl（> 32，越过剧本最后一个夜杀恶魔）
  await store.dispatch("storyteller/closeArbitraryDeathPanel");
  await store.dispatch("storyteller/selectPlayer", 2);
  await store.dispatch("storyteller/completeNightStep", demonStep);

  // 已处理过，过窗后不重新弹窗，按钮进入窗口期已过（windowExpired = true），禁止新增但仍可单人撤销
  assert.equal(info().panelOpen, false);
  assert.equal(info().pastDemonWindow, true);
  assert.equal(info().windowExpired, true);
  assert.equal(info().closingReminder, false);

  await store.dispatch("storyteller/openArbitraryDeathPanel");
  assert.equal(store.getters["storyteller/canSelectPlayer"](2), false);
  await store.dispatch("storyteller/selectPlayer", 2);
  await store.dispatch("storyteller/confirmArbitraryDeathPanel");
  assert.equal(store.state.players.players[2].isDead, false);

  // 单人撤销 4 号仍然有效
  const key4 = info().killedPlayers.find((k) => k.playerIndex === 4).playerKey;
  await store.dispatch("storyteller/undoArbitraryDeathPlayer", key4);
  assert.equal(store.state.players.players[4].isDead, false);
  assert.equal(info().killedPlayers.length, 1);
});

test("生死无常窗口期结束仍未处理时自动重新弹窗提醒，处理完成后锁定变暗", async () => {
  const store = createTestStore("snv", [
    "fanggu",
    "pithag",
    "flowergirl",
    "artist",
    "mutant",
  ]);
  await store.dispatch("storyteller/startGame");
  store.commit("storyteller/beginDay");
  store.commit("storyteller/beginNight");

  const pitStep = store.getters["storyteller/currentStep"];
  await store.dispatch("storyteller/selectPlayer", 0);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: pitStep.id,
    characterId: "vortox",
  });
  await store.dispatch("storyteller/completeNightStep", pitStep);

  const info = () => store.getters["storyteller/arbitraryDeathWindowInfo"];
  await store.dispatch("storyteller/closeArbitraryDeathPanel");
  assert.equal(info().handled, false);

  // 在恶魔步骤阻止死亡，不算生死无常已处理；完成后夜序越过最后夜杀恶魔，自动重弹面板
  const demonStep = store.getters["storyteller/currentStep"];
  assert.equal(demonStep.roleId, "vortox");
  await store.dispatch("storyteller/selectPlayer", 2);
  await store.dispatch("storyteller/completeNightStep", demonStep);

  assert.equal(info().handled, false);
  assert.equal(info().pastDemonWindow, true);
  assert.equal(info().closingReminder, true);
  assert.equal(info().windowExpired, false);
  assert.equal(info().panelOpen, true);

  // 提醒弹窗中仍可点平安夜完成处理，处理后立即进入 windowExpired（变暗锁定）
  await store.dispatch("storyteller/confirmArbitraryNoDeath");
  assert.equal(info().handled, true);
  assert.equal(info().closingReminder, false);
  assert.equal(info().windowExpired, true);
  assert.equal(info().panelOpen, false);
});
