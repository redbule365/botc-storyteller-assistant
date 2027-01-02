import { captureUndoSnapshot, createUndoEntry } from "./undo";
import {
  getPlayerRealTeam,
  getPlayerRealRoleId,
  getPlayerAlignment,
  isPlayerHoldingLilMonsta,
  isPlayerAbilityActive,
} from "../../engine/rules";
import {
  bountyCandidates,
  findBountyEvilIndex,
  findBountyHunterSeat,
  getBountyEvilCandidateIndexes,
} from "../../engine/roles/bountyhunter";
import { typhonSeats } from "../../engine/roles/lordoftyphon";
import { isPoppyGrowerBlockingRecognition } from "../../engine/roles/poppygrower";
import { getRoleBehavior } from "../../engine/roles";
import { getPlayerKey, clearRoleReminder } from "./reminders";

const root = { root: true };
function mark(commit, roles, playerIndex, id, index, night) {
  const key = id === "lilmonsta" ? "remindersGlobal" : "reminders";
  const name = roles.get(id)[key][index];
  clearRoleReminder(commit, { role: id, name });
  commit(
    "players/setManagedReminder",
    {
      playerIndex,
      reminder: {
        role: id,
        imageAlt: id,
        name,
        ...getRoleBehavior(id)[key][index],
        storytellerNight: night,
        storytellerKey: id + "-" + index,
      },
    },
    root,
  );
}
export function moveBaby(commit, roles, index, night) {
  mark(commit, roles, index, "lilmonsta", 0, night);
}

export function syncXaan({ state, rootState, commit }) {
  const {
    roles,
    players: { players },
  } = rootState;
  if (!roles.has("xaan")) return;
  const active =
    state.night > 0 &&
    state.night === state.initialOutsiderCount &&
    players.some(
      (p) =>
        p.role?.id === "xaan" && !p.isDead && isPlayerAbilityActive(p, roles),
    );
  const affected = (p) => active && getPlayerRealTeam(p, roles) === "townsfolk";
  const has = (p) => p.reminders?.some((r) => r.storytellerKey === "xaan-X");
  if (!players.some((p) => affected(p) !== Boolean(has(p)))) return;
  commit(
    "players/filterAllReminders",
    (r) => r.storytellerKey !== "xaan-X",
    root,
  );
  players.forEach((p, playerIndex) => {
    if (affected(p))
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "xaan",
            imageAlt: "xaan",
            name: roles.get("xaan").reminders[3],
            ...getRoleBehavior("xaan").reminders[3],
            storytellerNight: state.night,
            storytellerKey: "xaan-X",
          },
        },
        root,
      );
  });
}

export function extraSteps(state, { roles, players: { players, fabled } }) {
  const steps = [];
  const first = state.phase === "firstNight";
  function add(
    roleId,
    type,
    order,
    actorIndexes,
    reminder,
    action,
    playerWoke = true,
    id = state.night + "-" + type,
  ) {
    const role = roles.get(roleId);
    steps.push({
      roleId,
      type,
      id,
      order,
      actorIndexes,
      playerIndexes: actorIndexes,
      sourcePlayerIndex: actorIndexes[0],
      roleName: role.name,
      team: type === "lilmonsta-hold" ? "minion" : role.team,
      reminder,
      action,
      playerWoke,
      abilityActive: true,
      sourceRoleId: roleId,
    });
  }
  if (state.lilMonstaInPlay && roles.has("lilmonsta")) {
    const voters = players.flatMap((p, i) =>
      !p.isDead &&
      getPlayerRealRoleId(p, roles) !== "marionette" &&
      p.role.team === "minion"
        ? [i]
        : [],
    );
    const order = roles.get("lilmonsta")[state.phase];
    const choose = { players: 1, aliveOnly: true };
    if (isPoppyGrowerBlockingRecognition(players, roles)) {
      // Keep earlier offers for wake tracking, but never queue anyone after acceptance.
      const allDeclined = voters.every((index, position) => {
        const id = state.night + "-lilmonsta-offer-" + getPlayerKey(players[index], index);
        add("lilmonsta", "lilmonsta-hold", order + position * 0.001,
          [index], "单独唤醒，询问是否照看小怪宝", {
            soloOffer: true,
            players: 0,
            confirmBeforeUse: true,
            confirmUseLabel: "照看",
            confirmSkipLabel: "不照看",
          }, true, id);
        return state.wokeSkippedStepIds?.includes(id);
      });
      if (allDeclined)
        add("lilmonsta", "lilmonsta-hold", order + voters.length * 0.001,
          [], "由说书人指定照看者", { ...choose, storytellerChooses: true }, false);
    } else {
      add("lilmonsta", "lilmonsta-hold", order, voters, "选择照看者", choose);
    }
    const holder = players.findIndex((p) => isPlayerHoldingLilMonsta(p, roles));
    if (!first && holder >= 0)
      add(
        "lilmonsta",
        "lilmonsta-kill",
        order + 0.1,
        [holder],
        "选择死亡玩家或跳过",
        { players: 1, aliveOnly: true, reminderIndex: 1 },
        false,
      );
  }
  const hunter = roles.has("bountyhunter")
    ? findBountyHunterSeat(players, roles)
    : -1;
  if (first && hunter >= 0) {
    const evil = findBountyEvilIndex(players, roles);
    const order = roles.get("bountyhunter").firstNight;
    if (evil >= 0)
      add(
        "bountyhunter",
        "bountyhunter-notify",
        order + 0.1,
        [evil],
        "告知你是邪恶阵营",
        null,
      );
    else {
      const candidates = getBountyEvilCandidateIndexes({
        players,
        roles,
        fabled,
      });
      if (candidates.length)
        add(
          "bountyhunter",
          "bountyhunter-evil",
          2,
          [hunter],
          "指定邪恶镇民",
          { players: 1, candidates },
          false,
        );
    }
  }
  return steps;
}

