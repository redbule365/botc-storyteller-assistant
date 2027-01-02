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
import storytellerRuntime from "../plugins/storyteller-assistant/store/runtime";

Vue.use(Vuex);

const buildRolesMap = (editionId = "tb") => {
  const map = new Map();
  rolesJSON
    .filter((role) => editionId === "all" || role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (
  editionId = "tb",
  roleIds = [],
  { withRuntime = false } = {},
) => {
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

  if (withRuntime) {
    storytellerRuntime(store);
  }

  return store;
};

const advanceToOtherNightStep = (store, roleId) => {
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [] });
  let guard = 0;
  while (guard < 20) {
    const step = store.getters["storyteller/currentStep"];
    if (!step || step.roleId === roleId) return step;
    store.dispatch("storyteller/skipNightStep", step);
    guard += 1;
  }
  return store.getters["storyteller/currentStep"];
};

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

test("1. Demon night kill triggers claw-slash animation before shroud and clears after undo", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "imp",
  ]);
  const impStep = advanceToOtherNightStep(store, "imp");
  assert.equal(impStep?.roleId, "imp");

  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", impStep);

  const target = store.state.players.players[0];
  const targetKey = getPlayerKey(target, 0);
  assert.equal(target.isDead, true);
  assert.equal(
    store.state.storyteller.demonKillAnimations[targetKey]?.stage,
    "slash",
  );

  // Undo clears the kill animation immediately
  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
  assert.equal(store.state.players.players[0].isDead, false);
});

test("2. Imp star-pass triggers demon kill animation on Imp and starts minion role-change animation", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "imp",
  ]);
  const impStep = advanceToOtherNightStep(store, "imp");
  assert.equal(impStep?.roleId, "imp");

  // Imp kills self (index 4) and passes to Poisoner (index 3)
  store.dispatch("storyteller/selectPlayer", 4);
  store.dispatch("storyteller/completeNightStep", impStep);

  const impPlayer = store.state.players.players[4];
  const minionPlayer = store.state.players.players[3];
  const impKey = getPlayerKey(impPlayer, 4);
  const minionKey = getPlayerKey(minionPlayer, 3);

  assert.equal(impPlayer.isDead, true);
  assert.equal(minionPlayer.role.id, "imp");
  assert.equal(
    store.state.storyteller.demonKillAnimations[impKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.roleChangeAnimationKeys.includes(minionKey),
    true,
  );

  store.commit("storyteller/clearDemonKillAnimations");
});

test("3. Daytime execution and manual death do not trigger demon kill animation", () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "imp",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");

  // Daytime execution
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 0 });
  assert.equal(store.state.players.players[0].isDead, true);
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});

  // Manual toggle
  store.commit("players/update", {
    player: store.state.players.players[1],
    property: "isDead",
    value: true,
  });
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
});

test("4. Assassin night kill triggers blade-slash kill animation and clears after undo", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "gambler",
    "gossip",
    "assassin",
    "po",
  ]);
  const assassinStep = advanceToOtherNightStep(store, "assassin");
  assert.equal(assassinStep?.roleId, "assassin");

  store.commit("storyteller/confirmSelectionAbility", assassinStep.id);
  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", assassinStep);

  const target = store.state.players.players[0];
  const targetKey = getPlayerKey(target, 0);
  assert.equal(target.isDead, true);
  assert.equal(
    store.state.storyteller.demonKillAnimations[targetKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.demonKillAnimations[targetKey]?.variant,
    "blade",
  );

  store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(store.state.storyteller.demonKillAnimations, {});
  assert.equal(store.state.players.players[0].isDead, false);
});

