const test = require("node:test");
const assert = require("node:assert/strict");

const {
  generateNightSteps,
  getRoleById,
  createDefaultPlayers,
  SCRIPT,
} = require("../night_flow_data.js");

test("creates 7 default seats for the smallest supported game", () => {
  const players = createDefaultPlayers(7);

  assert.equal(players.length, 7);
  assert.equal(players[0].name, "玩家 1");
  assert.equal(players[6].seat, 7);
});

test("rejects unsupported player counts", () => {
  assert.throws(() => createDefaultPlayers(6), /7-15/);
  assert.throws(() => createDefaultPlayers(16), /7-15/);
});

test("generates first night steps only for roles assigned in the grimoire", () => {
  const players = [
    { id: "p1", name: "阿一", seat: 1, roleId: "clockmaker" },
    { id: "p2", name: "阿二", seat: 2, roleId: "dreamer" },
    { id: "p3", name: "阿三", seat: 3, roleId: "witch" },
    { id: "p4", name: "阿四", seat: 4, roleId: "fanggu" },
    { id: "p5", name: "阿五", seat: 5, roleId: "" },
  ];

  const steps = generateNightSteps(players, "first");

  assert.deepEqual(
    steps.map(step => step.roleId),
    ["minion_info", "demon_info", "witch", "clockmaker", "dreamer"],
  );
  assert.equal(steps.some(step => step.roleId === "mathematician"), false);
  assert.match(steps.find(step => step.roleId === "dreamer").target, /阿二/);
});

test("generates other night steps and excludes first-night-only roles", () => {
  const players = [
    { id: "p1", name: "阿一", seat: 1, roleId: "clockmaker" },
    { id: "p2", name: "阿二", seat: 2, roleId: "dreamer" },
    { id: "p3", name: "阿三", seat: 3, roleId: "mathematician" },
    { id: "p4", name: "阿四", seat: 4, roleId: "pithag" },
    { id: "p5", name: "阿五", seat: 5, roleId: "vortox" },
  ];

  const steps = generateNightSteps(players, "other");

  assert.deepEqual(
    steps.map(step => step.roleId),
    ["pithag", "vortox", "dreamer", "mathematician"],
  );
  assert.equal(steps.some(step => step.roleId === "clockmaker"), false);
});

test("matches townsquare Sects & Violets role ids and relative order", () => {
  const players = [
    { id: "p1", name: "甲", seat: 1, roleId: "philosopher" },
    { id: "p2", name: "乙", seat: 2, roleId: "snakecharmer" },
    { id: "p3", name: "丙", seat: 3, roleId: "eviltwin" },
    { id: "p4", name: "丁", seat: 4, roleId: "cerenovus" },
    { id: "p5", name: "戊", seat: 5, roleId: "pithag" },
    { id: "p6", name: "己", seat: 6, roleId: "fanggu" },
    { id: "p7", name: "庚", seat: 7, roleId: "nodashii" },
    { id: "p8", name: "辛", seat: 8, roleId: "vortox" },
  ];

  assert.deepEqual(
    generateNightSteps(players, "first").map(step => step.roleId),
    ["philosopher", "minion_info", "demon_info", "snakecharmer", "eviltwin", "cerenovus"],
  );

  assert.deepEqual(
    generateNightSteps(players, "other").map(step => step.roleId),
    ["philosopher", "snakecharmer", "cerenovus", "pithag", "fanggu", "nodashii", "vortox"],
  );
});

test("exposes Dreaming Spring roles with Chinese names", () => {
  assert.equal(SCRIPT.name, "梦殒春宵");
  assert.equal(getRoleById("cerenovus").name, "洗脑师");
  assert.equal(getRoleById("vortox").team, "恶魔");
});
