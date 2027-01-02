import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import editionJSON from "@/editions.json";
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import { normalizeCopyOverrides } from "../plugins/storyteller-assistant/copy/storage";
import { getRedHerringPlayerIndex } from "../plugins/storyteller-assistant/engine/grimoire";
import { findGrandchildIndex } from "../plugins/storyteller-assistant/engine/roles/bmrTownsfolk";

Vue.use(Vuex);

const editionJSONbyId = new Map(editionJSON.map((ed) => [ed.id, ed]));

const getRolesByEdition = (edition = editionJSON[0]) =>
  new Map(
    rolesJSON
      .filter((r) => r.edition === edition.id || edition.roles.includes(r.id))
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );

const createTestStore = (editionId = "swds", playerCount = 7) => {
  const edition = editionJSONbyId.get(editionId);
  const roles = getRolesByEdition(edition);
  const store = new Vuex.Store({
    modules: {
      players: {
        ...playersModule,
        state: playersModule.state(),
      },
      session: {
        ...sessionModule,
        state: sessionModule.state(),
      },
      storyteller: {
        ...storytellerModule,
        state: storytellerModule.state(),
      },
    },
    state: {
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      edition,
      roles,
    },
    mutations: {
      toggleNight(state, val) {
        state.grimoire.isNight =
          typeof val === "boolean" ? val : !state.grimoire.isNight;
      },
    },
  });

  for (let i = 0; i < playerCount; i += 1) {
    store.commit("players/add", `玩家${i + 1}`);
  }
  return store;
};

const makeSeededRandom = (seed = 42) => {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
};

import { seatMarionetteNextToDemon } from "@/marionette";
import { isSupportedEdition } from "../plugins/storyteller-assistant/editions";
import getters from "../plugins/storyteller-assistant/store/getters";
import { getAvailableBluffRoles, canChooseMarionetteRole } from "@/bluffs";
import {
  getPlayerRealRoleId,
  getPlayerRealTeam,
  getPlayerAlignment,
  isPlayerTheMarionette,
  isPlayerAbilityActive,
  getInformationPolicy,
  canRegisterAsEvil,
} from "../plugins/storyteller-assistant/engine/rules";
import { getNoDashiiPoisonTargets } from "../plugins/storyteller-assistant/engine/roles/nodashii";
import {
  computeTbInfoHelper,
  calculateEmpathInfo,
} from "../plugins/storyteller-assistant/engine/roles/tbInfo";
import { evaluateSlayerShot } from "../plugins/storyteller-assistant/engine/roles/tbDay";
import { getInPlayOutsiders } from "../plugins/storyteller-assistant/engine/roles/bmrOutsidersMinions";
import { findScarletWomanTakeoverTarget } from "../plugins/storyteller-assistant/engine/roles/scarletwoman";
import { evaluateVotingInfo } from "../plugins/storyteller-assistant/engine/roles/votingInfo";
import { evaluateLunaticNight } from "../plugins/storyteller-assistant/engine/roles/lunatic";
import { buildNightSteps } from "../plugins/storyteller-assistant/store/helpers/nightSteps";
import {
  pickBluffRoles,
  pickMarionetteDisguiseRole,
  pickTbIntroConfig,
  rollRandomRoleAssignments,
} from "../plugins/storyteller-assistant/store/helpers/autoSetup";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import library from "../plugins/storyteller-assistant/cue/cards.json";

