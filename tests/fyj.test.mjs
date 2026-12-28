import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import editions from "@/editions.json";
import rawRoles from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storyteller from "../plugins/storyteller-assistant/store/module";

import { SUPPORTED_EDITION_MAP } from "../plugins/storyteller-assistant/editions";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");
Vue.use(Vuex);

const edition = (id) => editions.find((item) => item.id === id);
const loadRoles = (script) =>
  new Map(
    rawRoles
      .filter((r) => r.edition === script.id || script.roles.includes(r.id))
      .map((role) => [role.id, localizeRole(role)]),
  );
const roles = loadRoles(edition("fyj"));

function game(...roleIds) {
  const gameRoles = new Map(roles);
  for (const id of roleIds) {
    if (!gameRoles.has(id))
      gameRoles.set(id, localizeRole(rawRoles.find((role) => role.id === id)));
  }
  const store = new Vuex.Store({
    state: {
      roles: gameRoles,
      edition: edition("fyj"),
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
      value: gameRoles.get(id),
    });
  });
  store.commit("storyteller/start", { roleIds });

  return { store, players };
}

import { adjustCompositionForRoles } from "@/roleComposition";
import { directions } from "../plugins/storyteller-assistant/engine/roles/shugenja";
import {
  isPlayerDrunk,
  isPlayerPoisoned,
  getPlayerAlignment,
} from "../plugins/storyteller-assistant/engine/rules/players";
const get = (s, k) => s.getters["storyteller/" + k];
const step = (s, id) =>
  get(s, "nightSteps").find((x) => x.roleId === id && !x.isRoleChangeNotify);
const scene = (id, demon = "imp") =>
  game(id, demon, "witch", "artist", "savant", "empath", "monk");
function night(s) {
  s.commit("storyteller/beginNight", []);
}
async function act(s, id, indexes = [], slots = {}, word = "") {
  const x = step(s, id);
  assert.ok(x, id);
  s.commit("storyteller/setReviewStep", x);
  for (const i of indexes) await s.dispatch("storyteller/selectPlayer", i);
  s.commit("storyteller/setSelectionCharacterSlots", {
    stepId: x.id,
    characterSlots: slots,
  });
  s.commit("storyteller/setSelectionSecretWord", {
    stepId: x.id,
    secretWord: word,
  });
  assert.ok(get(s, "isActionComplete"), id);
  const cards = buildStepPresetCards({
    step: x,
    players: s.state.players.players,
    roles,
    selection: get(s, "currentSelection"),
  });
  await s.dispatch("storyteller/completeNightStep", x);
  return cards;
}
test("风雅集加载全部角色及圣洁之魂", () => {
  const ed = edition("fyj");
  assert.equal(SUPPORTED_EDITION_MAP.fyj.name, "风雅集");
  assert.deepEqual(
    [ed.author, ed.playerRange, ed.level, ed.isOfficial],
    ["苏通染", "支持7 - 15", "进阶", false],
  );
  assert.deepEqual(ed.fabled, ["spiritofivory"]);
  assert.equal(roles.size, 25);
  assert.deepEqual(
    ["townsfolk", "outsider", "minion", "demon"].map(
      (team) => [...roles.values()].filter((r) => r.team === team).length,
    ),
    [13, 4, 4, 4],
  );
  for (const [id, f, o] of [
    ["shugenja", 46, 0],
    ["dianxiaoer", 43, 0],
    ["langzhong", 41, 55],
    ["wudaozhe", 0, 0],
    ["hatter", 0, 41],
    ["nichen", 38, 19],
    ["hundun", 0, 33],
  ])
    assert.deepEqual(
      [roles.get(id).firstNight, roles.get(id).otherNight],
      [f, o],
    );
});
for (const [effect, options] of [
  ["", ["顺时针"]],
  ["vortox", ["逆时针"]],
  ["drunk", ["顺时针", "逆时针"]],
  ["poisoned", ["顺时针", "逆时针"]],
]) {
  test("修行者方向和亮牌 " + effect, async () => {
    const { store, players } = scene(
      "shugenja",
      effect === "vortox" ? effect : "imp",
    );
    if (effect && effect !== "vortox") players[0].reminders.push({ effect });
    const policy = step(store, "shugenja").informationPolicy;
    assert.deepEqual(directions(players, 0, policy, roles), options);
    assert.ok(
      (await act(store, "shugenja", [], {}, options.at(-1))).some((c) =>
        c.content.includes(options.at(-1)),
      ),
    );
    players[6].alignment = "evil";
    assert.equal(directions(players, 0, "true", roles).length, 2);
    players[1].alignment = "good";
    assert.deepEqual(directions(players, 0, "true", roles), ["逆时针"]);
    if (!effect) {
      assert.ok(
        (await act(store, "shugenja", [], {}, "顺时针")).some((c) =>
          c.content.includes("顺时针"),
        ),
      );
    }
  });
}
for (const effect of ["", "drunk", "poisoned", "vortox"])
  test("店小二双选与死亡后醉酒 " + effect, async () => {
    const { store, players } = scene(
      "dianxiaoer",
      effect === "vortox" ? effect : "imp",
    );
    if (effect && effect !== "vortox") players[0].reminders.push({ effect });
    store.commit("storyteller/setReviewStep", step(store, "dianxiaoer"));
    assert.equal(get(store, "canSelectPlayer")(2), !!effect);
    const i = effect ? 2 : 3;
    const x = step(store, "dianxiaoer");
    await store.dispatch("storyteller/selectPlayer", i);
    await store.dispatch("storyteller/selectPlayer", 4);
    assert.equal(get(store, "currentSelection").bmrSecondaryIndex, i);
    store.commit("storyteller/setSelectionBmrSecondaryIndex", {
      stepId: x.id,
      playerIndex: 4,
    });
    const cards = buildStepPresetCards({
      step: x,
      players,
      roles,
      selection: get(store, "currentSelection"),
    });
    await store.dispatch("storyteller/completeNightStep", x);
    assert.ok(cards.some((c) => c.content.includes("善良")));
    assert.ok(players[i].reminders.some((m) => m.name === "熟客"));
    assert.ok(players[4].reminders.some((m) => m.name === "醉酒"));
    assert.equal(
      isPlayerDrunk(players[4], roles),
      !effect || effect === "vortox",
    );
    if (!effect) {
      night(store);
      await act(store, "imp", [0]);
      assert.ok(players[0].isDead);
      assert.ok(isPlayerDrunk(players[4], roles));
    }
  });
