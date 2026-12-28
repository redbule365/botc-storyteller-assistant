import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_EDITION_THEME_COLOR,
  buildVoteThemeVars,
  normalizeHexColor,
  pickThemeColorFromImageData,
  rgbToHsl,
  hexToRgb,
} from "@/editionThemeColor";
import { normalizeEdition } from "@/editionsStorage";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Vue = require("vue");
const Vuex = require("vuex");

import editionJSON from "@/editions.json";
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import { createPluginHost } from "@/pluginHost";
import playersModule from "@/store/modules/players";
import sessionModule from "@/store/modules/session";
import storytellerModule from "../plugins/storyteller-assistant/store/module";
import storytellerRuntime from "../plugins/storyteller-assistant/store/runtime";

Vue.use(Vuex);

const editionJSONbyId = new Map(editionJSON.map((ed) => [ed.id, ed]));

const getRolesByEdition = (edition = editionJSON[0]) =>
  new Map(
    rolesJSON
      .filter((r) => r.edition === edition.id || edition.roles.includes(r.id))
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => localizeRole(role))
      .map((role) => [role.id, role]),
  );

const createTestStore = (initialEditionId = "tb") => {
  const pluginHost = createPluginHost();
  pluginHost.register({
    id: "storyteller-assistant",
    storeNamespace: "storyteller",
    storeModule: {
      ...storytellerModule,
      state: storytellerModule.state(),
    },
    installStore(store) {
      storytellerRuntime(store);
    },
    hooks: {
      onBeforeSwitchEdition({ commit }) {
        commit("storyteller/restart");
      },
    },
  });

  const initialEdition = editionJSONbyId.get(initialEditionId);
  const store = new Vuex.Store({
    modules: {
      players: {
        ...playersModule,
        state: playersModule.state(),
      },
      session: {
        ...sessionModule,
        state: sessionModule.state(),
      },
    },
    state: {
      grimoire: {
        isNight: false,
        isPublic: false,
      },
      modals: {
        edition: true,
      },
      edition: initialEdition,
      isEditionSelected: false,
      roles: getRolesByEdition(initialEdition),
    },
    actions: {
      switchEdition({ state, commit, dispatch }, edition) {
        if (!edition || !edition.id) return false;
        const previousEditionId = state.edition?.id;
        const isSameOfficialEdition =
          previousEditionId === edition.id && edition.id !== "custom";
        commit("setEdition", edition);
        if (isSameOfficialEdition) {
          return false;
        }
        pluginHost.notify("onBeforeSwitchEdition", {
          state,
          commit,
          dispatch,
          edition: state.edition,
        });
        dispatch("players/clearRoles");
        commit("session/resetGameState");
        commit("toggleNight", false);
        pluginHost.notify("onAfterSwitchEdition", {
          state,
          commit,
          dispatch,
          edition: state.edition,
        });
        return true;
      },
    },
    mutations: {
      toggleNight(state, val) {
        state.grimoire.isNight =
          typeof val === "boolean" ? val : !state.grimoire.isNight;
      },
      setEdition(state, edition) {
        if (editionJSONbyId.has(edition.id)) {
          state.edition = editionJSONbyId.get(edition.id);
          state.roles = getRolesByEdition(state.edition);
        } else {
          state.edition = edition;
        }
        state.isEditionSelected = true;
        state.modals.edition = false;
      },
    },
  });

  pluginHost.installStore(store);
  return store;
};

const setupActiveTbGame = (store) => {
  const roleIds = ["washerwoman", "empath", "drunk", "poisoner", "imp"];
  roleIds.forEach((roleId, idx) => {
    store.commit("players/add", `玩家${idx + 1}`);
    const player = store.state.players.players[idx];
    store.commit("players/update", {
      player,
      property: "role",
      value: store.state.roles.get(roleId),
    });
  });
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "isDead",
    value: true,
  });
  store.commit("players/setManagedReminder", {
    playerIndex: 1,
    reminder: {
      role: "poisoner",
      name: "中毒",
      storytellerKey: "poisoner-test",
    },
  });
  store.commit("players/setBluff", {
    index: 0,
    role: store.state.roles.get("chef"),
  });
  store.commit("players/setFabled", {
    fabled: [{ id: "doomsayer", name: "末日预言者" }],
  });
  store.commit("session/setMarkedPlayer", 2);
  store.commit("toggleNight", true);
  store.commit("storyteller/start", { roleIds });
  store.commit("storyteller/setCollapsed", true);
  store.commit("storyteller/setRoleEditLocked", true);
  store.commit("storyteller/addEvent", { type: "night", text: "测试事件" });
};