const edition = editionJSONbyId.get("swds");
const roles = getRolesByEdition(edition);
const seat = (id, mask) => ({
  role: roles.get(id),
  gainedRole: roles.get(mask),
  reminders: [],
});
const marked = (id) => ({
  ...seat(id),
  reminders: [{ role: "marionette", name: "是提线木偶" }],
});
const table = (mask, minion = "assassin") => {
  const store = createTestStore();
  const players = store.state.players.players;
  [
    "pukka",
    "marionette",
    "artist",
    "oracle",
    "slayer",
    "flowergirl",
    minion,
  ].forEach((id, i) => {
    players[i].role = roles.get(id);
  });
  if (mask) players[1].gainedRole = roles.get(mask);
  return { store, players };
};
const steps = (store, night = 1) => {
  Object.assign(store.state.storyteller, {
    phase: night === 1 ? "firstNight" : "otherNight",
    night,
  });
  return buildNightSteps(store.state.storyteller, store.state);
};
const cards = (step, players, selection) =>
  buildStepPresetCards({
    step,
    players,
    roles,
    selection,
    libraryCards: library.cards,
  });

test("死无定数注册与 23 个本地化角色", () => {
  assert.ok(isSupportedEdition("swds"));
  assert.equal(edition.name, "死无定数");
  assert.equal(roles.size, 23);
  for (const r of roles.values()) {
    assert.match(r.name, /[一-龥]/);
    assert.match(r.ability, /[一-龥]/);
  }
});

test("两种身份、全局标记、手动阵营和假能力", () => {
  for (const actor of [
    seat("marionette", "recluse"),
    marked("recluse"),
    ...[{ effect: "isMarionette" }, { name: "Is the Marionette" }].map((r) => ({
      ...seat("empath"),
      reminders: [{ role: "marionette", ...r }],
    })),
  ]) {
    actor.alignment = "good";
    assert.ok(isPlayerTheMarionette(actor, roles));
    assert.equal(getPlayerRealTeam(actor, roles), "minion");
    assert.equal(getPlayerRealRoleId(actor, roles), "marionette");
    assert.equal(getPlayerAlignment(actor), "evil");
    assert.equal(isPlayerAbilityActive(actor, roles), false);
    assert.equal(canRegisterAsEvil(actor, roles), false);
    assert.equal(
      getInformationPolicy({ actor, players: [actor], roles }),
      "arbitrary",
    );
    actor.reminders.push({ role: "good" });
    assert.equal(getPlayerAlignment(actor), "good");
  }
  const custom = new Map([["marionette", { remindersGlobal: ["标记"] }]]);
  assert.ok(
    isPlayerTheMarionette(
      { ...seat("monk"), reminders: [{ role: "marionette", name: "标记" }] },
      custom,
    ),
  );
});

test("钟表匠、共情者、女裁缝、神谕者、送葬者、占卜师按真实身份给出参考", () => {
  const players = [
    marked("recluse"),
    seat("empath"),
    seat("monk"),
    seat("pukka"),
  ];
  const info = (roleId, playerIndexes = []) =>
    computeTbInfoHelper({
      step: { roleId },
      players,
      roles,
      selection: { playerIndexes },
    });
  assert.equal(info("clockmaker").referenceNumber, 1);
  assert.equal(calculateEmpathInfo(players, 1, roles).baseCount, 1);
  assert.equal(info("seamstress", [0, 3]).baseAnswer, true);
  assert.equal(info("fortuneteller", [0, 2]).baseAnswer, false);
  players[0].isDead = true;
  players[0].reminders.push({
    role: "undertaker",
    name: roles.get("undertaker").reminders[0],
  });
  assert.equal(info("oracle").referenceNumber, 1);
  assert.equal(info("undertaker").executedRole.id, "marionette");
  for (const roleId of ["clockmaker", "oracle"])
    assert.match(cards({ roleId }, players)[0].content, />1</);
});

test("图书管理员、教父和诺-达鲺跳过错误的表面身份", () => {
  const players = [
    seat("nodashii"),
    marked("empath"),
    seat("monk"),
    seat("librarian"),
    { ...seat("oracle"), reminders: [{ role: "drunk", effect: "drunk" }] },
  ];
  assert.deepEqual(getNoDashiiPoisonTargets(players, 0, roles), [3, 2]);
  players[1] = marked("mutant");
  players.pop();
  assert.deepEqual(getInPlayOutsiders(players, roles), []);
  assert.ok(
    pickTbIntroConfig({ roleId: "librarian", actorIndex: 3, players, roles })
      .zeroOutsiders,
  );
  players.push(seat("lunatic"));
  assert.deepEqual(
    getInPlayOutsiders(players, roles).map((r) => r.roleId),
    ["lunatic"],
  );
});

