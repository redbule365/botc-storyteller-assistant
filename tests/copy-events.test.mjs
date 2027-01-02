import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ROLE_COPY_MAP,
  DEFAULT_UI_ITEMS,
  DEFAULT_UI_ITEM_MAP,
  HELPER_UI_OWNER_MAP,
  ROLE_HELPER_UI_ITEMS_MAP,
  SUPPORTED_EDITIONS,
} from "../plugins/storyteller-assistant/copy/defaults";
import { events, eventOwners } from "../plugins/storyteller-assistant/copy/events";
import { editorViews } from "../plugins/storyteller-assistant/copy-admin/editorViews";
import { searchCopy } from "../plugins/storyteller-assistant/copy-admin/copySearch";
import {
  normalizeCopyOverrides,
  persistCopyOverridesToProject,
  resolveUiCopy,
} from "../plugins/storyteller-assistant/copy/storage";
import { buildStepPresetCards } from "../plugins/storyteller-assistant/cue/stepPresets";
import { getProjectCueConfig } from "../plugins/storyteller-assistant/cue/storage";

test("即时事件完整登记，字段只在一处编辑，关联角色有效", () => {
  assert.equal(SUPPORTED_EDITIONS.length, 15);
  assert.equal(Object.keys(DEFAULT_ROLE_COPY_MAP).length, 137);
  assert.equal(new Set(events.map((e) => e.id)).size, 24);
  assert.equal(events.flatMap((e) => e.keys).length, Object.keys(eventOwners).length);
  for (const { keys, roles, id } of events) {
    assert.ok(keys.length && roles.length);
    for (const role of roles) assert.ok(DEFAULT_ROLE_COPY_MAP[role], role);
    for (const key of keys) {
      assert.ok(DEFAULT_UI_ITEM_MAP[key], key);
      assert.deepEqual(HELPER_UI_OWNER_MAP[key], { kind: "event", id });
      const overrides = normalizeCopyOverrides({ ui: { [key]: "测试文本" } });
      assert.equal(resolveUiCopy(overrides, key), "测试文本");
    }
  }
  for (const item of DEFAULT_UI_ITEMS.filter((i) => i.group === "instant")) {
    assert.ok(eventOwners[item.key], item.key);
  }
  for (const helpers of Object.values(ROLE_HELPER_UI_ITEMS_MAP)) {
    assert.ok(helpers.every((h) => !eventOwners[h.key]));
  }
});

test("按两个角色搜索都命中同一疯狂处决，旧双子字段归属正确", () => {
  const raw = events.find((e) => e.id === "madness");
  const item = {
    kind: "event",
    uid: "event:madness",
    title: raw.label,
    raw,
    subtitle: raw.roles.map((id) => DEFAULT_ROLE_COPY_MAP[id].name).join(" · "),
  };
  for (const name of ["洗脑师", "畸形秀演员"]) {
    assert.equal(
      searchCopy(
        [item],
        [],
        name,
        {},
        () => [],
        () => "",
      )[0].uid,
      item.uid,
    );
  }
  assert.equal(eventOwners.instantEvilTwinIntroDay.id, "twinRepair");
  assert.equal(eventOwners.instantEvilTwinRoleChangeNight.id, "twinChange");
  assert.equal(HELPER_UI_OWNER_MAP.potentialEndDemonDeadTwin.id, "eviltwin");
});

