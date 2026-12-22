import { findPendingMoonchildSeat } from "../plugins/storyteller-assistant/engine/roles/bmrOutsidersMinions";
import {
  findGrandchildIndex,
  resolveGrandmotherDemonKillCascades,
} from "../plugins/storyteller-assistant/engine/roles/bmrTownsfolk";
import { calculateFortuneTellerInfo } from "../plugins/storyteller-assistant/engine/roles/tbInfo";
import { canRegisterAsEvil } from "../plugins/storyteller-assistant/engine/rules/players";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import editions from "@/editions.json";
import rawRoles from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storyteller from "../plugins/storyteller-assistant/store/module";
import { buildNightSteps } from "../plugins/storyteller-assistant/store/helpers/nightSteps";
import { getRoleBehavior } from "../plugins/storyteller-assistant/engine/roles";
import {
  SUPPORTED_EDITION_MAP,
  isRoleInSupportedEdition,
} from "../plugins/storyteller-assistant/editions";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");
Vue.use(Vuex);

const edition = (id) => editions.find((item) => item.id === id);
const roles = new Map(rawRoles.map((role) => [role.id, localizeRole(role)]));

function dayStore(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: edition("jcj"),
      grimoire: { isNight: false, isPublic: false },
    },
    modules: {
      players: { ...playersModule, state: playersModule.state() },
      session: { ...sessionModule, state: sessionModule.state() },
      storyteller: { ...storyteller, state: storyteller.state() },
    },
    mutations: {
      toggleNight(state, value) {
        state.grimoire.isNight = value;
      },
    },
  });
  const players = store.state.players.players;
  roleIds.forEach((id, index) => {
    store.commit("players/add", String(index + 1));
    players[index].reminders = [];
    store.commit("players/update", {
      player: players[index],
      property: "role",
      value: roles.get(id),
    });
  });
  store.commit("storyteller/start", { roleIds });
  store.commit("storyteller/beginDay", []);
  return { store, players };
}

const game = (demon = "imp") =>
  dayStore(
    "bianlianshi",
    demon,
    "widow",
    "dreamer",
    "gambler",
    "recluse",
    "artist",
  );
const info = (store) => store.getters["storyteller/bianlianshiWindowInfo"];
const choose = (store, roleId, playerIndex = 0) =>
  store.dispatch("storyteller/setBianlianshiPendingRole", {
    playerIndex,
    roleId,
  });
const night = (store) => store.dispatch("storyteller/beginNight");
const day = (store) => store.commit("storyteller/beginDay", []);
const wake = (store) =>
  buildNightSteps(store.state.storyteller, store.state).find(
    (step) => step.sourceRoleId === "bianlianshi",
  );

test("江城★决收录 25 个受支持角色", () => {
  const script = edition("jcj");
  assert.equal(script.name, "江城★决");
  assert.equal(SUPPORTED_EDITION_MAP.jcj.name, script.name);
  assert.equal(script.roles.length, 25);
  assert.equal(new Set(script.roles).size, 25);
  for (const id of script.roles) {
    assert.ok(roles.has(id), id);
    assert.ok(isRoleInSupportedEdition(roles.get(id), "jcj"), id);
  }
  assert.equal(getRoleBehavior("bianlianshi").id, "bianlianshi");
});

test("白天预选限本剧本善良角色，可清空及撤销", async () => {
  const { store } = game();
  assert.equal(info(store).available, true);
  assert.equal(info(store).actors[0].availableRoles.length, 16);
  for (const id of ["imp", "widow", "bianlianshi", "washerwoman", "invalid"])
    assert.equal(await choose(store, id), false);
  assert.equal(await choose(store, "chef", 1), false);
  assert.equal(await choose(store, "mutant"), true);
  assert.equal(info(store).pendingCount, 1);
  assert.equal(info(store).actors[0].pendingRoleName, roles.get("mutant").name);
  assert.equal(await choose(store, ""), true);
  assert.equal(info(store).handled, false);
  await store.dispatch("storyteller/undoLastAction");
  assert.equal(info(store).actors[0].pendingRoleId, "mutant");
  await store.dispatch("storyteller/undoLastAction");
  assert.equal(info(store).pendingCount, 0);
});