test("首夜恶魔信息按可指认的爪牙名单分别读取后台指引", () => {
  const { store, players } = table("empath");
  store.state.storyteller.copyOverrides = normalizeCopyOverrides({
    system: { "demon-info": { reminder: "自定义互认" } },
    ui: { nightDemonInfoPoppyBlockedReminder: "自定义仅伪装" },
  });
  const reminder = () =>
    steps(store).find((s) => s.roleId === "demon-info").reminder;
  assert.equal(reminder(), "自定义互认");
  players[6].role = roles.get("monk");
  assert.equal(reminder(), "自定义仅伪装");
});

test("互认名单、独立告知、假夜醒、提示卡隔离", () => {
  for (const global of [true, false]) {
    const { store, players } = table("empath");
    if (global) Object.assign(players[1], marked("empath"));
    const list = steps(store);
    const reveal = list.find((s) => s.roleId === "marionette");
    const fake = list.find((s) => s.roleId === "empath");
    assert.equal(reveal.order, 12);
    assert.deepEqual(reveal.playerIndexes, [0]);
    assert.notEqual(fake.id, reveal.id);
    assert.deepEqual(fake.playerIndexes, [1]);
    assert.equal(fake.order, roles.get("empath").firstNight);
    assert.equal(fake.abilityActive, false);
    assert.equal(fake.informationPolicy, "arbitrary");
    assert.deepEqual(
      list.find((s) => s.roleId === "minion-info").playerIndexes,
      [6],
    );
    const highlight = (activeActionStep) =>
      getters.referenceHighlight(
        store.state.storyteller,
        { activeActionStep },
        store.state,
      );
    assert.deepEqual(highlight(reveal).playerIndexes, [1]);
    const demonInfo = list.find((s) => s.roleId === "demon-info");
    assert.deepEqual(highlight(demonInfo), {
      team: "minion",
      spotlightOnly: true,
      playerIndexes: [6],
    });
    const [card] = cards(reveal, players);
    assert.match(card.content, /❷|2号|玩家2/);
    assert.equal(card.roles[0].id, "marionette");
    assert.ok(
      !cards(fake, players).some((c) => c.content.includes("提线木偶")),
    );
    assert.match(demonInfo.reminder, /爪牙.*伪装/);
    const demon = cards(demonInfo, players);
    assert.match(demon[0].content, /❼|7号|玩家7/);
    assert.doesNotMatch(demon[0].content, /❷|2号|玩家2/);
    players[6].role = roles.get("monk");
    assert.ok(!steps(store).some((s) => s.roleId === "minion-info"));
    assert.equal(
      steps(store).find((s) => s.roleId === "demon-info").reminder,
      "仅向恶魔展示伪装。",
    );
  }
});

test("假僧侣、驱魔人、祖母不产生保护、驱魔或孙子标记", async () => {
  for (const mask of ["monk", "exorcist", "grandmother"]) {
    const { store, players } = table(mask);
    const step = steps(store, mask === "grandmother" ? 1 : 2).find(
      (s) => s.roleId === mask,
    );
    assert.equal(step.abilityActive, false);
    assert.equal(step.informationPolicy, "arbitrary");
    await store.dispatch("storyteller/completeRoleAction", {
      step,
      selectedPlayerIndexes: [0],
    });
    assert.equal(players[0].reminders.length, 0);
    assert.equal(players[0].isDead, false);
  }
});