test("1. Switching to a different edition clears all roles and resets assistant to initial state", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);

  const switched = await store.dispatch("switchEdition", { id: "snv" });
  assert.equal(switched, true);
  assert.equal(store.state.edition.id, "snv");
  assert.equal(store.state.isEditionSelected, true);
  assert.equal(store.state.modals.edition, false);

  // Seats and player names remain, but roles, dead states, reminders, bluffs, and fabled are cleared
  assert.equal(store.state.players.players.length, 5);
  assert.deepEqual(
    store.state.players.players.map((p) => p.name),
    ["玩家1", "玩家2", "玩家3", "玩家4", "玩家5"],
  );
  store.state.players.players.forEach((player) => {
    assert.deepEqual(player.role, {});
    assert.deepEqual(player.gainedRole, {});
    assert.deepEqual(player.reminders, []);
    assert.equal(player.isDead, false);
    assert.equal(player.isVoteless, false);
    assert.equal(player.alignment, "");
  });
  assert.deepEqual(store.state.players.bluffs, []);
  assert.deepEqual(store.state.players.fabled, []);

  // Session and grimoire night state are reset
  assert.equal(store.state.session.markedPlayer, -1);
  assert.equal(store.state.grimoire.isNight, false);

  // Storyteller assistant is reset to initial setup state while preserving enabled
  assert.equal(store.state.storyteller.enabled, true);
  assert.equal(store.state.storyteller.phase, "setup");
  assert.equal(store.state.storyteller.day, 0);
  assert.equal(store.state.storyteller.night, 0);
  assert.equal(store.state.storyteller.stepIndex, 0);
  assert.equal(store.state.storyteller.collapsed, false);
  assert.equal(store.state.storyteller.roleEditLocked, false);
  assert.deepEqual(store.state.storyteller.events, []);
  assert.deepEqual(store.state.storyteller.undoStack, []);
  assert.deepEqual(store.state.storyteller.setup.initialRoleIds, []);
});

test("2. Re-selecting the same official edition preserves roles and assistant progress", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);

  const switched = await store.dispatch("switchEdition", { id: "tb" });
  assert.equal(switched, false);
  assert.equal(store.state.edition.id, "tb");
  assert.equal(store.state.players.players[0].role.id, "washerwoman");
  assert.equal(store.state.storyteller.phase, "firstNight");
  assert.equal(store.state.grimoire.isNight, true);
});

test("3. Switching to a custom edition clears roles and resets assistant even from another custom edition", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);

  await store.dispatch("switchEdition", { id: "custom", name: "自定义剧本 A" });
  assert.equal(store.state.edition.id, "custom");
  assert.equal(store.state.edition.name, "自定义剧本 A");
  assert.deepEqual(store.state.players.players[0].role, {});
  assert.equal(store.state.storyteller.phase, "setup");

  // Assign a role and advance state on custom script A, then load custom script B
  store.commit("players/update", {
    player: store.state.players.players[0],
    property: "role",
    value: { id: "imp", name: "小恶魔", team: "demon" },
  });
  store.commit("storyteller/setCollapsed", true);

  const switchedAgain = await store.dispatch("switchEdition", {
    id: "custom",
    name: "自定义剧本 B",
  });
  assert.equal(switchedAgain, true);
  assert.equal(store.state.edition.name, "自定义剧本 B");
  assert.deepEqual(store.state.players.players[0].role, {});
  assert.equal(store.state.storyteller.phase, "setup");
  assert.equal(store.state.storyteller.collapsed, false);
});

test("4. Switching from Ravenswood Bluff (>6 players) to Teensyville trims player seats to 6", async () => {
  const store = createTestStore("tb");
  for (let i = 1; i <= 9; i += 1) {
    store.commit("players/add", `玩家${i}`);
  }
  assert.equal(store.state.players.players.length, 9);

  await store.dispatch("switchEdition", { id: "ngj" });
  assert.equal(store.state.edition.id, "ngj");
  assert.equal(store.state.players.players.length, 6);
  assert.deepEqual(
    store.state.players.players.map((player) => player.name),
    ["玩家1", "玩家2", "玩家3", "玩家4", "玩家5", "玩家6"],
  );

  // Also works when switching to a custom Teensyville script without explicit maxPlayers
  await store.dispatch("switchEdition", { id: "tb" });
  store.commit("players/add", "玩家7");
  store.commit("players/add", "玩家8");
  assert.equal(store.state.players.players.length, 8);

  await store.dispatch("switchEdition", {
    id: "custom",
    name: "On Thin Ice (Teensyville)",
  });
  assert.equal(store.state.players.players.length, 6);
  assert.deepEqual(
    store.state.players.players.map((player) => player.name),
    ["玩家1", "玩家2", "玩家3", "玩家4", "玩家5", "玩家6"],
  );
});

