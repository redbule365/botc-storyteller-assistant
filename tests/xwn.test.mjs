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

const createTestStore = (editionId = "tb", playerCount = 7) => {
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
      toggleGrimoire() {},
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

import {
  getPlayerAlignment,
  isPlayerSoberAndHealthy,
  isPlayerHoldingLilMonsta,
  snapshotPlayers,
  getInformationPolicy,
} from "../plugins/storyteller-assistant/engine/rules";
import { typhonSeats } from "../plugins/storyteller-assistant/engine/roles/lordoftyphon";
import { getBalloonistCandidates } from "../plugins/storyteller-assistant/engine/roles/balloonist";

async function game(ids, baby = false, prepare = () => {}) {
  const s = createTestStore("xwn", ids.length),
    {
      roles,
      storyteller: state,
      players: { players: p },
    } = s.state;
  ids.forEach((id, playerIndex) => {
    if (!roles.has(id))
      roles.set(id, localizeRole(rolesJSON.find((r) => r.id === id)));
    s.commit("players/changeRole", {
      playerIndex,
      role: roles.get(id),
      preserveAlignment: false,
    });
  });
  p.forEach((player) => (player.reminders = []));
  prepare(s, p);
  const run = (a, b) => s.dispatch("storyteller/" + a, b);
  await run("startGame", { lilMonstaInPlay: baby });
  const steps = () => s.getters["storyteller/nightSteps"];
  const find = (id) =>
    steps().find((step) => (step.type || step.roleId) === id);
  const use = async (id, ...selectedPlayerIndexes) => {
    const step = find(id);
    assert.ok(step, id);
    await run("completeRoleAction", { step, selectedPlayerIndexes });
    await run("reconcileGameState");
  };
  return { s, p, state, run, find, use, steps, roles };
}
test("赏金猎人指定邪恶镇民、亮牌、得知与死亡后换人", async () => {
  const { find, p, use, run, s } = await game([
    "bountyhunter",
    "chef",
    "empath",
    "imp",
    "assassin",
    "sage",
    "oracle",
  ]);
  await use("bountyhunter-evil", 1);
  assert.equal(getPlayerAlignment(p[1]), "evil");
  assert.deepEqual(find("bountyhunter-notify").actorIndexes, [1]);
  assert.deepEqual(find("bountyhunter-known").candidateIndexes, [1, 3, 4]);
  await use("bountyhunter-known", 4);
  s.commit("storyteller/beginNight");
  assert.ok(!find("bountyhunter-known"));
  p[4].isDead = true;
  await use("bountyhunter-known", 1);
  assert.equal(
    p.findIndex((x) => x.reminders.some((r) => r.effect === "bountyKnown")),
    1,
  );
  assert.ok(!find("bountyhunter-known"));
});
test("圣洁之魂限制、涡流必错、醉酒任意", async () => {
  const { find, p } = await game(
    ["bountyhunter", "chef", "empath", "vortox", "assassin", "sage", "oracle"],
    false,
    (s, p) => {
      s.state.players.fabled = [{ id: "spiritofivory" }];
      p[2].reminders.push({ role: "evil" });
    },
  );
  assert.ok(!find("bountyhunter-evil"));
  assert.deepEqual(find("bountyhunter-known").candidateIndexes, [0, 1, 5, 6]);
  p[3].reminders.push({ effect: "poisoned" });
  p[0].reminders.push({ effect: "drunk" });
  assert.equal(find("bountyhunter-known").candidateIndexes.length, 7);
});
test("赏金猎人准备阶段指定/更换邪恶镇民与自动配置", async () => {
  const s = createTestStore("xwn", 7);
  const roles = s.state.roles;
  const p = s.state.players.players;
  [
    "bountyhunter",
    "chef",
    "empath",
    "lordoftyphon",
    "assassin",
    "sage",
    "oracle",
  ].forEach((id, playerIndex) =>
    s.commit("players/changeRole", {
      playerIndex,
      role: roles.get(id),
      preserveAlignment: false,
    }),
  );
  s.commit("players/initializeAlignments");

  await s.dispatch("storyteller/beginBountyEvilConfiguration");
  assert.equal(s.state.storyteller.selectingBountyEvil, true);
  const canSelect = s.getters["storyteller/canSelectPlayer"];
  assert.equal(canSelect(0), false);
  assert.equal(canSelect(1), true);
  assert.equal(canSelect(3), false);
  assert.equal(canSelect(4), false);

  await s.dispatch("storyteller/selectPlayer", 3);
  assert.equal(s.state.storyteller.selectingBountyEvil, true);
  await s.dispatch("storyteller/selectPlayer", 1);
  assert.equal(s.state.storyteller.selectingBountyEvil, false);
  assert.equal(getPlayerAlignment(p[1], roles), "evil");

  await s.dispatch("storyteller/beginBountyEvilConfiguration");
  assert.deepEqual(s.getters["storyteller/selectedTargetPlayerIndexes"], [1]);
  await s.dispatch("storyteller/selectPlayer", 2);
  assert.equal(getPlayerAlignment(p[1], roles), "good");
  assert.equal(getPlayerAlignment(p[2], roles), "evil");

  await s.dispatch("storyteller/beginBountyKnownConfiguration");
  assert.equal(s.state.storyteller.selectingBountyKnown, true);
  const canSelectKnown = s.getters["storyteller/canSelectPlayer"];
  assert.equal(canSelectKnown(1), false);
  assert.equal(canSelectKnown(2), true);
  assert.equal(canSelectKnown(3), true);
  assert.equal(canSelectKnown(4), true);
  await s.dispatch("storyteller/selectPlayer", 4);
  assert.equal(s.state.storyteller.selectingBountyKnown, false);
  assert.equal(
    p.findIndex((x) => x.reminders.some((r) => r.effect === "bountyKnown")),
    4,
  );

  await s.dispatch("storyteller/startGame");
  const steps = s.getters["storyteller/nightSteps"];
  assert.ok(!steps.some((st) => st.type === "bountyhunter-evil"));
  const notify = steps.find((st) => st.type === "bountyhunter-notify");
  const known = steps.find((st) => st.type === "bountyhunter-known");
  assert.deepEqual(notify?.actorIndexes, [2]);
  assert.deepEqual(known?.candidateIndexes, [2, 3, 4]);
  s.state.storyteller.completedStepIds = steps
    .slice(0, steps.indexOf(known))
    .map((st) => st.id);
  assert.equal(s.getters["storyteller/currentStep"]?.id, known.id);
  assert.deepEqual(s.getters["storyteller/currentSelection"].playerIndexes, [4]);

  const s2 = createTestStore("xwn", 7);
  const roles2 = s2.state.roles;
  const p2 = s2.state.players.players;
  [
    "bountyhunter",
    "chef",
    "empath",
    "lordoftyphon",
    "assassin",
    "sage",
    "oracle",
  ].forEach((id, playerIndex) =>
    s2.commit("players/changeRole", {
      playerIndex,
      role: roles2.get(id),
      preserveAlignment: false,
    }),
  );
  s2.commit("players/initializeAlignments");
  await s2.dispatch("storyteller/autoConfigureSetup", {
    reroll: false,
    random: () => 0.5,
  });
  const evilIdx = p2.findIndex((x) =>
    x.reminders.some((r) => r.effect === "bountyEvil"),
  );
  const knownIdx = p2.findIndex((x) =>
    x.reminders.some((r) => r.effect === "bountyKnown"),
  );
  assert.ok(evilIdx >= 0);
  assert.equal(getPlayerAlignment(p2[evilIdx], roles2), "evil");
  assert.ok(knownIdx >= 0);
  assert.equal(getPlayerAlignment(p2[knownIdx], roles2), "evil");

  // 验证一键配置时，邪恶镇民不会选到赏金猎人自己，且转化后的邪恶镇民可被选为得知的邪恶玩家
  const s2b = createTestStore("xwn", 7);
  const roles2b = s2b.state.roles;
  const p2b = s2b.state.players.players;
  [
    "bountyhunter",
    "chef",
    "empath",
    "lordoftyphon",
    "assassin",
    "sage",
    "oracle",
  ].forEach((id, playerIndex) =>
    s2b.commit("players/changeRole", {
      playerIndex,
      role: roles2b.get(id),
      preserveAlignment: false,
    }),
  );
  s2b.commit("players/initializeAlignments");
  await s2b.dispatch("storyteller/autoConfigureSetup", {
    reroll: false,
    random: () => 0,
  });
  const evilIdx2b = p2b.findIndex((x) =>
    x.reminders.some((r) => r.effect === "bountyEvil"),
  );
  const knownIdx2b = p2b.findIndex((x) =>
    x.reminders.some((r) => r.effect === "bountyKnown"),
  );
  assert.equal(evilIdx2b, 1);
  assert.equal(knownIdx2b, 1);

  // 酒鬼伪装赏金猎人：可配置与清除得知邪恶，不触发邪恶镇民转化
  const s3 = createTestStore("xwn", 7);
  const roles3 = s3.state.roles;
  const p3 = s3.state.players.players;
  if (!roles3.has("drunk"))
    roles3.set("drunk", localizeRole(rolesJSON.find((r) => r.id === "drunk")));
  [
    "drunk",
    "chef",
    "empath",
    "lordoftyphon",
    "assassin",
    "sage",
    "oracle",
  ].forEach((id, playerIndex) =>
    s3.commit("players/changeRole", {
      playerIndex,
      role: roles3.get(id),
      preserveAlignment: false,
    }),
  );
  s3.commit("players/setGainedRole", {
    playerIndex: 0,
    role: roles3.get("bountyhunter"),
  });
  s3.commit("players/initializeAlignments");
  await s3.dispatch("storyteller/beginBountyKnownConfiguration");
  assert.equal(s3.getters["storyteller/canSelectPlayer"](1), true);
  await s3.dispatch("storyteller/selectPlayer", 1);
  assert.equal(
    p3.findIndex((x) => x.reminders.some((r) => r.effect === "bountyKnown")),
    1,
  );
  await s3.dispatch("storyteller/beginBountyKnownConfiguration");
  await s3.dispatch("storyteller/selectPlayer", 1);
  assert.equal(
    p3.findIndex((x) => x.reminders.some((r) => r.effect === "bountyKnown")),
    -1,
  );
});
test("限按真实初始外来者数发动、失效及黄昏清除", async () => {
  const { p, state, run, roles } = await game([
    "xaan",
    "chef",
    "imp",
    "drunk",
    "barber",
    "sage",
    "oracle",
  ]);
  const healthy = () => p.map((x) => isPlayerSoberAndHealthy(x, roles));
  assert.equal(state.initialOutsiderCount, 2);
  assert.ok(healthy()[1]);
  await run("beginNight");
  assert.deepEqual(healthy(), [true, false, true, false, true, false, false]);
  p[0].isDead = true;
  await run("reconcileGameState");
  assert.ok(healthy()[1]);
  p[0].isDead = false;
  p[0].reminders.push({ effect: "drunk" });
  await run("reconcileGameState");
  assert.ok(healthy()[1]);
  p[0].reminders = [];
  await run("reconcileGameState");
  assert.ok(!healthy()[1]);
  await run("beginNight");
  assert.ok(healthy()[1]);
});
test("限首夜与涡流、僧侣互动及零外来者", async () => {
  for (const outsider of [false, true]) {
    const { p, roles, find } = await game([
      "xaan",
      "chef",
      "vortox",
      outsider ? "barber" : "noble",
      "sage",
      "oracle",
      "empath",
    ]);
    assert.equal(Boolean(find("xaan")), outsider);
    assert.equal(isPlayerSoberAndHealthy(p[1], roles), !outsider);
    const info = () => getInformationPolicy({ actor: p[1], players: p, roles });
    assert.equal(info(), "false");
    p[1].reminders.push({ effect: "monkProtected" });
    assert.equal(info(), outsider ? "arbitrary" : "true");
  }
});
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import cueLibrary from "../plugins/storyteller-assistant/cue/cards.json";

test("小怪宝与罂粟：逐人询问，接手即止，全部拒绝由说书人指定", async () => {
  const { s, roles, run, find } = await game([
    "assassin", "marionette", "poppygrower", "scarletwoman",
    "chef", "empath", "oracle",
  ], true);
  const players = () => s.state.players.players;
  const current = () => s.getters["storyteller/currentStep"];
  const advance = async () => {
    while (current() && current().type !== "lilmonsta-hold") {
      const id = current().id;
      await run("skipNightStep", current());
      assert.notEqual(current()?.id, id);
    }
  };
  const cues = (step, libraryCards = cueLibrary.cards) =>
    buildStepPresetCards({ step, players: players(), roles, libraryCards });
  const decline = () => run("skipNightStep", { step: current(), woke: true });
  const accept = async () => {
    s.commit("storyteller/confirmSelectionAbility", current().id);
    assert.ok(s.getters["storyteller/isActionComplete"]);
    await run("completeNightStep", current());
  };
  await advance();
  assert.deepEqual(current().actorIndexes, [0]);
  assert.deepEqual(cues(current()).map(c => c.sourceCardId), ["lilmonsta_offer"]);
  assert.match(cues(current(), [])[0].content, /愿意/);
  await run("skipNightStep", current());
  await run("completeNightStep", current());
  assert.deepEqual(current().actorIndexes, [0]);
  await accept();
  assert.ok(isPlayerHoldingLilMonsta(players()[0], roles));
  assert.notEqual(current()?.type, "lilmonsta-hold");
  await run("undoLastAction");
  await decline();
  assert.deepEqual(current().actorIndexes, [3]);
  await accept();
  assert.ok(isPlayerHoldingLilMonsta(players()[3], roles));
  assert.notEqual(current()?.type, "lilmonsta-hold");
  await run("beginNight");
  await advance();
  assert.deepEqual(current().actorIndexes, [0]);
  await decline();
  await decline();
  assert.ok(current().action.storytellerChooses);
  assert.deepEqual(cues(current()), []);
  assert.deepEqual(s.getters["storyteller/wokeTonightPlayerIndexes"], [0, 3]);
  await run("undoLastAction");
  assert.deepEqual(current().actorIndexes, [3]);
  await decline();
  s.commit("storyteller/setSelectionPlayers", {
    stepId: current().id, playerIndexes: [4],
  });
  await run("completeNightStep", current());
  assert.ok(isPlayerHoldingLilMonsta(players()[4], roles));
  assert.ok(!isPlayerHoldingLilMonsta(players()[3], roles));
  assert.equal(current()?.type, "lilmonsta-kill");
  players()[2].isDead = true;
  await run("beginNight");
  const group = find("lilmonsta-hold");
  assert.deepEqual(group.actorIndexes, [0, 3]);
  assert.deepEqual(cues(group).map(c => c.sourceCardId), ["lilmonsta_hold"]);
});

test("小怪宝首夜无爪牙/恶魔信息、照看转移、保护、贤者与胜负", async () => {
  const { s, p, roles, find, use, run, state } = await game(
    ["assassin", "marionette", "sage", "chef", "empath", "noble", "oracle"],
    true,
  );
  assert.ok(!find("minion-info"));
  assert.ok(!find("demon-info"));
  assert.deepEqual(find("lilmonsta-hold").actorIndexes, [0]);
  await run("reconcileGameState");
  assert.equal(state.phase, "firstNight");
  await use("lilmonsta-hold", 0);
  assert.equal(p[0].isDead, false);
  await run("beginNight");
  await use("lilmonsta-hold", 3);
  assert.ok(!isPlayerHoldingLilMonsta(p[0], roles));
  assert.equal(
    getBalloonistCandidates({ players: p, roles }).byTeam.demon[0].playerIndex,
    3,
  );
  p[4].reminders.push({ effect: "monkProtected" });
  await use("lilmonsta-kill", 4);
  assert.ok(!p[4].isDead);
  await use("lilmonsta-kill", 2);
  assert.equal(find("sage").killerIndex, 3);
  p[3].isDead = true;
  await run("reconcileGameState");
  assert.equal(state.winner, "善良");
});
test("小怪宝红唇接管以死亡前五人存活为界", async () => {
  for (const alive of [4, 5]) {
    const { p, roles, run, state, use } = await game(
      ["assassin", "scarletwoman", "sage", "chef", "empath", "noble", "oracle"],
      true,
    );
    await use("lilmonsta-hold", 0);
    p.slice(alive).forEach((x) => (x.isDead = true));
    const previousPlayers = snapshotPlayers(p);
    p[0].isDead = true;
    await run("reconcileGameState", { previousPlayers });
    assert.equal(isPlayerHoldingLilMonsta(p[1], roles), alive === 5);
    assert.equal(p[1].role.id, "scarletwoman");
    assert.equal(state.winner, alive === 5 ? "" : "善良");
  }
});
test("堤丰首夜居中转化并逐人通知、后续击杀", async () => {
  const { p, run, find, s, steps } = await game([
    "lordoftyphon",
    "chef",
    "sage",
    "empath",
    "oracle",
    "noble",
    "fisherman",
  ]);
  const step = find("typhon-setup");
  assert.equal(steps()[0], step);
  assert.equal(
    await run("convertTyphon", {
      step,
      minionIds: ["assassin", "scarletwoman"],
    }),
    true,
  );
  assert.deepEqual(
    steps()
      .filter((x) => x.isRoleChangeNotify)
      .map((x) => x.sourcePlayerIndex),
    [6, 1],
  );
  await run("completeNightStep", step);
  assert.equal(
    s.getters["storyteller/currentStep"].roleId,
    "role-change-notify",
  );
  await run("beginNight");
  await run("completeRoleAction", {
    step: find("lordoftyphon"),
    selectedPlayerIndexes: [2],
  });
  assert.ok(p[2].isDead);
  assert.equal(find("sage").killerIndex, 0);
});
test("一键配置 7 至 15 人，堤丰居中、小怪宝无伪装、木偶邻座与气球驾驶员", async () => {
  let puppet = false,
    balloon = false;
  for (const demonId of ["lilmonsta", "lordoftyphon", "vortox"]) {
    for (let n = 7; n <= 15; n++) {
      const s = createTestStore("xwn", n),
        random = makeSeededRandom(n);
      for (let j = 0; j < 8; j++) {
        assert.ok(
          await s.dispatch("storyteller/autoConfigureSetup", {
            random,
            demonId,
            reroll: true,
          }),
        );
        const { players: p, bluffs } = s.state.players;
        const ids = p.map((x) => x.role.id);
        assert.ok(s.getters["storyteller/xwnComposition"].valid, ids.join(","));
        const minions = p.filter((x) => x.role.team === "minion");
        assert.equal(
          minions.length,
          (n < 10 ? 1 : n < 13 ? 2 : 3) + Number(demonId !== "vortox"),
        );
        if (demonId === "lordoftyphon")
          assert.ok(typhonSeats(p).every((i) => p[i].role.team === "minion"));
        const i = ids.indexOf("marionette");
        if (demonId === "lilmonsta") {
          assert.ok(!p.some((x) => x.role.team === "demon"));
          assert.ok(!bluffs.some((x) => x?.id));
          if (i >= 0) {
            puppet = true;
            assert.ok(
              [p[(i + n - 1) % n], p[(i + 1) % n]].some(
                (x) => x.role.team === "minion",
              ),
            );
          }
        }
        if (
          i >= 0 &&
          p[i].gainedRole.id === "balloonist" &&
          demonId !== "lordoftyphon" &&
          !ids.includes("xaan") &&
          !ids.includes("godfather")
        ) {
          balloon = true;
          assert.equal(
            p.filter((x) => x.role.team === "outsider").length,
            ((n - 7) % 3) + 1,
          );
        }
      }
    }
  }
  assert.ok(puppet);
  assert.ok(balloon);
});

test("白天照看者死亡，红唇女郎入夜接管", async () => {
  const { p, s, run, state, use, roles } = await game(
    [
      "assassin",
      "scarletwoman",
      "sage",
      "chef",
      "empath",
      "oracle",
      "moonchild",
    ],
    true,
  );
  await use("lilmonsta-hold", 0);
  s.commit("storyteller/beginDay");
  const previousPlayers = snapshotPlayers(p);
  p[0].isDead = true;
  await run("reconcileGameState", { previousPlayers });
  assert.ok(state.pendingLilMonstaKey);
  assert.equal(state.winner, "");
  await run("beginNight");
  assert.ok(isPlayerHoldingLilMonsta(p[1], roles));
  assert.equal(state.pendingLilMonstaKey, "");
});
test("照看投票完整流程、跳过击杀和月之子死亡", async () => {
  const { s, p, run, roles } = await game(
    [
      "assassin",
      "scarletwoman",
      "sage",
      "chef",
      "empath",
      "oracle",
      "moonchild",
    ],
    true,
  );
  const current = () => s.getters["storyteller/currentStep"];
  async function advance(type, index) {
    while (current() && current().type !== type) {
      const before = current().id;
      await run("skipNightStep", current());
      assert.notEqual(current()?.id, before);
    }
    assert.equal(current()?.type, type);
    if (index === undefined) return run("skipNightStep", current());
    s.commit("storyteller/setSelectionPlayers", {
      stepId: current().id,
      playerIndexes: [index],
    });
    await run("completeNightStep", current());
  }
  await advance("lilmonsta-hold", 1);
  assert.ok(isPlayerHoldingLilMonsta(p[1], roles));
  await run("beginNight");
  await advance("lilmonsta-hold", 0);
  await advance("lilmonsta-kill");
  assert.ok(p.every((x) => !x.isDead));
  await run("beginNight");
  await advance("lilmonsta-hold", 0);
  await advance("lilmonsta-kill", 6);
  assert.ok(p[6].isDead);
  s.commit("storyteller/beginDay");
  assert.equal(s.getters["storyteller/moonchildWindowInfo"].moonchildIndex, 6);
});
test("已配好堤丰首夜确认，无需重新发牌", async () => {
  const { s, find, steps, run, p } = await game([
    "lordoftyphon",
    "assassin",
    "sage",
    "chef",
    "empath",
    "oracle",
    "scarletwoman",
  ]);
  await run("completeNightStep", find("typhon-setup"));
  assert.ok(!steps().some((x) => x.isRoleChangeNotify));
  assert.equal(s.getters["storyteller/currentStep"].roleId, "minion-info");
  await run("beginNight");
  await run("completeRoleAction", {
    step: find("lordoftyphon"),
    selectedPlayerIndexes: [0],
  });
  await run("reconcileGameState");
  assert.equal(p[6].role.id, "lordoftyphon");
});
