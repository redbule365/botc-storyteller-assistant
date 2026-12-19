import test from "node:test";
import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import editions from "@/editions.json";
import rawRoles from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storyteller from "../plugins/storyteller-assistant/store/module";
import { buildNightSteps } from "../plugins/storyteller-assistant/store/helpers/nightSteps";
import { getRoleBehavior } from "../plugins/storyteller-assistant/engine/roles";
import { evaluateVictory } from "../plugins/storyteller-assistant/engine/rules/victory";
import {
  SUPPORTED_EDITION_MAP,
  isRoleInSupportedEdition,
} from "../plugins/storyteller-assistant/editions";
import { DEFAULT_ROLE_COPY_MAP } from "../plugins/storyteller-assistant/copy/defaults";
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
  assert.equal(
    first.find((s) => s.roleId === "demon-info").isPoppyGrowerMasked,
    true,
  );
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