test("店小二准备阶段配置、切换醉酒与首夜预填", () => {
  const { store, players } = scene("dianxiaoer");
  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 0 });
  store.dispatch("storyteller/toggleTbIntroDraftPlayer", 3);
  store.dispatch("storyteller/toggleTbIntroDraftPlayer", 4);
  assert.equal(store.state.storyteller.tbIntroDraft.drunkPlayerIndex, 3);
  store.dispatch("storyteller/setTbIntroDraftDrunkPlayer", 4);
  assert.equal(store.state.storyteller.tbIntroDraft.drunkPlayerIndex, 4);
  store.dispatch("storyteller/confirmTbIntroConfiguration");
  assert.ok(players[3].reminders.some((m) => m.name === "熟客"));
  assert.ok(players[4].reminders.some((m) => m.name === "醉酒"));
  assert.equal(isPlayerDrunk(players[3], roles), false);
  assert.equal(isPlayerDrunk(players[4], roles), true);
  const x = step(store, "dianxiaoer");
  store.commit("storyteller/setReviewStep", x);
  assert.deepEqual(get(store, "currentSelection").playerIndexes, [3, 4]);
  assert.equal(get(store, "currentSelection").bmrSecondaryIndex, 4);
  store.commit("storyteller/setSelectionBmrSecondaryIndex", {
    stepId: x.id,
    playerIndex: 3,
    playerIndexes: get(store, "currentSelection").playerIndexes,
  });
  assert.deepEqual(get(store, "currentSelection").playerIndexes, [3, 4]);
  assert.equal(get(store, "currentSelection").bmrSecondaryIndex, 3);
});
test("郎中两夜记录词语", async () => {
  const { store } = scene("langzhong");
  for (const word of ["死亡", "诅咒"]) {
    const cards = await act(store, "langzhong", [1], {}, word);
    assert.ok(cards.some((c) => c.content.includes(word)));
    assert.ok(
      Object.values(store.state.storyteller.roleStates).some(
        (r) => r.secretWord === word,
      ),
    );
    night(store);
  }
});
for (const id of ["witch", "hundun"])
  test("悟道者在" + id + "生效前换角", async () => {
    const { store, players } = scene("wudaozhe", "hundun");
    await store.dispatch("storyteller/configureDrunkPlayer", {
      playerIndex: 0,
      disguiseRoleId: "barber",
    });
    assert.equal(players[0].gainedRole.id, "barber");
    assert.equal(players[0].reminders[0].name, "是悟道者");
    if (id === "hundun") night(store);
    const x = step(store, id);
    store.commit("storyteller/setReviewStep", x);
    await store.dispatch("storyteller/selectPlayer", 0);
    assert.equal(get(store, "isActionComplete"), false);
    store.commit("storyteller/setSelectionCharacterSlot", {
      stepId: x.id,
      slotKey: "awaken",
      characterId: "artist",
    });
    assert.equal(get(store, "isActionComplete"), false);
    store.commit("storyteller/setSelectionPlayers", {
      stepId: x.id,
      playerIndexes: [],
    });
    await act(store, id, [0], { awaken: "librarian" });
    assert.equal(players[0].role.id, "librarian");
    assert.ok(!players[0].reminders.some((m) => m.role === "wudaozhe"));
    assert.ok(players[0].reminders.some((m) => m.role === id));
    assert.equal(players[0].isDead, id === "hundun");
  });
