import test from "node:test";
import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import editions from "@/editions.json";
import rawRoles from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storyteller from "../plugins/storyteller-assistant/store/module";
import { buildNightSteps, isKillingDemonStep } from "../plugins/storyteller-assistant/store/helpers/nightSteps";
import { getRoleBehavior } from "../plugins/storyteller-assistant/engine/roles";
import { evaluateVictory } from "../plugins/storyteller-assistant/engine/rules/victory";
import {
  SUPPORTED_EDITION_MAP,
  isRoleInSupportedEdition,
} from "../plugins/storyteller-assistant/editions";
import { DEFAULT_ROLE_COPY_MAP } from "../plugins/storyteller-assistant/copy/defaults";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { handleAfterRestartGame } from "../plugins/storyteller-assistant/store/helpers/restart";
import { canShowNobleInfo } from "../plugins/storyteller-assistant/engine/roles/noble";
import { pickTbIntroConfig } from "../plugins/storyteller-assistant/store/helpers/autoSetup";
import cues from "../plugins/storyteller-assistant/cue/cards.json";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");
Vue.use(Vuex);

const edition = (id) => editions.find((item) => item.id === id);
const roles = new Map(rawRoles.map((role) => [role.id, localizeRole(role)]));
const playersOf = (...ids) =>
  ids.map((id, index) => ({
    role: roles.get(id),
    id: String(index),
    isDead: false,
    reminders: [],
  }));
const use = (id, players, options) =>
  getRoleBehavior(id).onUse({ roles, players, ...options });

function dayStore(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: edition("ybkh"),
      grimoire: { isNight: false, isPublic: false },
    },
    modules: {
      players: { ...playersModule, state: playersModule.state() },
      session: { ...sessionModule, state: sessionModule.state() },
      storyteller: { ...storyteller, state: storyteller.state() },
    },
    mutations: {
      toggleGrimoire(state, value) {
        state.grimoire.isPublic = value;
      },
      toggleNight(state, value) {
        state.grimoire.isNight = value;
      },
    },
  });
  const players = store.state.players.players;
  roleIds.forEach((id, index) => {
    store.commit("players/add", String(index + 1));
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

function steps(players, night, overrides = {}) {
  return buildNightSteps(
    {
      ...storyteller.state(),
      phase: night === 1 ? "firstNight" : "otherNight",
      night,
      ...overrides,
    },
    { roles, edition: edition("ybkh"), players: { players, fabled: [] } },
  );
}

for (const [id, name, core, travelers] of [
  ["wflm", "瓦釜雷鸣", 25, 5],
  ["ybkh", "夜半狂欢", 23, 4],
]) {
  test(name + "的核心角色、旅行者及中文名称", () => {
    const script = edition(id);
    assert.equal(script.name, name);
    assert.equal(SUPPORTED_EDITION_MAP[id].name, name);
    assert.equal(script.roles.length, core + travelers);
    assert.equal(new Set(script.roles).size, core + travelers);
    const teams = script.roles.map((roleId) => {
      const role = roles.get(roleId);
      assert.ok(role, roleId);
      assert.ok(isRoleInSupportedEdition(role, id), roleId);
      assert.match(role.name, /\p{Script=Han}/u, roleId);
      return role.team;
    });
    assert.equal(teams.filter((team) => team === "traveler").length, travelers);
    assert.equal(
      teams.filter((team) =>
        ["townsfolk", "outsider", "minion", "demon"].includes(team),
      ).length,
      core,
    );
  });
}

test("夜半狂欢夜醒文案与亮牌", () => {
  assert.equal(new Set(cues.cards.map((c) => c.id)).size, cues.cards.length);
  for (const id of [
    "noble",
    "engineer",
    "huntsman",
    "farmer",
    "poppygrower",
    "damsel",
    "mezepheles",
    "alhadikhia",
  ]) {
    const item = DEFAULT_ROLE_COPY_MAP[id];
    if (item.hasFirstNight)
      assert.match(item.defaultFirstNightReminder, /\p{Script=Han}/u);
    if (item.hasOtherNight)
      assert.match(item.defaultOtherNightReminder, /\p{Script=Han}/u);
    assert.ok(
      cues.cards.some((c) => c.boundRoles.includes(id) && c.content),
      id,
    );
  }
});

test("切入夜半狂欢预装传奇，切回暗流涌动或瓦釜雷鸣清空", async () => {
  // 只隔离浏览器插件，运行主应用的真实切本动作和玩家模块。
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (
        /\/node_modules\/vuex?\//.test(context.parentURL) &&
        specifier.endsWith(".js")
      )
        return { ...next(specifier, context), format: "commonjs" };
      if (context.parentURL?.endsWith("/src/store/index.js")) {
        if (specifier === "../../plugins")
          return {
            shortCircuit: true,
            url: "data:text/javascript,export default []",
          };
        if (["./persistence", "./socket"].includes(specifier))
          return {
            shortCircuit: true,
            url: "data:text/javascript,export default () => {}",
          };
      }
      return next(specifier, context);
    },
  });
  try {
    const { default: store } = await import("@/store");
    for (const target of ["tb", "wflm"]) {
      await store.dispatch("switchEdition", edition("ybkh"));
      assert.deepEqual(store.state.players.fabled.map((r) => r.id).sort(), [
        "djinn",
        "sentinel",
        "spiritofivory",
      ]);
      await store.dispatch("switchEdition", edition(target));
      assert.equal(store.state.edition.id, target);
      assert.equal(store.state.players.fabled.length, 0);
    }
  } finally {
    hooks.deregister();
  }
});