export function xwnStepData(role, phase, players, roles, actor) {
  if (role.id === "bountyhunter")
    return {
      type: "bountyhunter-known",
      candidateIndexes: bountyCandidates(players, roles, actor),
    };
  if (role.id === "lordoftyphon" && phase === "firstNight") {
    const sides = [typhonSeats(players), typhonSeats(players, true)];
    const targetIndexes =
      sides.find((side) =>
        side.every((i) => players[i].role.team === "minion"),
      ) || sides[0];
    const typhonReady =
      targetIndexes.length > 0 &&
      players.every((p, i) =>
        targetIndexes.includes(i)
          ? getPlayerRealTeam(p, roles) === "minion" &&
            getPlayerAlignment(p, roles) === "evil"
          : getPlayerRealTeam(p, roles) !== "minion",
      );
    return { type: "typhon-setup", targetIndexes, typhonReady };
  }
  return {};
}

export function convertTyphon(
  { state, rootState, commit, dispatch },
  { step, minionIds = [], reverse = false },
) {
  const {
    roles,
    players: { players },
  } = rootState;
  if (state.phase !== "firstNight" || step?.type !== "typhon-setup")
    return false;
  if (state.completedStepIds.includes(step.id)) return false;
  const indexes = typhonSeats(players, reverse);
  if (
    !indexes.length ||
    indexes.length !== minionIds.length ||
    new Set(minionIds).size !== indexes.length ||
    minionIds.some((id) => roles.get(id)?.team !== "minion") ||
    players.some((p, i) => p.role.team === "minion" && !indexes.includes(i))
  )
    return false;
  const before = captureUndoSnapshot(state, rootState);
  const applying = state.isApplyingTransaction;
  commit("setApplyingTransaction", true);
  try {
    indexes.forEach((playerIndex, j) => {
      const role = roles.get(minionIds[j]),
        p = players[playerIndex];
      if (p.role.id === role.id && getPlayerAlignment(p, roles) === "evil")
        return;
      const playerKey = getPlayerKey(p, playerIndex);
      commit("clearPlayerRoleState", playerKey);
      commit(
        "players/changeRole",
        { playerIndex, role, preserveAlignment: false },
        root,
      );
      commit("patchRoleState", {
        playerKey,
        patch: {
          roleChangeNotify: {
            night: 1,
            order: step.order + 0.1 + j * 0.01,
            sourceStepId: step.id,
            roleId: role.id,
          },
        },
      });
    });
    commit(
      "setInitialOutsiders",
      players.filter((p) => getPlayerRealTeam(p, roles) === "outsider").length,
    );
    dispatch("syncXaan");
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "typhon-setup",
        label: "堤丰之首转化爪牙",
        before,
      }),
    );
    return true;
  } finally {
    commit("setApplyingTransaction", applying);
  }
}

export function resolveSpecialStep(
  { state, rootState, commit },
  step,
  selected,
) {
  const {
    roles,
    players: { players },
  } = rootState;
  const index = selected[0];
  if (step.type === "lilmonsta-hold") {
    const holder = step.action.soloOffer ? step.sourcePlayerIndex : index;
    if (players[holder] && !players[holder].isDead)
      moveBaby(commit, roles, holder, state.night);
    return true;
  }
  if (step.type === "bountyhunter-evil") {
    const live = extraSteps(state, rootState).find((s) => s.id === step.id);
    if (live?.action.candidates.includes(index))
      mark(commit, roles, index, "bountyhunter", 1, state.night);
    return true;
  }
  return step.type === "typhon-setup" || step.type === "bountyhunter-notify";
}
