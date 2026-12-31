import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(
  new URL("../src/components/Player.vue", import.meta.url),
  "utf8",
);
const methods = new Function(
  `return {${source.slice(
    source.indexOf("    removeReminder(reminder) {"),
    source.indexOf("    reminderFontSize(name) {"),
  )}}`,
)();

function setup() {
  const circle = {};
  const listeners = new Map();
  const node = () => ({
    style: {},
    classList: {
      values: new Set(),
      add(value) {
        this.values.add(value);
      },
      remove(value) {
        this.values.delete(value);
      },
    },
    closest: () => circle,
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 50, height: 50 }),
    querySelectorAll: () => [],
    appendChild() {},
    remove() {},
    cloneNode: () => node(),
  });
  const token = node();
  const target = node();
  target.dataset = { playerIndex: "1" };
  const reminder = {
    role: "poisoner",
    name: "中毒",
    effect: "poisoned",
    storytellerNight: 2,
  };
  const other = { role: "custom", name: "备注" };
  const players = [{ reminders: [other, reminder] }, { reminders: [other] }];
  const commits = [];
  const ctx = {
    ...methods,
    player: players[0],
    players,
    $el: token,
    grimoire: { isPublic: false },
    closeMenu() {},
    updatePlayer(property, value) {
      this.player[property] = value;
    },
    $store: {
      commit(type, payload) {
        commits.push(type);
        payload.player[payload.property] = payload.value;
      },
    },
  };
  let hit = target;
  globalThis.window = {
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name),
  };
  globalThis.document = {
    createElement: node,
    body: node(),
    elementFromPoint: () => (hit ? { closest: () => hit } : null),
  };
  globalThis.getComputedStyle = () => ({ fontSize: "16px" });
  const event = (extra = {}) => ({
    pointerId: 1,
    pointerType: "touch",
    clientX: 20,
    clientY: 30,
    currentTarget: token,
    preventDefault() {},
    ...extra,
  });
  ctx.onReminderPointerDown(event(), reminder);
  const move = (extra) =>
    listeners.get("pointermove")(event({ clientX: 100, ...extra }));
  const end = (name = "pointerup") =>
    listeners.get(name)(event({ clientX: 100 }));
  return {
    ctx,
    players,
    reminder,
    other,
    commits,
    listeners,
    target,
    move,
    end,
    setHit: (value) => {
      hit = value;
    },
  };
}

test("reminder 拖动转移完整数据，保留其他标记，拖后 click 不删除", () => {
  const h = setup();
  h.move();
  assert.ok(h.target.classList.values.has("reminder-drop-target"));
  h.end();
  assert.deepEqual(h.players[0].reminders, [h.other]);
  assert.equal(h.players[1].reminders[1], h.reminder);
  h.ctx.removeReminder(h.reminder);
  assert.deepEqual(h.players[0].reminders, [h.other]);
  assert.equal(h.listeners.size, 0);
  assert.equal(h.target.classList.values.size, 0);
});

test("轻点保留原有删除行为", () => {
  const h = setup();
  h.move({ clientX: 22 });
  h.end();
  assert.equal(h.commits.length, 0);
  h.ctx.removeReminder(h.reminder);
  assert.deepEqual(h.players[0].reminders, [h.other]);
});

test("空白、原座位、触控取消和窗口失焦不转移、不误删", () => {
  for (const mode of ["blank", "self", "pointercancel", "blur"]) {
    const h = setup();
    h.move();
    if (mode === "blank") h.setHit(null);
    if (mode === "self") h.target.dataset.playerIndex = "0";
    if (mode === "blur") h.listeners.get("blur")();
    else h.end(mode === "pointercancel" ? mode : "pointerup");
    h.ctx.removeReminder(h.reminder);
    assert.deepEqual(h.players[0].reminders, [h.other, h.reminder]);
    assert.equal(h.commits.length, 0);
    assert.equal(h.listeners.size, 0);
  }
});

test("拖动中标记被清理或公开魔典时不恢复标记", () => {
  for (const mode of ["removed", "public"]) {
    const h = setup();
    h.move();
    if (mode === "removed") h.players[0].reminders = [];
    else h.ctx.grimoire.isPublic = true;
    h.end();
    assert.equal(h.commits.length, 0);
  }
});

test("其他触点不能移动或结束当前拖拽", () => {
  const h = setup();
  h.move({ pointerId: 2 });
  assert.equal(h.ctx.suppressReminderClick, false);
  h.move();
  h.end();
  assert.equal(h.players[1].reminders[1], h.reminder);
});