test("哈迪寂亚按选择顺序结算死亡、复活和全活全死", () => {
  const players = playersOf("noble", "farmer", "golem", "alhadikhia");
  players[1].isDead = true;
  const resolve = (...alhadikhiaChoices) =>
    use("alhadikhia", players, {
      night: 2,
      selectedPlayerIndexes: [2, 0, 1],
      alhadikhiaChoices,
    });
  const mixed = resolve("live", "die", "live");
  assert.deepEqual(mixed.deaths, [0]);
  assert.deepEqual(mixed.revivals, [1]);
  const all = resolve("live", "live", "live");
  assert.deepEqual(all.deaths, [2, 0, 1]);
  assert.deepEqual(all.revivals, []);
});

test("无神论者阻止恶魔全灭的常规胜利", () => {
  const players = playersOf("noble", "farmer", "atheist", "alhadikhia");
  players[3].isDead = true;
  assert.equal(evaluateVictory({ players, roles }), null);
  players[2].role = roles.get("engineer");
  assert.equal(evaluateVictory({ players, roles }).team, "good");
});

for (const [id, winner] of [
  ["atheist", "善良"],
  ["alhadikhia", "邪恶"],
]) {
  test("处决说书人，胜方为 " + winner, async () => {
    const { store } = dayStore(id, "noble", "farmer", "engineer");
    await store.dispatch("storyteller/executeStoryteller");
    assert.equal(store.state.storyteller.winner, winner);
  });
}

test("罂粟种植者首夜仅留伪装，死亡后安排一次邪恶互认", () => {
  const players = playersOf(
    "poppygrower",
    "alhadikhia",
    "poisoner",
    "noble",
    "damsel",
    "engineer",
    "farmer",
  );
  const first = steps(players, 1);
  assert.ok(!first.some((s) => s.roleId === "minion-info"));
  const demonInfo = first.find((s) => s.roleId === "demon-info");
  assert.equal(demonInfo.isPoppyGrowerMasked, true);
  assert.equal(demonInfo.reminder, "仅向恶魔展示伪装。");
  assert.deepEqual(first.find((s) => s.roleId === "damsel").actorIndexes, [2]);
  const recognition = (s) => s.roleId === "poppygrower";
  assert.ok(!steps(players, 2).some(recognition));
  players[0].isDead = true;
  assert.equal(steps(players, 2).filter(recognition).length, 1);
  assert.ok(
    !steps(players, 3, { roleStates: { 0: { evilRecognized: true } } }).some(
      recognition,
    ),
  );
});

