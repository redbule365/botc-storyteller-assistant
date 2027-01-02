import boomdandy from "../../engine/roles/boomdandy";
import zealot from "../../engine/roles/zealot";
import { nichenExecution } from "../../engine/roles/nichen";
import { getEvilTwinPlayerIndex } from "../../engine/grimoire";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealTeam,
  getPlayerRealRoleId,
  hydratePlayerSnapshot,
  isRoleAbilityActive,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  snapshotPlayers,
} from "../../engine/rules";
import {
  evaluateExecutionSurvival,
  evaluateMastermindDayExecution,
  shouldActivateMastermind,
} from "../../engine/roles/bmrProtection";
import { findScarletWomanTakeoverTarget } from "../../engine/roles/scarletwoman";
import {
  checkSaintExecutionLoss,
  evaluateVirginNomination,
  findAvailableVirginSeat,
} from "../../engine/roles/tbDay";
import {
  evaluateGoblinExecution,
  hasGoblinClaimed,
} from "../../engine/roles/goblin";
import { evaluateFearmongerExecution } from "../../engine/roles/fearmonger";
import { evaluateStorytellerExecution } from "../../engine/roles/atheist";
import { evaluateGolemNomination } from "../../engine/roles/golem";
import { evaluatePsychopathExecution } from "../../engine/roles/psychopath";
import {
  countLeviathanGoodExecutions,
  evaluateLeviathanExecution,
} from "../../engine/roles/leviathan";
import {
  clearRoleReminder,
  getPlayerKey,
  resolveExecutionPlayerIndex,
  applyUndertakerExecutedReminder,
  applyCannibalExecutionEffect,
  applyMinstrelDrunkEffect,
  markDayDeathReminders,
  applyFoolUsedReminder,
  applyZombuulFakeDeath,
  clearZombuulFakeDeath,
  expireRoleReminders,
} from "../helpers/reminders";
import { cloneState } from "../helpers/state";
import { captureUndoSnapshot, createUndoEntry } from "../helpers/undo";
import {
  getActiveWindowInfo,
  isGainedAbilitySeat,
} from "../helpers/philosopherInstant";

import {
  canVote,
  countVotes,
  executionStanding,
  voteThreshold,
} from "../../engine/rules/voting";

const identity = (player, index, roles) => ({
  key: getPlayerKey(player, index),
  index,
  team: getPlayerRealTeam(player, roles),
  roleId: getPlayerRealRoleId(player, roles),
});

function defaultVoterKeys(players, roles, isExile) {
  if (isExile) return [];
  const zealotIndex = zealot.requiredVoter(players, roles);
  if (zealotIndex < 0) return [];
  const player = players[zealotIndex];
  if (!canVote(player)) return [];
  return [getPlayerKey(player, zealotIndex)];
}

function setGhostVotes({ rootState, commit }, keys, value) {
  rootState.players.players.forEach((player, index) => {
    if (keys?.includes(getPlayerKey(player, index))) {
      commit(
        "players/update",
        { player, property: "isVoteless", value },
        { root: true },
      );
    }
  });
}

function syncStanding({ getters, commit }) {
  const { markedPlayer } = executionStanding(getters.dayNominationEntries);
  commit("session/setMarkedPlayer", markedPlayer, { root: true });
}