test("猎手、心上人和畸变种的假能力被拦截", async () => {
  const { store, players } = table("slayer");
  store.state.storyteller.phase = "day";
  assert.equal(
    evaluateSlayerShot({ slayer: players[1], target: players[0], roles })
      .killsTarget,
    false,
  );
  assert.ok(
    evaluateSlayerShot({ slayer: players[4], target: players[0], roles })
      .killsTarget,
  );
  assert.equal(
    evaluateSlayerShot({
      slayer: players[4],
      target: marked("recluse"),
      roles,
      registerRecluseAsDemon: true,
    }).killsTarget,
    false,
  );
  players[2].role = roles.get("grandmother");
  players[1].gainedRole = roles.get("mutant");
  assert.equal(store.getters["storyteller/madnessWindowInfo"].active, false);
  assert.equal(store.getters["storyteller/canExecuteAgain"], false);
  for (const p of [marked("sweetheart"), seat("marionette", "sweetheart")]) {
    Object.assign(players[1], p, { isDead: true });
    assert.equal(
      store.getters["storyteller/sweetheartDeathWindowInfo"].active,
      false,
    );
  }
});

test("选择认知角色与恶魔伪装互斥", () => {
  const players = [
    seat("marionette", "monk"),
    seat("artist"),
    { role: { id: "drunk" }, gainedRole: roles.get("empath") },
  ];
  for (const id of ["monk", "artist", "empath", "lunatic", "pukka"])
    assert.equal(canChooseMarionetteRole(roles.get(id), players), false);
  assert.ok(canChooseMarionetteRole(roles.get("sweetheart"), players));
  assert.ok(
    !getAvailableBluffRoles({ players, roles }).some((r) => r.id === "monk"),
  );
});

test("自动配置认知与附属配置，单步撤销", async () => {
  for (const mask of [null, "grandmother", "fortuneteller", "librarian"]) {
    const { store, players } = table(mask, "monk");
    assert.ok(!store.getters["storyteller/setupAutoStatus"].isFullyConfigured);
    await store.dispatch("storyteller/autoConfigureSetup", {
      random: makeSeededRandom(),
    });
    assert.ok(players[1].gainedRole.id);
    assert.ok(store.getters["storyteller/setupAutoStatus"].isFullyConfigured);
    if (mask === "grandmother")
      assert.ok(findGrandchildIndex(players, roles) >= 0);
    if (mask === "fortuneteller")
      assert.ok(getRedHerringPlayerIndex(players, roles) >= 0);
    if (mask === "librarian")
      assert.ok(store.getters["storyteller/tbIntroSetupItems"][0].configured);
    await store.dispatch("storyteller/undoLastAction");
    assert.equal(store.state.players.players[1].gainedRole?.id || null, mask);
    assert.ok(!store.state.players.bluffs.some((r) => r.id));
  }
});

test("随机分配相邻座位且不移动旅行者", () => {
  const players = Array.from({ length: 12 }, () => ({}));
  players[2] = { role: { team: "traveler" } };
  let count = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const assignments = rollRandomRoleAssignments({
      players,
      roles,
      random: makeSeededRandom(seed),
    });
    assert.ok(!assignments.some((a) => a.playerIndex === 2));
    const puppet = assignments.find((a) => a.roleId === "marionette");
    if (!puppet) continue;
    count++;
    const demon = assignments.find((a) => roles.get(a.roleId).team === "demon");
    assert.ok(
      [1, 11].includes(Math.abs(puppet.playerIndex - demon.playerIndex)),
    );
  }
  assert.ok(count > 0);
});

test("疯子认知、卖花女孩投票与红唇女郎接班", () => {
  const players = [
    seat("pukka"),
    seat("marionette", "monk"),
    seat("lunatic", "pukka"),
    seat("flowergirl"),
    seat("scarletwoman"),
  ];
  assert.equal(
    evaluateLunaticNight({ players, night: 1, roles }).perceivedDemonId,
    "pukka",
  );
  for (const i of [0, 1, 2]) {
    const result = evaluateVotingInfo({
      actor: players[3],
      roleId: "flowergirl",
      players,
      roles,
      previousDayNominations: [
        { voteStatus: "locked", voterKeys: [String(i)] },
      ],
    });
    assert.equal(result.result, i === 0 ? "是" : "否");
  }
  players[0].isDead = true;
  const takeover = findScarletWomanTakeoverTarget({ players, roles });
  assert.equal(takeover.scarletWomanIndex, 4);
  assert.equal(takeover.demonRole.id, "pukka");
});