test("工程师优先更换存活恶魔，按人数一次更换全部爪牙", () => {
  const players = playersOf(
    "alhadikhia",
    "poisoner",
    "engineer",
    "vigormortis",
    "psychopath",
  );
  players[0].isDead = true;
  const change = (options) => use("engineer", players, options).roleChanges;
  assert.deepEqual(
    change({ engineerTargetTeam: "demon", characterId: "imp" }),
    [{ playerIndex: 3, role: roles.get("imp"), preserveAlignment: true }],
  );
  const minions = (...engineerCharacterIds) =>
    change({ engineerTargetTeam: "minion", engineerCharacterIds });
  assert.deepEqual(minions("pithag", "mezepheles"), [
    { playerIndex: 1, role: roles.get("pithag"), preserveAlignment: true },
    { playerIndex: 4, role: roles.get("mezepheles"), preserveAlignment: true },
  ]);
  assert.equal(minions("pithag"), undefined);
  assert.equal(minions("pithag", "mezepheles", "witch"), undefined);
});

test("巡山人仅在命中落难少女时替换为不在场镇民", () => {
  const players = playersOf("huntsman", "damsel", "farmer");
  const hunt = (index, characterId) =>
    use("huntsman", players, {
      selectedPlayerIndexes: [index],
      characterId,
    }).roleChanges;
  assert.deepEqual(hunt(1, "noble"), [
    { playerIndex: 1, role: roles.get("noble"), preserveAlignment: true },
  ]);
  assert.equal(hunt(2, "noble"), undefined);
  assert.equal(hunt(1, "farmer"), undefined);
  assert.equal(hunt(1, "golem"), undefined);
});

for (const hit of [true, false]) {
  test(hit ? "猜中落难少女邪恶胜" : "猜错落难少女消耗猜测机会", async () => {
    const { store, players } = dayStore(
      "poisoner",
      "damsel",
      "noble",
      "alhadikhia",
      "farmer",
    );
    store.commit("storyteller/setDamselSelection", hit ? 1 : 2);
    await store.dispatch("storyteller/confirmDamselGuess");
    assert.equal(store.state.storyteller.winner, hit ? "邪恶" : "");
    assert.ok(players[1].reminders.some((r) => r.name === "已被猜测"));
    if (!hit) {
      assert.equal(
        store.getters["storyteller/damselGuessWindowInfo"].handled,
        true,
      );
      store.commit("storyteller/setDamselSelection", 1);
      assert.equal(
        await store.dispatch("storyteller/confirmDamselGuess"),
        false,
      );
      assert.equal(store.state.storyteller.winner, "");
    }
  });
}

test("农夫仅在死亡当夜触发，继任者必须存活且善良", () => {
  const players = playersOf("farmer", "poisoner", "noble", "engineer");
  const farmer = (s) => s.roleId === "farmer";
  assert.ok(!steps(players, 2).some(farmer));
  players[0].isDead = true;
  assert.ok(steps(players, 2).some(farmer));
  assert.ok(!steps(players, 3, { nightDeadPlayerIndexes: [0] }).some(farmer));
  players[3].isDead = true;
  const select = (index) =>
    use("farmer", players, { selectedPlayerIndexes: [index] }).roleChanges;
  assert.deepEqual(select(2), [
    { playerIndex: 2, role: roles.get("farmer"), preserveAlignment: true },
  ]);
  assert.equal(select(1), undefined);
  assert.equal(select(3), undefined);
});

