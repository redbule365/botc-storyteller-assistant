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
import sessionModule from "@/store/modules/session";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import {
  getEvilTwinPlayerIndex,
  getRedHerringPlayerIndex,
} from "../plugins/storyteller-assistant/engine/grimoire";
import { findGrandchildIndex } from "../plugins/storyteller-assistant/engine/roles/bmrTownsfolk";
import { pickGrandchildIndex } from "../plugins/storyteller-assistant/store/helpers/autoSetup";

Vue.use(Vuex);

const editionJSONbyId = new Map(editionJSON.map((ed) => [ed.id, ed]));

const getRolesByEdition = (edition = editionJSON[0]) =>
  new Map(
    rolesJSON
      .filter((r) => r.edition === edition.id || edition.roles.includes(r.id))
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );

const createTestStore = (editionId = "tb", playerCount = 7) => {
  const edition = editionJSONbyId.get(editionId);
  const roles = getRolesByEdition(edition);
  const store = new Vuex.Store({
    modules: {
      players: {
        ...playersModule,
        state: playersModule.state(),
      },
      session: {
        ...sessionModule,
        state: sessionModule.state(),
      },
      storyteller: {
        ...storytellerModule,
        state: storytellerModule.state(),
      },
    },
    state: {
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      edition,
      roles,
    },
    mutations: {
      toggleNight(state, val) {
        state.grimoire.isNight =
          typeof val === "boolean" ? val : !state.grimoire.isNight;
      },
    },
  });

  for (let i = 0; i < playerCount; i += 1) {
    store.commit("players/add", `玩家${i + 1}`);
  }
  return store;
};

const makeSeededRandom = (seed = 42) => {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
};

test("autoSetup is unavailable under 5 players and does not auto-add players", async () => {
  const store = createTestStore("tb", 4);
  assert.equal(store.getters["storyteller/setupAutoStatus"].canAutoSetup, false);

  const ran = await store.dispatch("storyteller/autoConfigureSetup");
  assert.equal(ran, false);
  assert.equal(store.state.players.players.length, 4);
});

test("autoSetup configures a 7-player TB game completely and supports single-step undo", async () => {
  const store = createTestStore("tb", 7);
  assert.deepEqual(store.getters["storyteller/setupAutoStatus"], {
    canAutoSetup: true,
    isFullyConfigured: false,
  });

  const ran = await store.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(101),
  });
  assert.equal(ran, true);
  assert.equal(store.state.players.players.length, 7);
  assert.equal(
    store.state.players.players.every((p) => Boolean(p.role?.id)),
    true,
  );
  assert.equal(
    store.state.players.bluffs.filter((r) => Boolean(r?.id)).length,
    3,
  );
  assert.deepEqual(store.getters["storyteller/setupAutoStatus"], {
    canAutoSetup: true,
    isFullyConfigured: true,
  });
  assert.equal(store.state.storyteller.phase, "setup");

  // Single-step undo restores empty seats and bluffs
  assert.equal(store.getters["storyteller/canUndo"], true);
  await store.dispatch("storyteller/undoLastAction");
  assert.equal(
    store.state.players.players.every((p) => !p.role?.id),
    true,
  );
  assert.equal(store.state.players.bluffs.length, 0);
  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    false,
  );
});

test("autoSetup incrementally fills missing items while preserving manually assigned roles and configs", async () => {
  const store = createTestStore("tb", 7);
  const roleIds = [
    "washerwoman",
    "librarian",
    "investigator",
    "fortuneteller",
    "drunk",
    "poisoner",
    "imp",
  ];
  store.commit("players/bulkChangeRoles", {
    assignments: roleIds.map((id, playerIndex) => ({
      playerIndex,
      role: store.state.roles.get(id),
    })),
    preserveAlignment: false,
    roles: store.state.roles,
  });
  store.commit("players/initializeAlignments");

  // Manually set Fortune Teller's Red Herring to seat 0 (Washerwoman)
  await store.dispatch("storyteller/configureRedHerringPlayer", 0);
  assert.equal(
    getRedHerringPlayerIndex(store.state.players.players, store.state.roles),
    0,
  );

  // Run incremental auto-setup
  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    false,
  );
  await store.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(202),
  });

  // Existing roles & manual Red Herring preserved
  assert.deepEqual(
    store.state.players.players.map((p) => p.role.id),
    roleIds,
  );
  assert.equal(
    getRedHerringPlayerIndex(store.state.players.players, store.state.roles),
    0,
  );

  // Drunk disguise, bluffs, and all TB intro items filled
  const drunkPlayer = store.state.players.players[4];
  assert.equal(drunkPlayer.gainedRole?.team, "townsfolk");
  assert.equal(store.state.players.bluffs.length, 3);
  assert.equal(
    store.getters["storyteller/tbIntroSetupItems"].every((i) => i.configured),
    true,
  );
  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );

  // Clicking again when fully configured re-rolls roles while keeping player count
  await store.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(303),
  });
  assert.equal(store.state.players.players.length, 7);
  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );
  assert.notDeepEqual(
    store.state.players.players.map((p) => p.role.id),
    roleIds,
  );
});

