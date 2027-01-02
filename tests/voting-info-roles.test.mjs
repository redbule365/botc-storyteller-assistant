import test from "node:test";
import assert from "node:assert/strict";
import { evaluateVotingInfo } from "../plugins/storyteller-assistant/engine/roles/votingInfo";
import {
  DEFAULT_ROLE_COPY_MAP,
  ROLE_HELPER_UI_ITEMS_MAP,
} from "../plugins/storyteller-assistant/copy/defaults";
import { editorViews } from "../plugins/storyteller-assistant/copy-admin/editorViews";

const seat = (id, team) => ({ id, role: { id, team }, reminders: [] });
function info(roleId, entries, effects = [], vortox = false, copyOverrides = null) {
  const actor = seat(roleId, "townsfolk");
  actor.reminders = effects.map((effect) => ({
    effect,
    role: "test",
    name: effect,
  }));
  const players = [
    actor,
    seat("recluse", "outsider"),
    seat("imp", "demon"),
    seat("spy", "minion"),
  ];
  if (vortox) players.push(seat("vortox", "demon"));
  return evaluateVotingInfo({
    roleId,
    actor,
    players,
    roles: new Map(),
    previousDayNominations: entries,
    copyOverrides,
  });
}
const vote = (voterKeys, nominatorKey = "imp", voteStatus = "locked") => ({
  voterKeys,
  nominatorKey,
  nomineeIndex: 1,
  voteStatus,
});

test("卖花女孩只读锁票，区分无计票与无人投票", () => {
  const flower = (entries) => info("flowergirl", entries);
  assert.match(flower([]).details[0], /无计票/);
  const no = flower([vote(["imp"], "spy", "skipped"), vote([])]);
  assert.equal(no.result, "否");
  assert.match(no.details[0], /1次计票/);
  const yes = flower([vote([]), vote(["imp", "recluse"])]);
  assert.equal(yes.result, "是");
  assert.match(yes.details[0], /第2次提名：恶魔 3号/);
  assert.match(yes.warnings.join(), /陌客/);
});

test("城镇公告员统计未计票提名，提示陌客与间谍", () => {
  const crier = (entries) => info("towncrier", entries);
  assert.match(crier([]).details[0], /无提名/);
  assert.equal(crier([vote(["spy"])]).result, "否");
  const yes = crier([vote([], "spy", "skipped"), vote([], "recluse")]);
  assert.equal(yes.result, "是");
  assert.match(yes.details[0], /爪牙 4号 提名 2号/);
  assert.match(yes.warnings.join(), /间谍/);
  assert.match(yes.warnings.join(), /陌客/);
});

for (const id of ["flowergirl", "towncrier"]) {
  test(id + " 醉毒、涡流不改变客观信息，且状态提示不混入辅助记录", () => {
    const result = info(
      id,
      [vote(["imp"], "spy")],
      ["drunk", "poisoned"],
      true,
    );
    assert.equal(result.result, "是");
    for (const word of ["状态异常", "必须给假信息"])
      assert.ok(!result.warnings.join().includes(word));
  });
}

test("卖花女孩与城镇公告员辅助记录支持后台自定义文案与旧键兼容", () => {
  const customFlower = info("flowergirl", [vote(["imp", "recluse"])], [], false, {
    ui: {
      helperFlowergirlHeadline: "【结果】{{result}}",
      helperFlowergirlVoteDetail: "第{{nominationIndex}}轮 {{seat}} 举手",
      helperFlowergirlRecluseWarning: "注意{{seat}}陌客",
    },
  });
  assert.equal(customFlower.headline, "【结果】是");
  assert.deepEqual(customFlower.details, ["第1轮 3号 举手"]);
  assert.deepEqual(customFlower.warnings, ["注意2号陌客"]);

  // 清空明细不影响客观结果
  const clearedDetail = info("towncrier", [vote([], "spy")], [], false, {
    ui: {
      helperTowncrierNominationDetail: "",
    },
  });
  assert.equal(clearedDetail.result, "是");
  assert.equal(clearedDetail.headline, "爪牙提名 · 客观结果 是");
  assert.deepEqual(clearedDetail.details, []);

  // 兼容旧版 helperVotingHeadline 覆盖
  const legacy = info("flowergirl", [], [], false, {
    ui: {
      helperVotingHeadline: "旧版 {{roleLabel}}={{result}}",
    },
  });
  assert.equal(legacy.headline, "旧版 恶魔投票=否");
});

test("后台将辅助记录挂在卖花女孩与城镇公告员角色下并命名为辅助记录", () => {
  for (const roleId of ["flowergirl", "towncrier"]) {
    const helpers = ROLE_HELPER_UI_ITEMS_MAP[roleId] || [];
    assert.equal(helpers.length, 6);
    const views = editorViews(
      { kind: "role", raw: DEFAULT_ROLE_COPY_MAP[roleId] },
      helpers,
      { roles: {}, screens: {}, ui: {} },
      [],
    );
    const nightView = views.find((v) => v.id === "night");
    assert.ok(nightView);
    assert.equal(nightView.hintsLabel, "辅助记录");
    assert.equal(nightView.hints.length, 6);
  }
});