test("普卡延迟毒杀与刺客击杀提线木偶，不触发假心上人", async () => {
  for (const killer of ["pukka", "assassin"]) {
    const { store, players } = table("sweetheart");
    const use = async (night, target) => {
      const step = steps(store, night).find((s) => s.roleId === killer);
      assert.ok(step.abilityActive);
      await store.dispatch("storyteller/completeRoleAction", {
        step,
        selectedPlayerIndexes: [target],
      });
    };
    if (killer === "pukka") {
      await use(1, 1);
      assert.equal(players[1].isDead, false);
      assert.ok(players[1].reminders.some((r) => r.effect === "poisoned"));
      await use(2, 2);
      assert.equal(players[2].isDead, false);
    } else await use(2, 1);
    assert.equal(players[1].isDead, true);
    assert.equal(
      store.getters["storyteller/sweetheartDeathWindowInfo"].active,
      false,
    );
  }
});

test("手动配置、替换、撤销与假女裁缝限次夜醒", async () => {
  const { store, players } = table(null);
  const choose = (disguiseRoleId) =>
    store.dispatch("storyteller/configureMarionettePlayer", {
      playerIndex: 1,
      disguiseRoleId,
    });
  await choose("artist");
  assert.ok(!players[1].gainedRole?.id);
  await choose("seamstress");
  await choose("recluse");
  assert.equal(players[1].gainedRole.id, "recluse");
  await store.dispatch("storyteller/undoLastAction");
  const step = steps(store).find((s) => s.roleId === "seamstress");
  assert.equal(step.informationPolicy, "arbitrary");
  await store.dispatch("storyteller/completeRoleAction", {
    step,
    selectedPlayerIndexes: [0, 2],
  });
  assert.ok(!steps(store, 2).some((s) => s.roleId === "seamstress"));
});

test("一键抽角、配置与单步撤销", async () => {
  for (let seed = 1; seed <= 60; seed++) {
    const store = createTestStore("swds", 10);
    await store.dispatch("storyteller/autoConfigureSetup", {
      random: makeSeededRandom(seed),
    });
    const players = store.state.players.players;
    const index = players.findIndex((p) => p.role.id === "marionette");
    if (index < 0) continue;
    assert.ok(players[index].gainedRole?.id);
    assert.ok(
      [1, -1].some((d) => players[(index + d + 10) % 10].role.team === "demon"),
    );
    assert.ok(store.getters["storyteller/setupAutoStatus"].isFullyConfigured);
    assert.ok(
      !store.state.players.bluffs.some(
        (r) => r.id === players[index].gainedRole.id,
      ),
    );
    await store.dispatch("storyteller/undoLastAction");
    assert.ok(
      store.state.players.players.every(
        (p) => !p.role?.id && !p.gainedRole?.id,
      ),
    );
    return;
  }
  assert.fail("未抽中提线木偶");
});

test("魔典与助手共用邻座规则，旅行者夹住恶魔时交换到其他相邻座位", () => {
  for (const seats of [
    [0, 2, 3, 4, 6],
    [0, 2, 4, 6, 7],
  ]) {
    const ids = ["oracle", "pukka", "artist", "monk", "marionette"];
    const before = [...ids].sort();
    seatMarionetteNextToDemon(ids, seats, 8, roles, () => 0.5);
    const gap = Math.abs(
      seats[ids.indexOf("pukka")] - seats[ids.indexOf("marionette")],
    );
    assert.ok(gap === 1 || gap === 7);
    assert.deepEqual([...ids].sort(), before);
  }
});

