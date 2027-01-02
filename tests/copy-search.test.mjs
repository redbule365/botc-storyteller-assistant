import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import compiler from "vue-template-compiler";
import { searchCopy, focusMatch } from "../plugins/storyteller-assistant/copy-admin/copySearch";

const role = {
  uid: "role:imp", kind: "role", title: "小恶魔", codeId: "imp",
  raw: {
    id: "imp", defaultAbility: "原始能力", hasOtherNight: true,
    defaultOtherNightReminder: "原始指引", defaultFirstNightReminder: "隐藏指引",
  },
};
const helper = { key: "impGuide", label: "角色提示" };
const items = [
  { uid: "ui:tip", kind: "ui", title: "提示", raw: { key: "tip" } },
  role,
  { uid: "system:start", kind: "system", raw: { id: "start", defaultReminder: "系统提醒" } },
];
const card = {
  id: "demo", title: "信息",
  content: '<span style="color: red">{{seat}}</span>是你的<span>爪牙</span>',
};
const find = keyword => searchCopy(items, [card], keyword, {
  roles: { imp: { ability: "", otherNightReminder: "新的指引" } },
  system: {},
}, item => item === role ? [helper] : [], key => key === "tip" ? "小恶魔提示" : "新的提示");

test("只匹配当前可编辑文案，保留角色名优先和辅助 Key 搜索", () => {
  assert.deepEqual(find("原始"), []);
  assert.deepEqual(find("隐藏"), []);
  assert.equal(find("小恶魔")[0].uid, role.uid);
  assert.equal(find("IMPGUIDE")[0].helper, helper);
  assert.deepEqual(find("新的").map(hit => hit.id), ["editor-on-reminder", "editor-helper-impGuide"]);
  assert.equal(find("指引")[0].phase, "otherNight");
  assert.equal(find("系统提醒")[0].id, "editor-system-reminder");
  assert.equal(find("小恶魔")[1].id, "editor-ui-text");
});

test("亮牌忽略颜色标签并定位到编辑框中的原文", () => {
  assert.deepEqual(find("color"), []);
  assert.equal(find("信息")[0].id, "title");
  const [hit] = find("是你的爪牙");
  assert.equal(hit.match, "是你的爪牙");
  let selected;
  focusMatch({
    closest: () => null, focus() {}, scrollIntoView() {},
    setSelectionRange(start, end) { selected = card.content.slice(start, end); },
  }, hit);
  assert.equal(selected, "是你的");
  const [colored] = find("爪牙");
  assert.equal(card.content.slice(colored.startOffset, colored.endOffset), "爪牙");
  const [seat] = find("{{seat}}");
  assert.equal(card.content.slice(seat.startOffset, seat.endOffset), "{{seat}}");
});

test("文案与亮牌后台模板均可编译", () => {
  for (const file of ["CopyAdminApp", "CueCardsAdmin", "SnakeFlow"]) {
    const url = new URL(`../plugins/storyteller-assistant/copy-admin/${file}.vue`, import.meta.url);
    const { template } = compiler.parseComponent(readFileSync(url, "utf8"));
    assert.deepEqual(compiler.compile(template.content).errors, []);
  }
});