for (const nomineeIndex of [1, 2]) {
  test(
    "魔像提名" +
      (nomineeIndex === 1 ? "非恶魔立即杀死" : "恶魔不杀") +
      "且不可再提名",
    async () => {
      const { store, players } = dayStore(
        "golem",
        "farmer",
        "alhadikhia",
        "noble",
        "poisoner",
      );
      const nominate = (index) =>
        store.dispatch("storyteller/submitDayNomination", {
          nominatorIndex: 0,
          nomineeIndex: index,
        });
      assert.equal((await nominate(nomineeIndex)).blocked, false);
      assert.equal(players[nomineeIndex].isDead, nomineeIndex === 1);
      assert.ok(players[0].reminders.some((r) => r.name === "无法提名"));
      store.commit("storyteller/beginNight", []);
      store.commit("storyteller/beginDay", []);
      const repeat = await nominate(3);
      assert.equal(repeat.blocked, true);
      assert.match(repeat.reason, /魔像/);
      assert.equal(players[3].isDead, false);
    },
  );
}

test("灵言师首夜记录关键词，他夜转邪恶并失去能力，圣洁之魂限制额外转化", () => {
  const players = playersOf("mezepheles", "alhadikhia", "farmer", "noble");
  const invoke = (options) =>
    use("mezepheles", players, {
      step: { playerIndex: 0 },
      initialEvilCount: 2,
      fabled: [{ id: "spiritofivory" }],
      ...options,
    });
  const first = invoke({ night: 1, secretWord: "月光" });
  assert.deepEqual(first.roleStateUpdates, [
    { playerKey: "0", patch: { secretWord: "月光" } },
  ]);
  const second = invoke({ night: 2, selectedPlayerIndexes: [2] });
  assert.deepEqual(second.alignmentChanges, [
    { playerIndex: 2, alignment: "evil" },
  ]);
  assert.ok(
    second.reminders.some(
      (r) => r.playerIndex === 0 && r.reminder.name === "失去能力",
    ),
  );
  assert.equal(second.roleStateUpdates[0].patch.used, true);
  players[2].alignment = "evil";
  const blocked = invoke({ night: 2, selectedPlayerIndexes: [3] });
  assert.equal(blocked.alignmentChanges, undefined);
  assert.match(blocked.eventText, /圣洁之魂/);
});

test("精神病患者可在提名前公开杀人，有提名后无法使用", async () => {
  const ids = ["psychopath", "farmer", "noble", "alhadikhia", "engineer"];
  for (const nominated of [false, true]) {
    const { store, players } = dayStore(...ids);
    if (nominated) {
      await store.dispatch("storyteller/submitDayNomination", {
        nominatorIndex: 2,
        nomineeIndex: 4,
      });
      assert.equal(store.state.storyteller.dayNominations.length, 1);
    }
    assert.equal(
      store.getters["storyteller/psychopathKillWindowInfo"].active,
      !nominated,
    );
    store.commit("storyteller/setPsychopathSelection", 1);
    await store.dispatch("storyteller/confirmPsychopathKill");
    assert.equal(players[1].isDead, !nominated);
  }
});

for (const psychopathRoshambo of ["win", "tie", "lose"]) {
  test("精神病患者处决猜拳 " + psychopathRoshambo, async () => {
    const { store, players } = dayStore(
      "psychopath",
      "farmer",
      "noble",
      "alhadikhia",
      "engineer",
    );
    await store.dispatch("storyteller/executeDayTarget", {
      targetIndex: 0,
      psychopathRoshambo,
    });
    assert.equal(store.state.storyteller.dayExecutions.length, 1);
    assert.equal(players[0].isDead, psychopathRoshambo === "lose");
  });
}

test("灯神相克使说书人指定麻脸巫婆创造的落难少女", () => {
  const result = use("pithag", playersOf("pithag", "farmer", "noble"), {
    selectedPlayerIndexes: [1],
    characterId: "damsel",
    damselTargetIndex: 2,
    fabled: [{ id: "djinn" }],
  });
  assert.deepEqual(result.roleChanges, [
    { playerIndex: 2, role: roles.get("damsel"), preserveAlignment: true },
  ]);
});