test("切换到将错就错，加载全部角色及中文标记", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);
  await store.dispatch("switchEdition", { id: "jcjc" });
  assert.equal(store.state.edition.name, "将错就错");
  const roles = store.state.roles;
  assert.equal(roles.size, 18);
  for (const id of store.state.edition.roles) assert.ok(roles.has(id), id);
  assert.equal(roles.get("steward").reminders[0], "得知");
  assert.equal(roles.get("bingbi").reminders[0], "死于今日");
  assert.equal(roles.get("alsaahir").name, "戏法师");
  assert.equal(roles.get("zealot").name, "狂热者");
});

test("切换到风雅集加载全部角色及中文标记", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);
  await store.dispatch("switchEdition", { id: "fyj" });
  assert.equal(store.state.edition.name, "风雅集");
  assert.equal(store.state.roles.size, 25);
  assert.equal(store.state.roles.get("wudaozhe").remindersGlobal[0], "是悟道者");
});

test("切换到初出茅庐加载 25 个角色和 3 个传奇", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);
  await store.dispatch("switchEdition", { id: "ccml" });
  assert.equal(store.state.roles.size, 25);
  assert.equal(store.state.roles.get("lleech").name, "痢蛭");
  assert.deepEqual(store.state.edition.fabled, ["bootlegger", "huangchengsi", "antiquer"]);
});

test("切换到嚣张跋扈加载 18 个角色和哨兵", async () => {
  const store = createTestStore("tb");
  setupActiveTbGame(store);
  await store.dispatch("switchEdition", { id: "xzbh" });
  assert.equal(store.state.roles.size, 18);
  assert.equal(store.state.roles.get("pixie").name, "小精灵");
  assert.deepEqual(store.state.edition.fabled, ["sentinel"]);
});

test("剧本主题色：支持封面主色提取、归一化、对比度推导与配置规范化", () => {
  assert.equal(normalizeHexColor("#AbC"), "#aabbcc");
  assert.equal(normalizeHexColor(" #3F8CFF "), "#3f8cff");
  assert.equal(normalizeHexColor("not-a-color"), "");

  // Mix transparent, black, gray, and vivid emerald pixels -> picks normalized emerald hue
  const pixels = new Uint8ClampedArray([
    0, 0, 0, 0, // transparent
    12, 12, 12, 255, // near black
    128, 128, 128, 255, // gray
    20, 150, 90, 255, // emerald
    24, 165, 98, 255, // emerald
  ]);
  const extracted = pickThemeColorFromImageData(pixels);
  const { h, s, l } = rgbToHsl(
    ...Object.values(hexToRgb(extracted)),
  );
  assert.ok(h >= 135 && h <= 175, `expected green hue, got ${h} (${extracted})`);
  assert.ok(s >= 0.57 && l >= 0.53 && l <= 0.69);

  // Pure monochrome pixels fall back to default blue
  const mono = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
  assert.equal(pickThemeColorFromImageData(mono), DEFAULT_EDITION_THEME_COLOR);

  // Vote theme vars switch ink color based on luminance
  const darkThemeVars = buildVoteThemeVars("#2b58d8");
  assert.equal(darkThemeVars["--vote-theme-badge-ink"], "#f6fbff");
  const brightThemeVars = buildVoteThemeVars("#f5e050");
  assert.equal(brightThemeVars["--vote-theme-badge-ink"], "#0c1322");

  // normalizeEdition preserves valid themeColor and strips invalid values
  const edValid = normalizeEdition({ id: "tb", name: "暗流涌动", themeColor: "#C84B31" });
  assert.equal(edValid.themeColor, "#c84b31");
  const edInvalid = normalizeEdition({ id: "tb", name: "暗流涌动", themeColor: "red" });
  assert.equal("themeColor" in edInvalid, false);
});