test("5. Godfather night kill triggers blade-slash animation while Demon kill uses claw variant", () => {
  const store = createTestStore("bmr", [
    "grandmother",
    "goon",
    "gossip",
    "godfather",
    "po",
  ]);
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  // Execute outsider (goon at index 1) during the day so Godfather wakes on night 2
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 1 });
  store.dispatch("storyteller/beginNight", { deadPlayerIndexes: [1] });

  let guard = 0;
  let godfatherStep = null;
  while (guard < 20) {
    const step = store.getters["storyteller/currentStep"];
    if (!step) break;
    if (step.roleId === "godfather") {
      godfatherStep = step;
      break;
    }
    store.dispatch("storyteller/skipNightStep", step);
    guard += 1;
  }
  assert.equal(godfatherStep?.roleId, "godfather");

  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", godfatherStep);

  const target = store.state.players.players[0];
  const targetKey = getPlayerKey(target, 0);
  assert.equal(target.isDead, true);
  assert.equal(
    store.state.storyteller.demonKillAnimations[targetKey]?.stage,
    "slash",
  );
  assert.equal(
    store.state.storyteller.demonKillAnimations[targetKey]?.variant,
    "blade",
  );

  store.commit("storyteller/clearDemonKillAnimations");
});

for (const undo of ["undoLastAction", "undoSlayerShot"]) {
  test("猎手击中陌客后落下帷幕，撤销清除动效与能力标记 " + undo, (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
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
    const target = store.state.players.players[1];
    const key = getPlayerKey(target, 1);
    store.dispatch("storyteller/openSlayerPanel");
    store.dispatch("storyteller/selectPlayer", 1);
    store.commit("storyteller/setSlayerRegisterRecluse", true);
    store.dispatch("storyteller/confirmSlayerShot");
    assert.equal(target.isDead, true);
    assert.equal(state.demonKillAnimations[key].variant, "shot");
    assert.equal(state.demonKillAnimations[key].stage, "slash");
    if (undo === "undoSlayerShot") {
      t.mock.timers.tick(550);
      assert.equal(state.demonKillAnimations[key].stage, "shroud");
      store.dispatch("storyteller/openSlayerPanel");
      assert.equal(store.getters["storyteller/slayerWindowInfo"].handled, true);
    }
    store.dispatch("storyteller/" + undo);
    assert.deepEqual(state.demonKillAnimations, {});
    assert.equal(store.state.players.players[1].isDead, false);
    assert.equal(store.getters["storyteller/slayerWindowInfo"].handled, false);
    assert.ok(
      !store.state.players.players[0].reminders.some(
        (r) => r.storytellerKey === "ability-used-0-slayer",
      ),
    );
    t.mock.timers.tick(1100);
    assert.deepEqual(state.demonKillAnimations, {});
  });
}