test("麻脸巫婆将镇民熬成酒鬼时保留原镇民角色为认知覆盖", () => {
  const farmer = roles.get("farmer");
  const drunk = roles.get("drunk");
  const result = use("pithag", playersOf("pithag", "farmer", "noble"), {
    selectedPlayerIndexes: [1],
    characterId: "drunk",
  });
  assert.deepEqual(result.roleChanges, [
    { playerIndex: 1, role: drunk, preserveAlignment: true },
  ]);
  assert.deepEqual(result.abilityProjections, [
    { playerIndex: 1, role: farmer },
  ]);
  assert.match(result.eventText, /认知覆盖为农夫/);

  const nonTownsfolkResult = use(
    "pithag",
    playersOf("pithag", "damsel", "noble"),
    {
      selectedPlayerIndexes: [1],
      characterId: "drunk",
    },
  );
  assert.deepEqual(nonTownsfolkResult.roleChanges, [
    { playerIndex: 1, role: drunk, preserveAlignment: true },
  ]);
  assert.equal(nonTownsfolkResult.abilityProjections, undefined);
});

test("贵族首夜按选择顺序记录三人信息", () => {
  const players = playersOf("noble", "poisoner", "farmer", "engineer");
  assert.ok(steps(players, 1).some((s) => s.roleId === "noble"));
  assert.equal(getRoleBehavior("noble").action.players, 3);
  const result = use("noble", players, {
    night: 1,
    selectedPlayerIndexes: [3, 1, 2],
  });
  assert.equal(result.eventText, "贵族得知4号、2号、3号中恰有一名邪恶玩家");
});

function roleFlow(...ids) {
  const { store, players } = dayStore(...ids);
  store.commit("storyteller/restart");
  const get = (key) => store.getters["storyteller/" + key];
  const commit = (key, payload) => store.commit("storyteller/" + key, payload);
  const dispatch = (key, payload) =>
    store.dispatch("storyteller/" + key, payload);
  const current = () => get("currentStep");
  const complete = () => dispatch("completeNightStep", current());
  const start = (night = 1) => {
    dispatch("startGame");
    if (night === 2) {
      commit("beginDay", []);
      commit("beginNight", []);
    }
    while (
      current() &&
      current().roleId !== (ids[0] === "drunk" ? "noble" : ids[0])
    ) {
      dispatch("skipNightStep", current());
    }
    assert.ok(current());
    return current().id;
  };
  const card = () =>
    buildStepPresetCards({
      step: current(),
      players,
      roles,
      selection: get("currentSelection"),
      libraryCards: cues.cards,
    })[0];
  return {
    store,
    get players() {
      return store.state.players.players;
    },
    get,
    commit,
    dispatch,
    current,
    complete,
    start,
    card,
  };
}