test("autoSetup fills Lunatic extras, Grandmother grandchild, and Evil Twin twin", async () => {
  // BMR: Grandmother + Lunatic
  const bmrStore = createTestStore("bmr", 7);
  const bmrRoles = [
    "grandmother",
    "sailor",
    "chambermaid",
    "exorcist",
    "lunatic",
    "assassin",
    "zombuul",
  ];
  bmrStore.commit("players/bulkChangeRoles", {
    assignments: bmrRoles.map((id, playerIndex) => ({
      playerIndex,
      role: bmrStore.state.roles.get(id),
    })),
    preserveAlignment: false,
    roles: bmrStore.state.roles,
  });

  await bmrStore.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(404),
  });

  const lunatic = bmrStore.state.players.players[4];
  assert.equal(lunatic.gainedRole?.team, "demon");
  assert.equal(bmrStore.state.storyteller.setup.lunaticMinionIndexes.length, 1);
  assert.equal(bmrStore.state.storyteller.setup.lunaticBluffIds.length, 3);
  const gcIdx = findGrandchildIndex(
    bmrStore.state.players.players,
    bmrStore.state.roles,
  );
  assert.ok(gcIdx >= 1 && gcIdx <= 4);
  assert.equal(
    bmrStore.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );

  // SNV: Evil Twin
  const snvStore = createTestStore("snv", 7);
  const snvRoles = [
    "clockmaker",
    "dreamer",
    "snakecharmer",
    "mathematician",
    "flowergirl",
    "eviltwin",
    "fanggu",
  ];
  snvStore.commit("players/bulkChangeRoles", {
    assignments: snvRoles.map((id, playerIndex) => ({
      playerIndex,
      role: snvStore.state.roles.get(id),
    })),
    preserveAlignment: false,
    roles: snvStore.state.roles,
  });

  await snvStore.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(505),
  });
  const twinIdx = getEvilTwinPlayerIndex(snvStore.state.players.players);
  assert.ok(twinIdx >= 0 && twinIdx <= 4);
  assert.equal(
    snvStore.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );
});

test("autoSetup works for Teensyville (6 players, no demon bluffs)", async () => {
  const store = createTestStore("ngj", 6);
  assert.equal(store.getters["storyteller/setupAutoStatus"].canAutoSetup, true);

  await store.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(606),
  });

  assert.equal(store.state.players.players.length, 6);
  assert.equal(store.state.players.bluffs.length, 0);
  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );
});

test("autoSetup keeps lunatic bluffs distinct from demon bluffs when >= 3 unused roles remain, and allows parallel fallback in tight pools", async () => {
  // Normal pool (BMR 7p): >= 3 unused non-demon-bluff good roles -> strictly 6 distinct bluffs
  const bmrStore = createTestStore("bmr", 7);
  const bmrRoleIds = [
    "grandmother",
    "sailor",
    "chambermaid",
    "exorcist",
    "innkeeper",
    "lunatic",
    "pukka",
  ];
  bmrStore.commit("players/bulkChangeRoles", {
    assignments: bmrRoleIds.map((id, playerIndex) => ({
      playerIndex,
      role: bmrStore.state.roles.get(id),
    })),
    preserveAlignment: false,
    roles: bmrStore.state.roles,
  });
  await bmrStore.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(1010),
  });
  const bmrDemonBluffs = bmrStore.state.players.bluffs
    .map((role) => role?.id)
    .filter(Boolean);
  const bmrLunaticBluffs = bmrStore.state.storyteller.setup.lunaticBluffIds || [];
  assert.equal(bmrDemonBluffs.length, 3);
  assert.equal(bmrLunaticBluffs.length, 3);
  assert.equal(new Set([...bmrDemonBluffs, ...bmrLunaticBluffs]).size, 6);

  // Overlapping lunatic bluff is flagged and fixed when >= 3 unused roles remain
  bmrStore.commit("storyteller/setLunaticBluffIds", [
    bmrDemonBluffs[0],
    bmrLunaticBluffs[1],
    bmrLunaticBluffs[2],
  ]);
  assert.equal(
    bmrStore.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    false,
  );
  await bmrStore.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(1011),
  });
  const fixedBmrLunaticBluffs =
    bmrStore.state.storyteller.setup.lunaticBluffIds || [];
  assert.equal(
    new Set([...bmrDemonBluffs, ...fixedBmrLunaticBluffs]).size,
    6,
  );
  assert.equal(
    bmrStore.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    true,
  );

  // Tight pool (jcjc 9p with drunk + lunatic + marionette): only 1 unused non-demon-bluff role left
  // -> must include that 1 unused role, fallback allows both in-play good roles and demon bluffs, never marionette disguise, and marks fully configured
  const jcjcStore = createTestStore("jcjc", 9);
  const jcjcRoleIds = [
    "steward",
    "chef",
    "chambermaid",
    "empath",
    "cannibal",
    "drunk",
    "lunatic",
    "marionette",
    "vortox",
  ];
  jcjcStore.commit("players/bulkChangeRoles", {
    assignments: jcjcRoleIds.map((id, playerIndex) => ({
      playerIndex,
      role: jcjcStore.state.roles.get(id),
    })),
    preserveAlignment: false,
    roles: jcjcStore.state.roles,
  });

  let sawDemonOverlapFallback = false;
  let sawInPlayFallback = false;
  for (let seed = 1020; seed < 1060; seed += 1) {
    jcjcStore.commit("storyteller/setLunaticBluffIds", []);
    await jcjcStore.dispatch("storyteller/autoConfigureSetup", {
      random: makeSeededRandom(seed),
    });
    const demonBluffs = jcjcStore.state.players.bluffs
      .map((role) => role?.id)
      .filter(Boolean);
    const lunaticBluffs =
      jcjcStore.state.storyteller.setup.lunaticBluffIds || [];
    const marionetteDisguiseId =
      jcjcStore.state.players.players[7]?.gainedRole?.id;
    assert.equal(lunaticBluffs.length, 3);
    assert.ok(!lunaticBluffs.includes(marionetteDisguiseId));
    assert.equal(
      jcjcStore.getters["storyteller/setupAutoStatus"].isFullyConfigured,
      true,
    );
    if (lunaticBluffs.some((id) => demonBluffs.includes(id))) {
      sawDemonOverlapFallback = true;
    }
    if (lunaticBluffs.some((id) => jcjcRoleIds.includes(id))) {
      sawInPlayFallback = true;
    }
  }
  assert.equal(sawDemonOverlapFallback, true);
  assert.equal(sawInPlayFallback, true);
});