test("首夜和其他夜合并为夜间唤醒，专属提醒整合进指引，空卡片列表不回退", () => {
  const raw = DEFAULT_ROLE_COPY_MAP.empath;
  const helpers = ROLE_HELPER_UI_ITEMS_MAP.empath || [];
  const views = (overrides) =>
    editorViews({ kind: "role", raw }, helpers, normalizeCopyOverrides(overrides), []);
  const nightViews = views({});
  assert.equal(nightViews.length, 1);
  assert.equal(nightViews[0].id, "night");
  assert.equal(nightViews[0].label, "夜间唤醒");
  assert.deepEqual(nightViews[0].keys, ["firstNightReminder", "otherNightReminder"]);
  assert.equal(nightViews[0].fieldMeta.firstNightReminder.phase, "firstNight");
  assert.equal(nightViews[0].fieldMeta.otherNightReminder.phase, "otherNight");
  assert.equal(nightViews[0].fieldMeta.firstNightReminder.cards, "empath.firstNight");
  assert.equal(nightViews[0].fieldMeta.otherNightReminder.cards, "empath.otherNight");
  assert.equal(nightViews[0].fieldMeta.firstNightReminder.hintScreen, "empath.firstNight");
  assert.equal(nightViews[0].fieldMeta.otherNightReminder.hintScreen, "empath.otherNight");
  assert.ok(!nightViews.some((v) => v.id === "hint"));

  // 带专属提醒的角色不生成独立“专属提醒”页签，直接整合到对应指引视图
  const impRaw = DEFAULT_ROLE_COPY_MAP.imp;
  const impHelpers = ROLE_HELPER_UI_ITEMS_MAP.imp || [];
  const impViews = editorViews({ kind: "role", raw: impRaw }, impHelpers, normalizeCopyOverrides({}), []);
  assert.ok(!impViews.some((v) => v.id === "hint"));
  assert.equal(impViews[0].id, "night");
  assert.ok(impViews[0].hints.length > 0);

  // 空卡片列表不回退，且与自定义专属提醒共存
  const copyOverrides = normalizeCopyOverrides({
    screens: {
      "empath.firstNight": { common: { cards: [], hint: "检查邻座是否醉毒" } },
      "field.setupEvilTwinHint": { common: { hint: "开局前先确认阵营" } },
    },
  });
  assert.equal(copyOverrides.screens["empath.firstNight"].common.hint, "检查邻座是否醉毒");
  assert.equal(copyOverrides.screens["field.setupEvilTwinHint"].common.hint, "开局前先确认阵营");
  const libraryCards = getProjectCueConfig().cards;
  const cards = (phase) =>
    buildStepPresetCards({
      phase,
      step: { roleId: raw.id, actorIndexes: [0] },
      selection: {},
      players: [{ role: raw }],
      libraryCards,
      copyOverrides,
    });
  assert.deepEqual(cards("firstNight"), []);
  assert.equal(cards("otherNight")[0].sourceCardId, "empath_num");
});