test("疯子被标记为提线木偶后不生成疯子夜醒、告知或攻击卡", () => {
  const { store, players } = table();
  Object.assign(players[1], marked("lunatic"), {
    gainedRole: roles.get("pukka"),
  });
  for (const night of [1, 2]) {
    const list = steps(store, night);
    assert.equal(
      list.filter((s) => s.roleId === "marionette").length,
      night === 1 ? 1 : 0,
    );
    assert.ok(
      !list.some((s) => s.roleId === "lunatic" || s.sourcePlayerIndex === 1),
    );
    for (const step of list.filter((s) => s.team === "demon")) {
      assert.ok(
        !cards(step, players).some(
          (c) => c.id.includes("lunatic") || c.content.includes("疯子"),
        ),
      );
    }
  }
});

test("原生提线木偶优先于更早座位的误贴标记，首夜只告知一次", () => {
  const { store, players } = table("monk");
  Object.assign(players[1], marked("empath"));
  Object.assign(players[3], seat("marionette", "monk"));
  const reveals = steps(store).filter((s) => s.roleId === "marionette");
  assert.deepEqual(
    reveals.map((s) => s.marionetteIndex),
    [3],
  );
  assert.match(cards(reveals[0], players)[0].content, /❹|4号|玩家4/);
});

test("认知配置仅清除冲突伪装位，撤销恢复原位和认知", async () => {
  const { store, players } = table("grandmother");
  const ids = ["monk", "empath", "recluse"];
  ids.forEach((id, index) =>
    store.commit("players/setBluff", { index, role: roles.get(id) }),
  );
  const bluffs = store.state.players.bluffs;
  assert.equal(
    canChooseMarionetteRole(roles.get("empath"), players, 1, bluffs),
    false,
  );
  await store.dispatch("storyteller/configureMarionettePlayer", {
    playerIndex: 1,
    disguiseRoleId: "empath",
  });
  assert.deepEqual(
    store.state.players.bluffs.map((r) => r.id),
    ["monk", undefined, "recluse"],
  );
  assert.equal(players[1].gainedRole.id, "empath");
  assert.ok(
    !getAvailableBluffRoles({ roles, players, selectedIds: ["empath"] }).some(
      (r) => r.id === "empath",
    ),
  );
  await store.dispatch("storyteller/undoLastAction");
  assert.deepEqual(
    store.state.players.bluffs.map((r) => r.id),
    ids,
  );
  assert.equal(store.state.players.players[1].gainedRole.id, "grandmother");
});

test("自动认知保留已有伪装，自动配置修复已存在的两种身份冲突", async () => {
  const bluffs = ["monk", "empath", "recluse"].map((id) => roles.get(id));
  const pool = new Map(
    [...bluffs, roles.get("grandmother")].map((r) => [r.id, r]),
  );
  assert.equal(
    pickMarionetteDisguiseRole({ roles: pool, bluffs, random: () => 0 }).id,
    "grandmother",
  );
  for (const global of [true, false]) {
    const { store, players } = table("empath");
    if (global) Object.assign(players[1], marked("empath"));
    bluffs.forEach((role, index) =>
      store.commit("players/setBluff", { index, role }),
    );
    assert.ok(!store.getters["storyteller/setupAutoStatus"].isFullyConfigured);
    await store.dispatch("storyteller/autoConfigureSetup", {
      random: makeSeededRandom(),
    });
    assert.ok(!store.state.players.bluffs.some((r) => r.id === "empath"));
    assert.ok(store.getters["storyteller/setupAutoStatus"].isFullyConfigured);
  }
});

