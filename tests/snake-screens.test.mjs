import test from "node:test";
import assert from "node:assert/strict";
import {
  editSnakeField,
  snakeNightTabs,
  liveSnakeCopy,
  snakeScreens,
  unlinkDeletedCards,
} from "../plugins/storyteller-assistant/copy/nightScreens";
import {
  areCopyOverridesEqual,
  getProjectCopyOverrides,
  parseCopyImport,
  serializeCopyExport,
} from "../plugins/storyteller-assistant/copy/storage";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { getProjectCueConfig } from "../plugins/storyteller-assistant/cue/storage";

const [choose, demon, charmer] = snakeScreens;
const players = [
  { role: { id: "imp", name: "小恶魔", team: "demon" } },
  { role: { id: "philosopher", name: "哲学家", team: "townsfolk" } },
];
const roles = new Map(players.map(({ role }) => [role.id, role]));
const step = {
  roleId: "snakecharmer",
  actorIndexes: [0],
  sourceRoleId: "philosopher",
};
const notify = {
  kind: "snakecharmer",
  stage: "newDemon",
  actorIndex: 0,
  targetIndex: 1,
  newDemonAlignment: "good",
  newCharmerAlignment: "evil",
};
const libraryCards = getProjectCueConfig().cards;
const cards = (copyOverrides, followUpNotify, phase = "firstNight") =>
  buildStepPresetCards({
    copyOverrides,
    phase,
    step,
    players,
    roles,
    libraryCards,
    selection: { followUpNotify },
  });
const copy = (copyOverrides, follow, phase, healthStatus) =>
  liveSnakeCopy(
    { ...step, healthStatus },
    follow,
    { copyOverrides, phase },
    players,
    roles,
    (i) => i + 1 + "号",
  );

test("共用屏可从空卡开始，分夜覆盖、状态关联与导出导入互相隔离", () => {
  const before = unlinkDeletedCards(getProjectCopyOverrides(), new Set([choose.card]));
  const draft = {
    ...before,
    screens: {
      [choose.id]: {
        common: {
          cards: [{ id: choose.card }],
          poisoned: "inactiveAbilityAlert",
          drunk: "",
        },
        otherNight: { cards: [], title: "其他夜", guide: "请{{actor}}选择" },
      },
    },
  };
  const saved = parseCopyImport(serializeCopyExport(draft)).overrides;
  assert.ok(areCopyOverridesEqual(saved, draft));
  assert.ok(!areCopyOverridesEqual(saved, before));
  assert.deepEqual(cards(before), []);
  assert.equal(cards(saved)[0].sourceCardId, choose.card);
  assert.deepEqual(cards(saved, null, "otherNight"), []);
  assert.equal(copy(saved, null, "otherNight").guide, "请1号选择");
  assert.equal(
    copy(saved, null, "firstNight").guide,
    before.roles.snakecharmer.firstNightReminder,
  );
  assert.equal(copy(saved, null, "firstNight", "drunk").alert, "");
  assert.ok(copy(saved, null, "firstNight", "poisoned").alert);
  assert.equal(cards(saved, notify)[0].sourceCardId, demon.card);
});

test("多卡排序、特殊角色阵营、说书人提醒与共享卡库隔离", () => {
  const before = getProjectCopyOverrides();
  const draft = {
    ...before,
    screens: {
      [demon.id]: {
        common: {
          hint: "私密{{actor}}",
          cards: [
            { id: "extra", content: "{{targetRole}}" },
            { id: demon.card, content: "收到{{alignment}}{{alignedRole}}" },
          ],
        },
      },
    },
  };
  const saved = parseCopyImport(serializeCopyExport(draft)).overrides;
  const list = cards(saved, notify);
  assert.deepEqual(
    list.map((c) => c.sourceCardId),
    ["extra", demon.card],
  );
  assert.equal(list[0].content, "小恶魔");
  assert.match(list[1].content, /收到.*善良.*小恶魔/);
  assert.doesNotMatch(JSON.stringify(list), /私密/);
  assert.equal(copy(saved, notify, "firstNight").hint, "私密1号");
  assert.doesNotMatch(cards(before, notify)[0].content, /收到/);
  const old = { ...notify, stage: "oldDemon" };
  assert.equal(cards(saved, old)[0].sourceCardId, charmer.card);
  assert.match(cards(saved, old)[0].content, /邪恶.*\n.*哲学家/);
  assert.equal(cards(saved, old)[0].roles[0].id, "philosopher");
  assert.match(copy(saved, old, "otherNight").guide, /邪恶.*哲学家/);
});

test("按夜间流程顺序生成标签，屏幕数量或顺序不同才拆分", () => {
  const base = getProjectCopyOverrides();
  const labels = (options) =>
    snakeNightTabs(base, options).map((tab) => tab.label);
  assert.deepEqual(labels(), ["选择目标", "告知新恶魔", "唤醒原恶魔"]);
  assert.deepEqual(
    labels({ firstNight: [choose], otherNight: [choose, demon] }),
    ["首夜·选择目标", "其他夜·选择目标", "其他夜·告知新恶魔"],
  );
  assert.equal(labels({ otherNight: [choose, charmer, demon] }).length, 6);
});

test("旧分夜指引、提醒和卡片差异独立显示，编辑不会串夜", () => {
  const base = { ...getProjectCopyOverrides(), screens: {} };
  const legacy = structuredClone(base);
  legacy.roles.snakecharmer.otherNightReminder = "旧他夜指引";
  assert.equal(snakeNightTabs(legacy).length, 6);
  const changed = editSnakeField(
    legacy,
    choose,
    "firstNight",
    "guide",
    "新首夜指引",
  );
  assert.equal(copy(changed, null, "otherNight").guide, "旧他夜指引");
  assert.equal(copy(changed, null, "firstNight").guide, "新首夜指引");
  for (const [field, value] of [
    ["hint", "单夜提示"],
    ["poisoned", ""],
    ["cards", [{ id: choose.card }]],
  ]) {
    const separate = editSnakeField(base, choose, "otherNight", field, value);
    assert.equal(snakeNightTabs(separate).length, 6);
    const same = editSnakeField(separate, choose, "firstNight", field, value);
    assert.equal(snakeNightTabs(same).length, 3);
  }
  assert.equal(
    snakeNightTabs(editSnakeField(base, demon, "firstNight", "cards", []))
      .length,
    6,
  );
});

test("两夜独立配置相同后自动合并，再编辑同步生效并保留未改字段", () => {
  let draft = getProjectCopyOverrides();
  for (const phase of ["firstNight", "otherNight"]) {
    draft = editSnakeField(draft, demon, phase, "hint", "同一提醒");
    draft = editSnakeField(draft, demon, phase, "cards", []);
  }
  assert.equal(snakeNightTabs(draft)[1].scope, "common");
  draft = editSnakeField(draft, demon, "common", "hint", "两夜更新");
  draft = editSnakeField(draft, choose, "common", "guide", "两夜选择");
  const saved = parseCopyImport(serializeCopyExport(draft)).overrides;
  for (const phase of ["firstNight", "otherNight"]) {
    assert.equal(copy(saved, notify, phase).hint, "两夜更新");
    assert.equal(copy(saved, null, phase).guide, "两夜选择");
    assert.deepEqual(cards(saved, notify, phase), []);
  }
});