test("7. No Dashii execution with Scarlet Woman sequences: shroud -> old neighbors healthy -> SW flip -> new neighbors poisoned (including shared neighbor)", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore(
    "all",
    ["washerwoman", "nodashii", "empath", "scarletwoman", "chef", "baron"],
    { withRuntime: true },
  );
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  // Flush startGame microtask & clear initial poison FX
  await Promise.resolve();
  t.mock.timers.tick(3500);
  assert.deepEqual(store.state.storyteller.statusChangeAnimations, {});

  const players = store.state.players.players;
  const oldLeftKey = getPlayerKey(players[0], 0); // washerwoman (old ND only)
  const sharedKey = getPlayerKey(players[2], 2); // empath (old ND & new ND!)
  const swKey = getPlayerKey(players[3], 3); // scarletwoman -> new ND
  const newRightKey = getPlayerKey(players[4], 4); // chef (new ND only)

  // Execute No Dashii (index 1)
  store.dispatch("storyteller/executeDayTarget", { targetIndex: 1 });
  await Promise.resolve();

  const st = store.state.storyteller;
  assert.equal(players[1].isDead, true);
  assert.equal(players[3].role.id, "nodashii");
  assert.equal(st.roleChangeAnimationKeys.includes(swKey), true);
  assert.equal(st.roleChangeAnimationDelays[swKey], 1250);

  // Stage 0 (t=0..349ms): shroud dropping; status FX pending with held badges
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.pending, true);
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.holdStatus, "poisoned");
  assert.equal(st.statusChangeAnimations[sharedKey]?.pending, true);
  assert.equal(st.statusChangeAnimations[sharedKey]?.holdStatus, "poisoned");
  assert.equal(st.statusChangeAnimations[newRightKey]?.pending, true);
  assert.equal(st.statusChangeAnimations[newRightKey]?.holdStatus, "healthy");

  // Stage 1 (t=350ms): old No Dashii neighbors recover healthy
  t.mock.timers.tick(350);
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.status, "healthy");
  assert.equal(Boolean(st.statusChangeAnimations[oldLeftKey]?.pending), false);
  assert.equal(st.statusChangeAnimations[sharedKey]?.status, "healthy");
  assert.equal(Boolean(st.statusChangeAnimations[sharedKey]?.pending), false);
  assert.equal(st.statusChangeAnimations[sharedKey]?.displayStatus, "healthy");
  assert.equal(st.statusChangeAnimations[newRightKey]?.pending, true);
  assert.equal(st.roleChangeAnimationKeys.includes(swKey), true);

  // Stage 2 (t=1250..1699ms): Scarlet Woman flipping into No Dashii
  t.mock.timers.tick(900);
  assert.equal(st.roleChangeAnimationKeys.includes(swKey), true);
  assert.equal(st.statusChangeAnimations[newRightKey]?.pending, true);

  // Stage 3 (t=1700ms): SW flip finishes & new No Dashii neighbors become poisoned
  t.mock.timers.tick(450);
  assert.equal(st.roleChangeAnimationKeys.includes(swKey), false);
  assert.equal(st.statusChangeAnimations[sharedKey]?.status, "poisoned");
  assert.equal(Boolean(st.statusChangeAnimations[sharedKey]?.pending), false);
  assert.equal(st.statusChangeAnimations[newRightKey]?.status, "poisoned");
  assert.equal(Boolean(st.statusChangeAnimations[newRightKey]?.pending), false);

  // Stage 1 cleanup (t=3450ms) clears oldLeftKey but preserves sharedKey's Stage 3 poison FX
  t.mock.timers.tick(1750);
  assert.equal(st.statusChangeAnimations[oldLeftKey], undefined);
  assert.equal(st.statusChangeAnimations[sharedKey]?.status, "poisoned");
  assert.equal(st.statusChangeAnimations[newRightKey]?.status, "poisoned");

  // Stage 3 cleanup (t=4800ms) clears remaining entries
  t.mock.timers.tick(1350);
  assert.deepEqual(st.statusChangeAnimations, {});
});

test("8. No Dashii killed by Slayer shot with Scarlet Woman waits for shot+shroud before healthy -> flip -> poison, and undo cancels mid-sequence", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore(
    "all",
    ["washerwoman", "nodashii", "empath", "scarletwoman", "chef", "slayer"],
    { withRuntime: true },
  );
  store.dispatch("storyteller/startGame");
  store.dispatch("storyteller/beginDay");
  await Promise.resolve();
  t.mock.timers.tick(3500);

  const players = store.state.players.players;
  const oldLeftKey = getPlayerKey(players[0], 0);
  const swKey = getPlayerKey(players[3], 3);
  const newRightKey = getPlayerKey(players[4], 4);

  store.dispatch("storyteller/openSlayerPanel");
  store.dispatch("storyteller/selectPlayer", 1);
  store.dispatch("storyteller/confirmSlayerShot");
  await Promise.resolve();

  const st = store.state.storyteller;
  // 900ms (shot + shroud) + 900ms (pre-role healthy beat) = 1800ms
  assert.equal(st.roleChangeAnimationDelays[swKey], 1800);
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.pending, true);
  assert.equal(st.statusChangeAnimations[newRightKey]?.pending, true);

  // At t=550ms shroud starts dropping, healthy FX still pending
  t.mock.timers.tick(550);
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.pending, true);

  // At t=900ms old neighbors recover healthy
  t.mock.timers.tick(350);
  assert.equal(st.statusChangeAnimations[oldLeftKey]?.status, "healthy");
  assert.equal(Boolean(st.statusChangeAnimations[oldLeftKey]?.pending), false);
  assert.equal(st.statusChangeAnimations[newRightKey]?.pending, true);

  // Undo mid-sequence cancels all pending timers cleanly
  store.dispatch("storyteller/undoLastAction");
  await Promise.resolve();
  assert.deepEqual(st.statusChangeAnimations, {});
  assert.deepEqual(st.roleChangeAnimationKeys, []);
  assert.deepEqual(st.roleChangeAnimationDelays, {});
  assert.deepEqual(st.demonKillAnimations, {});

  t.mock.timers.tick(5000);
  assert.deepEqual(st.statusChangeAnimations, {});
  assert.deepEqual(st.roleChangeAnimationKeys, []);
});