test("两种提线木偶均可模拟艺术家提问，限次、撤销、再提问、跨天失效", async () => {
  for (const global of [true, false]) {
    const { store, players } = table("artist");
    players[2].role = roles.get("monk");
    if (global) Object.assign(players[1], marked("artist"));
    Object.assign(store.state.storyteller, { phase: "day", day: 1, night: 1 });
    const info = () => store.getters["storyteller/artistWindowInfo"];
    assert.ok(info().active && info().isMarionette);
    assert.equal(isPlayerAbilityActive(players[1], roles), false);
    assert.equal(
      await store.dispatch("storyteller/confirmArtistQuestion"),
      true,
    );
    assert.ok(info().handled);
    assert.equal(
      await store.dispatch("storyteller/confirmArtistQuestion"),
      false,
    );
    assert.match(
      store.state.storyteller.undoStack.at(-1).label,
      /提线木偶模拟/,
    );
    await store.dispatch("storyteller/undoArtistAbility");
    assert.ok(info().active && !info().handled);
    assert.equal(
      await store.dispatch("storyteller/confirmArtistQuestion"),
      true,
    );
    Object.assign(store.state.storyteller, { day: 2, night: 2 });
    assert.equal(info().active, false);
  }
});

test("钟表匠与神谕者仅提示可错认的陌客，神谕者只考虑死者", () => {
  const players = [seat("pukka"), seat("recluse"), seat("assassin")];
  const warns = (roleId) =>
    computeTbInfoHelper({
      step: { roleId },
      players,
      roles,
    }).interferences.some((s) => s.includes("陌客"));
  assert.ok(warns("clockmaker"));
  assert.ok(!warns("oracle"));
  players[1].isDead = true;
  assert.ok(warns("oracle"));
  for (const reminder of [
    { role: "pukka", effect: "poisoned" },
    { role: "marionette", effect: "isMarionette" },
  ]) {
    players[1].reminders = [reminder];
    assert.ok(!warns("oracle") && !warns("clockmaker"));
  }
});

test("使用「是提线木偶」转为提线木偶并保留原角色徽章与邪恶阵营", () => {
  const store = createTestStore();
  const players = store.state.players.players;
  players[0].role = roles.get("pukka");
  players[1].role = roles.get("artist");
  players[1].alignment = "good";
  const prevRole = players[1].role;
  store.commit("players/changeRole", {
    playerIndex: 1,
    role: roles.get("marionette"),
    gainedRole: prevRole,
    preserveAlignment: false,
    roles,
  });
  assert.equal(players[1].role.id, "marionette");
  assert.equal(players[1].gainedRole.id, "artist");
  assert.equal(players[1].alignment, "evil");
  assert.equal(players[1].reminders.length, 0);
  assert.equal(isPlayerTheMarionette(players[1], roles), true);
});

test("一键配置时提线木偶认知覆盖不与恶魔或疯子伪装重叠", async () => {
  const { store, players } = table("empath");
  players[2].role = roles.get("lunatic");
  players[2].gainedRole = roles.get("pukka");
  const demonBluffs = ["monk", "oracle", "recluse"].map((id) => roles.get(id));
  demonBluffs.forEach((role, index) =>
    store.commit("players/setBluff", { index, role }),
  );
  store.commit("storyteller/setLunaticMinionIndexes", [1]);
  store.commit("storyteller/setLunaticBluffIds", ["empath", "monk", "recluse"]);

  assert.equal(
    store.getters["storyteller/setupAutoStatus"].isFullyConfigured,
    false,
  );
  await store.dispatch("storyteller/autoConfigureSetup", {
    random: makeSeededRandom(),
  });
  assert.ok(!store.state.players.bluffs.some((r) => r?.id === "empath"));
  assert.ok(!store.state.storyteller.setup.lunaticBluffIds.includes("empath"));

  const tinyRoles = new Map(
    ["empath", "monk", "oracle"].map((id) => [id, roles.get(id)]),
  );
  const fallbackBluffs = pickBluffRoles({
    players: [seat("marionette", "empath"), seat("monk")],
    roles: tinyRoles,
    existingBluffs: [roles.get("empath")],
    count: 3,
    allowInPlayFallback: true,
    random: makeSeededRandom(),
  });
  assert.ok(!fallbackBluffs.some((r) => r.id === "empath"));
});