test("厨师第二夜首醒，僧侣第三夜常规唤醒，第四夜失效", async () => {
  const { store, players } = game();
  await choose(store, "chef");
  await night(store);
  assert.equal(store.state.storyteller.night, 2);
  assert.equal(players[0].gainedRole.id, "chef");
  assert.equal(info(store).pendingCount, 0);
  assert.equal(await choose(store, "monk"), false);
  assert.equal(wake(store).order, roles.get("chef").firstNight);
  assert.equal(wake(store).roleName, "变脸师（厨师）");
  assert.ok(wake(store).reminder);
  day(store);
  const actor = info(store).actors[0];
  assert.equal(actor.currentGainedRoleName, "厨师");
  assert.deepEqual([...actor.usedRoleNames], ["厨师"]);
  assert.ok(actor.availableRoles.find((role) => role.id === "chef").used);
  assert.equal(await choose(store, "chef"), false);
  await choose(store, "monk");
  await night(store);
  assert.equal(wake(store).roleId, "monk");
  assert.equal(wake(store).order, roles.get("monk").otherNight);
  await store.dispatch("storyteller/completeRoleAction", {
    step: wake(store),
    selectedPlayerIndexes: [3],
  });
  await store.dispatch("storyteller/reconcileGameState");
  assert.ok(players[3].reminders.some((r) => r.effect === "monkProtected"));
  day(store);
  await night(store);
  assert.equal(players[0].gainedRole.id, undefined);
  assert.equal(wake(store), undefined);
  day(store);
  assert.deepEqual(info(store).actors[0].usedRoleIds, ["chef", "monk"]);
  assert.equal(await choose(store, "chef"), false);
});

test("第二夜获得祖母可指定孙子", async () => {
  const { store, players } = game();
  await choose(store, "grandmother");
  await night(store);
  const step = wake(store);
  assert.equal(step.order, roles.get("grandmother").firstNight);
  assert.equal(step.action.selectionMode, "grandmother");
  await store.dispatch("storyteller/completeRoleAction", {
    step,
    selectedPlayerIndexes: [3],
  });
  await store.dispatch("storyteller/reconcileGameState");
  assert.ok(players[3].reminders.some((r) => r.effect === "grandchild"));
  day(store);
  await night(store);
  assert.ok(!players[3].reminders.some((r) => r.effect === "grandchild"));
});

for (const status of ["poisoned", "drunk", "dead"]) {
  test("入夜未生效且不消耗历史 " + status, async () => {
    const { store, players } = game();
    await choose(store, "chef");
    if (status === "dead") players[0].isDead = true;
    else
      players[0].reminders.push({
        role: status === "poisoned" ? "widow" : "sailor",
        effect: status,
        lifecycle: "continuous",
        name: status === "poisoned" ? "中毒" : "醉酒",
      });
    await night(store);
    assert.equal(players[0].gainedRole?.id, undefined);
    assert.equal(info(store).pendingCount, 0);
    assert.ok(
      store.state.storyteller.events.some((e) => e.text.includes("变脸未生效")),
    );
    players[0].isDead = false;
    day(store);
    assert.equal(await choose(store, "chef"), true);
  });
}

test("涡流令变脸师获得的厨师信息必假", async () => {
  const { store } = game("vortox");
  store.state.storyteller.dayExecutions.push({ playerIndex: 3 });
  await choose(store, "chef");
  await night(store);
  assert.equal(wake(store).informationPolicy, "false");
});