test("autoSetup excludes drunk, atheist, and lunatic from demon and lunatic bluffs", async () => {
  const excludedIds = new Set(["drunk", "atheist", "lunatic"]);

  for (const [editionId, seedBase] of [
    ["tb", 700],
    ["bmr", 800],
    ["snv", 900],
  ]) {
    const store = createTestStore(editionId, 7);
    for (let i = 0; i < 30; i += 1) {
      await store.dispatch("storyteller/autoConfigureSetup", {
        reroll: true,
        random: makeSeededRandom(seedBase + i),
      });
      const bluffIds = store.state.players.bluffs
        .map((role) => role?.id)
        .filter(Boolean);
      assert.equal(bluffIds.length, 3);
      bluffIds.forEach((id) => {
        assert.equal(
          excludedIds.has(id),
          false,
          `${editionId} demon bluffs should not include ${id}`,
        );
      });
      (store.state.storyteller.setup.lunaticBluffIds || []).forEach((id) => {
        assert.equal(
          excludedIds.has(id),
          false,
          `${editionId} lunatic bluffs should not include ${id}`,
        );
      });
    }
  }
});

test("pickGrandchildIndex excludes drunk and lunatic for real and disguised grandmother", () => {
  const roles = new Map(
    rolesJSON.map((role) => [role.id, localizeRole(role)]),
  );
  const players = [
    { role: roles.get("grandmother"), alignment: "good" },
    { role: roles.get("drunk"), gainedRole: roles.get("empath"), alignment: "good" },
    { role: roles.get("lunatic"), gainedRole: roles.get("imp"), alignment: "good" },
    { role: roles.get("chambermaid"), alignment: "good" },
    { role: roles.get("pukka"), alignment: "evil" },
  ];

  for (const isDrunkDisguise of [false, true]) {
    const picked = new Set();
    const random = makeSeededRandom(isDrunkDisguise ? 1201 : 1200);
    for (let i = 0; i < 40; i += 1) {
      picked.add(
        pickGrandchildIndex({
          players,
          roles,
          gmIndex: 0,
          isDrunkDisguise,
          random,
        }),
      );
    }
    assert.equal(picked.has(1), false, "should never pick drunk as grandchild");
    assert.equal(picked.has(2), false, "should never pick lunatic as grandchild");
    assert.equal(picked.has(3), true, "should allow valid townsfolk as grandchild");
    if (isDrunkDisguise) {
      assert.equal(picked.has(4), true, "disguised grandmother can pick evil");
    } else {
      assert.equal(picked.has(4), false, "real grandmother cannot pick evil");
    }
  }

  const onlyExcluded = [
    { role: roles.get("grandmother"), alignment: "good" },
    { role: roles.get("drunk"), gainedRole: roles.get("empath"), alignment: "good" },
    { role: roles.get("lunatic"), gainedRole: roles.get("imp"), alignment: "good" },
    { role: roles.get("pukka"), alignment: "evil" },
  ];
  assert.equal(
    pickGrandchildIndex({
      players: onlyExcluded,
      roles,
      gmIndex: 0,
      isDrunkDisguise: false,
      random: makeSeededRandom(1300),
    }),
    -1,
  );
});
