import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import editions from "@/editions.json";
import rawRoles from "@/roles.json";
import fabled from "@/fabled.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storyteller from "../plugins/storyteller-assistant/store/module";
import { SUPPORTED_EDITION_MAP } from "../plugins/storyteller-assistant/editions";
import { mergeMissingDefaultEditions } from "@/editionsStorage";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { DEFAULT_CUE_CARDS } from "../plugins/storyteller-assistant/cue/storage";
import { evaluateVictory } from "../plugins/storyteller-assistant/engine/rules/victory";
import { isPlayerPoisoned } from "../plugins/storyteller-assistant/engine/rules/players";
import { findActivePolitician } from "../plugins/storyteller-assistant/engine/roles/politician";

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

const hxbdEdition = edition("hxbd");
const roles = loadRoles(hxbdEdition);

function game(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: hxbdEdition,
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

const get = (s, k) => s.getters["storyteller/" + k];
const step = (s, id) =>
  get(s, "nightSteps").find((x) => x.roleId === id && !x.isRoleChangeNotify);

function beginNight(s) {
  s.commit("storyteller/beginNight", []);
}

test("横行霸道剧本配置、中文词条与图标资源完整", () => {
  assert.ok(hxbdEdition);
  assert.equal(SUPPORTED_EDITION_MAP.hxbd?.name, "横行霸道");
  assert.equal(hxbdEdition.roles.length, 30);
  assert.deepEqual(hxbdEdition.fabled, ["sentinel"]);
  assert.ok(fabled.some((f) => f.id === "sentinel"));
  assert.ok(
    hxbdEdition.jinxes.some((j) => j.includes("痢蛭") && j.includes("异端分子")),
  );
  assert.equal(roles.get("general")?.name, "将军");
  assert.equal(roles.get("politician")?.name, "政客");
  assert.equal(roles.get("fearmonger")?.name, "恐惧之灵");
  assert.deepEqual(roles.get("fearmonger")?.reminders, ["恐惧蔓延"]);

  assert.ok(fs.existsSync(path.resolve("src/assets/editions/hxbd.png")));
  for (const id of [...hxbdEdition.roles, ...hxbdEdition.fabled]) {
    assert.ok(
      fs.existsSync(path.resolve("src/assets/icons", `${id}.png`)),
      `missing icon for ${id}`,
    );
  }
  const merged = mergeMissingDefaultEditions(
    editions.filter((item) => item.id !== "hxbd"),
  );
  assert.ok(merged.some((item) => item.id === "hxbd"));
});

test("将军：夜间必须选择阵营优势并生成可配置亮牌", async () => {
  const { store, players } = game(
    "general",
    "sailor",
    "savant",
    "fisherman",
    "tealady",
    "poisoner",
    "imp",
  );
  // start 后已处于首夜
  const s = step(store, "general");
  assert.ok(s);
  store.commit("storyteller/setReviewStep", s);
  assert.equal(get(store, "isActionComplete"), false);
  assert.equal(
    buildStepPresetCards({
      step: s,
      players,
      roles,
      selection: get(store, "currentSelection"),
      libraryCards: DEFAULT_CUE_CARDS,
    }).length,
    0,
  );

  store.commit("storyteller/setSelectionSecretWord", {
    stepId: s.id,
    secretWord: "善良优势",
  });
  assert.equal(get(store, "isActionComplete"), true);
  const cards = buildStepPresetCards({
    step: s,
    players,
    roles,
    selection: get(store, "currentSelection"),
    libraryCards: DEFAULT_CUE_CARDS,
  });
  assert.equal(cards.length, 1);
  assert.equal(cards[0].sourceCardId, "general_info");
  assert.ok(cards[0].content.includes("善良优势"));

  await store.dispatch("storyteller/completeNightStep", s);
  assert.ok(store.state.storyteller.completedStepIds.includes(s.id));
});

test("恐惧之灵：每夜标记与更换目标宣布提示、白天提名处决判负与异端分子联动", async () => {
  const { store, players } = game(
    "sailor",
    "savant",
    "fisherman",
    "heretic",
    "tealady",
    "fearmonger",
    "imp",
  );

  // 首夜：选择 0 号水手，放置唯一标记并提示公开宣布
  let s = step(store, "fearmonger");
  assert.ok(s);
  store.commit("storyteller/setReviewStep", s);
  await store.dispatch("storyteller/selectPlayer", 0);
  await store.dispatch("storyteller/completeNightStep", s);
  assert.ok(players[0].reminders.some((r) => r.role === "fearmonger"));
  assert.ok(
    store.state.storyteller.events.some((e) =>
      e.text.includes("请公开宣布恐惧之灵选择了新的目标"),
    ),
  );

  // 第二夜：继续选择 0 号，目标未变更，无需宣布
  store.commit("storyteller/beginDay");
  beginNight(store);
  s = step(store, "fearmonger");
  store.commit("storyteller/setReviewStep", s);
  await store.dispatch("storyteller/selectPlayer", 0);
  await store.dispatch("storyteller/completeNightStep", s);
  assert.ok(
    store.state.storyteller.events.some((e) =>
      e.text.includes("目标未变更，无需宣布"),
    ),
  );

  // 第三夜：更换目标为 1 号博学者，标记从 0 号迁移至 1 号
  store.commit("storyteller/beginDay");
  beginNight(store);
  s = step(store, "fearmonger");
  store.commit("storyteller/setReviewStep", s);
  await store.dispatch("storyteller/selectPlayer", 1);
  await store.dispatch("storyteller/completeNightStep", s);
  assert.equal(
    players[0].reminders.some((r) => r.role === "fearmonger"),
    false,
  );
  assert.ok(players[1].reminders.some((r) => r.role === "fearmonger"));

  // 白天：非恐惧之灵（0 号）提名并处决 1 号 → 不触发恐惧之灵判负
  store.commit("storyteller/beginDay");
  await store.dispatch("storyteller/executeDayTarget", {
    targetIndex: 1,
    nominatorIndex: 0,
  });
  assert.equal(
    store.state.storyteller.specialWinCandidates.some(
      (c) => c.roleId === "fearmonger",
    ),
    false,
  );

  // 复位并测试恐惧之灵（5 号）提名并处决 1 号（善良）
  // 因 3 号异端分子在场且清醒健康，原本邪恶获胜被对调为善良获胜！
  players[1].isDead = false;
  await store.dispatch("storyteller/executeDayTarget", {
    targetIndex: 1,
    nominatorIndex: 5,
  });
  assert.ok(
    store.state.storyteller.specialWinCandidates.some(
      (c) => c.roleId === "fearmonger" && c.team === "evil",
    ),
  );
  const victoryWithHeretic = evaluateVictory({
    players,
    roles,
    specialCandidates: store.state.storyteller.specialWinCandidates,
  });
  assert.equal(victoryWithHeretic?.team, "good");
  assert.ok(victoryWithHeretic?.reason.includes("异端分子对调胜负"));
});

test("恐惧之灵：无异端分子时正常判负、中毒时不触发、炼金术士借用能力可触发", async () => {
  const { store, players } = game(
    "alchemist",
    "savant",
    "fisherman",
    "tealady",
    "sailor",
    "poisoner",
    "imp",
  );

  // 炼金术士（0 号）首夜获得不在场的恐惧之灵能力
  const alchStep = step(store, "alchemist");
  assert.ok(alchStep);
  store.commit("storyteller/setReviewStep", alchStep);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: alchStep.id,
    characterId: "fearmonger",
  });
  await store.dispatch("storyteller/completeNightStep", alchStep);
  assert.equal(players[0].gainedRole?.id, "fearmonger");

  // 炼金术士随后以恐惧之灵身份选择 5 号投毒者（邪恶，处决不会因恶魔死亡提前结束游戏）
  const fmStep = step(store, "fearmonger");
  assert.ok(fmStep);
  store.commit("storyteller/setReviewStep", fmStep);
  await store.dispatch("storyteller/selectPlayer", 5);
  await store.dispatch("storyteller/completeNightStep", fmStep);
  assert.ok(players[5].reminders.some((r) => r.role === "fearmonger"));

  // 先测试 0 号中毒时提名处决不触发
  store.commit("storyteller/beginDay");
  players[0].reminders.push({
    role: "poisoner",
    name: "中毒",
    effect: "poisoned",
  });
  await store.dispatch("storyteller/executeDayTarget", {
    targetIndex: 5,
    nominatorIndex: 0,
  });
  assert.equal(
    store.state.storyteller.specialWinCandidates.some(
      (c) => c.roleId === "fearmonger",
    ),
    false,
  );

  // 解除中毒，次夜 0 号重新标记 5 号，次日 0 号提名处决 5 号（邪恶）→ 邪恶落败，善良获胜
  players[0].reminders = [];
  players[5].isDead = false;
  beginNight(store);
  const fmStep2 = step(store, "fearmonger");
  assert.ok(fmStep2);
  store.commit("storyteller/setReviewStep", fmStep2);
  await store.dispatch("storyteller/selectPlayer", 5);
  await store.dispatch("storyteller/completeNightStep", fmStep2);
  store.commit("storyteller/beginDay");
  await store.dispatch("storyteller/executeDayTarget", {
    targetIndex: 5,
    nominatorIndex: 0,
  });
  const victory = evaluateVictory({
    players,
    roles,
    specialCandidates: store.state.storyteller.specialWinCandidates,
  });
  assert.equal(victory?.team, "good");
  assert.ok(victory?.reason.includes("恐惧之灵"));
});

