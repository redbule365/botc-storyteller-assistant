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
import runtime from "../plugins/storyteller-assistant/store/runtime";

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
        isRemindersHidden: false,
      },
      roles,
    },
    mutations: {
      toggleNight(state, value) {
        state.grimoire.isNight =
          typeof value === "boolean" ? value : !state.grimoire.isNight;
      },
      toggleRemindersHidden(state, value) {
        state.grimoire.isRemindersHidden =
          typeof value === "boolean"
            ? value
            : !state.grimoire.isRemindersHidden;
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

  // Dead nominator is blocked on a normal nomination
  store.commit("players/update", {
    player: store.state.players.players[5],
    property: "isDead",
    value: true,
  });
  const second = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 5,
    nomineeIndex: 6,
  });
  assert.equal(second.blocked, true);
  assert.match(second.reason, /已死亡，无法发起提名/);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);

  // Self-nomination
  const selfNom = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 2,
    nomineeIndex: 2,
  });
  assert.equal(selfNom.entry.isSelf, true);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 2);

  // Undo latest nomination
  await store.dispatch("storyteller/removeDayNomination", selfNom.entry.id);
  assert.equal(store.getters["storyteller/dayNominationEntries"].length, 1);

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

test("女巫或魔像在提名中致死后提名仍继续计票", async () => {
  // Witch kills nominator
  {
    const store = createTestStore("snv", [
      "clockmaker",
      "witch",
      "sage",
      "fanggu",
      "seamstress",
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
      nomineeIndex: 2,
    });
    assert.equal(res.witchKilled, true);
    assert.equal(res.endsNomination, false);
    assert.equal(store.state.players.players[0].isDead, true);
    assert.equal(res.entry.voteStatus, "voting");
    assert.equal(store.state.storyteller.activeVoteEntryId, res.entry.id);
    assert.equal(store.getters["storyteller/isNominatingDay"], false);
  }

  // Golem kills non-demon nominee
  {
    const store = createTestStore("tb", [
      "butler",
      "chef",
      "empath",
      "imp",
      "monk",
    ]);
    const golemRaw = rolesJSON.find((r) => r.id === "golem");
    const golemRole = localizeRole(golemRaw);
    store.state.roles.set("golem", golemRole);
    store.commit("players/update", {
      player: store.state.players.players[0],
      property: "role",
      value: golemRole,
    });
    const res = await store.dispatch("storyteller/submitDayNomination", {
      nominatorIndex: 0,
      nomineeIndex: 1,
    });
    assert.equal(res.golemKilled, true);
    assert.equal(res.endsNomination, false);
    assert.equal(store.state.players.players[1].isDead, true);
    assert.equal(res.entry.voteStatus, "voting");
    assert.equal(store.state.storyteller.activeVoteEntryId, res.entry.id);
    assert.equal(store.getters["storyteller/isNominatingDay"], false);
  }
});

