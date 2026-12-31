import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBlindDrawDeck,
  buildDefaultDisguiseMap,
  getBlindDrawOrder,
  getDisguiseCandidates,
  getDisguiseRequirements,
  resolveBlindDrawAssignments,
} from "../src/blindDrawBag.js";
import playersModule from "../src/store/modules/players.js";
import { seatMarionetteNextToDemon } from "../src/marionette.js";

test("blind draw wraps from the chosen seat and keeps excluded seats out", () => {
  const eligible = [1, 2, 4, 5, 6, 7];
  assert.deepEqual(getBlindDrawOrder(eligible, 4), [4, 5, 6, 7, 1, 2]);
  assert.deepEqual(getBlindDrawOrder(eligible, 7), [7, 1, 2, 4, 5, 6]);
  assert.deepEqual(getBlindDrawOrder(eligible, 0), [1, 2, 4, 5, 6, 7]);
  assert.deepEqual(getBlindDrawOrder(eligible, 1), eligible);
});

const makeRoles = () =>
  new Map([
    ["washerwoman", { id: "washerwoman", name: "洗衣妇", team: "townsfolk" }],
    ["librarian", { id: "librarian", name: "图书管理员", team: "townsfolk" }],
    ["investigator", { id: "investigator", name: "调查员", team: "townsfolk" }],
    ["chef", { id: "chef", name: "厨师", team: "townsfolk" }],
    ["empath", { id: "empath", name: "共情者", team: "townsfolk" }],
    ["drunk", { id: "drunk", name: "酒鬼", team: "outsider" }],
    ["lunatic", { id: "lunatic", name: "疯子", team: "outsider" }],
    ["butler", { id: "butler", name: "管家", team: "outsider" }],
    ["poisoner", { id: "poisoner", name: "投毒者", team: "minion" }],
    ["marionette", { id: "marionette", name: "提线木偶", team: "minion" }],
    ["imp", { id: "imp", name: "小恶魔", team: "demon" }],
    ["pukka", { id: "pukka", name: "普卡", team: "demon" }],
  ]);

test("disguise requirements and candidates filter out-of-play roles properly", () => {
  const roles = makeRoles();
  const selected = ["washerwoman", "librarian", "drunk", "lunatic", "marionette", "imp"];

  const reqs = getDisguiseRequirements(selected, roles);
  assert.deepEqual(
    reqs.map((r) => r.roleId),
    ["drunk", "lunatic", "marionette"],
  );

  const drunkCandidates = getDisguiseCandidates(
    "drunk",
    selected,
    {},
    "drunk#0",
    roles,
  );
  assert.deepEqual(
    drunkCandidates.map((r) => r.id),
    ["investigator", "chef", "empath"],
  );

  const lunaticCandidates = getDisguiseCandidates(
    "lunatic",
    selected,
    {},
    "lunatic#0",
    roles,
  );
  assert.equal(lunaticCandidates[0].id, "imp");
  assert.deepEqual(
    lunaticCandidates.map((r) => r.id),
    ["imp", "pukka"],
  );

  const marionetteCandidates = getDisguiseCandidates(
    "marionette",
    selected,
    { "drunk#0": "chef" },
    "marionette#0",
    roles,
  );
  assert.equal(
    marionetteCandidates.some((r) => r.id === "chef"),
    false,
  );
  assert.equal(
    marionetteCandidates.some((r) => r.id === "butler"),
    true,
  );
});

test("buildDefaultDisguiseMap picks valid non-overlapping disguises", () => {
  const roles = makeRoles();
  const selected = ["washerwoman", "librarian", "drunk", "lunatic", "marionette", "imp"];
  const map = buildDefaultDisguiseMap(selected, roles, () => 0);

  assert.equal(map["drunk#0"], "investigator");
  assert.equal(map["lunatic#0"], "imp");
  assert.equal(map["marionette#0"], "chef");
});

test("buildBlindDrawDeck and resolveBlindDrawAssignments handle drunk, lunatic, and marionette neighbor rule", () => {
  const roles = makeRoles();
  const selected = [
    "washerwoman",
    "librarian",
    "drunk",
    "lunatic",
    "marionette",
    "imp",
  ];
  const disguiseMap = {
    "drunk#0": "investigator",
    "lunatic#0": "imp",
    "marionette#0": "chef",
  };

  const deck = buildBlindDrawDeck(selected, disguiseMap, () => 0.9999);
  assert.equal(deck.length, 6);

  const byActual = Object.fromEntries(deck.map((c) => [c.actualRoleId, c]));
  assert.equal(byActual.drunk.displayRoleId, "investigator");
  assert.equal(byActual.lunatic.displayRoleId, "imp");
  assert.equal(byActual.chef.isMarionettePlaceholder, true);

  // Seat layout (7 seats, seat 1 is a traveler skipped in draws):
  // 0: imp, 1: traveler (skipped), 2: chef (marionette placeholder), 3: drunk, 4: lunatic, 5: librarian, 6: washerwoman
  // Demon at seat 0 -> physical neighbors are seat 6 (washerwoman, good) and seat 1 (traveler, not in draws).
  const draws = [
    { playerIndex: 0, card: byActual.imp },
    { playerIndex: 2, card: byActual.chef },
    { playerIndex: 3, card: byActual.drunk },
    { playerIndex: 4, card: byActual.lunatic },
    { playerIndex: 5, card: byActual.librarian },
    { playerIndex: 6, card: byActual.washerwoman },
  ];

  const { assignments, marionetteSeats } = resolveBlindDrawAssignments(
    draws,
    7,
    roles,
    () => 0,
  );

  assert.deepEqual(marionetteSeats, [6]);

  const bySeat = Object.fromEntries(assignments.map((a) => [a.playerIndex, a]));
  assert.deepEqual(bySeat[0], { playerIndex: 0, roleId: "imp", gainedRoleId: "" });
  assert.deepEqual(bySeat[2], { playerIndex: 2, roleId: "chef", gainedRoleId: "" });
  assert.deepEqual(bySeat[3], {
    playerIndex: 3,
    roleId: "drunk",
    gainedRoleId: "investigator",
  });
  assert.deepEqual(bySeat[4], {
    playerIndex: 4,
    roleId: "lunatic",
    gainedRoleId: "imp",
  });
  assert.deepEqual(bySeat[6], {
    playerIndex: 6,
    roleId: "marionette",
    gainedRoleId: "washerwoman",
  });
});