test("政客：存活与死亡时均有效，中毒时失效；痢蛭与异端分子相克生效", async () => {
  const { store, players } = game(
    "sailor",
    "savant",
    "politician",
    "heretic",
    "tealady",
    "devilsadvocate",
    "lleech",
  );

  // 政客存活清醒健康
  assert.equal(findActivePolitician(players, roles)?.index, 2);
  // 政客死亡仍有效
  players[2].isDead = true;
  assert.equal(findActivePolitician(players, roles)?.index, 2);
  // 政客中毒时失效
  players[2].reminders.push({
    role: "poisoner",
    name: "中毒",
    effect: "poisoned",
  });
  assert.equal(findActivePolitician(players, roles), null);

  // 痢蛭首夜寄生异端分子（3 号），宿主死亡带走痢蛭时异端分子仍中毒
  const lleechStep = step(store, "lleech");
  assert.ok(lleechStep);
  store.commit("storyteller/setReviewStep", lleechStep);
  await store.dispatch("storyteller/selectPlayer", 3);
  await store.dispatch("storyteller/completeNightStep", lleechStep);
  assert.equal(isPlayerPoisoned(players[3], roles), true);

  store.commit("storyteller/beginDay");
  await store.dispatch("storyteller/executeDayTarget", { targetIndex: 3 });
  assert.equal(players[6].isDead, true);
  assert.equal(isPlayerPoisoned(players[3], roles), true);
  const victory = evaluateVictory({
    players,
    roles,
    specialCandidates: store.state.storyteller.specialWinCandidates,
  });
  assert.equal(victory?.team, "good");
});

test("精神病患者白天公开杀人触发重斧劈杀动效（variant: axe）", async () => {
  const { store, players } = game(
    "sailor",
    "savant",
    "fisherman",
    "tealady",
    "general",
    "psychopath",
    "imp",
  );
  store.commit("storyteller/beginDay");
  store.commit("storyteller/setPsychopathPanelOpen", true);
  store.commit("storyteller/setPsychopathSelection", 1);
  const ok = await store.dispatch("storyteller/confirmPsychopathKill");
  assert.equal(ok, true);
  assert.equal(players[1].isDead, true);
  const targetKey = players[1].storytellerId || players[1].id || "1";
  const anim = store.state.storyteller.demonKillAnimations[targetKey];
  assert.ok(anim);
  assert.equal(anim.variant, "axe");
  assert.equal(anim.stage, "slash");
});