for (const actor of ["noble", "drunk"]) {
  test(actor + " 贵族必配、预填、微调及重开", () => {
    const f = roleFlow(actor, "farmer", "engineer", "imp", "spy");
    if (actor === "drunk")
      f.dispatch("configureDrunkPlayer", {
        playerIndex: 0,
        disguiseRoleId: "noble",
      });
    assert.equal(f.get("isTbIntroConfigured"), false);
    f.dispatch("beginTbIntroConfiguration", { playerIndex: 0 });
    for (const i of [0, 1, 2, 3]) f.dispatch("selectPlayer", i);
    f.dispatch("confirmTbIntroConfiguration");
    assert.equal(f.get("isTbIntroConfigured"), true);
    const seen = () =>
      f.players.flatMap((p, i) =>
        p.reminders
          .filter((r) => r.role === "noble" && r.name === "得知")
          .map(() => i),
      );
    assert.deepEqual(seen(), [1, 2, 3]);
    f.start();
    assert.deepEqual(f.get("currentSelection").playerIndexes, [1, 2, 3]);
    assert.equal(f.card().sourceCardId, "noble_info");
    assert.match(f.card().content, /2.*3.*4/);
    f.dispatch("selectPlayer", 3);
    f.dispatch("selectPlayer", 4);
    f.complete();
    assert.deepEqual(seen(), [1, 2, 4]);
    handleAfterRestartGame(f.store);
    assert.deepEqual(seen(), []);
  });
}
test("贵族一键配置并清空", async () => {
  const f = roleFlow("noble", "farmer", "engineer", "imp", "spy");
  await f.dispatch("autoConfigureSetup", { random: () => 0.4 });
  const indexes = f.get("tbIntroSetupItems")[0].config.playerIndexes;
  assert.equal(indexes.filter((i) => i >= 3).length, 1);
  assert.equal(
    f.players.flatMap((p) => p.reminders).filter((r) => r.role === "noble")
      .length,
    3,
  );
  f.dispatch("beginTbIntroConfiguration", { playerIndex: 0 });
  f.dispatch("clearTbIntroConfiguration");
  assert.ok(
    !f.players.some((p) => p.reminders.some((r) => r.role === "noble")),
  );
});
test("工程师逐人通知，撤销和重开", () => {
  const f = roleFlow("engineer", "spy", "witch", "imp", "farmer");
  const stepId = f.start();
  f.commit("setSelectionEngineerTargetTeam", { stepId, team: "minion" });
  f.commit("setSelectionEngineerCharacterIds", {
    stepId,
    characterIds: ["pithag", "pithag"],
  });
  assert.equal(f.get("isActionComplete"), false);
  f.commit("setSelectionEngineerCharacterIds", {
    stepId,
    characterIds: ["pithag", "mezepheles"],
  });
  f.complete();
  for (const i of [1, 2]) {
    assert.equal(f.current().isRoleChangeNotify, true);
    assert.deepEqual(f.current().playerIndexes, [i]);
    assert.equal(f.card().roles[0].id, f.players[i].role.id);
    assert.ok(f.card().content.includes(f.players[i].role.name));
    f.complete();
  }
  f.dispatch("undoLastAction");
  assert.equal(f.current().sourcePlayerIndex, 2);
  assert.ok(f.get("nightSteps").some((s) => s.isRoleChangeNotify));
  handleAfterRestartGame(f.store);
  assert.deepEqual(f.store.state.storyteller.roleStates, {});
});
for (const actor of ["engineer", "huntsman"]) {
  for (const effect of ["drunk", "poisoned", ""]) {
    for (const night of [1, 2])
      test(actor + " " + effect + " 第" + night + "夜", () => {
        const f = roleFlow(actor, "damsel", "farmer", "imp", "spy");
        const stepId = f.start(night);
        if (effect)
          f.store.commit("players/setManagedReminder", {
            playerIndex: 0,
            reminder: { role: "poisoner", name: effect, effect },
          });
        const hunt = actor === "huntsman";
        if (hunt) {
          assert.equal(f.get("canSelectPlayer")(1), false);
          f.commit("confirmSelectionAbility", stepId);
          assert.equal(f.get("isActionComplete"), false);
          f.dispatch("selectPlayer", 1);
          assert.equal(f.get("isActionComplete"), Boolean(effect));
        } else
          f.commit("setSelectionEngineerTargetTeam", { stepId, team: "demon" });
        const characterId = hunt ? "noble" : "vortox";
        if (!effect || !hunt)
          f.commit("setSelectionCharacter", { stepId, characterId });
        assert.equal(f.get("isActionComplete"), true);
        f.complete();
        assert.ok(f.players[0].reminders.some((r) => r.name === "失去能力"));
        const index = hunt ? 1 : 3;
        assert.equal(
          f.players[index].role.id,
          effect ? (hunt ? "damsel" : "imp") : characterId,
        );
        assert.equal(Boolean(f.current()?.isRoleChangeNotify), !effect);
        if (!effect) {
          assert.equal(f.card().roles[0].id, characterId);
          assert.equal(isKillingDemonStep(f.current(), roles), false);
        }
        f.dispatch("undoLastAction");
        assert.equal(f.players[index].role.id, hunt ? "damsel" : "imp");
        assert.ok(!f.get("nightSteps").some((s) => s.isRoleChangeNotify));
      });
  }
}

