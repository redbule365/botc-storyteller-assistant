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
const roles = loadRoles(edition("xzbh"));

function game(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: edition("xzbh"),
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

  return { store, players };
}

import { evaluateVictory } from "../plugins/storyteller-assistant/engine/rules/victory";
import { getPlayerAlignment, isPlayerPoisoned } from "../plugins/storyteller-assistant/engine/rules/players";
import fabled from "@/fabled.json";
const get = (s, k) => s.getters["storyteller/" + k];
const step = (s, id) =>
  get(s, "nightSteps").find((x) => x.roleId === id && !x.isRoleChangeNotify);
function night(s) {
  s.commit("storyteller/beginNight", []);
}
async function act(s, id, indexes = [], slots = {}) {
  const x = step(s, id);
  assert.ok(x, id);
  s.commit("storyteller/setReviewStep", x);
  if (x.action?.confirmBeforeUse)
    s.commit("storyteller/confirmSelectionAbility", x.id);
  for (const i of indexes) await s.dispatch("storyteller/selectPlayer", i);
  if (typeof slots === "string")
    s.commit("storyteller/setSelectionCharacter", { stepId: x.id, characterId: slots });
  else s.commit("storyteller/setSelectionCharacterSlots", {
    stepId: x.id,
    characterSlots: slots,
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

const day = (s) => s.commit("storyteller/beginDay", []);
const execute = (s, targetIndex) =>
  s.dispatch("storyteller/executeDayTarget", { targetIndex });

const run = (s, action, payload) => s.dispatch("storyteller/" + action, payload);
const scene = (id, second = "highpriestess") =>
  game(id, "imp", second, "savant", "fisherman", "fortuneteller", "damsel");

test("嚣张跋扈与哨兵", () => {
  const ed = edition("xzbh");
  assert.deepEqual([SUPPORTED_EDITION_MAP.xzbh.name, ed.author, ed.level, ed.playerRange, ed.minPlayers, ed.maxPlayers, ed.category, ed.isOfficial],
    ["嚣张跋扈", "刘中奇", "进阶", "支持7 - 9", 7, 9, "脏镇中型剧本", false]);
  assert.deepEqual(ed.roles, "alchemist pixie sailor fortuneteller highpriestess snakecharmer savant fisherman tealady cannibal heretic damsel zealot devilsadvocate psychopath boomdandy imp lleech".split(" "));
  assert.equal(roles.size, 18);
  assert.deepEqual(ed.fabled, ["sentinel"]);
  assert.ok(fabled.some((f) => f.id === "sentinel"));
  assert.deepEqual(roles.get("alchemist").remindersGlobal, ["是炼金术士"]);
});

test("女祭司两夜亮牌", async () => {
  const { store } = scene("heretic");
  for (const order of [60, 70]) {
    assert.equal(step(store, "highpriestess").order, order);
    const cards = await act(store, "highpriestess", [3]);
    assert.match(cards[0].content, /4/);
    day(store);
    night(store);
  }
});

for (const effect of ["", "poisoned", "drunk"])
  test("异端分子普通和特殊胜负 " + effect, () => {
    const { players } = scene("heretic");
    players[1].isDead = true;
    if (effect) players[0].reminders.push({ effect });
    for (const dead of [true, false]) {
      players[0].isDead = dead;
      const result = evaluateVictory({ players, roles });
      assert.equal(result.team, effect ? "good" : "evil");
      assert.equal(result.reason.includes("异端分子对调胜负"), !effect);
      assert.equal(evaluateVictory({ players, roles, specialCandidates: [{ team: "evil" }] }).team,
        effect ? "evil" : "good");
    }
  });

test("痢蛭宿主异端分子死亡仍中毒", async () => {
  const { store, players } = game("lleech", "heretic", "savant", "damsel", "fisherman");
  await act(store, "lleech", [1]);
  day(store);
  await execute(store, 1);
  assert.ok(players[0].isDead && players[1].isDead && isPlayerPoisoned(players[1], roles));
  assert.equal(store.state.storyteller.winner, "善良");
});

for (const id of ["boomdandy", "alchemist"])
  test(id + " 爆炸两阶段与撤销", async () => {
    const { store, players } = scene(id, "heretic");
    if (id === "alchemist") await act(store, id, [], "boomdandy");
    day(store);
    await execute(store, 0);
    const st = store.state.storyteller;
    assert.equal(st.boomStage, "keep");
    for (const idx of [1, 2, 3]) await run(store, "selectPlayer", idx);
    await run(store, "resolveDeathEvent", true);
    assert.equal(players.filter((p) => !p.isDead).length, 3);
    assert.equal(st.boomStage, "point");
    await run(store, "selectPlayer", 1);
    await run(store, "resolveDeathEvent", true);
    assert.equal(st.winner, "邪恶");
    assert.match(st.resultReason, /异端分子/);
    await run(store, "undoLastAction");
    assert.equal(st.boomStage, "point");
    assert.ok(!store.state.players.players[1].isDead);
    await run(store, "undoLastAction");
    assert.equal(st.boomStage, "keep");
    await run(store, "undoLastAction");
    assert.ok(!store.state.players.players[0].isDead);
  });

test("三人直接指认，平票", async () => {
  const { store } = game("boomdandy", "imp", "savant", "fisherman");
  day(store);
  await execute(store, 0);
  assert.equal(store.state.storyteller.boomStage, "point");
  await run(store, "resolveDeathEvent", false);
  assert.equal(store.state.storyteller.phase, "day");
  assert.equal(store.state.storyteller.boomStage, "");
});

for (const effect of ["drunk", "poisoned", "survivesExecution"])
  test("炸弹人未触发 " + effect, async () => {
    const { store, players } = scene("boomdandy");
    day(store);
    players[0].reminders.push({ effect });
    await execute(store, 0);
    assert.equal(Boolean(players[0].isDead), effect !== "survivesExecution");
    assert.equal(store.state.storyteller.boomStage, "");
  });

test("炼金术士选择不在场爪牙并保护", async () => {
  const { store, players } = scene("alchemist", "psychopath");
  const x = step(store, "alchemist");
  store.commit("storyteller/setReviewStep", x);
  store.commit("storyteller/setSelectionCharacter", { stepId: x.id, characterId: "psychopath" });
  assert.equal(get(store, "isActionComplete"), false);
  const cards = await act(store, "alchemist", [], "devilsadvocate");
  assert.equal(cards[0].roles[0].id, "devilsadvocate");
  assert.equal(players[0].role.id, "alchemist");
  assert.equal(getPlayerAlignment(players[0]), "good");
  await act(store, "devilsadvocate", [3]);
  day(store);
  await execute(store, 3);
  assert.ok(!players[3].isDead);
});

for (const poisoned of [true, false])
  test("炼金精神病患者 " + poisoned, async () => {
    const { store, players } = scene("alchemist");
    await act(store, "alchemist", [], "psychopath");
    day(store);
    if (poisoned) players[0].reminders.push({ effect: "poisoned" });
    await run(store, "openPsychopathPanel");
    await run(store, "selectPlayer", 3);
    await run(store, "confirmPsychopathKill");
    assert.equal(Boolean(players[3].isDead), !poisoned);
  });

for (const mode of ["yes", "no", "drunk", "poisoned"])
  test("小精灵 " + mode, async () => {
    const { store, players } = scene("pixie");
    const cards = await act(store, "pixie", [2]);
    assert.equal(cards[0].roles[0].id, "highpriestess");
    assert.ok(players[2].reminders.some((r) => r.name === "疯狂"));
    day(store);
    if (["drunk", "poisoned"].includes(mode)) players[0].reminders.push({ effect: mode });
    await execute(store, 2);
    assert.equal(Boolean(get(store, "pendingDeathEvent")), ["yes", "no"].includes(mode));
    await run(store, "resolveDeathEvent", mode !== "no");
    assert.equal(Boolean(players[0].gainedRole?.id), mode === "yes");
    if (mode !== "yes") return;
    assert.ok(players[0].reminders.some((r) => r.name === "获得能力"));
    await run(store, "undoLastAction");
    assert.ok(!store.state.players.players[0].gainedRole?.id);
    await run(store, "resolveDeathEvent", true);
    night(store);
    assert.equal(step(store, "highpriestess").sourcePlayerIndex, 0);
  });

test("爆炸先炸死恶魔也等指认结算", async () => {
  const { store } = scene("boomdandy");
  day(store);
  await execute(store, 0);
  for (const idx of [2, 3, 4]) await run(store, "selectPlayer", idx);
  await run(store, "resolveDeathEvent", true);
  assert.equal(store.state.storyteller.phase, "day");
  await run(store, "resolveDeathEvent", false);
  assert.equal(store.state.storyteller.winner, "善良");
});

test("小精灵目标夜间死亡，可在当夜后续顺序行动", async () => {
  const { store } = scene("pixie");
  await act(store, "pixie", [2]);
  day(store);
  night(store);
  await act(store, "imp", [2]);
  assert.equal(store.state.storyteller.pixiePending, "highpriestess");
  await run(store, "resolveDeathEvent", true);
  assert.ok(get(store, "remainingNightSteps").some(
    (x) => x.roleId === "highpriestess" && x.sourcePlayerIndex === 0 && !x.skipDead,
  ));
});

test("醉酒的炼金术士无法保护处决目标", async () => {
  const { store, players } = scene("alchemist");
  await act(store, "alchemist", [], "devilsadvocate");
  players[0].reminders.push({ effect: "drunk" });
  await act(store, "devilsadvocate", [3]);
  day(store);
  await execute(store, 3);
  assert.ok(players[3].isDead);
});

test("小精灵获得炼金术士后在下一夜选择爪牙", async () => {
  const { store, players } = scene("pixie", "alchemist");
  await act(store, "alchemist", [], "psychopath");
  await act(store, "pixie", [2]);
  day(store);
  await execute(store, 2);
  await run(store, "resolveDeathEvent", true);
  night(store);
  await act(store, "alchemist", [], "devilsadvocate");
  await act(store, "devilsadvocate", [3]);
  day(store);
  await execute(store, 3);
  assert.ok(!players[3].isDead);
  assert.equal(getPlayerAlignment(players[0]), "good");
});
