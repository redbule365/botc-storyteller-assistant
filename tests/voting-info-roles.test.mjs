import test from "node:test";
import assert from "node:assert/strict";
import { evaluateVotingInfo } from "../plugins/storyteller-assistant/engine/roles/votingInfo";

const seat = (id, team) => ({ id, role: { id, team }, reminders: [] });
function info(roleId, entries, effects = [], vortox = false) {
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
  test(id + " 醉毒、涡流不改变客观信息", () => {
    const result = info(
      id,
      [vote(["imp"], "spy")],
      ["drunk", "poisoned"],
      true,
    );
    assert.equal(result.result, "是");
    for (const word of ["醉酒", "中毒", "必须给假信息"])
      assert.ok(result.warnings.join().includes(word));
  });
}