test("贵族注册干扰与自动配置兜底", () => {
  assert.ok(canShowNobleInfo(playersOf("spy", "imp", "farmer"), roles));
  assert.ok(
    canShowNobleInfo(playersOf("recluse", "engineer", "farmer"), roles),
  );
  assert.ok(!canShowNobleInfo(playersOf("witch", "imp", "farmer"), roles));
  for (const isDrunkDisguise of [true, false]) {
    const picked = pickTbIntroConfig({
      roleId: "noble",
      actorIndex: 0,
      roles,
      isDrunkDisguise,
      players: playersOf("noble", "engineer", "farmer", "chef"),
    });
    assert.deepEqual(picked.playerIndexes.sort(), [1, 2, 3]);
  }
});

test("事务官一键配置不给到疯子", () => {
  const players = playersOf("steward", "lunatic", "farmer");
  for (const isDrunkDisguise of [false, true]) {
    const picked = pickTbIntroConfig({
      roleId: "steward",
      actorIndex: 0,
      roles,
      isDrunkDisguise,
      players,
      random: () => 0,
    });
    assert.deepEqual(picked.playerIndexes, [2]);
  }
  const onlyLunatic = playersOf("steward", "lunatic");
  assert.equal(
    pickTbIntroConfig({
      roleId: "steward",
      actorIndex: 0,
      roles,
      isDrunkDisguise: false,
      players: onlyLunatic,
    }),
    null,
  );
});

test("事务官提前配置后首夜确认只保留一个提醒标记", async () => {
  const f = roleFlow("steward", "farmer", "engineer", "imp", "spy");
  await f.dispatch("autoConfigureSetup");
  const countStewardReminders = () =>
    f.players.reduce(
      (sum, p) =>
        sum + (p.reminders || []).filter((r) => r.role === "steward").length,
      0,
    );
  assert.equal(countStewardReminders(), 1);
  f.start(1);
  assert.equal(f.current().roleId, "steward");
  f.complete();
  assert.equal(countStewardReminders(), 1);
});

test("酒鬼贵族自动配置、更换认知清理", async () => {
  const f = roleFlow("drunk", "farmer", "engineer", "imp", "spy");
  f.dispatch("configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "noble",
  });
  await f.dispatch("autoConfigureSetup");
  assert.equal(f.get("tbIntroSetupItems")[0].config.playerIndexes.length, 3);
  f.dispatch("configureDrunkPlayer", {
    playerIndex: 0,
    disguiseRoleId: "farmer",
  });
  assert.ok(
    !f.players.some((p) => p.reminders.some((r) => r.role === "noble")),
  );
});

test("工程师不发动及巡山人未命中", () => {
  const f = roleFlow("engineer", "farmer", "huntsman", "imp", "damsel");
  const stepId = f.start();
  f.commit("setSelectionEngineerTargetTeam", { stepId, team: "minion" });
  assert.equal(f.get("isActionComplete"), false);
  f.commit("setSelectionEngineerTargetTeam", { stepId, team: "" });
  f.complete();
  assert.ok(!f.players[0].reminders.some((r) => r.name === "失去能力"));
  const h = roleFlow("huntsman", "farmer", "engineer", "imp", "damsel");
  h.commit("confirmSelectionAbility", h.start());
  h.dispatch("selectPlayer", 1);
  h.complete();
  assert.ok(h.players[0].reminders.some((r) => r.name === "失去能力"));
  assert.ok(!h.get("nightSteps").some((s) => s.isRoleChangeNotify));
});