test("marionette falls back to placeholder seat when demon has no good neighbor", () => {
  const roles = makeRoles();
  const deck = buildBlindDrawDeck(
    ["imp", "poisoner", "marionette"],
    { "marionette#0": "chef" },
    () => 0.9999,
  );
  const byActual = Object.fromEntries(deck.map((c) => [c.actualRoleId, c]));

  // 5-seat circle where seats 1 (evil) and 4 (traveler/empty) surround seat 0 so Demon has no good neighbors:
  const drawsNoGoodNeighbor = [
    { playerIndex: 0, card: byActual.imp },
    { playerIndex: 1, card: byActual.poisoner },
    { playerIndex: 2, card: byActual.chef },
  ];
  const { assignments, marionetteSeats } = resolveBlindDrawAssignments(
    drawsNoGoodNeighbor,
    5,
    roles,
    () => 0,
  );
  assert.deepEqual(marionetteSeats, [2]);
  const seat2 = assignments.find((a) => a.playerIndex === 2);
  assert.deepEqual(seat2, {
    playerIndex: 2,
    roleId: "marionette",
    gainedRoleId: "chef",
  });
});

test("players/bulkChangeRoles persists gainedRole even when base role id is unchanged", () => {
  const roles = makeRoles();
  const state = {
    players: [
      {
        name: "1号",
        role: roles.get("drunk"),
        gainedRole: roles.get("chef"),
        reminders: [],
        alignment: "good",
      },
      {
        name: "2号",
        role: {},
        gainedRole: {},
        reminders: [],
        alignment: "",
      },
    ],
  };

  playersModule.mutations.bulkChangeRoles(state, {
    assignments: [
      {
        playerIndex: 0,
        role: roles.get("drunk"),
        gainedRole: roles.get("empath"),
      },
      {
        playerIndex: 1,
        role: roles.get("marionette"),
        gainedRole: roles.get("washerwoman"),
      },
    ],
    preserveAlignment: false,
    roles,
  });

  assert.equal(state.players[0].role.id, "drunk");
  assert.equal(state.players[0].gainedRole.id, "empath");
  assert.equal(state.players[1].role.id, "marionette");
  assert.equal(state.players[1].gainedRole.id, "washerwoman");
  assert.equal(state.players[1].alignment, "evil");
});

test("lilmonsta is excluded from blind draw deck and marionette sits next to a minion", () => {
  const roles = makeRoles();
  roles.set("lilmonsta", { id: "lilmonsta", name: "小怪宝", team: "demon" });
  roles.set("scarletwoman", {
    id: "scarletwoman",
    name: "红唇女郎",
    team: "minion",
  });

  // 5 seated players + lilmonsta = 6 selected roles
  const selected = [
    "washerwoman",
    "librarian",
    "investigator",
    "poisoner",
    "marionette",
    "lilmonsta",
  ];
  const deck = buildBlindDrawDeck(selected, { "marionette#0": "chef" }, () => 0.9999);
  assert.equal(deck.length, 5);
  assert.equal(
    deck.some((c) => c.actualRoleId === "lilmonsta" || c.displayRoleId === "lilmonsta"),
    false,
  );

  const byActual = Object.fromEntries(deck.map((c) => [c.actualRoleId, c]));
  // Seat 0: poisoner (minion), Seat 1: washerwoman (good), Seat 2: chef (placeholder), Seat 3: librarian, Seat 4: investigator
  const draws = [
    { playerIndex: 0, card: byActual.poisoner },
    { playerIndex: 1, card: byActual.washerwoman },
    { playerIndex: 2, card: byActual.chef },
    { playerIndex: 3, card: byActual.librarian },
    { playerIndex: 4, card: byActual.investigator },
  ];
  const { assignments, marionetteSeats } = resolveBlindDrawAssignments(
    draws,
    5,
    roles,
    () => 0,
    { lilMonstaInPlay: true },
  );
  // Minion is at seat 0; good neighbors are seat 4 and seat 1 -> seat 4 picked first with random=0
  assert.deepEqual(marionetteSeats, [4]);
  const seat4 = assignments.find((a) => a.playerIndex === 4);
  assert.deepEqual(seat4, {
    playerIndex: 4,
    roleId: "marionette",
    gainedRoleId: "investigator",
  });

  // seatMarionetteNextToDemon with lilMonstaInPlay seats marionette adjacent to a minion
  const shuffled = ["poisoner", "washerwoman", "librarian", "marionette", "investigator"];
  seatMarionetteNextToDemon(shuffled, [0, 1, 2, 3, 4], 5, roles, () => 0, {
    lilMonstaInPlay: true,
  });
  const minionIdx = shuffled.indexOf("poisoner");
  const puppetIdx = shuffled.indexOf("marionette");
  const diff = Math.abs(minionIdx - puppetIdx);
  assert.equal(diff === 1 || diff === 4, true);
});
