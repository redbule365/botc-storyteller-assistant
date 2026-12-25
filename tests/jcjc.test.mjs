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
const loadRoles = (script) =>
  new Map(
    rawRoles
      .filter((r) => r.edition === script.id || script.roles.includes(r.id))
      .map((role) => [role.id, localizeRole(role)]),
  );
const roles = loadRoles(edition("jcjc"));

function game(...roleIds) {
  const store = new Vuex.Store({
    state: {
      roles,
      edition: edition("jcjc"),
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
  if (roleIds[0] !== "steward") store.commit("storyteller/beginDay", []);
  return { store, players };
}

const setup = (actor, demon = "nodashii") =>
  game(actor, demon, "scarletwoman", "chef", "empath", "savant", "godfather");
const get = (store, name) => store.getters["storyteller/" + name];
const guess = (store, minionIndexes = [2, 6]) =>
  store.dispatch("storyteller/confirmAlsaahirGuess", {
    demonIndex: 1,
    minionIndexes,
  });

test("将错就错切本加载完整角色", () => {
  const script = edition("jcjc");
  assert.equal(SUPPORTED_EDITION_MAP.jcjc.name, "将错就错");
  assert.equal(script.name, "将错就错");
  assert.equal(script.author, "刘中奇");
  assert.equal(script.playerRange, "支持7 - 9");
  assert.equal(script.minPlayers, 7);
  assert.equal(script.maxPlayers, 9);
  assert.equal(script.category, "脏镇中型剧本");
  assert.equal(script.level, "进阶");
  assert.equal(script.isOfficial, false);
  assert.deepEqual(
    script.roles,
    (
      "steward chef chambermaid empath cannibal alsaahir flowergirl savant seamstress bingbi " +
      "drunk lunatic zealot scarletwoman godfather marionette nodashii vortox"
    ).split(" "),
  );
  assert.equal(roles.get("steward").firstNight, 45);
  assert.equal(roles.get("bingbi").otherNight, 53);
  assert.equal(roles.size, 18);
  for (const role of roles.values())
    assert.ok(isRoleInSupportedEdition(role, script.id), role.id);
  for (const id of ["steward", "bingbi", "alsaahir", "zealot"])
    assert.equal(getRoleBehavior(id).id, id);
});

async function inform(store, id, target, alignment, policy) {
  const step = get(store, "nightSteps").find((s) => s.roleId === id);
  assert.ok(step, id);
  assert.equal(step.informationPolicy, policy);
  assert.equal(step.action.learnAlignment, alignment);
  store.commit("storyteller/setReviewStep", step);
  const allowed = get(store, "canSelectPlayer");
  assert.equal(allowed(1), alignment === "evil" || policy !== "true");
  assert.equal(allowed(3), alignment === "good" || policy !== "true");
  await store.dispatch("storyteller/selectPlayer", target);
  const selection = get(store, "currentSelection");
  assert.deepEqual([...selection.playerIndexes], [target]);
  assert.ok(get(store, "isActionComplete"));
  const cards = buildStepPresetCards({
    step,
    players: store.state.players.players,
    roles,
    selection,
  });
  assert.ok(
    cards.some((c) =>
      c.content.includes(alignment === "good" ? "善良" : "邪恶"),
    ),
  );
  await store.dispatch("storyteller/completeNightStep", step);
}

for (const effect of ["", "drunk", "poisoned", "vortox"]) {
  const policy = !effect ? "true" : effect === "vortox" ? "false" : "arbitrary";
  const scene = (id) => {
    const result = setup(id, effect === "vortox" ? "vortox" : "nodashii");
    if (policy === "arbitrary") result.players[0].reminders.push({ effect });
    return result;
  };
  test("事务官首夜得知 · " + (effect || "正常"), async () => {
    const { store, players } = scene("steward");
    const target = effect ? 1 : 3;
    await inform(store, "steward", target, "good", policy);
    assert.ok(players[target].reminders.some((r) => r.name === "得知"));
  });
  test("秉笔夜死 · " + (effect || "正常"), async () => {
    const { store, players } = scene("bingbi");
    store.commit("storyteller/beginNight", []);
    players[0].isDead = true;
    await inform(store, "bingbi", effect ? 3 : 1, "evil", policy);
  });
  if (effect === "vortox") continue;
  test("戏法师猜中 · " + (effect || "正常"), async () => {
    const { store } = scene("alsaahir");
    await store.dispatch("storyteller/openAlsaahirPanel");
    assert.ok(get(store, "isAlsaahirPanelActive"));
    assert.equal(await guess(store), true);
    assert.equal(store.state.storyteller.phase, effect ? "day" : "ended");
    if (!effect) assert.equal(store.state.storyteller.winner, "善良");
    assert.equal(
      store.state.storyteller.specialWinCandidates[0]?.team,
      effect ? undefined : "good",
    );
    assert.equal(await guess(store), false);
  });
  test("狂热者投票 · " + (effect || "正常"), () => {
    const { store, players } = scene("zealot");
    players[5].isDead = players[6].isDead = true;
    const reminder = () => get(store, "zealotVoteReminder");
    assert.equal(Boolean(reminder()), !effect);
    players[4].isDead = true;
    assert.equal(reminder(), "");
    players[4].isDead = players[5].isDead = false;
    players[0].isDead = true;
    assert.equal(reminder(), "");
  });
}

test("事务官支持准备阶段配置并在首夜预填", () => {
  const { store, players } = setup("steward");
  const items = get(store, "tbIntroSetupItems");
  assert.equal(items.length, 1);
  assert.equal(items[0].roleId, "steward");
  assert.equal(items[0].configured, false);

  store.dispatch("storyteller/beginTbIntroConfiguration", { playerIndex: 0 });
  store.dispatch("storyteller/toggleTbIntroDraftPlayer", 3);
  store.dispatch("storyteller/confirmTbIntroConfiguration");

  assert.equal(get(store, "tbIntroSetupItems")[0].configured, true);
  assert.ok(
    players[3].reminders.some(
      (r) => r.role === "steward" && r.name === "得知",
    ),
  );

  const step = get(store, "nightSteps").find((s) => s.roleId === "steward");
  store.commit("storyteller/setReviewStep", step);
  assert.deepEqual([...get(store, "currentSelection").playerIndexes], [3]);
});

test("秉笔处决后挂标，当晚得知善良并清标", async () => {
  const { store, players } = setup("bingbi");
  await store.dispatch("storyteller/executeDayTarget", { targetIndex: 0 });
  const marked = () =>
    players[0].reminders.some(
      (r) => r.role === "bingbi" && r.name === "死于今日",
    );
  assert.ok(marked());
  await store.dispatch("storyteller/beginNight");
  await inform(store, "bingbi", 3, "good", "true");
  assert.equal(marked(), false);
  store.commit("storyteller/beginDay", []);
  store.commit("storyteller/beginNight", [0]);
  assert.ok(!get(store, "nightSteps").some((s) => s.roleId === "bingbi"));
});

test("戏法师漏猜不获胜，次日可再猜，死亡后不可猜", async () => {
  const { store, players } = setup("alsaahir");
  assert.equal(await guess(store, [2]), true);
  assert.equal(await guess(store), false);
  assert.equal(store.state.storyteller.specialWinCandidates.length, 0);
  store.commit("storyteller/beginNight", []);
  store.commit("storyteller/beginDay", []);
  assert.ok(get(store, "alsaahirWindowInfo").active);
  players[0].isDead = true;
  assert.equal(await guess(store), false);
});

test("秉笔白天能力致死，醉酒时仍可给任意信息并清标", async () => {
  const { store, players } = setup("bingbi");
  const player = players[0];
  player.isDead = true;
  player.reminders.push({ effect: "drunk" });
  await store.dispatch("storyteller/reconcileGameState", {
    mutationType: "players/update",
    mutationPayload: { player, property: "isDead", value: true },
  });
  assert.ok(player.reminders.some((r) => r.effect === "bingbiDiedToday"));
  store.commit("storyteller/beginNight", [0]);
  await inform(store, "bingbi", 1, "good", "arbitrary");
  assert.ok(!player.reminders.some((r) => r.effect === "bingbiDiedToday"));
});

test("戏法师按真实身份核对提线木偶，阵营改变仍由善良获胜", async () => {
  const { store, players } = setup("alsaahir");
  players[3].reminders.push({ role: "marionette", effect: "isMarionette" });
  players[0].reminders.push({ role: "evil" });
  assert.equal(await guess(store, [6, 3, 2]), true);
  assert.equal(store.state.storyteller.winner, "善良");
});

test("狂热者生效时提名自动点亮为已投票，支持手动取消与重开计票", async () => {
  const { store, players } = setup("zealot");
  // 5 alive (>=5): zealot at index 0 is alive & healthy
  players[5].isDead = players[6].isDead = true;

  const { entry } = await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 1,
    nomineeIndex: 2,
  });
  let vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, [0]);
  assert.equal(vote.voteCount, 1);

  // Manual toggle off
  await store.dispatch("storyteller/toggleVoteForActiveNomination", 0);
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, []);
  assert.equal(vote.voteCount, 0);

  // Confirm locked with manual cancellation, then reopen keeps manual result
  await store.dispatch("storyteller/confirmActiveNominationVote");
  await store.dispatch("storyteller/reopenNominationVote", entry.id);
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, []);
  assert.equal(vote.voteCount, 0);

  // Skip vote then start voting again pre-lights zealot
  await store.dispatch("storyteller/cancelOrSkipActiveNominationVote");
  await store.dispatch("storyteller/reopenNominationVote", entry.id);
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, [0]);
  assert.equal(vote.voteCount, 1);

  // Switch to count-only and back to seat voting pre-lights zealot
  await store.dispatch("storyteller/toggleActiveVoteCountOnly", true);
  await store.dispatch("storyteller/toggleActiveVoteCountOnly", false);
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, [0]);
  assert.equal(vote.voteCount, 1);

  // <5 alive: does not pre-light zealot
  players[4].isDead = true;
  await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 2,
    nomineeIndex: 3,
  });
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, []);
  assert.equal(vote.voteCount, 0);

  // Drunk zealot with >=5 alive: does not pre-light zealot
  players[4].isDead = false;
  players[0].reminders.push({ effect: "drunk" });
  await store.dispatch("storyteller/submitDayNomination", {
    nominatorIndex: 3,
    nomineeIndex: 4,
  });
  vote = get(store, "activeVote");
  assert.deepEqual(vote.voterIndexes, []);
  assert.equal(vote.voteCount, 0);
});
