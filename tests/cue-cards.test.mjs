import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCopyOverrides } from "../plugins/storyteller-assistant/copy/storage";
import { unlinkDeletedCards } from "../plugins/storyteller-assistant/copy/nightScreens";
import {
  buildBluffsCueCard,
  buildEvilTwinTaskPresetCards,
  buildStepPresetCards,
} from "../plugins/storyteller-assistant/cue/stepPresets";
import {
  CUE_DYNAMIC_VARIABLES,
  DEFAULT_CUE_CARDS,
  getProjectCueConfig,
  loadCueConfig,
  saveCueCards,
} from "../plugins/storyteller-assistant/cue/storage";

const cards = getProjectCueConfig().cards;
const edited = cards.map((card) => ({
  ...card,
  content: card.id + " {{targetRole}}",
  fontSize: 42,
}));
const players = [
  { role: { id: "imp", name: "小恶魔", team: "demon" } },
  { role: { id: "cannibal", name: "食人族", team: "townsfolk" } },
];

test("项目系统卡与默认库一致，旧缓存补卡并保留自定义正文", (t) => {
  const ids = (list) => list.map((card) => card.id).sort();
  const defaults = cards.filter((card) => card.isDefault);
  assert.deepEqual(ids(defaults), ids(DEFAULT_CUE_CARDS));
  const tokens = new Set(CUE_DYNAMIC_VARIABLES.map((variable) => variable.token));
  for (const card of cards) {
    for (const token of card.content.match(/{{\w+}}/g) || []) {
      assert.ok(tokens.has(token), card.id + " " + token);
    }
  }
  const saved = {
    updatedAt: "2099-01-01",
    cards: [
      { id: "you_are", content: "保留我" },
      { id: "leviathan_day", content: '今天是第\n<span style="color: #d8b26e">1</span>天' },
    ],
  };
  const original = globalThis.window;
  t.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  let cache = JSON.stringify(saved);
  globalThis.window = { localStorage: {
    getItem: () => cache,
    setItem: (key, value) => { cache = value; },
  } };
  const merged = loadCueConfig().cards;
  assert.deepEqual(ids(merged), ids(defaults));
  assert.equal(merged[0].content, "保留我");
  assert.match(merged[1].content, /{{dayNumber}}/);
  saveCueCards(merged.filter(card => card.id !== "you_are"), { updatedAt: saved.updatedAt });
  assert.ok(!loadCueConfig().cards.some(card => card.id === "you_are"));
  saveCueCards(merged, { updatedAt: saved.updatedAt });
  assert.deepEqual(ids(loadCueConfig().cards), ids(defaults));
});