test("帽匠夜死、茶会换角并清标", async () => {
  const { store, players } = scene("hatter", "hundun");
  night(store);
  await act(store, "hundun", [0]);
  assert.ok(players[0].reminders.some((m) => m.name === "今晚茶会"));
  assert.deepEqual(poisonedSeats(players), []);
  await act(store, "hatter", [], { 1: "imp", 2: "cerenovus" });
  assert.deepEqual(
    players.slice(1, 3).map((p) => p.role.id),
    ["imp", "cerenovus"],
  );
  assert.ok(!players[0].reminders.some((m) => m.role === "hatter"));
});
for (const targetIndex of [0, 3])
  for (const limited of [false, true])
    test("逆臣处决 " + targetIndex + " 圣洁上限 " + limited, async () => {
      const { store, players } = scene("nichen");
      await act(store, "nichen", [3]);
      assert.ok(players[3].reminders.some((m) => m.name === "不共戴天"));
      store.state.players.fabled.push({ id: "spiritofivory" });
      if (limited) players[4].alignment = "evil";
      store.commit("storyteller/beginDay", []);
      await store.dispatch("storyteller/executeDayTarget", { targetIndex });
      night(store);
      const other = 3 - targetIndex;
      assert.deepEqual([...step(store, "nichen").actorIndexes], [other]);
      await act(store, "nichen");
      assert.equal(
        getPlayerAlignment(players[other], roles),
        limited ? "good" : "evil",
      );
      night(store);
      assert.ok(!step(store, "nichen"));
    });
const hundunMarks = (player) =>
  player.reminders.filter((m) => m.role === "hundun" && m.name === "中毒");
const poisonedSeats = (players) =>
  players.flatMap((player, index) => hundunMarks(player).map(() => index));

test("混沌使用常规配比与首夜互认，爪牙死亡不再补互认", async () => {
  const role = roles.get("hundun");
  const raw = rawRoles.find((r) => r.id === "hundun");
  assert.equal(role.ability, "每个夜晚*，你要选择一名玩家：他死亡。如果你以这种方式杀死了一名与你邻近的镇民玩家，除旅行者外的所有善良玩家会中毒直到下个黄昏。");
  assert.equal(raw.ability, role.ability);
  assert.equal(raw.setup, false);
  assert.equal(role.setup, false);
  assert.deepEqual(role.reminders, ["死亡", "中毒"]);
  assert.deepEqual(raw.reminders, ["Dead", "Poisoned"]);
  const base = { townsfolk: 5, outsider: 0, minion: 1, demon: 1 };
  assert.deepEqual(adjustCompositionForRoles({ ...base }, { hundun: 1 }), base);
  const { store, players } = scene("marionette", "hundun");
  assert.ok(step(store, "minion-info"));
  assert.ok(step(store, "marionette"));
  assert.equal(step(store, "demon-info").isPoppyGrowerMasked, false);
  assert.ok(!step(store, "hundun"));
  night(store);
  await act(store, "hundun", [2]);
  assert.ok(players[2].isDead);
  assert.deepEqual(poisonedSeats(players), []);
  assert.ok(!step(store, "minion-info"));
  assert.ok(!step(store, "demon-info"));
});