test("多人预选独立，旧使用标记不阻止女裁缝", async () => {
  const { store, players } = dayStore(
    "bianlianshi",
    "imp",
    "bianlianshi",
    "dreamer",
    "oracle",
    "monk",
    "widow",
  );
  const { playerKey } = info(store).actors[0];
  store.commit("storyteller/patchRoleState", {
    playerKey,
    patch: { used: true, gainedAbilityUsed: true },
  });
  await choose(store, "seamstress");
  await choose(store, "oracle", 2);
  assert.equal(info(store).pendingCount, 2);
  await night(store);
  const runtime = store.state.storyteller.roleStates[playerKey];
  assert.equal(runtime.used, false);
  assert.equal(runtime.gainedAbilityUsed, false);
  assert.equal(runtime.bianlianshiGainedNight, 2);
  assert.equal(runtime.bianlianshiGainedRoleId, "seamstress");
  assert.equal(players[2].gainedRole.id, "oracle");
  assert.ok(
    buildNightSteps(store.state.storyteller, store.state).some(
      (step) => step.roleId === "seamstress" && step.oncePerGame,
    ),
  );
  day(store);
  assert.equal(await choose(store, "seamstress"), false);
  assert.equal(await choose(store, "seamstress", 2), true);
});

test("变脸师的艺术家能力在下个黄昏清除，不改变酒鬼伪装", async () => {
  const { store, players } = dayStore(
    "bianlianshi",
    "imp",
    "drunk",
    "dreamer",
    "oracle",
    "monk",
    "widow",
  );
  store.commit("players/setGainedRole", {
    playerIndex: 2,
    role: roles.get("chef"),
  });
  await choose(store, "artist");
  await night(store);
  day(store);
  assert.equal(store.getters["storyteller/artistWindowInfo"].artistIndex, 0);
  await store.dispatch("storyteller/useArtistAbility", 0);
  await night(store);
  day(store);
  assert.equal(store.getters["storyteller/artistWindowInfo"].active, false);
  assert.ok(!players[0].reminders.some((r) => r.role === "artist"));
  assert.equal(players[2].gainedRole.id, "chef");
});

const coexist = (role) =>
  dayStore("bianlianshi", "imp", role, "chef", "dreamer", "oracle", "widow");
const resolveStep = (store, step, ...selectedPlayerIndexes) =>
  store.dispatch("storyteller/completeRoleAction", {
    step,
    selectedPlayerIndexes,
  });

test("两名僧侣各自保护，更换目标只清除自己的保护", async () => {
  const { store, players } = coexist("monk");
  await choose(store, "monk");
  await night(store);
  const native = store.getters["storyteller/nightSteps"].find(
    (s) => s.sourceRoleId === "monk",
  );
  const protectedSeats = () =>
    players.flatMap((p, i) =>
      p.reminders.some((r) => r.effect === "monkProtected") ? [i] : [],
    );
  await resolveStep(store, native, 3);
  await resolveStep(store, wake(store), 4);
  await store.dispatch("storyteller/reconcileGameState");
  assert.deepEqual(protectedSeats(), [3, 4]);
  await resolveStep(store, native, 5);
  assert.deepEqual(protectedSeats(), [4, 5]);
  await resolveStep(store, wake(store), 5);
  assert.equal(
    players[5].reminders.filter((r) => r.effect === "monkProtected").length,
    2,
  );
  await resolveStep(store, wake(store), 3);
  assert.deepEqual(protectedSeats(), [3, 5]);
});

for (const nomineeIndex of [0, 2]) {
  test("双贞洁者按被提名座位独立触发 " + nomineeIndex, async () => {
    const { store } = coexist("virgin");
    await choose(store, "virgin");
    await night(store);
    day(store);
    await store.dispatch("storyteller/toggleNominationMode", true);
    const result = await store.dispatch("storyteller/submitDayNomination", {
      nominatorIndex: 3,
      nomineeIndex,
    });
    assert.equal(result.triggeredVirgin, true);
    assert.equal(
      store.state.storyteller.manualStep.actorIndexes[0],
      nomineeIndex,
    );
  });
}