test("9. Pit-Hag role transformation triggers pithag-transform token effect and clears on undo", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "pithag",
    "witch",
    "fanggu",
  ]);
  const step = advanceToOtherNightStep(store, "pithag");
  assert.equal(step?.roleId, "pithag");

  const target = store.state.players.players[0];
  const targetKey = getPlayerKey(target, 0);

  store.dispatch("storyteller/selectPlayer", 0);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: step.id,
    characterId: "oracle",
  });
  store.dispatch("storyteller/completeNightStep", step);
  await Promise.resolve();

  const st = store.state.storyteller;
  assert.equal(store.state.players.players[0].role.id, "oracle");
  assert.equal(st.tokenEffectAnimations[targetKey]?.type, "pithag-transform");
  assert.equal(st.roleChangeAnimationKeys.includes(targetKey), false);

  store.dispatch("storyteller/undoLastAction");
  await Promise.resolve();
  assert.deepEqual(st.tokenEffectAnimations, {});

  t.mock.timers.tick(2000);
  assert.deepEqual(st.tokenEffectAnimations, {});
});

test("10. Witch night curse triggers witch-curse token effect and clears after duration", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "pithag",
    "witch",
    "fanggu",
  ]);
  const step = advanceToOtherNightStep(store, "witch");
  assert.equal(step?.roleId, "witch");

  const target = store.state.players.players[0];
  const targetKey = getPlayerKey(target, 0);

  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", step);
  await Promise.resolve();

  const st = store.state.storyteller;
  assert.equal(st.tokenEffectAnimations[targetKey]?.type, "witch-curse");

  t.mock.timers.tick(1300);
  assert.deepEqual(st.tokenEffectAnimations, {});
});

test("11. Witch cursed nomination death triggers curse kill animation and shroud transition", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "pithag",
    "witch",
    "fanggu",
  ]);
  const step = advanceToOtherNightStep(store, "witch");
  assert.equal(step?.roleId, "witch");

  const nominator = store.state.players.players[0];
  const nominatorKey = getPlayerKey(nominator, 0);

  store.dispatch("storyteller/selectPlayer", 0);
  store.dispatch("storyteller/completeNightStep", step);
  await Promise.resolve();
  t.mock.timers.tick(1500);

  store.dispatch("storyteller/beginDay");
  await Promise.resolve();

  const res = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 1,
  });
  assert.equal(res.witchKilled, true);
  assert.equal(store.state.players.players[0].isDead, true);

  const st = store.state.storyteller;
  assert.equal(st.demonKillAnimations[nominatorKey]?.variant, "curse");
  assert.equal(st.demonKillAnimations[nominatorKey]?.stage, "slash");

  t.mock.timers.tick(550);
  assert.equal(st.demonKillAnimations[nominatorKey]?.stage, "shroud");

  t.mock.timers.tick(500);
  assert.deepEqual(st.demonKillAnimations, {});
});