for (const target of [4, 6, 7])
  test("混沌双向寻找真实镇民，跳过伪装与旅行者，目标 " + target, async () => {
    const { store, players } = game(
      "hundun", "artist", "empath", "witch", "monk",
      "savant", "artist", "empath", "bureaucrat", "hatter", "imp",
    );
    players[1].reminders.push({ role: "drunk", effect: "drunk" });
    players[2].reminders.push({ role: "marionette", effect: "isMarionette" });
    players[7].reminders.push({ role: "evil" });
    players[8].reminders.push({ role: "good" });
    players[3].reminders.push({ role: "good" });
    players[10].reminders.push({ role: "good" });
    players[5].isDead = true;
    night(store);
    await act(store, "hundun", [target]);
    assert.ok(players[target].isDead);
    const expected = target === 6 ? [] : [1, 3, 4, 5, 6, 9, 10];
    assert.deepEqual(poisonedSeats(players), expected);
    players.forEach((p, i) =>
      assert.equal(isPlayerPoisoned(p, store.state.roles), expected.includes(i)));
  });

for (const blocked of ["monk", "soldier", "innkeeperProtected", "drunk", "poisoned", "dead", "behind"])
  test("混沌不触发中毒 " + blocked, async () => {
    const { store, players } = scene(blocked === "soldier" ? "soldier" : "artist", "hundun");
    if (blocked === "dead" || blocked === "behind") players[0].isDead = true;
    if (blocked === "innkeeperProtected") players[0].reminders.push({ effect: blocked });
    if (["drunk", "poisoned"].includes(blocked)) players[1].reminders.push({ effect: blocked });
    night(store);
    if (blocked === "monk") await act(store, "monk", [0]);
    await act(store, "hundun", [blocked === "behind" ? 6 : 0]);
    assert.equal(players[0].isDead, ["dead", "behind"].includes(blocked));
    assert.equal(players[6].isDead, blocked === "behind");
    assert.deepEqual(poisonedSeats(players), []);
  });

test("混沌夜杀触发终局时不致毒", async () => {
  const { store, players } = scene("artist", "hundun");
  players.slice(3).forEach((p) => { p.isDead = true; });
  night(store);
  await act(store, "hundun", [0]);
  assert.equal(store.state.storyteller.phase, "ended");
  assert.deepEqual(poisonedSeats(players), []);
});

for (const id of ["farmer", "sage", "ravenkeeper"])
  test("混沌等待死亡能力完成或跳过 " + id, async () => {
    const { store, players } = scene(id, "hundun");
    night(store);
    await act(store, "hundun", [0]);
    assert.deepEqual(poisonedSeats(players), []);
    assert.ok(step(store, id).abilityActive);
    if (id === "sage") await store.dispatch("storyteller/skipNightStep", step(store, id));
    else await act(store, id, [3]);
    if (id === "farmer") assert.equal(players[3].role.id, "farmer");
    assert.deepEqual(poisonedSeats(players), [0, 3, 4, 5, 6]);
    await store.dispatch("storyteller/undoLastAction");
    assert.deepEqual(poisonedSeats(store.state.players.players), []);
    assert.ok(step(store, id).abilityActive);
  });

test("混沌等待小精灵即时事件结算", async () => {
  const { store, players } = scene("pixie", "hundun");
  await act(store, "pixie", [3]);
  night(store);
  await act(store, "hundun", [3]);
  assert.ok(get(store, "pendingDeathEvent"));
  assert.deepEqual(poisonedSeats(players), []);
  await store.dispatch("storyteller/resolveDeathEvent", true);
  assert.equal(players[0].gainedRole.id, "artist");
  assert.deepEqual(poisonedSeats(players), [0, 3, 4, 5, 6]);
});

test("混沌致毒立即暂停僧侣保护，撤销夜杀恢复", async () => {
  const { store, players } = scene("artist", "hundun");
  night(store);
  await act(store, "monk", [4]);
  const protectedSeat = () => store.state.players.players[4].reminders.some(
    (r) => r.effect === "monkProtected",
  );
  assert.ok(protectedSeat());
  await act(store, "hundun", [0]);
  assert.ok(!protectedSeat());
  await store.dispatch("storyteller/undoLastAction");
  assert.ok(protectedSeat());
  assert.ok(!store.state.players.players[0].isDead);
  await store.dispatch("storyteller/reconcileGameState");
  assert.deepEqual(poisonedSeats(store.state.players.players), []);
});