test("删卡同步解除所有场景关联，保留空列表、顺序、独立文案和其他绑定", () => {
  const before = normalizeCopyOverrides({ screens: {
    "imp.otherNight": { common: { cards: [{ id: "you_are" }] } },
    "eviltwin.first": { common: { cards: [{ id: "a" }, { id: "you_are" }, { id: "b" }] } },
    "snakecharmer.newDemon": {
      common: { guide: "保留指引", cards: [{ id: "you_are", content: "旧正文" }] },
      firstNight: { cards: [{ id: "extra", content: "保留正文" }, { id: "you_are" }] },
      otherNight: { cards: [{ id: "you_are" }] },
    },
  } });
  const deleted = new Set(["you_are", "eviltwin_reconfig_to_evil", "custom_1796883999433_8jbl"]);
  const after = unlinkDeletedCards(before, deleted);
  const { screens } = normalizeCopyOverrides(after);
  assert.deepEqual(screens["imp.otherNight"].common.cards, []);
  assert.deepEqual(screens["eviltwin.first"].common.cards, [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(screens["eviltwin.introduce"].common.cards, [{ id: "eviltwin_reconfig_to_twin" }]);
  assert.deepEqual(screens["snakecharmer.oldDemon"].common.cards, []);
  assert.deepEqual(screens["snakecharmer.newDemon"], {
    common: { guide: "保留指引", cards: [] },
    firstNight: { cards: [{ id: "extra", content: "保留正文" }] },
    otherNight: { cards: [] },
  });
  assert.equal(before.screens["imp.otherNight"].common.cards.length, 1);
  assert.equal(unlinkDeletedCards(after, deleted), after);
});

test("双子即时通知和舞蛇人两屏各自读取后台卡片与动态徽章", () => {
  const sourceIds = new Set();
  for (const stage of ["introduce", "notifyRoleChange"]) {
    const result = buildEvilTwinTaskPresetCards({
      task: { stage, sourcePlayerIndex: 0, twinPlayerIndex: 1 },
      players,
      roles: { eviltwin: { id: "eviltwin", name: "镜像双子" } },
      libraryCards: edited,
    });
    assert.equal(result.length, stage === "introduce" ? 2 : 1);
    for (const card of result) {
      sourceIds.add(card.sourceCardId);
      assert.equal(card.content, card.sourceCardId + " " + card.roles[0].name);
      assert.equal(card.fontSize, 42);
    }
  }
  assert.equal(sourceIds.size, 3);
  const normal = buildStepPresetCards({ step: { roleId: "eviltwin" }, libraryCards: cards });
  assert.ok(normal.every((card) => !sourceIds.has(card.sourceCardId)));
  for (const stage of ["newDemon", "oldDemon"]) {
    const [card] = buildStepPresetCards({
      step: { roleId: "snakecharmer", sourceRoleId: "cannibal" },
      selection: { followUpNotify: { kind: "snakecharmer", stage, actorIndex: 0, targetIndex: 1 } },
      players,
      libraryCards: edited,
    });
    const role = players[stage === "newDemon" ? 0 : 1].role;
    assert.equal(card.content, card.sourceCardId + " " + role.name);
    assert.equal(card.fontSize, 42);
    assert.deepEqual(card.roles, [role]);
    sourceIds.add(card.sourceCardId);
  }
  assert.equal(sourceIds.size, 5);
});

test("驱魔人按阶段分卡，侍女、利维坦和空伪装使用配置", () => {
  const presets = (roleId, selection) => buildStepPresetCards({
    step: { roleId }, selection, players, libraryCards: cards,
    wokeTonightPlayerIndexes: [1], night: 3,
  });
  const followUpNotify = { kind: "exorcist", actorIndex: 1, targetIndex: 0 };
  assert.deepEqual(presets("exorcist").map((card) => card.title), ["驱魔人的选择"]);
  assert.deepEqual(presets("exorcist", { followUpNotify }).map((card) => card.sourceCardId),
    ["exorcist_notify_demon"]);
  assert.equal(presets("chambermaid")[0].title, "重选");
  const [count] = presets("chambermaid", { playerIndexes: [0, 1] });
  assert.equal(count.sourceCardId, "chambermaid_num");
  assert.match(count.content, />1</);
  assert.match(presets("leviathan")[0].content, />3</);
  const empty = buildBluffsCueCard({ libraryCards: [{ id: "bluffs_empty", content: "空伪装" }] });
  assert.equal(empty.content, "空伪装");
});

test("镜像双子按场景保存卡片顺序，解除全部关联不回退，其他场景不受影响", () => {
  const screen = (...ids) => ({ common: { cards: ids.map(id => ({ id })) } });
  const copyOverrides = normalizeCopyOverrides({ screens: {
    "eviltwin.first": screen("eviltwin_to_good"),
    "eviltwin.introduce": screen("eviltwin_reconfig_to_twin", "eviltwin_to_evil"),
    "eviltwin.notifyRoleChange": screen(),
  } });
  const context = { copyOverrides, libraryCards: cards, players, roles: {} };
  const taskCards = stage => buildEvilTwinTaskPresetCards({
    ...context, task: { stage, sourcePlayerIndex: 0, twinPlayerIndex: 1 },
  }).map(card => card.sourceCardId);
  const first = () => buildStepPresetCards({ ...context, step: { roleId: "eviltwin" } })
    .map(card => card.sourceCardId);
  assert.deepEqual(first(), ["eviltwin_to_good"]);
  assert.deepEqual(taskCards("introduce"), ["eviltwin_reconfig_to_twin", "eviltwin_to_evil"]);
  assert.deepEqual(taskCards("notifyRoleChange"), []);
  copyOverrides.screens["eviltwin.first"] = screen();
  assert.deepEqual(first(), []);
  delete copyOverrides.screens["eviltwin.first"];
  assert.deepEqual(first(), ["eviltwin_to_evil", "eviltwin_to_good"]);
});