test("发起流放：仅在有存活旅行者时出现，仅可选存活旅行者，不占处决位且支持撤销", async () => {
  const store = createTestStore("tb", [
    "washerwoman",
    "chef",
    "imp",
    "spy",
    "monk",
  ]);
  const players = store.state.players.players;

  // No travelers yet
  assert.equal(store.getters["storyteller/hasAliveTraveler"], false);
  await store.dispatch("storyteller/beginDayExile");
  assert.equal(store.getters["storyteller/isExilingDay"], false);

  // Register traveler roles in store.state.roles so undo restoreSnapshot preserves team
  const thiefRole = { id: "thief", name: "窃贼", team: "traveler" };
  const beggarRole = { id: "beggar", name: "乞丐", team: "traveler" };
  store.state.roles.set("thief", thiefRole);
  store.state.roles.set("beggar", beggarRole);

  // Add one alive traveler at index 3
  store.commit("players/update", {
    player: store.state.players.players[3],
    property: "role",
    value: thiefRole,
  });
  assert.equal(store.getters["storyteller/hasAliveTraveler"], true);

  // Set a marked player for execution to ensure exile does not clear it
  store.commit("session/setMarkedPlayer", 0);

  // Enter nomination mode first, then begin exile -> exits nomination mode & preselects single traveler
  await store.dispatch("storyteller/toggleNominationMode", true);
  assert.equal(store.getters["storyteller/isNominatingDay"], true);
  await store.dispatch("storyteller/beginDayExile");
  assert.equal(store.getters["storyteller/isExilingDay"], true);
  assert.equal(store.getters["storyteller/isNominatingDay"], false);
  assert.deepEqual(store.getters["storyteller/currentSelection"].playerIndexes, [3]);

  // Only alive travelers are selectable
  assert.equal(store.getters["storyteller/canSelectPlayer"](0), false);
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), true);

  // Cancel exits cleanly without killing
  await store.dispatch("storyteller/cancelDayExile");
  assert.equal(store.getters["storyteller/isExilingDay"], false);
  assert.equal(store.state.players.players[3].isDead, false);

  // Add a second alive traveler at index 4 -> should not preselect
  store.commit("players/update", {
    player: store.state.players.players[4],
    property: "role",
    value: beggarRole,
  });
  await store.dispatch("storyteller/beginDayExile");
  assert.equal(store.getters["storyteller/isExilingDay"], true);
  assert.deepEqual(store.getters["storyteller/currentSelection"].playerIndexes, []);
  assert.equal(store.getters["storyteller/canSelectPlayer"](3), true);
  assert.equal(store.getters["storyteller/canSelectPlayer"](4), true);

  // Select traveler 3 and confirm exile
  await store.dispatch("storyteller/selectPlayer", 3);
  const ok = await store.dispatch("storyteller/confirmDayExile");
  assert.equal(ok, true);
  assert.equal(store.getters["storyteller/isExilingDay"], false);
  assert.equal(store.state.players.players[3].isDead, true);
  assert.equal(store.state.storyteller.dayExecutions.length, 0);
  assert.equal(store.state.session.markedPlayer, 0);
  assert.equal(store.getters["storyteller/hasAliveTraveler"], true);

  // Undo revives exiled traveler
  await store.dispatch("storyteller/undoLastAction");
  assert.equal(store.state.players.players[3].isDead, false);

  // Exile traveler 3 again, then kill traveler 4 -> hasAliveTraveler becomes false
  await store.dispatch("storyteller/beginDayExile");
  await store.dispatch("storyteller/selectPlayer", 3);
  await store.dispatch("storyteller/confirmDayExile");
  store.commit("players/update", {
    player: store.state.players.players[4],
    property: "isDead",
    value: true,
  });
  assert.equal(store.getters["storyteller/hasAliveTraveler"], false);
});

test("仅计票数模式、清空已选投票人与重开计票", async () => {
  const store = votingStore();
  const a = await nominate(store, 0);
  await toggle(store, 0);
  await toggle(store, 1);
  assert.equal(a.voteCount, 2);
  assert.equal(a.voterKeys.length, 2);

  // Clear tapped voters without exiting voting
  await store.dispatch("storyteller/clearActiveNominationVotes");
  assert.equal(a.voteCount, 0);
  assert.equal(a.voterKeys.length, 0);
  assert.equal(store.state.storyteller.activeVoteEntryId, a.id);

  // Re-pick 2 seats then switch to count-only -> carries count=2, clears voterKeys
  await toggle(store, 0);
  await toggle(store, 2);
  await store.dispatch("storyteller/toggleActiveVoteCountOnly");
  assert.equal(a.voteCountOnly, true);
  assert.equal(a.voteCount, 2);
  assert.deepEqual(a.voterKeys, []);

  // Clicking seats while in count-only mode does nothing
  await toggle(store, 3);
  assert.equal(a.voteCount, 2);
  assert.deepEqual(a.voterKeys, []);

  // Stepper adjusts count and clamps within [0, maxVotes]
  await store.dispatch("storyteller/adjustActiveVoteCount", 1);
  assert.equal(a.voteCount, 3);
  await store.dispatch("storyteller/adjustActiveVoteCount", 10);
  assert.equal(a.voteCount, 5);
  await store.dispatch("storyteller/clearActiveNominationVotes");
  assert.equal(a.voteCount, 0);
  await store.dispatch("storyteller/adjustActiveVoteCount", 3);

  // Confirm count-only vote -> locks, marks execution candidate, no voters recorded
  await store.dispatch("storyteller/confirmActiveNominationVote");
  assert.equal(a.voteStatus, "locked");
  assert.equal(a.voteCountOnly, true);
  assert.equal(a.voteCount, 3);
  assert.deepEqual(a.voterKeys, []);
  assert.equal(store.state.session.markedPlayer, 0);

  // Reopening preserves count-only mode and previous count
  await store.dispatch("storyteller/reopenNominationVote", a.id);
  assert.equal(store.state.storyteller.activeVoteEntryId, a.id);
  assert.equal(a.voteCountOnly, true);
  assert.equal(a.voteCount, 3);

  // Switching back to seat-picking resets count to 0
  await store.dispatch("storyteller/toggleActiveVoteCountOnly");
  assert.equal(a.voteCountOnly, false);
  assert.equal(a.voteCount, 0);
});