test("变脸师白天死亡后月之子选择在能力到期后仅结算一次", async () => {
  const { store, players } = coexist("moonchild");
  await choose(store, "moonchild");
  await night(store);
  day(store);
  players[0].isDead = true;
  const state = store.state.storyteller;
  assert.equal(findPendingMoonchildSeat(players, state.roleStates).index, 0);
  await store.dispatch("storyteller/beginDayMoonchild", 0);
  await store.dispatch("storyteller/selectPlayer", 3);
  assert.equal(await store.dispatch("storyteller/confirmDayMoonchild"), true);
  assert.equal(findPendingMoonchildSeat(players, state.roleStates), null);
  await night(store);
  assert.equal(players[0].gainedRole.id, undefined);
  assert.equal(wake(store).roleId, "moonchild");
  await resolveStep(store, wake(store));
  assert.equal(players[3].isDead, true);
  assert.equal(wake(store), undefined);
  day(store);
  await night(store);
  assert.equal(wake(store), undefined);
});

test("祖母只响应自己的孙子被恶魔杀害，兼容无来源标记", async () => {
  const { store, players } = coexist("grandmother");
  await store.dispatch("storyteller/configureGrandchildPlayer", 5);
  await choose(store, "grandmother");
  await night(store);
  await resolveStep(store, wake(store), 3);
  const nativeKey = players[2].storytellerId;
  assert.equal(findGrandchildIndex(players, roles, nativeKey), 5);
  assert.equal(
    findGrandchildIndex(players, roles, players[0].storytellerId),
    3,
  );
  const kill = (i) => {
    players[i].isDead = true;
    players[i].reminders.push({
      role: "imp",
      effect: "killedByDemon",
      storytellerNight: 2,
    });
  };
  const cascades = () =>
    resolveGrandmotherDemonKillCascades({
      players,
      roles,
      night: 2,
      roleStates: store.state.storyteller.roleStates,
    }).filter((c) => c.playerIndex === 2);
  assert.equal(
    store.getters["storyteller/nightSteps"].find(
      (s) => s.sourceRoleId === "grandmother",
    ),
    undefined,
  );
  kill(3);
  assert.equal(cascades().length, 0);
  kill(5);
  assert.equal(cascades().length, 1);
  assert.equal(cascades()[0].dies, true);
  players[5].reminders = [
    { role: "grandmother", name: roles.get("grandmother").reminders[0] },
  ];
  assert.equal(findGrandchildIndex(players, roles, nativeKey), 5);
});

test("占卜师与变脸师分别配置宿敌，变脸到期仅移除自己的宿敌", async () => {
  const { store, players } = coexist("fortuneteller");
  await store.dispatch("storyteller/configureRedHerringPlayer", 5);
  await choose(store, "fortuneteller");
  await night(store);
  players[4].alignment = "evil";
  await store.dispatch("storyteller/beginRedHerringConfiguration");
  assert.equal(players[4].alignment, "evil");
  await store.dispatch("storyteller/selectPlayer", 4);
  assert.equal(store.state.storyteller.selectingRedHerring, true);
  await store.dispatch("storyteller/selectPlayer", 3);
  const hit = (actor, target) =>
    calculateFortuneTellerInfo(players, [target], roles, actor).hitRedHerring;
  assert.ok(hit(0, 3));
  assert.ok(!hit(0, 5));
  assert.ok(hit(2, 5));
  assert.ok(!hit(2, 3));
  day(store);
  await night(store);
  assert.ok(!hit(0, 3));
  assert.ok(hit(2, 5));
});

test("获得陌客仅在能力有效时允许错误登记", async () => {
  const { store, players } = game();
  await choose(store, "recluse");
  await night(store);
  assert.ok(canRegisterAsEvil(players[0], roles));
  assert.equal(
    calculateFortuneTellerInfo(players, [0], roles).interferences.length,
    1,
  );
  players[0].reminders.push({ role: "widow", effect: "poisoned" });
  assert.ok(!canRegisterAsEvil(players[0], roles));
  players[0].reminders = [];
  day(store);
  await night(store);
  assert.ok(!canRegisterAsEvil(players[0], roles));
});
