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
const roles = loadRoles(edition("ccml"));

function game(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: edition("ccml"),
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

import { adjustCompositionForRoles } from "@/roleComposition";
import { isPlayerPoisoned } from "../plugins/storyteller-assistant/engine/rules/players";
import fabled from "@/fabled.json";
const get = (s, k) => s.getters["storyteller/" + k];
const step = (s, id) =>
  get(s, "nightSteps").find((x) => x.roleId === id && !x.isRoleChangeNotify);
const scene = (id, demon = "imp") =>
  game(id, demon, "poisoner", "noble", "savant", "empath", "oracle");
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
  s.commit("storyteller/setSelectionCharacterSlots", {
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
test("初出茅庐元数据与角色", () => {
  const ed = edition("ccml");
  assert.deepEqual(
    [
      SUPPORTED_EDITION_MAP.ccml.name,
      ed.author,
      ed.playerRange,
      ed.level,
      ed.isOfficial,
    ],
    ["初出茅庐", "刘中奇", "支持7 - 15", "进阶", false],
  );
  assert.equal(roles.size, 25);
  assert.deepEqual(
    ed.roles,
    "yinyangshi grandmother noble empath flowergirl gambler daoshi savant tealady fool fisherman nightwatchman oracle moonchild klutz acrobat drunk yangguren devilsadvocate godfather poisoner lleech nodashii taowu imp".split(
      " ",
    ),
  );
  assert.deepEqual(ed.fabled, ["bootlegger", "huangchengsi", "antiquer"]);
  assert.ok(ed.fabled.every((id) => fabled.some((x) => x.id === id)));
  for (const phase of ["firstNight", "otherNight"]) {
    const orders = [...roles.values()].map((x) => x[phase]).filter(Boolean);
    assert.equal(new Set(orders).size, orders.length);
  }
});
for (const effect of ["", "drunk", "poisoned", "vortox"])
  test("阴阳师 " + effect, async () => {
    const { store, players } = scene("yinyangshi");
    if (effect === "vortox")
      players[1].role = localizeRole(rawRoles.find((r) => r.id === "vortox"));
    else if (effect) players[0].reminders.push({ effect });
    const x = step(store, "yinyangshi");
    store.commit("storyteller/setReviewStep", x);
    const slots = {
      good1: "empath",
      good2: "oracle",
      evil1: "poisoner",
      evil2: "godfather",
    };
    const check = (changes) => {
      store.commit("storyteller/setSelectionCharacterSlots", {
        stepId: x.id,
        characterSlots: { ...slots, ...changes },
      });
      return get(store, "isActionComplete");
    };
    assert.equal(check({}), !!effect);
    assert.equal(check({ good2: "empath" }), false);
    assert.equal(check({ good2: "lleech" }), false);
    const cards = await act(store, "yinyangshi", [], {
      ...slots,
      good2: "fool",
    });
    assert.equal(cards[0].roles.length, 4);
  });
for (const effect of ["", "poisoned", "drunk"])
  test("守夜人跳过与限次 " + effect, async () => {
    const { store, players } = scene("nightwatchman");
    await store.dispatch(
      "storyteller/skipNightStep",
      step(store, "nightwatchman"),
    );
    night(store);
    if (effect) players[0].reminders.push({ effect });
    const progressBefore = { ...get(store, "progress") };
    const screen1Cards = await act(store, "nightwatchman", [3]);
    assert.equal(screen1Cards.length, 0);
    if (!effect) {
      assert.equal(get(store, "currentSelection").followUpNotify?.kind, "nightwatchman");
      assert.deepEqual(get(store, "progress"), progressBefore);
      assert.deepEqual(get(store, "highlightedPlayerIndexes"), [3]);
      assert.deepEqual(get(store, "referenceHighlight").playerIndexes, [0]);
      const screen2Cards = buildStepPresetCards({
        step: get(store, "currentStep"),
        players: store.state.players.players,
        roles,
        selection: get(store, "currentSelection"),
      });
      assert.equal(screen2Cards.length, 1);
      assert.match(screen2Cards[0].content, /1号是守夜人/);
      await store.dispatch("storyteller/completeNightStep", get(store, "currentStep"));
    } else {
      assert.equal(get(store, "currentSelection").followUpNotify, null);
    }
    assert.ok(players[0].reminders.some((r) => r.name === "失去能力"));
    night(store);
    assert.ok(!step(store, "nightwatchman"));
  });
test("道士不回滚赌徒自死，保护当晚，次夜失效", async () => {
  const { store, players } = game(
    "daoshi",
    "imp",
    "gambler",
    "poisoner",
    "savant",
    "empath",
    "oracle",
  );
  night(store);
  const x = step(store, "gambler");
  store.commit("storyteller/setReviewStep", x);
  await store.dispatch("storyteller/selectPlayer", 4);
  store.commit("storyteller/setSelectionCharacter", {
    stepId: x.id,
    characterId: "oracle",
  });
  await store.dispatch("storyteller/completeNightStep", x);
  assert.ok(players[2].isDead);
  await act(store, "daoshi", [1]);
  assert.ok(players[0].isDead);
  await act(store, "imp", [4]);
  assert.ok(!players[4].isDead);
  night(store);
  await act(store, "imp", [4]);
  assert.ok(players[4].isDead);
});
for (const protect of ["", "tealady", "daoshi"])
  test("杂技演员跳过邪恶与死亡邻座 " + protect, async () => {
    const { store, players } = game(
      "acrobat",
      "imp",
      "poisoner",
      "savant",
      "oracle",
      "daoshi",
      "empath",
    );
    players[3].isDead = true;
    players[4].reminders.push({ effect: "drunk" });
    if (protect === "tealady")
      players[0].reminders.push({ effect: "tealadyProtected" });
    night(store);
    if (protect === "daoshi") await act(store, "daoshi", [1]);
    await act(store, "acrobat");
    assert.equal(!!players[0].isDead, !protect);
  });
test("养蛊人提名撤销及死后结算", async () => {
  const { store } = scene("yangguren");
  day(store);
  const nominate = () =>
    store.dispatch("storyteller/submitDayNomination", {
      nominatorIndex: 3,
      nomineeIndex: 0,
    });
  const marked = () =>
    store.state.players.players[3].reminders.some((r) => r.name === "提名");
  await nominate();
  assert.ok(marked());
  await store.dispatch("storyteller/undoLastAction");
  assert.ok(!marked());
  await nominate();
  await execute(store, 0);
  assert.ok(store.state.players.players[0].isDead);
  night(store);
  await act(store, "yangguren");
  assert.ok(store.state.players.players[3].isDead);
  assert.ok(!marked());
});
for (const mode of ["day", "night", "instant", "poisoned"])
  test("痢蛭宿主与胜负 " + mode, async () => {
    const { store, players } = scene("fisherman", "lleech");
    await act(store, "lleech", [3]);
    assert.ok(isPlayerPoisoned(players[3], roles) && !players[3].isDead);
    day(store);
    if (mode === "poisoned") players[1].reminders.push({ effect: "poisoned" });
    await execute(store, 1);
    if (mode !== "poisoned") {
      assert.ok(!players[1].isDead);
      if (mode === "day") await execute(store, 3);
      else {
        night(store);
        await act(store, "lleech", [1]);
        assert.ok(!players[1].isDead);
        night(store);
        if (mode === "instant") {
          Object.assign(store.state.storyteller, {
            arbitraryDeathsTonight: true,
            arbitraryDeathSelection: [3],
          });
          await store.dispatch("storyteller/confirmArbitraryDeathPanel");
        } else await act(store, "lleech", [3]);
      }
      assert.ok(players[3].isDead);
    }
    assert.ok(players[1].isDead);
    assert.equal(store.state.storyteller.winner, "善良");
    assert.ok(!isPlayerPoisoned(players[3], roles));
  });
for (const mode of ["outsider", "protected", "townsfolk"])
  test("梼杌配比与额外行动 " + mode, async () => {
    assert.equal(
      adjustCompositionForRoles(
        { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
        { taowu: 1 },
      ).outsider,
      1,
    );
    const { store, players } = game(
      "acrobat",
      "taowu",
      "poisoner",
      "klutz",
      "savant",
      "empath",
      "oracle",
    );
    if (mode === "protected")
      players[0].reminders.push({ effect: "tealadyProtected" });
    night(store);
    await act(store, "taowu", [mode === "townsfolk" ? 4 : 0]);
    const extra = () =>
      get(store, "remainingNightSteps").filter((s) => s.roleId === "taowu");
    assert.equal(extra().length, mode === "outsider" ? 1 : 0);
    if (mode === "outsider") {
      await act(store, "taowu", [3]);
      assert.ok(players[3].isDead);
      assert.equal(extra().length, 0);
    }
  });

test("道士保护拦截教父、养蛊人和月之子，不消耗弄臣免死", async () => {
  const { store, players } = game(
    "daoshi",
    "imp",
    "godfather",
    "yangguren",
    "moonchild",
    "fool",
    "savant",
    "oracle",
  );
  day(store);
  await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 5,
    nomineeIndex: 3,
  });
  await execute(store, 4);
  store.commit("storyteller/patchRoleState", {
    playerKey: players[4].storytellerId,
    patch: {
      moonchildChosen: true,
      moonchildTargetKey: players[6].storytellerId,
    },
  });
  night(store);
  await act(store, "daoshi", [1]);
  await act(store, "godfather", [7]);
  await act(store, "yangguren");
  await act(store, "moonchild");
  for (const i of [5, 6, 7]) assert.ok(!players[i].isDead);
  assert.ok(
    !players[5].reminders.some((r) => ["提名", "失去能力"].includes(r.name)),
  );
});
test("中毒道士与养蛊人不触发", async () => {
  const { store, players } = game(
    "daoshi",
    "imp",
    "yangguren",
    "savant",
    "moonchild",
    "fool",
    "empath",
  );
  day(store);
  players[2].reminders.push({ effect: "poisoned" });
  await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 3,
    nomineeIndex: 2,
  });
  night(store);
  assert.ok(!step(store, "yangguren"));
  players[0].reminders.push({ effect: "poisoned" });
  await act(store, "daoshi", [1]);
  await act(store, "imp", [3]);
  assert.ok(!players[0].isDead && players[3].isDead);
});
test("梼杌首次击杀弄臣不再动，次夜击杀外来者后可以再动", async () => {
  const { store, players } = scene("fool", "taowu");
  players[4].role = roles.get("klutz");
  night(store);
  await act(store, "taowu", [0]);
  assert.ok(
    !players[0].isDead &&
      players[0].reminders.some((r) => r.name === "失去能力"),
  );
  assert.ok(!step(store, "taowu").extraAttack);
  night(store);
  await act(store, "taowu", [4]);
  assert.ok(step(store, "taowu").extraAttack);
  night(store);
  assert.ok(!step(store, "taowu").extraAttack);
});