test("处决界面未选目标时确认平安日退出处决并记录日志", async () => {
  const store = votingStore();
  store.commit("session/setMarkedPlayer", 1);

  await store.dispatch("storyteller/beginDayExecution");
  assert.equal(store.getters["storyteller/isExecutingDay"], true);
  // Marked player is preselected; confirming peaceful day is rejected while a target is selected
  assert.equal(await store.dispatch("storyteller/confirmPeacefulDay"), false);

  // Deselect the player -> now confirming peaceful day succeeds
  await store.dispatch("storyteller/selectPlayer", 1);
  assert.equal(store.getters["storyteller/currentSelection"].playerIndexes.length, 0);
  assert.equal(await store.dispatch("storyteller/confirmPeacefulDay"), true);
  assert.equal(store.getters["storyteller/isExecutingDay"], false);
  assert.equal(store.state.session.markedPlayer, -1);
  assert.equal(store.getters["storyteller/dayExecutionEntries"].length, 0);
  assert.equal(
    store.state.storyteller.events[store.state.storyteller.events.length - 1]
      ?.text,
    "今天没有人被处决",
  );
});

test("计票阶段投票顺位从被提名者的下一位开始顺时针编号并动态更新", async () => {
  const store = votingStore();
  // 5 players (indices 0..4); 0 nominates 2 (3号被提名)
  // Clockwise voting order from nominee+1: 3 -> 4 -> 0 -> 1 -> 2
  const keyOf = (idx) =>
    store.state.players.players[idx]?.storytellerId || String(idx);

  await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 0,
    nomineeIndex: 2,
  });
  assert.deepEqual(store.getters["storyteller/activeVoteOrderByKey"], {});

  // Click in non-clockwise order: 0号, 2号(nominee), 4号
  await toggle(store, 0);
  await toggle(store, 2);
  await toggle(store, 4);
  assert.deepEqual(store.getters["storyteller/activeVoteOrderByKey"], {
    [keyOf(4)]: 1,
    [keyOf(0)]: 2,
    [keyOf(2)]: 3,
  });

  // Add 3号 (nominee+1) -> becomes #1 and shifts others
  await toggle(store, 3);
  assert.deepEqual(store.getters["storyteller/activeVoteOrderByKey"], {
    [keyOf(3)]: 1,
    [keyOf(4)]: 2,
    [keyOf(0)]: 3,
    [keyOf(2)]: 4,
  });

  // Switching to count-only clears vote order badges
  await store.dispatch("storyteller/toggleActiveVoteCountOnly", true);
  assert.deepEqual(store.getters["storyteller/activeVoteOrderByKey"], {});

  // Finishing vote clears order map
  await store.dispatch("storyteller/confirmActiveNominationVote");
  assert.deepEqual(store.getters["storyteller/activeVoteOrderByKey"], {});
});

test("计票阶段自动收起场上 reminder，计票结束恢复进入前状态", async () => {
  const store = votingStore();
  runtime(store);

  // Case 1: reminders visible before vote -> auto-hidden during vote -> restored on confirm
  assert.equal(store.state.grimoire.isRemindersHidden, false);
  await nominate(store, 0, 1);
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, true);

  await store.dispatch("storyteller/confirmActiveNominationVote");
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, false);

  // Case 2: reminders visible before vote -> auto-hidden during vote -> restored on skip
  await nominate(store, 1, 2);
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, true);

  await store.dispatch("storyteller/cancelOrSkipActiveNominationVote");
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, false);

  // Case 3: reminders already manually hidden before vote -> remain hidden after vote finishes
  store.commit("toggleRemindersHidden", true);
  assert.equal(store.state.grimoire.isRemindersHidden, true);
  await nominate(store, 2, 3);
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, true);

  await store.dispatch("storyteller/confirmActiveNominationVote");
  await Vue.nextTick();
  assert.equal(store.state.grimoire.isRemindersHidden, true);
});
