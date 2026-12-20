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
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      roles,
    },
    mutations: {
      toggleNight(state, value) {
        state.grimoire.isNight =
          typeof value === "boolean" ? value : !state.grimoire.isNight;
      },
    },
  });

  roleIds.forEach((roleId, idx) => {
    store.commit("players/add", `玩家${idx + 1}`);
    const role = roles.get(roleId);
    if (role) {
      store.commit("players/update", {
        player: store.state.players.players[idx],
        property: "role",
        value: role,
      });
    }
  });
  store.commit("storyteller/start", { roleIds });
  store.commit("storyteller/beginDay", []);
  return store;
};

test("1. Day nomination mode toggles, records nominations, marks execution, and warns on duplicates/dead", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "empath",
    "chef",
    "poisoner",
    "imp",
    "monk",
    "mayor",
    "soldier",
  ]);

  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);
  await store.dispatch("storyteller/toggleNominationMode");
  assert.equal(store.getters["storyteller/isNominatingDay"], true);
  assert.equal(store.state.storyteller.collapsed, true);

  // 2号 (index 1) nominates 8号 (index 7) -> stays in nomination mode and re-opens assistant
  const first = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 1,
    nomineeIndex: 7,
  });
  assert.equal(first.warnings.length, 0);
  assert.equal(first.triggeredVirgin, false);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);
  assert.equal(store.state.session.nomination, false);
  assert.equal(store.getters["storyteller/isNominatingDay"], true);
  assert.equal(store.state.storyteller.collapsed, false);

  // Mark 8号 for execution
  await store.dispatch("storyteller/toggleMarkNomineeForExecution", 7);
  assert.equal(store.state.session.markedPlayer, 7);
  assert.equal(store.getters["storyteller/dayNominationEntries"][0].isMarked, true);

  // Duplicate nominator & duplicate nominee are blocked without adding a record
  store.commit("storyteller/setCollapsed", true);
  const blocked = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 1,
    nomineeIndex: 7,
  });
  assert.equal(blocked.blocked, true);
  assert.match(blocked.reason, /今日已发起过提名/);
  assert.match(blocked.reason, /今日已被提名过/);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);
  assert.equal(store.state.storyteller.collapsed, true);

  // Dead nominator warning on an eligible nomination
  store.commit("players/update", {
    player: store.state.players.players[5],
    property: "isDead",
    value: true,
  });
  const second = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 5,
    nomineeIndex: 6,
  });
  assert.equal(second.blocked, false);
  assert.ok(second.warnings.includes("已死亡玩家发起提名"));
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 2);

  // Self-nomination
  const selfNom = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 2,
    nomineeIndex: 2,
  });
  assert.equal(selfNom.entry.isSelf, true);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 3);

  // Undo latest nomination
  await store.dispatch("storyteller/removeDayNomination", selfNom.entry.id);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 2);

  // Canceling nomination mode re-opens assistant; entering execution auto-exits nomination mode
  await store.dispatch("storyteller/toggleNominationMode", true);
  assert.equal(store.state.storyteller.collapsed, true);
  await store.dispatch("storyteller/toggleNominationMode", false);
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);

  await store.dispatch("storyteller/toggleNominationMode", true);
  await store.dispatch("storyteller/beginDayExecution");
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
});

test("2. Dragging onto an available Virgin auto-triggers Virgin resolution with preselected nominator", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "virgin",
    "chef",
    "poisoner",
    "imp",
  ]);

  await store.dispatch("storyteller/toggleNominationMode", true);
  assert.equal(store.state.storyteller.collapsed, true);
  const res = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 1,
  });

  assert.equal(res.triggeredVirgin, true);
  assert.equal(store.state.storyteller.manualStep?.kind, "virgin");
  assert.deepEqual(store.state.storyteller.selection.playerIndexes, [0]);
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.equal(store.state.storyteller.collapsed, false);
});

test("3. Witch cursed nominator dies on drag nomination and revives when undone", async () => {
  const store = createTestStore("snv", [
    "clockmaker",
    "dreamer",
    "witch",
    "fanggu",
    "sage",
  ]);
  const witchRole = store.state.roles.get("witch");
  const cursedName = witchRole.reminders[0];
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "reminders",
    value: [{ role: "witch", name: cursedName }],
  });

  const res = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 1,
  });

  assert.equal(res.witchKilled, true);
  assert.equal(store.state.players.players[0].isDead, true);

  // Removing latest nomination uses undo and revives the Witch-cursed nominator
  await store.dispatch("storyteller/removeDayNomination", res.entry.id);
  assert.equal(store.state.players.players[0].isDead, false);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 0);
});

const votingStore = () =>
  createTestStore("tb", ["washerwoman", "chef", "imp", "spy", "monk"]);
const nominate = async (store, index) =>
  (
    await store.dispatch("storyteller/submitDayNomination", {
      nominatorIndex: index,
      nomineeIndex: index,
    })
  ).entry;
const toggle = (store, index) =>
  store.dispatch("storyteller/toggleVoteForActiveNomination", index);
const lock = async (store, indexes) => {
  for (const index of indexes) await toggle(store, index);
  await store.dispatch("storyteller/confirmActiveNominationVote");
};