test("混沌跨昼夜同步阵营，黄昏解除，撤销恢复", async () => {
  const { store, players } = scene("artist", "hundun");
  night(store);
  await act(store, "hundun", [3]);
  assert.deepEqual(poisonedSeats(players), [0, 3, 4, 5, 6]);
  store.commit("storyteller/beginDay", []);
  players[2].reminders.push({ role: "good" });
  players[4].reminders.push({ role: "evil" }, { role: "poisoner", effect: "poisoned" });
  await store.dispatch("storyteller/reconcileGameState");
  assert.deepEqual(poisonedSeats(players), [0, 2, 3, 5, 6]);
  assert.ok(isPlayerPoisoned(players[4], roles));
  await store.dispatch("storyteller/beginNight", [3]);
  assert.deepEqual(poisonedSeats(players), []);
  await store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(poisonedSeats(store.state.players.players), [0, 2, 3, 5, 6]);
  store.commit("storyteller/restart");
  store.commit("players/resetGameState");
  assert.deepEqual(poisonedSeats(store.state.players.players), []);
  assert.deepEqual(store.state.storyteller.roleStates, {});
});

test("自动配置悟道者，诺-达鲺先触发变身再致毒", async () => {
  const { store, players } = scene("wudaozhe", "nodashii");
  store.commit("storyteller/restart");
  await store.dispatch("storyteller/autoConfigureSetup", {
    reroll: false,
    random: () => 0.1,
  });
  assert.equal(players[0].gainedRole.team, "outsider");
  store.commit("storyteller/start", { roleIds: players.map((p) => p.role.id) });
  await store.dispatch("storyteller/initializeGameEffects");
  assert.ok(!players[0].reminders.some((m) => m.effect === "poisoned"));
  await act(store, "wudaozhe", [], { awaken: "shugenja" });
  assert.equal(players[0].role.id, "shugenja");
  assert.ok(players[0].reminders.some((m) => m.effect === "poisoned"));
});

test("同序角色完成后仍能唤醒逆臣与郎中", async () => {
  const { store } = game(
    "nichen",
    "fortuneteller",
    "undertaker",
    "langzhong",
    "witch",
    "imp",
    "artist",
  );
  for (const [first, next] of [
    ["fortuneteller", "nichen"],
    ["undertaker", "langzhong"],
  ]) {
    const x = step(store, first);
    assert.ok(x);
    store.commit("storyteller/completeStep", x);
    assert.equal(get(store, "currentStep")?.roleId, next);
    if (first === "fortuneteller") {
      store.commit("storyteller/beginDay", []);
      await store.dispatch("storyteller/executeDayTarget", { targetIndex: 6 });
      night(store);
    }
  }
});
test("中毒帽匠死亡不触发茶会", async () => {
  const { store, players } = scene("hatter", "hundun");
  players[0].reminders.push({ effect: "poisoned" });
  night(store);
  await act(store, "hundun", [0]);
  assert.ok(!step(store, "hatter"));
});
test("洗脑师选中悟道者，先换角再挂疯狂标记", async () => {
  const { store, players } = game(
    "wudaozhe",
    "imp",
    "cerenovus",
    "artist",
    "savant",
    "empath",
    "monk",
  );
  await store.dispatch("storyteller/configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "hatter",
  });
  const x = step(store, "cerenovus");
  store.commit("storyteller/setReviewStep", x);
  await store.dispatch("storyteller/selectPlayer", 0);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: x.id,
    characterId: "artist",
  });
  assert.equal(get(store, "isActionComplete"), false);
  store.commit("storyteller/setSelectionCharacterSlot", {
    stepId: x.id,
    slotKey: "awaken",
    characterId: "langzhong",
  });
  await store.dispatch("storyteller/completeNightStep", x);
  assert.equal(players[0].role.id, "langzhong");
  assert.ok(
    players[0].reminders.some(
      (m) => m.effect === "mad" && m.storytellerCharacterId === "artist",
    ),
  );
});