function changeVote(context, entry, changes, label) {
  const { state, rootState, commit } = context;
  const before = captureUndoSnapshot(state, rootState);
  commit("setApplyingTransaction", true);
  try {
    setGhostVotes(context, entry.spentGhostVoterKeys, false);
    setGhostVotes(context, changes.spentGhostVoterKeys, true);
    commit("updateVote", { id: entry.id, ...changes });
    if (!entry.isExile && changes.voteStatus !== "skipped")
      syncStanding(context);
    const text =
      formatPlayerLabel(entry.nominee, entry.resolvedNomineeIndex) +
      " · " +
      label;
    commit("addEvent", {
      type: "nomination",
      text,
      details: { entryId: entry.id, ...changes },
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({ kind: "vote", label: text, before }),
    );
  } finally {
    commit("setApplyingTransaction", false);
  }
}

export default {
  toggleVoteForActiveNomination({ getters, rootState, commit }, index) {
    const entry = getters.activeVote;
    const player = rootState.players.players[index];
    if (!entry || entry.voteCountOnly || !canVote(player)) return;
    const key = getPlayerKey(player, index);
    const voterKeys = entry.voterKeys.includes(key)
      ? entry.voterKeys.filter((item) => item !== key)
      : [...entry.voterKeys, key];
    commit("updateVote", {
      id: entry.id,
      voterKeys,
      voteCount: voterKeys.length,
    });
  },
  toggleActiveVoteCountOnly({ getters, rootState, commit }, value) {
    const entry = getters.activeVote;
    if (!entry) return;
    const next = typeof value === "boolean" ? value : !entry.voteCountOnly;
    if (next === Boolean(entry.voteCountOnly)) return;
    const voterKeys = next
      ? []
      : defaultVoterKeys(
          rootState.players.players,
          rootState.roles,
          entry.isExile,
        );
    commit("updateVote", {
      id: entry.id,
      voteCountOnly: next,
      voterKeys,
      voteCount: next
        ? Math.max(0, Number(entry.voteCount) || 0)
        : voterKeys.length,
    });
  },
  adjustActiveVoteCount({ getters, rootState, commit }, delta) {
    const entry = getters.activeVote;
    if (!entry || !entry.voteCountOnly || !Number.isFinite(delta)) return;
    const maxVotes = (rootState.players.players || []).filter(canVote).length;
    const next = Math.max(
      0,
      Math.min(maxVotes, (Number(entry.voteCount) || 0) + Math.trunc(delta)),
    );
    commit("updateVote", {
      id: entry.id,
      voteCount: next,
    });
  },
  clearActiveNominationVotes({ getters, commit }) {
    const entry = getters.activeVote;
    if (!entry) return;
    if (!entry.voteCount && !(entry.voterKeys || []).length) return;
    commit("updateVote", {
      id: entry.id,
      voterKeys: [],
      voteCount: 0,
    });
  },
  confirmActiveNominationVote(context) {
    const entry = context.getters.activeVote;
    if (!entry) return;
    const { players, roles } = context.rootState;
    if (entry.voteCountOnly) {
      const threshold = voteThreshold(players.players, entry.isExile);
      const maxVotes = players.players.filter(canVote).length;
      const voteCount = Math.max(
        0,
        Math.min(maxVotes, Number(entry.voteCount) || 0),
      );
      changeVote(
        context,
        entry,
        {
          threshold,
          voterKeys: [],
          voters: [],
          spentGhostVoterKeys: [],
          voteCount,
          voteCountOnly: true,
          voteStatus: "locked",
        },
        (entry.isExile ? "放逐 " : "计票 ") + voteCount + " / " + threshold,
      );
      return;
    }
    const seats = players.players.map((player, index) => ({
      ...identity(player, index, roles),
      isDead: player.isDead,
      isVoteless: player.isVoteless,
    }));
    const result = countVotes(entry, seats, entry.voterKeys);
    const voters = seats.filter((seat) => result.voterKeys.includes(seat.key));
    changeVote(
      context,
      entry,
      { ...result, voters, voteCountOnly: false, voteStatus: "locked" },
      (entry.isExile ? "放逐 " : "计票 ") +
        result.voteCount +
        " / " +
        result.threshold,
    );
  },
  cancelOrSkipActiveNominationVote(context) {
    const entry = context.getters.activeVote;
    if (!entry) return;
    changeVote(
      context,
      entry,
      {
        voteStatus: "skipped",
        voterKeys: [],
        voters: [],
        spentGhostVoterKeys: [],
        voteCount: 0,
      },
      "跳过计票",
    );
  },
  reopenNominationVote(context, id) {
    const { state, getters, rootState } = context;
    if (state.phase !== "day" || state.manualStep || state.activeVoteEntryId)
      return;
    const entry = getters.dayNominationEntries.find((item) => item.id === id);
    if (!entry || entry.endsNomination) return;
    const voteCountOnly = Boolean(entry.voteCountOnly);
    const voterKeys = voteCountOnly
      ? []
      : entry.voteStatus === "locked"
      ? entry.voterKeys || []
      : defaultVoterKeys(
          rootState.players.players,
          rootState.roles,
          entry.isExile,
        );
    changeVote(
      context,
      entry,
      {
        voteStatus: "voting",
        voteCountOnly,
        spentGhostVoterKeys: [],
        voters: [],
        voterKeys,
        voteCount: voteCountOnly ? entry.voteCount || 0 : voterKeys.length,
        threshold: voteThreshold(rootState.players.players, entry.isExile),
      },
      "重新计票",
    );
  },
  beginDayExecution({ state, getters, commit }) {
    if (state.phase !== "day") return;
    const preselected = getters.markedExecutionCandidate?.index ?? -1;
    commit("beginDayExecutionStep", preselected);
  },
  cancelDayExecution({ state, commit }) {
    if (state.manualStep?.kind !== "execution") return;
    commit("finishManualRole");
  },
  confirmPeacefulDay({ state, rootState, getters, commit }) {
    if (state.phase !== "day" || state.manualStep?.kind !== "execution") {
      return false;
    }
    if (
      getters.currentSelection.playerIndexes.length ||
      state.dayExecutions?.length
    ) {
      return false;
    }
    if (rootState.session.markedPlayer >= 0) {
      commit("session/setMarkedPlayer", -1, { root: true });
    }
    commit("addEvent", {
      type: "day",
      text: "今天没有人被处决",
    });
    commit("finishManualRole");
    return true;
  },
  beginDayExile({ state, rootState, commit }) {
    if (state.phase !== "day") return;
    const aliveTravelerIndexes = (rootState.players.players || [])
      .map((player, index) =>
        player?.role?.team === "traveler" && !player.isDead ? index : -1,
      )
      .filter((index) => index >= 0);
    if (!aliveTravelerIndexes.length) return;
    const preselected =
      aliveTravelerIndexes.length === 1 ? aliveTravelerIndexes[0] : -1;
    commit("beginDayExileStep", preselected);
  },
  cancelDayExile({ state, commit }) {
    if (state.manualStep?.kind !== "exile") return;
    commit("finishManualRole");
  },
  confirmDayExile({ state, rootState, getters, commit, dispatch }) {
    if (state.phase !== "day" || state.manualStep?.kind !== "exile") {
      return false;
    }
    const targetIndex = getters.currentSelection.playerIndexes[0];
    const players = rootState.players.players || [];
    const target = players[targetIndex];
    if (!target || target.role?.team !== "traveler" || target.isDead) {
      return false;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const playerLabel = formatPlayerLabel(target, targetIndex);

    commit("setApplyingTransaction", true);
    try {
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
      markDayDeathReminders(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
        night: state.night,
      });
      commit("addEvent", {
        type: "exile",
        text: `${playerLabel} 被流放`,
        details: { playerIndex: targetIndex },
      });
      commit("finishManualRole");
      dispatch("reconcileGameState", {
        mutationType: "storyteller/confirmDayExile",
        previousPlayers,
        previousRoleStates,
        previousSpecialWinCandidates,
        previousDayExecutions,
        previousMarkedPlayer,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "exile",
          label: `流放 ${playerLabel}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }
    return true;
  },
  beginDayVirgin({ state, commit }, virginIndex) {
    if (
      state.phase !== "day" ||
      !Number.isInteger(virginIndex) ||
      virginIndex < 0
    )
      return;
    commit("beginDayVirginStep", virginIndex);
  },
  confirmDayVirgin(
    { state, rootState, getters, commit, dispatch },
    { registerSpyAsTownsfolk = false } = {},
  ) {
    if (state.phase !== "day" || state.manualStep?.kind !== "virgin") return;
    const virginIndex = state.manualStep.actorIndexes?.[0];
    const nominatorIndex = getters.currentSelection.playerIndexes[0];
    const players = rootState.players.players;
    const virgin = players[virginIndex];
    const nominator = players[nominatorIndex];
    if (!virgin || !nominator) return;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const evaluation = evaluateVirginNomination({
      virgin,
      nominator,
      roles: rootState.roles,
      registerSpyAsTownsfolk,
    });
    const virginRole = rootState.roles.get("virgin");
    const usedReminderName = virginRole?.reminders?.[0] || "失去能力";

    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: virginIndex,
      playerKey: getPlayerKey(virgin, virginIndex),
      roleId: "virgin",
      night: state.night,
      scope: "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: virginIndex,
        reminder: {
          role: "virgin",
          imageAlt: "virgin",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${virginIndex}-virgin`,
        },
      },
      { root: true },
    );

    if (evaluation.triggersExecution) {
      const wasAlreadyDead = Boolean(nominator.isDead);
      const saintLoss = checkSaintExecutionLoss({
        target: nominator,
        wasAlreadyDead,
        roles: rootState.roles,
      });
      commit("addDayExecution", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        playerIndex: nominatorIndex,
        playerKey: getPlayerKey(nominator, nominatorIndex),
        wasAlreadyDead,
      });
      if (!wasAlreadyDead) {
        commit(
          "players/update",
          { player: nominator, property: "isDead", value: true },
          { root: true },
        );
        markDayDeathReminders(commit, {
          players,
          targetIndex: nominatorIndex,
          target: nominator,
          roles: rootState.roles,
          night: state.night,
        });
        applyUndertakerExecutedReminder(commit, {
          targetIndex: nominatorIndex,
          target: nominator,
          roles: rootState.roles,
        });
        applyCannibalExecutionEffect(commit, {
          players,
          targetIndex: nominatorIndex,
          target: nominator,
          roles: rootState.roles,
        });
        if (getPlayerRealTeam(nominator, rootState.roles) === "minion") {
          applyMinstrelDrunkEffect(commit, {
            players,
            roles: rootState.roles,
            night: state.night,
          });
        }
      }
      if (saintLoss) {
        commit("addSpecialWinCandidate", saintLoss);
      }
      const virginLeviathanEval = evaluateLeviathanExecution({
        players,
        executee: nominator,
        goodExecutionsBefore: countLeviathanGoodExecutions(
          players,
          rootState.roles,
        ),
        roles: rootState.roles,
      });
      if (virginLeviathanEval.active && virginLeviathanEval.isGoodExecutee) {
        const leviathanRole = rootState.roles.get("leviathan");
        const execReminderName = leviathanRole?.reminders?.[5] || "善良被处决";
        commit(
          "players/setManagedReminder",
          {
            playerIndex: nominatorIndex,
            reminder: {
              role: "leviathan",
              imageAlt: "leviathan",
              name: execReminderName,
              lifecycle: "continuous",
              effect: "leviathanGoodExecuted",
              storytellerKey: `leviathan-good-exec-${nominatorIndex}-${state.day}`,
            },
          },
          { root: true },
        );
        if (virginLeviathanEval.evilWins) {
          commit("addSpecialWinCandidate", {
            roleId: "leviathan",
            team: "evil",
            condition: "twoGoodExecuted",
            reason: virginLeviathanEval.reason,
          });
        } else if (virginLeviathanEval.warning) {
          commit("addEvent", {
            type: "warning",
            text: virginLeviathanEval.warning,
          });
        }
      }
      commit("addEvent", {
        type: "execution",
        text: `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}提名贞洁者触发能力，立刻被处决`,
      });
    } else {
      commit("addEvent", {
        type: "day",
        text: `${formatPlayerLabel(nominator, nominatorIndex)}提名贞洁者：${
          evaluation.reason
        }（贞洁者失去能力）`,
      });
    }

    commit("finishManualRole", {
      endsNomination: evaluation.triggersExecution,
      voterKeys: evaluation.triggersExecution
        ? []
        : defaultVoterKeys(players, rootState.roles, false),
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/confirmDayVirgin",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "virgin",
        label: `贞洁者能力（提名者：${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}）`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  executeDayTarget(
    { state, rootState, getters, commit, dispatch },
    {
      targetIndex,
      nominatorIndex = -1,
      source = "normal",
      sourceLabel = "",
      closeManualRole = false,
      closeMadnessPanel = false,
      pacifistSaves = false,
      psychopathRoshambo = "lose",
    },
  ) {
    if (!["firstNight", "otherNight", "day"].includes(state.phase))
      return false;
    const players = rootState.players.players;
    const target = players[targetIndex];
    if (!target) return false;
    if (source === "normal" && target.role?.team === "traveler") return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const wasAlreadyDead = Boolean(target.isDead);
    const survival = evaluateExecutionSurvival({
      target,
      targetIndex,
      players,
      roles: rootState.roles,
      roleStates: state.roleStates,
      pacifistSaves,
    });
    const psychopathEval = evaluatePsychopathExecution({
      target,
      targetIndex,
      roles: rootState.roles,
      roshamboOutcome: psychopathRoshambo,
    });
    if (psychopathEval.isPsychopath && psychopathEval.survives) {
      survival.survives = true;
      survival.reason = psychopathEval.note;
    }
    const executionEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerIndex: targetIndex,
      playerKey: getPlayerKey(target, targetIndex),
      wasAlreadyDead,
      survived: Boolean(survival.survives),
      ...(source !== "normal" ? { source, sourceLabel } : {}),
    };

    const explosive = boomdandy.triggers(target, rootState.roles);
    const saintLoss = survival.survives
      ? null
      : checkSaintExecutionLoss({
          target,
          wasAlreadyDead,
          roles: rootState.roles,
        });
    const goblinEval = evaluateGoblinExecution({
      goblin: target,
      roles: rootState.roles,
    });
    let resolvedNominatorIndex = Number.isInteger(nominatorIndex)
      ? nominatorIndex
      : -1;
    if (resolvedNominatorIndex < 0 && source === "normal") {
      const entries = getters?.dayNominationEntries || [];
      const standing = executionStanding(entries);
      if (
        standing.markedPlayer === targetIndex &&
        standing.markedNominator >= 0
      ) {
        resolvedNominatorIndex = standing.markedNominator;
      } else {
        for (let i = entries.length - 1; i >= 0; i -= 1) {
          const entry = entries[i];
          const nomineeIdx =
            entry?.resolvedNomineeIndex ?? entry?.nomineeIndex ?? -1;
          if (
            !entry?.isExile &&
            nomineeIdx === targetIndex &&
            Number.isInteger(entry?.nominatorIndex) &&
            entry.nominatorIndex >= 0
          ) {
            resolvedNominatorIndex = entry.nominatorIndex;
            break;
          }
        }
      }
    }
    const fearmongerEval = evaluateFearmongerExecution({
      target,
      targetIndex,
      nominatorIndex: resolvedNominatorIndex,
      players,
      roles: rootState.roles,
    });

    commit("setApplyingTransaction", true);
    commit("addDayExecution", executionEntry);

    const nemesis = nichenExecution(players, targetIndex, rootState.roles);
    let trulyDiedFromExecution = false;
    let visiblyDiedFromExecution = false;

    if (survival.survives) {
      if (survival.consumesFool) {
        applyFoolUsedReminder(commit, {
          playerIndex: targetIndex,
          player: target,
          roles: rootState.roles,
          night: state.night,
        });
      }
    } else if (survival.triggersZombuulFakeDeath) {
      applyZombuulFakeDeath(commit, {
        playerIndex: targetIndex,
        player: target,
      });
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: [targetIndex],
        mode: "enter",
        afterDemonKill: false,
      });
      visiblyDiedFromExecution = true;
      markDayDeathReminders(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
        night: state.night,
      });
      applyUndertakerExecutedReminder(commit, {
        targetIndex,
        target,
        roles: rootState.roles,
      });
      applyCannibalExecutionEffect(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
      });
    } else if (survival.killsFakeDeadZombuul) {
      clearZombuulFakeDeath(commit, {
        playerIndex: targetIndex,
        player: target,
      });
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: [targetIndex],
        mode: "true-dead",
        afterDemonKill: false,
      });
      trulyDiedFromExecution = true;
      visiblyDiedFromExecution = true;
      markDayDeathReminders(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
        night: state.night,
      });
    } else if (!wasAlreadyDead) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: true },
        { root: true },
      );
      trulyDiedFromExecution = true;
      visiblyDiedFromExecution = true;
      markDayDeathReminders(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
        night: state.night,
      });
      applyUndertakerExecutedReminder(commit, {
        targetIndex,
        target,
        roles: rootState.roles,
      });
      applyCannibalExecutionEffect(commit, {
        players,
        targetIndex,
        target,
        roles: rootState.roles,
      });
      if (getPlayerRealTeam(target, rootState.roles) === "minion") {
        applyMinstrelDrunkEffect(commit, {
          players,
          roles: rootState.roles,
          night: state.night,
        });
      }
    }

    // Mastermind Day execution decides the game immediately (even if target survived execution!)
    if (trulyDiedFromExecution && nemesis) {
      commit("players/filterAllReminders", (m) => m.role !== "nichen", {
        root: true,
      });
      if (nemesis.other >= 0) {
        commit("patchRoleState", {
          playerKey: getPlayerKey(players[nemesis.actor], nemesis.actor),
          patch: {
            nemesisWake: getPlayerKey(players[nemesis.other], nemesis.other),
          },
        });
      }
    }
    const mastermindDayResult = evaluateMastermindDayExecution({
      players,
      roles: rootState.roles,
      executee: target,
      executeeIndex: targetIndex,
      mastermindState: state.mastermindState,
      currentDay: state.day,
    });
    if (mastermindDayResult) {
      commit("addSpecialWinCandidate", mastermindDayResult);
    } else if (
      trulyDiedFromExecution &&
      !findScarletWomanTakeoverTarget({
        players,
        previous: hydratePlayerSnapshot(previousPlayers, rootState.roles),
        roles: rootState.roles,
      }) &&
      shouldActivateMastermind({
        players,
        roles: rootState.roles,
        executedPlayer: target,
        trulyDiedFromExecution,
        mastermindAlreadyActive: Boolean(state.mastermindState?.active),
      })
    ) {
      commit("setMastermindState", {
        active: true,
        triggerDay: state.day,
        triggerNight: state.night,
      });
      commit("addEvent", {
        type: "day",
        text: "主谋能力触发！恶魔死于处决，但游戏将继续额外进行一个夜晚和一个白天（主谋日）",
      });
    }

    if (saintLoss) {
      commit("addSpecialWinCandidate", saintLoss);
    }
    if (goblinEval.wins) {
      commit("addSpecialWinCandidate", {
        roleId: "goblin",
        team: "evil",
        condition: "goblinExecutedAfterClaim",
        reason: goblinEval.reason,
      });
    }
    if (fearmongerEval.triggers && fearmongerEval.candidate) {
      commit("addSpecialWinCandidate", fearmongerEval.candidate);
    }
    const leviathanEval = evaluateLeviathanExecution({
      players,
      executee: target,
      goodExecutionsBefore: countLeviathanGoodExecutions(
        players,
        rootState.roles,
      ),
      roles: rootState.roles,
    });
    if (leviathanEval.active && leviathanEval.isGoodExecutee) {
      const leviathanRole = rootState.roles.get("leviathan");
      const execReminderName = leviathanRole?.reminders?.[5] || "善良被处决";
      commit(
        "players/setManagedReminder",
        {
          playerIndex: targetIndex,
          reminder: {
            role: "leviathan",
            imageAlt: "leviathan",
            name: execReminderName,
            lifecycle: "continuous",
            effect: "leviathanGoodExecuted",
            storytellerKey: `leviathan-good-exec-${targetIndex}-${state.day}`,
          },
        },
        { root: true },
      );
      if (leviathanEval.evilWins) {
        commit("addSpecialWinCandidate", {
          roleId: "leviathan",
          team: "evil",
          condition: "twoGoodExecuted",
          reason: leviathanEval.reason,
        });
      } else if (leviathanEval.warning) {
        commit("addEvent", {
          type: "warning",
          text: leviathanEval.warning,
        });
      }
    }
    if (rootState.session.markedPlayer === targetIndex) {
      commit("session/setMarkedPlayer", -1, { root: true });
    }
    const playerLabel = formatPlayerLabel(target, targetIndex);
    const survivalNote = survival.reasons.length
      ? `（${survival.reasons.join("；")}）`
      : "";
    commit("addEvent", {
      type: "execution",
      text: survival.survives
        ? `${playerLabel} 被处决但存活${survivalNote}`
        : survival.triggersZombuulFakeDeath
        ? `${playerLabel} 被处决（僵怖首次死亡，进入假死状态）`
        : survival.killsFakeDeadZombuul
        ? `${playerLabel}（假死僵怖）再次被处决，真正死亡`
        : sourceLabel
        ? wasAlreadyDead
          ? `${playerLabel} 因${sourceLabel}被处决（原本已死亡）`
          : `${playerLabel} 因${sourceLabel}被处决`
        : wasAlreadyDead
        ? `${playerLabel} 被处决（原本已死亡）`
        : `${playerLabel} 被处决`,
      details: {
        playerIndex: targetIndex,
        wasAlreadyDead,
        survived: Boolean(survival.survives),
        visiblyDiedFromExecution,
        source,
        sourceLabel,
      },
    });

    const evilTwin = players.find(
      (candidate) =>
        candidate.role?.id === "eviltwin" &&
        isPlayerAbilityActive(candidate, rootState.roles),
    );
    const goodTwinIndex = getEvilTwinPlayerIndex(players);
    if (
      evilTwin &&
      targetIndex === goodTwinIndex &&
      getPlayerAlignment(target) !== getPlayerAlignment(evilTwin)
    ) {
      commit("addSpecialWinCandidate", {
        roleId: "eviltwin",
        team: getPlayerAlignment(evilTwin),
        condition: "goodTwinExecuted",
        reason: "镜像双子的对立阵营双子被处决",
      });
    }

    if (explosive && trulyDiedFromExecution) {
      commit("setBoomStage", players.filter((p) => !p.isDead).length > 3 ? "keep" : "point");
    }

    if (closeManualRole) {
      commit("finishManualRole");
    }
    if (closeMadnessPanel) {
      commit("setMadnessPanelOpen", false);
    }

    dispatch("reconcileGameState", {
      mutationType:
        source === "normal"
          ? "storyteller/confirmDayExecution"
          : "storyteller/confirmMadnessExecution",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "execution",
        label: sourceLabel
          ? `${sourceLabel}处决 ${playerLabel}`
          : `处决 ${playerLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  confirmDayExecution(
    { state, getters, dispatch },
    { pacifistSaves = false, psychopathRoshambo = "lose" } = {},
  ) {
    if (state.phase !== "day" || state.manualStep?.kind !== "execution") return;
    const targetIndex = getters.currentSelection.playerIndexes[0];
    return dispatch("executeDayTarget", {
      targetIndex,
      source: "normal",
      closeManualRole: true,
      pacifistSaves: Boolean(pacifistSaves),
      psychopathRoshambo,
    });
  },
  executeStoryteller({ state, rootState, commit, dispatch }) {
    if (state.phase !== "day") return false;
    const players = rootState.players.players || [];
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const result = evaluateStorytellerExecution(players);

    commit("setApplyingTransaction", true);
    commit("addSpecialWinCandidate", result);
    commit("addEvent", {
      type: "execution",
      text: result.reason,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/executeStoryteller",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "execution",
        label: "处决说书人",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
  undoLastDayExecution({ state, rootState, commit, dispatch }) {
    if (
      !["firstNight", "otherNight", "day"].includes(state.phase) ||
      !state.dayExecutions?.length
    ) {
      return;
    }
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (topUndo?.kind === "execution" || topUndo?.kind === "virgin") {
      dispatch("undoLastAction");
      return;
    }
    const players = rootState.players.players;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousPlayers = snapshotPlayers(players);
    const last = state.dayExecutions[state.dayExecutions.length - 1];
    const targetIndex = resolveExecutionPlayerIndex(players, last);
    const target = targetIndex >= 0 ? players[targetIndex] : null;

    commit("setApplyingTransaction", true);
    commit("popDayExecution");
    const stillExecutedEarlier = (state.dayExecutions || []).some(
      (entry) => resolveExecutionPlayerIndex(players, entry) === targetIndex,
    );
    if (!last.wasAlreadyDead && !stillExecutedEarlier && target) {
      commit(
        "players/update",
        { player: target, property: "isDead", value: false },
        { root: true },
      );
      commit("clearDeathHandled", getPlayerKey(target, targetIndex));
    }
    commit("addEvent", {
      type: "execution",
      text: `撤销处决：${formatPlayerLabel(
        target,
        targetIndex >= 0 ? targetIndex : last.playerIndex,
      )}`,
    });
    dispatch("reconcileGameState", {
      mutationType: "storyteller/undoLastDayExecution",
      previousPlayers,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "execution",
        label: `撤销处决 ${formatPlayerLabel(
          target,
          targetIndex >= 0 ? targetIndex : last.playerIndex,
        )}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  completeManualRole({ state, rootState, commit, dispatch }) {
    const step = state.manualStep;
    if (!step) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const actorIndex = step.actorIndexes?.[0];
    const actor = rootState.players.players[actorIndex];
    const playerKey =
      actor?.storytellerId || actor?.id || String(actorIndex ?? "");
    commit("setApplyingTransaction", true);
    if (step.roleId === "klutz") {
      const target =
        rootState.players.players[state.selection.playerIndexes[0]];
      const abilityWorks = isPlayerSoberAndHealthy(actor, rootState.roles);
      if (abilityWorks && getPlayerAlignment(target) === "evil") {
        const actorAlignment = getPlayerAlignment(actor);
        commit("addSpecialWinCandidate", {
          roleId: "klutz",
          team: actorAlignment === "good" ? "evil" : "good",
          condition: "selectedEvilPlayer",
          reason: "呆瓜死亡后选择了邪恶玩家，其所属阵营落败",
        });
      }
      commit("markDeathHandled", { playerKey, roleId: "klutz" });
    }
    commit("finishManualRole");
    dispatch("reconcileGameState", {
      mutationType: "storyteller/completeManualRole",
      previousPlayers: snapshotPlayers(rootState.players.players),
      previousSpecialWinCandidates,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "manual-role",
        label: `${step.roleName}选择`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  beginDay({ state, rootState, commit, dispatch }) {
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const previouslyDead = new Set(state.nightDeadPlayerIndexes || []);
    const newDeathIndexes = rootState.players.players
      .map((player, index) =>
        player.isDead && !previouslyDead.has(index) ? index : -1,
      )
      .filter((index) => index >= 0);
    const newRevivalIndexes = rootState.players.players
      .map((player, index) =>
        !player.isDead && previouslyDead.has(index) ? index : -1,
      )
      .filter((index) => index >= 0);
    commit("setApplyingTransaction", true);
    commit("beginDay", {
      deathIndexes: newDeathIndexes,
      revivalIndexes: newRevivalIndexes,
    });
    commit("expireSuspendedContinuousEffects", {
      timing: "dawn",
      night: state.night,
      roles: rootState.roles,
    });
    expireRoleReminders(commit, {
      timing: "dawn",
      night: state.night,
      roles: rootState.roles,
    });
    const undertakerRole = rootState.roles.get("undertaker");
    if (undertakerRole?.reminders?.[0]) {
      clearRoleReminder(commit, {
        role: "undertaker",
        name: undertakerRole.reminders[0],
      });
    }
    dispatch("reconcileGameState", {
      mutationType: "storyteller/beginDay",
      previousPlayers: snapshotPlayers(rootState.players.players),
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "phase",
        label: `进入第 ${state.day} 天白天`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  recordNomination({ state, rootState, commit }, nomination) {
    if (!Array.isArray(nomination) || nomination.length < 2) return;
    const [nominatorIndex, nomineeIndex] = nomination;
    const nominator = rootState.players.players[nominatorIndex];
    const nominee = rootState.players.players[nomineeIndex];
    if (!nominator || !nominee) return;
    commit("addEvent", {
      type: "nomination",
      text: `${formatPlayerLabel(
        nominator,
        nominatorIndex,
      )} 提名 ${formatPlayerLabel(nominee, nomineeIndex)}`,
      details: { nomination },
    });
    const witch = rootState.roles.get("witch");
    const cursedName = witch?.reminders?.[0];
    const isCursed = (nominator.reminders || []).some(
      (reminder) => reminder.role === "witch" && reminder.name === cursedName,
    );
    const living = rootState.players.players.filter(
      (player) => !player.isDead,
    ).length;
    if (
      state.phase === "day" &&
      !nominator.isDead &&
      living > 3 &&
      isCursed &&
      isRoleAbilityActive(rootState.players.players, "witch", rootState.roles)
    ) {
      commit("addEvent", {
        type: "death",
        text: `${formatPlayerLabel(
          nominator,
          nominatorIndex,
        )}因女巫诅咒提名而死亡`,
      });
      commit(
        "players/update",
        { player: nominator, property: "isDead", value: true },
        { root: true },
      );
    }
  },
  toggleNominationMode({ state, commit }, value) {
    if (state.phase !== "day" || state.manualStep) {
      commit("setNominationMode", false);
      return false;
    }
    const wasActive = Boolean(state.nominationMode);
    const next = typeof value === "boolean" ? value : !wasActive;
    commit("setNominationMode", next);
    if (next) {
      commit("setCollapsed", true);
    } else if (wasActive) {
      commit("setCollapsed", false);
    }
    return next;
  },
  submitDayNomination(
    { state, rootState, getters, commit, dispatch },
    { nominatorIndex, nomineeIndex, deferOpen = false } = {},
  ) {
    if (state.phase !== "day") return null;
    const players = rootState.players.players || [];
    const nominator = players[nominatorIndex];
    const nominee = players[nomineeIndex];
    if (!nominator || !nominee) return null;

    const blockReasons = [];
    const nominatorKey = getPlayerKey(nominator, nominatorIndex);
    const golemEval = evaluateGolemNomination({
      nominator,
      nominatorIndex,
      nominee,
      nomineeIndex,
      roles: rootState.roles,
      roleState: state.roleStates[nominatorKey],
    });
    if (golemEval.blocked) {
      blockReasons.push(golemEval.reason);
    }
    const isTravelerNominee = nominee.role?.team === "traveler";
    if (nominator.isDead && !isTravelerNominee) {
      blockReasons.push(
        `${formatPlayerLabel(nominator, nominatorIndex)} 已死亡，无法发起提名`,
      );
    }
    if (getters.dayNominatorIndexes.includes(nominatorIndex)) {
      blockReasons.push(
        `${formatPlayerLabel(nominator, nominatorIndex)} 今日已发起过提名`,
      );
    }
    if (getters.dayNomineeIndexes.includes(nomineeIndex)) {
      blockReasons.push(
        `${formatPlayerLabel(nominee, nomineeIndex)} 今日已被提名过`,
      );
    }
    if (blockReasons.length) {
      return {
        blocked: true,
        reason: blockReasons.join("；"),
        warnings: blockReasons,
        entry: null,
        witchKilled: false,
        triggeredVirgin: false,
      };
    }

    const warnings = [];

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const entryId = `day-nom-${state.day}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const nominatorLabel = formatPlayerLabel(nominator, nominatorIndex);
    const nomineeLabel = formatPlayerLabel(nominee, nomineeIndex);
    const isSelf = nominatorIndex === nomineeIndex;

    const witch = rootState.roles.get("witch");
    const cursedName = witch?.reminders?.[0];
    const isCursed = (nominator.reminders || []).some(
      (reminder) => reminder.role === "witch" && reminder.name === cursedName,
    );
    const living = players.filter((player) => !player.isDead).length;
    const witchKilled = Boolean(
      !nominator.isDead &&
        living > 3 &&
        isCursed &&
        isRoleAbilityActive(players, "witch", rootState.roles),
    );

    const entry = {
      id: entryId,
      isExile: isTravelerNominee,
      nominatorIdentity: identity(nominator, nominatorIndex, rootState.roles),
      voteStatus: "pending",
      voteCountOnly: false,
      endsNomination: Boolean(golemEval.endsNomination),
      voterKeys: [],
      voters: [],
      voteCount: 0,
      threshold: 0,
      spentGhostVoterKeys: [],
      day: state.day,
      nominatorIndex,
      nominatorKey: getPlayerKey(nominator, nominatorIndex),
      nomineeIndex,
      nomineeKey: getPlayerKey(nominee, nomineeIndex),
      isSelf,
      warnings,
      witchKilled,
      timestamp: new Date().toISOString(),
    };

    commit("setApplyingTransaction", true);
    try {
      if (state.activeVoteEntryId) {
        commit("updateVote", {
          id: state.activeVoteEntryId,
          voteStatus: "skipped",
          voterKeys: [],
          voteCount: 0,
        });
      }
      commit("addDayNomination", entry);
      if (nominee.role?.id === "yangguren" && !nominee.isDead &&
          isPlayerAbilityActive(nominee, rootState.roles)) {
        commit("players/setManagedReminder", {
          playerIndex: nominatorIndex,
          reminder: {
            role: "yangguren", imageAlt: "yangguren", name: nominee.role.reminders[0],
            effect: "nominated", lifecycle: "event", storytellerKey: "yangguren-nom-" + entryId,
          },
        }, { root: true });
      }
      commit("addEvent", {
        type: "nomination",
        text: isSelf
          ? `${nominatorLabel} 自我提名`
          : `${nominatorLabel} 提名 ${nomineeLabel}`,
        details: {
          nomination: [nominatorIndex, nomineeIndex],
          entryId,
          warnings,
          source: "drag",
        },
      });

      if (witchKilled) {
        commit("addEvent", {
          type: "death",
          text: `${nominatorLabel}因女巫诅咒提名而死亡`,
        });
        commit(
          "players/update",
          { player: nominator, property: "isDead", value: true },
          { root: true },
        );
        dispatch("animateDemonKills", {
          playerIndexes: [nominatorIndex],
          variant: "curse",
        });
      }

      if (golemEval.isGolem) {
        const golemRole = rootState.roles.get("golem");
        const golemReminderName = golemRole?.reminders?.[0] || "无法提名";
        commit("useRoleAbility", {
          playerIndex: nominatorIndex,
          playerKey: nominatorKey,
          roleId: "golem",
          night: state.night,
          scope: "base",
        });
        commit(
          "players/setManagedReminder",
          {
            playerIndex: nominatorIndex,
            reminder: {
              role: "golem",
              imageAlt: "golem",
              name: golemReminderName,
              lifecycle: "usage",
              effect: "abilityUsed",
              storytellerKey: `ability-used-${nominatorIndex}-golem`,
            },
          },
          { root: true },
        );
        if (golemEval.killsNominee) {
          commit(
            "players/update",
            { player: nominee, property: "isDead", value: true },
            { root: true },
          );
          markDayDeathReminders(commit, {
            players,
            targetIndex: nomineeIndex,
            target: nominee,
            roles: rootState.roles,
            night: state.night,
          });
          commit("addEvent", {
            type: "death",
            text: golemEval.reason,
          });
        } else if (golemEval.reason) {
          commit("addEvent", {
            type: "day",
            text: golemEval.reason,
          });
        }
      }

      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "nomination",
          label: isSelf
            ? `提名：${nominatorLabel}（自提）`
            : `提名：${nominatorLabel} → ${nomineeLabel}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }

    const availableVirgin = findAvailableVirginSeat(
      players,
      rootState.roles,
      state.roleStates,
      nomineeIndex,
    );
    const triggeredVirgin = Boolean(
      !golemEval.endsNomination && availableVirgin,
    );
    if (witchKilled || golemEval.killsNominee) {
      dispatch("reconcileGameState", {
        mutationType: "storyteller/submitDayNomination",
      });
    }
    if (triggeredVirgin) {
      commit("beginDayVirginStep", {
        virginIndex: nomineeIndex,
        preselectedNominatorIndex: nominatorIndex,
      });
    }
    const nextVoteStatus = triggeredVirgin
      ? "pending"
      : entry.endsNomination
      ? "skipped"
      : "voting";
    const voterKeys =
      nextVoteStatus === "skipped"
        ? []
        : defaultVoterKeys(players, rootState.roles, entry.isExile);
    commit("updateVote", {
      id: entryId,
      threshold: voteThreshold(players, entry.isExile),
      voteStatus: nextVoteStatus,
      voterKeys,
      voteCount: voterKeys.length,
    });
    if (!deferOpen) {
      commit("setCollapsed", false);
    }

    return {
      blocked: false,
      entry,
      warnings,
      witchKilled,
      golemKilled: Boolean(golemEval.killsNominee),
      endsNomination: Boolean(golemEval.endsNomination),
      triggeredVirgin,
    };
  },
  removeDayNomination(
    { state, rootState, getters, commit, dispatch },
    entryId,
  ) {
    if (state.phase !== "day" || !entryId) return false;
    const entries = getters.dayNominationEntries;
    const target = entries.find((item) => item.id === entryId);
    if (!target) return false;

    const isLatest =
      entries.length > 0 && entries[entries.length - 1].id === entryId;
    const topUndo = state.undoStack?.[state.undoStack.length - 1];
    if (isLatest && topUndo?.kind === "nomination") {
      dispatch("undoLastAction");
      return true;
    }

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const nominatorLabel = formatPlayerLabel(
      target.nominator,
      target.resolvedNominatorIndex,
    );
    const nomineeLabel = formatPlayerLabel(
      target.nominee,
      target.resolvedNomineeIndex,
    );
    commit("setApplyingTransaction", true);
    try {
      setGhostVotes({ rootState, commit }, target.spentGhostVoterKeys, false);
      commit("removeDayNominationById", entryId);
      if (!target.isExile) syncStanding({ getters, commit });
      commit("addEvent", {
        type: "status",
        text: target.isSelf
          ? `撤销提名：${nominatorLabel}（自提）`
          : `撤销提名：${nominatorLabel} → ${nomineeLabel}`,
        details: { entryId },
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "nomination-remove",
          label: target.isSelf
            ? `撤销提名：${nominatorLabel}（自提）`
            : `撤销提名：${nominatorLabel} → ${nomineeLabel}`,
          before: beforeUndo,
        }),
      );
    } finally {
      commit("setApplyingTransaction", false);
    }
    return true;
  },
  toggleMarkNomineeForExecution({ rootState, commit }, playerIndex) {
    if (!Number.isInteger(playerIndex) || playerIndex < 0) return;
    const player = rootState.players.players[playerIndex];
    if (!player || player.role?.team === "traveler") return;
    const next =
      rootState.session?.markedPlayer === playerIndex ? -1 : playerIndex;
    commit("session/setMarkedPlayer", next, { root: true });
  },
  setWidowKnowsPlayer({ state, rootState, commit }, playerIndex) {
    const players = rootState.players.players || [];
    const target = players[playerIndex];
    if (!target) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const widowRole = rootState.roles.get("widow");
    const reminderName = widowRole?.remindersGlobal?.[0] || "被知晓";
    commit("setApplyingTransaction", true);
    clearRoleReminder(commit, { role: "widow", name: reminderName });
    commit(
      "players/setManagedReminder",
      {
        playerIndex,
        reminder: {
          role: "widow",
          imageAlt: "widow",
          name: reminderName,
          lifecycle: "event",
          effect: "widowKnows",
          storytellerKey: `widow-knows-${getPlayerKey(target, playerIndex)}`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "night",
      text: `寡妇知情：已通知 ${formatPlayerLabel(
        target,
        playerIndex,
      )} 寡妇在场`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "widow-knows",
        label: `寡妇知情：${formatPlayerLabel(target, playerIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  toggleGoblinClaim({ state, rootState, commit }, goblinIndex) {
    const players = rootState.players.players || [];
    const goblin = players[goblinIndex];
    if (!goblin || goblin.role?.id !== "goblin") return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const goblinRole = rootState.roles.get("goblin");
    const reminderName = goblinRole?.reminders?.[0] || "已公开声明";
    const alreadyClaimed = hasGoblinClaimed(goblin, rootState.roles);
    commit("setApplyingTransaction", true);
    clearRoleReminder(commit, { role: "goblin", name: reminderName });
    if (!alreadyClaimed) {
      commit(
        "players/setManagedReminder",
        {
          playerIndex: goblinIndex,
          reminder: {
            role: "goblin",
            imageAlt: "goblin",
            name: reminderName,
            lifecycle: "duration",
            effect: "goblinClaimed",
            expires: "nextDusk",
            storytellerNight: state.night,
            storytellerKey: `goblin-claimed-${getPlayerKey(
              goblin,
              goblinIndex,
            )}`,
          },
        },
        { root: true },
      );
      commit("addEvent", {
        type: "day",
        text: `哥布林（${formatPlayerLabel(
          goblin,
          goblinIndex,
        )}）被提名后公开宣称自己是哥布林`,
      });
    } else {
      commit("addEvent", {
        type: "status",
        text: `已取消哥布林（${formatPlayerLabel(
          goblin,
          goblinIndex,
        )}）的宣称标记`,
      });
    }
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "goblin-claim",
        label: alreadyClaimed ? "取消哥布林宣称" : "标记哥布林已宣称",
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  useFishermanAbility({ state, rootState, commit }, fishermanIndex) {
    const players = rootState.players.players || [];
    const player = players[fishermanIndex];
    if (!player) return;
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const role = rootState.roles.get("fisherman");
    const usedReminderName = role?.reminders?.[0] || "失去能力";
    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: fishermanIndex,
      playerKey: getPlayerKey(player, fishermanIndex),
      roleId: "fisherman",
      night: state.night,
      scope: isGainedAbilitySeat(player, "fisherman") ? "gained" : "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: fishermanIndex,
        reminder: {
          role: "fisherman",
          imageAlt: "fisherman",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${fishermanIndex}-fisherman`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "day",
      text: `渔夫（${formatPlayerLabel(
        player,
        fishermanIndex,
      )}）使用了每局一次的建议能力`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "fisherman",
        label: `渔夫使用能力：${formatPlayerLabel(player, fishermanIndex)}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  useArtistAbility({ state, rootState, getters, commit }, artistIndex) {
    const players = rootState.players.players || [];
    const player = players[artistIndex];
    const info = getActiveWindowInfo(state, getters, "artist", "artistWindowInfo");
    if (
      !player ||
      !info.active ||
      info.handled ||
      info.artistIndex !== artistIndex
    )
      return;
    const label = info.isMarionette
      ? "提线木偶模拟艺术家提问"
      : "艺术家使用能力";
    const beforeUndo = captureUndoSnapshot(state, rootState);
    const role = rootState.roles.get("artist");
    const usedReminderName = role?.reminders?.[0] || "失去能力";
    commit("setApplyingTransaction", true);
    commit("useRoleAbility", {
      playerIndex: artistIndex,
      playerKey: getPlayerKey(player, artistIndex),
      roleId: "artist",
      night: state.night,
      scope: isGainedAbilitySeat(player, "artist") ? "gained" : "base",
    });
    commit(
      "players/setManagedReminder",
      {
        playerIndex: artistIndex,
        reminder: {
          role: "artist",
          imageAlt: "artist",
          name: usedReminderName,
          lifecycle: "usage",
          effect: "abilityUsed",
          storytellerKey: `ability-used-${artistIndex}-artist`,
        },
      },
      { root: true },
    );
    commit("addEvent", {
      type: "day",
      text: `${label}：${info.artistLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "artist",
        label: `${label}：${info.artistLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  recordAmnesiacGuess(
    { state, rootState, commit },
    { playerIndex, ratingLabel },
  ) {
    const players = rootState.players.players || [];
    const player = players[playerIndex];
    if (!player || !ratingLabel) return;
    const playerKey = getPlayerKey(player, playerIndex);
    const beforeUndo = captureUndoSnapshot(state, rootState);
    commit("setApplyingTransaction", true);
    commit("setAmnesiacGuessRecord", {
      playerKey,
      record: {
        day: state.day,
        ratingLabel,
      },
    });
    commit("addEvent", {
      type: "day",
      text: `失忆者（${formatPlayerLabel(
        player,
        playerIndex,
      )}）猜测能力：${ratingLabel}`,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "amnesiac-guess",
        label: `失忆者猜测：${ratingLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  updateArtistNote({ commit }, note) {
    commit("setArtistNote", note);
  },
  updateAmnesiacNote({ commit }, note) {
    commit("setAmnesiacNote", note);
  },
  toggleGossipStatement({ state, commit }, value) {
    const next =
      typeof value === "boolean" ? value : !state.gossipStatementTrue;
    commit("setGossipStatementTrue", next);
    commit("addEvent", {
      type: "day",
      text: next ? "标记：造谣者今日公开声明为真" : "取消：造谣者今日声明为真",
    });
  },
  updateGossipNote({ commit }, note) {
    commit("setGossipNote", note);
  },
  beginDayMoonchild({ state, commit }, moonchildIndex) {
    if (
      state.phase !== "day" ||
      !Number.isInteger(moonchildIndex) ||
      moonchildIndex < 0
    ) {
      return;
    }
    commit("beginDayMoonchildStep", moonchildIndex);
  },
  confirmDayMoonchild({ state, rootState, getters, commit }) {
    if (state.phase !== "day" || state.manualStep?.kind !== "moonchild") {
      return false;
    }
    const moonchildIndex = state.manualStep.actorIndexes?.[0];
    const targetIndex = getters.currentSelection.playerIndexes?.[0];
    const players = rootState.players.players || [];
    const moonchild = players[moonchildIndex];
    const target = players[targetIndex];
    if (!moonchild || !target) return false;

    const beforeUndo = captureUndoSnapshot(state, rootState);
    const moonchildKey = getPlayerKey(moonchild, moonchildIndex);
    const targetKey = getPlayerKey(target, targetIndex);
    const targetLabel = formatPlayerLabel(target, targetIndex);
    const isGood = getPlayerAlignment(target) === "good";

    commit("setApplyingTransaction", true);
    commit("patchRoleState", {
      playerKey: moonchildKey,
      patch: {
        moonchildChosen: true,
        moonchildTargetKey: targetKey,
        moonchildTargetIndex: targetIndex,
      },
    });
    commit("addEvent", {
      type: "day",
      text: `月之子公开选择了 ${targetLabel}（${
        isGood ? "善良：今晚结算死亡" : "邪恶：今晚无人死亡"
      }）`,
    });
    commit("finishManualRole");
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "moonchild-choice",
        label: `月之子公开选择：${targetLabel}`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return true;
  },
};