test("过半、平票、超票与移除后重算", async () => {
  const store = votingStore();
  const mark = () => store.state.session.markedPlayer;
  const a = await nominate(store, 0);
  assert.equal(a.threshold, 3);
  await lock(store, [0, 1]);
  assert.equal(mark(), -1);
  await nominate(store, 1);
  await lock(store, [0, 1, 2]);
  assert.equal(mark(), 1);
  const tied = await nominate(store, 2);
  await lock(store, [0, 1, 2]);
  assert.equal(mark(), -1);
  const winner = await nominate(store, 3);
  await lock(store, [0, 1, 2, 3]);
  assert.equal(mark(), 3);
  await store.dispatch("storyteller/removeDayNomination", winner.id);
  assert.equal(mark(), -1);
  await store.dispatch("storyteller/removeDayNomination", tied.id);
  assert.equal(mark(), 1);
});

test("死人票锁定、禁投、重计、跳过、撤销与 undo", async () => {
  const store = votingStore();
  const ghost = () => store.state.players.players[4];
  store.commit("players/update", {
    player: ghost(),
    property: "isDead",
    value: true,
  });
  const a = await nominate(store, 0);
  assert.equal(a.threshold, 2);
  await lock(store, [4, 0]);
  assert.equal(a.spentGhostVoterKeys[0], ghost().storytellerId);
  assert.ok(ghost().isVoteless);
  const b = await nominate(store, 1);
  await toggle(store, 4);
  assert.equal(b.voteCount, 0);
  await store.dispatch("storyteller/cancelOrSkipActiveNominationVote");
  assert.equal(b.voteStatus, "skipped");
  await store.dispatch("storyteller/reopenNominationVote", a.id);
  assert.equal(ghost().isVoteless, false);
  assert.equal(store.state.session.markedPlayer, -1);
  await lock(store, []);
  assert.ok(ghost().isVoteless);
  await store.dispatch("storyteller/removeDayNomination", a.id);
  assert.equal(ghost().isVoteless, false);
  await store.dispatch("storyteller/undoLastAction");
  assert.ok(ghost().isVoteless);
  assert.equal(store.state.session.markedPlayer, 0);
  await store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.storyteller.activeVoteEntryId, a.id);
  assert.equal(ghost().isVoteless, false);
});

test("旅行者按全场人数过半，放逐不占处决位", async () => {
  const store = votingStore();
  const players = store.state.players.players;
  store.commit("players/update", {
    player: players[4],
    property: "isDead",
    value: true,
  });
  store.commit("players/update", {
    player: players[3],
    property: "role",
    value: { id: "thief", team: "traveler" },
  });
  await nominate(store, 0);
  await lock(store, [0, 1]);
  const exile = await nominate(store, 3);
  assert.ok(exile.isExile);
  assert.equal(exile.threshold, 3);
  await lock(store, [0, 1, 2, 3]);
  assert.equal(store.state.session.markedPlayer, 0);
});

test("恢复计票、入夜深拷贝、切本 restart 与重新开局清理", async () => {
  const store = votingStore();
  const state = store.state.storyteller;
  const a = await nominate(store, 0);
  await toggle(store, 2);
  store.commit("storyteller/restore", JSON.parse(JSON.stringify(state)));
  assert.equal(state.activeVoteEntryId, a.id);
  await lock(store, []);
  const old = state.dayNominations[0];
  store.commit("storyteller/beginNight");
  old.voterKeys.pop();
  assert.equal(state.previousDayNominations[0].voterKeys.length, 1);
  assert.equal(state.previousDayNominations[0].voters[0].team, "demon");
  assert.equal(state.dayNominations.length, 0);
  assert.equal(state.activeVoteEntryId, null);
  store.commit("storyteller/restart");
  assert.equal(state.previousDayNominations.length, 0);
  store.commit("storyteller/beginDay");
  await nominate(store, 1);
  store.commit("storyteller/start");
  assert.equal(state.activeVoteEntryId, null);
  assert.equal(state.dayNominations.length, 0);
});

test("贞洁者结算后只在未处决时进入计票", async () => {
  for (const index of [0, 2]) {
    const store = createTestStore("tb", [
      "chef",
      "virgin",
      "poisoner",
      "imp",
      "monk",
    ]);
    const { entry } = await store.dispatch("storyteller/submitDayNomination", {
      nominatorIndex: index,
      nomineeIndex: 1,
    });
    assert.equal(entry.voteStatus, "pending");
    await store.dispatch("storyteller/confirmDayVirgin");
    assert.equal(entry.voteStatus, index === 0 ? "skipped" : "voting");
    assert.equal(
      store.state.storyteller.activeVoteEntryId,
      index === 0 ? null : entry.id,
    );
  }
});

test("次夜步骤使用白天真实身份快照", async () => {
  const store = createTestStore("snv", [
    "flowergirl",
    "towncrier",
    "witch",
    "fanggu",
    "sage",
  ]);
  await nominate(store, 2);
  await lock(store, [3]);
  store.commit("storyteller/beginNight");
  for (const index of [2, 3]) {
    store.commit("players/update", {
      player: store.state.players.players[index],
      property: "role",
      value: store.state.roles.get("clockmaker"),
    });
  }
  const steps = store.getters["storyteller/nightSteps"];
  for (const roleId of ["flowergirl", "towncrier"]) {
    const step = steps.find((item) => item.roleId === roleId);
    assert.ok(step);
    store.state.storyteller.reviewStep = step;
    assert.equal(store.getters["storyteller/votingInfo"].result, "是");
  }
});