test("即时事件与洗脑跟进的卡片关联被保留，旧版接口丢弃 screens 时拒绝静默覆盖", async () => {
  const input = {
    screens: {
      "eviltwin.introduce": { common: { cards: [{ id: "you_are" }] } },
      "eviltwin.notifyRoleChange": { common: { cards: [{ id: "role_change_notify" }] } },
      "cerenovus.followUp": { common: { cards: [{ id: "mad_as" }] } },
    },
  };
  const normalized = normalizeCopyOverrides(input);
  assert.deepEqual(normalized.screens["eviltwin.introduce"].common.cards, [{ id: "you_are" }]);
  assert.deepEqual(normalized.screens["eviltwin.notifyRoleChange"].common.cards, [
    { id: "role_change_notify" },
  ]);
  assert.deepEqual(normalized.screens["cerenovus.followUp"].common.cards, [{ id: "mad_as" }]);

  const originalFetch = globalThis.fetch;
  try {
    // 模拟旧版 devServerMiddleware 丢弃 screens 字段
    globalThis.fetch = async () => ({
      ok: true,
      async json() {
        return {
          ok: true,
          filePath: "plugins/storyteller-assistant/copy/overrides.json",
          overrides: { version: 1, updatedAt: "2027-01-01T00:00:00.000Z", roles: {}, system: {}, ui: {} },
        };
      },
    });
    await assert.rejects(
      () => persistCopyOverridesToProject(normalized),
      /screens 字段/,
    );

    // 新版 devServerMiddleware 原样返回 screens 时正常保存
    globalThis.fetch = async () => ({
      ok: true,
      async json() {
        return {
          ok: true,
          filePath: "plugins/storyteller-assistant/copy/overrides.json",
          overrides: {
            version: 1,
            updatedAt: "2027-01-01T00:00:01.000Z",
            roles: {},
            system: {},
            ui: {},
            screens: normalized.screens,
          },
        };
      },
    });
    const saved = await persistCopyOverridesToProject(normalized);
    assert.deepEqual(saved.overrides.screens["eviltwin.introduce"].common.cards, [
      { id: "you_are" },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("devServerMiddleware 保存时保留 roles/system/ui 中的空字符串（清空不显示）", async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const { sanitizeOverridesPayload } = require("../plugins/storyteller-assistant/copy-admin/devServerMiddleware.js");
  const sanitized = sanitizeOverridesPayload({
    roles: {
      washerwoman: { ability: "", firstNightReminder: "   " },
    },
    system: {
      minioninfo: { roleName: "", reminder: "" },
    },
    ui: {
      instantMutantDetail: "",
      instantCerenovusDetail: "   ",
    },
  });
  assert.equal(sanitized.roles.washerwoman.ability, "");
  assert.equal(sanitized.roles.washerwoman.firstNightReminder, "");
  assert.equal(sanitized.system.minioninfo.roleName, "");
  assert.equal(sanitized.system.minioninfo.reminder, "");
  assert.equal(sanitized.ui.instantMutantDetail, "");
  assert.equal(sanitized.ui.instantCerenovusDetail, "");
});

test("删除槽位后持久化保留 removed，实局解析返回空串且搜索不再命中", async () => {
  const {
    countCopyOverrides,
    isSlotRemoved,
    resolveRoleAbility,
    resolveRoleReminder,
    resolveSystemStepCopy,
    resolveUiCopy,
  } = await import("../plugins/storyteller-assistant/copy/storage.js");
  const { searchCopy } = await import(
    "../plugins/storyteller-assistant/copy-admin/copySearch.js"
  );
  const { DEFAULT_UI_ITEM_MAP } = await import(
    "../plugins/storyteller-assistant/copy/defaults.js"
  );
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const { sanitizeOverridesPayload } = require(
    "../plugins/storyteller-assistant/copy-admin/devServerMiddleware.js",
  );

  const normalized = normalizeCopyOverrides({
    removed: [
      "ui:instantMutantDetail",
      "role:washerwoman.firstNightReminder",
      "system:minion-info.reminder",
      "ui:nonExistentKey",
      "ui:instantMutantDetail",
    ],
  });
  assert.deepEqual(normalized.removed, [
    "role:washerwoman.firstNightReminder",
    "system:minion-info.reminder",
    "ui:instantMutantDetail",
  ]);
  assert.equal(isSlotRemoved(normalized, "ui:instantMutantDetail"), true);
  assert.equal(countCopyOverrides(normalized).removed, 3);
  assert.equal(countCopyOverrides(normalized).total, 3);

  const sanitized = sanitizeOverridesPayload(normalized);
  assert.deepEqual(sanitized.removed, normalized.removed);

  assert.equal(resolveUiCopy(normalized, "instantMutantDetail"), "");
  assert.equal(resolveRoleReminder(normalized, "washerwoman", "firstNight"), "");
  assert.notEqual(resolveRoleAbility(normalized, "washerwoman"), "");
  assert.equal(resolveSystemStepCopy(normalized, "minion-info").reminder, "");
  assert.notEqual(resolveSystemStepCopy(normalized, "minion-info").roleName, "");

  const mutantDetail = DEFAULT_UI_ITEM_MAP.instantMutantDetail;
  const items = [
    {
      kind: "ui",
      uid: "ui:instantMutantDetail",
      title: mutantDetail.label,
      subtitle: "即时事件",
      codeId: mutantDetail.key,
      raw: mutantDetail,
    },
  ];
  const hits = searchCopy(
    items,
    [],
    "不可对自己是外来者",
    normalized,
    () => [],
    (k) => resolveUiCopy(normalized, k),
  );
  assert.equal(hits.length, 0);
});

test("即时事件中的异常状态统一为单条状态栏，不混入主指引", () => {
  const artist = events.find((e) => e.id === "artist");
  assert.deepEqual(artist.views[0].keys, [
    "instantArtistPrompt",
    "instantArtistNotePlaceholder",
  ]);
  assert.deepEqual(artist.views[0].statusBars, ["instantArtistHealthWarning"]);
  assert.deepEqual(artist.keys, [
    "instantArtistPrompt",
    "instantArtistNotePlaceholder",
    "instantArtistHealthWarning",
  ]);

  const sweetheart = events.find((e) => e.id === "sweetheart");
  assert.deepEqual(sweetheart.views[0].keys, [
    "instantSweetheartTitle",
    "instantSweetheartPickPrompt",
  ]);
  assert.deepEqual(sweetheart.views[0].statusBars, ["instantSweetheartHealthWarning"]);
});
