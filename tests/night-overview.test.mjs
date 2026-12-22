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

Vue.use(Vuex);

const buildRolesMap = (editionId = "tb") => {
  const map = new Map();
  rolesJSON
    .filter((role) => role.edition === editionId)
    .map((role) => localizeRole(role))
    .forEach((role) => map.set(role.id, role));
  return map;
};

const createTestStore = (roleIds = []) => {
  const roles = buildRolesMap("tb");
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
      edition: { id: "tb", name: "暗流涌动" },
      grimoire: { isNight: false, isPublic: false },
      roles,
      fabled: new Map(),
    },
    mutations: {
      toggleNight(state, val) {
        state.grimoire.isNight =
          typeof val === "boolean" ? val : !state.grimoire.isNight;
      },
    },
  });

  roleIds.forEach((roleId, index) => {
    store.commit("players/add", `玩家${index + 1}`);
    const role = roles.get(roleId);
    if (role) {
      store.commit("players/update", {
        player: store.state.players.players[index],
        property: "role",
        value: role,
      });
    }
  });
  return store;
};

test("nightOverviewSteps aligns with progress, captures completed/skipped summaries, and reflects poisoned status", async () => {
  const store = createTestStore([
    "imp",
    "poisoner",
    "washerwoman",
    "chef",
    "empath",
    "butler",
    "slayer",
  ]);

  assert.deepEqual(store.getters["storyteller/nightOverviewSteps"], []);

  await store.dispatch("storyteller/startGame");
  const initialProgress = store.getters["storyteller/progress"];
  const initialOverview = store.getters["storyteller/nightOverviewSteps"];

  assert.equal(initialOverview.length, initialProgress.total);
  assert.ok(initialOverview.length >= 5);
  assert.equal(initialOverview[0].status, "current");
  assert.ok(
    initialOverview.slice(1).every((item) => item.status === "upcoming"),
  );

  // Advance until Poisoner step
  while (
    store.getters["storyteller/currentStep"] &&
    store.getters["storyteller/currentStep"].roleId !== "poisoner"
  ) {
    await store.dispatch(
      "storyteller/completeNightStep",
      store.getters["storyteller/currentStep"],
    );
  }

  const poisonerStep = store.getters["storyteller/currentStep"];
  assert.equal(poisonerStep.roleId, "poisoner");
  store.commit("storyteller/setSelectionPlayers", {
    stepId: poisonerStep.id,
    playerIndexes: [2], // 3号 洗衣妇
  });
  await store.dispatch("storyteller/completeNightStep", poisonerStep);

  // Skip the next step (Washerwoman)
  const washerwomanStep = store.getters["storyteller/currentStep"];
  assert.equal(washerwomanStep.roleId, "washerwoman");
  await store.dispatch("storyteller/skipNightStep", washerwomanStep);

  const midProgress = store.getters["storyteller/progress"];
  const midOverview = store.getters["storyteller/nightOverviewSteps"];
  assert.equal(midOverview.length, midProgress.total);

  const poisonerItem = midOverview.find((item) => item.roleId === "poisoner");
  assert.equal(poisonerItem.status, "completed");
  assert.equal(poisonerItem.seatLabel, "2号");
  assert.equal(poisonerItem.resultSummary, "→ 3号");

  const washerwomanItem = midOverview.find(
    (item) => item.roleId === "washerwoman",
  );
  assert.equal(washerwomanItem.status, "skipped");
  assert.equal(washerwomanItem.seatLabel, "3号");
  assert.equal(washerwomanItem.healthStatus, "poisoned");
  assert.equal(washerwomanItem.resultSummary, "已跳过");

  const currentItems = midOverview.filter((item) => item.status === "current");
  assert.equal(currentItems.length, 1);
  assert.equal(
    currentItems[0].id,
    store.getters["storyteller/currentStep"].id,
  );

  // Complete remaining steps until Night Complete
  while (store.getters["storyteller/currentStep"]) {
    await store.dispatch(
      "storyteller/completeNightStep",
      store.getters["storyteller/currentStep"],
    );
  }

  const doneOverview = store.getters["storyteller/nightOverviewSteps"];
  const doneProgress = store.getters["storyteller/progress"];
  assert.equal(doneOverview.length, doneProgress.total);
  assert.ok(
    doneOverview.every(
      (item) => item.status === "completed" || item.status === "skipped",
    ),
  );
});
