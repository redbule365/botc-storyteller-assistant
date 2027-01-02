import { getLunaticTeam } from "../engine/roles/lunatic";
import { pixieHasAbility } from "../engine/roles/pixie";
import { absentMinions } from "../engine/roles/alchemist";
import { validYinyangshi } from "../engine/roles/ccml";
import { awakeningTarget, awakeningRoles } from "../engine/roles/wudaozhe";
import { SHUGENJA_DIRECTIONS, directions } from "../engine/roles/shugenja";
import { GENERAL_SIGNALS } from "../engine/roles/general";
import zealot from "../engine/roles/zealot";
import { hasEvilRecognition } from "@/teensyville";
import {
  formatPlayerLabel,
  getPlayerRealRoleId,
  getPlayerAlignment,
  getPlayerHealthStatus,
  hasRetainedAbility,
  isPlayerAbilityActive,
  isPlayerActuallyAlive,
  isPlayerDemon,
  isPlayerTheMarionette,
  hasFalseGoodRole,
  reminderHasEffect,
} from "../engine/rules";
import { computeVoteOrderMap, voteThreshold } from "../engine/rules/voting";
import { evaluateVotingInfo } from "../engine/roles/votingInfo";
import { TB_INTRO_META, findAliveNeighbors } from "../engine/roles/tbInfo";
import {
  getPlayerSourceRoleId,
  getRedHerringPlayerIndex,
} from "../engine/grimoire";
import { isBianlianshiChoice } from "../engine/roles/bianlianshi";
import { findGrandchildIndex } from "../engine/roles/bmrTownsfolk";
import {
  findBountyEvilIndex,
  getBountyEvilCandidateIndexes,
  getBountyKnownCandidateIndexes,
  knownIndex as findBountyKnownIndex,
} from "../engine/roles/bountyhunter";
import { evaluateNightKillProtection } from "../engine/roles/bmrProtection";
import { getVigormortisPoisonCandidates } from "../engine/roles/vigormortis";
import {
  getImpMayorBounceCandidates,
  getImpStarpassCandidates,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../engine/roles/imp";
import {
  LEVIATHAN_GOOD_EXECUTION_LIMIT,
  LEVIATHAN_MAX_DAYS,
  countLeviathanGoodExecutions,
  findActiveLeviathan,
  getLeviathanDayFromPlayers,
} from "../engine/roles/leviathan";
import { resolveUiCopy } from "../copy/storage";
import {
  evaluateSlayerShot,
  findAvailableSlayerSeat,
  isAbilitySpentForSeat,
  isSlayerSeat,
} from "../engine/roles/tbDay";
import { isAtheistInEdition } from "../engine/roles/atheist";
import {
  canUsePsychopathDayKill,
  findAlivePsychopathIndex,
} from "../engine/roles/psychopath";
import { hasGoblinClaimed } from "../engine/roles/goblin";
import { getWidowKnowsPlayerIndex } from "../engine/roles/widow";
import { resolveAlHadikhiaOutcome } from "../engine/roles/alhadikhia";
import {
  getPlayerKey,
  findPlayerIndexByKey,
  resolveExecutionPlayerIndex,
} from "./helpers/reminders";
import {
  resolveTbIntroSeatRoleId,
  resolveSavedTbIntroConfig,
} from "./helpers/tbIntro";
import {
  getAlignmentForEvilTwin,
  resolveEvilTwinSourceIndex,
  resolveEvilTwinTwinIndex,
  getEvilTwinCandidateIndexes,
} from "./helpers/evilTwin";
import {
  isGainedFortuneTellerSource,
  resolveRedHerringSourceIndex,
  getRedHerringCandidateIndexes,
} from "./helpers/redHerring";
import {
  getSageLockedKillerIndex,
  normalizeSageSelectionIndexes,
  getScriptMaxKillingDemonOrder,
  isKillingDemonStep,
  isArbitraryDemonKillStep,
  needsVigormortisPoisonSelection,
  emptySelection,
  buildNightSteps,
} from "./helpers/nightSteps";
import { getPhaseInstanceKey } from "./helpers/state";
import { xwnComposition, getSetupAutoStatus } from "./helpers/autoSetup";
import { buildNightOverviewSteps } from "./helpers/nightOverview";
import {
  findPhilosopherInstantEntry,
  getActiveWindowInfo,
  isGainedAbilitySeat,
  isPhilosopherSeat,
} from "./helpers/philosopherInstant";

const isInstantPanelOpen = (state, getters, eventKey, getterName, openFlag) => {
  const info = getActiveWindowInfo(state, getters, eventKey, getterName);
  return Boolean(
    info?.active &&
      openFlag &&
      !getters.activeEvilTwinTask &&
      !getters.activeRedHerringTask,
  );
};

const dayInfoWindow = (roleId, onlyPhilosopher = false) => (state, getters, rootState) => {
  if (state.phase !== "day") return { active: false };
  const { players } = rootState.players;
  const roles = rootState.roles;
  const index = players.findIndex((p) => {
    if (!p || p.isDead) return false;
    if (onlyPhilosopher) {
      return isPhilosopherSeat(p, roles) && p.gainedRole?.id === roleId;
    }
    return p.role?.id === roleId;
  });
  if (index < 0) return { active: false };
  const player = players[index];
  const playerKey = getPlayerKey(player, index);
  const runtime = state.roleStates[playerKey] || {};
  if (roleId === "juggler" && state.night !== (runtime.jugglerFirstDay || 1))
    return { active: false };
  const history = runtime[roleId + "Records"] || [];
  const record = history.find((item) => item.day === state.night);
  return {
    active: true, roleId, index, playerKey, history, record,
    handled: Boolean(record),
    label: formatPlayerLabel(player, index),
    healthStatus: getPlayerHealthStatus(player, rootState.roles),
    isMarionette: isPlayerTheMarionette(player, rootState.roles),
  };
};

export default {
  lunaticTeam(state, getters, rootState) {
    return getLunaticTeam({
      players: rootState.players.players,
      roles: rootState.roles,
      edition: rootState.edition,
      setup: state.setup,
    });
  },
  xwnComposition: (state, getters, rootState) =>
    xwnComposition(
      rootState.players.players,
      rootState.roles,
      state.lilMonstaInPlay,
    ),
  nightSteps: (state, getters, rootState) => buildNightSteps(state, rootState),
  remainingNightSteps: (state, getters) =>
    getters.nightSteps.filter(
      (step) =>
        step.order >= state.nightCursorOrder &&
        !state.completedStepIds.includes(step.id) &&
        !state.skippedStepIds.includes(step.id),
    ),
  currentStep: (state, getters) =>
    state.reviewStep || getters.remainingNightSteps[0] || null,
  votingInfo: (state, getters, rootState) => {
    const step = getters.currentStep;
    if (state.phase !== "otherNight" || !step) return null;
    const players = rootState.players.players;
    return evaluateVotingInfo({
      roleId: step.roleId,
      actor: players[step.actorIndexes?.[0]],
      players,
      roles: rootState.roles,
      previousDayNominations: state.previousDayNominations,
      copyOverrides: state.copyOverrides,
    });
  },
  activeActionStep: (state, getters) => getters.currentStep || state.manualStep,
  currentSelection: (state, getters, rootState) => {
    const step = getters.activeActionStep;
    let base =
      step && state.selection.stepId === step.id
        ? state.selection
        : emptySelection();
    if (
      step &&
      state.phase === "firstNight" &&
      step.action?.selectionMode === "tbIntro" &&
      state.selection.stepId !== step.id
    ) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      const actor =
        actorIndex >= 0 ? rootState.players.players[actorIndex] : null;
      if (actor) {
        const playerKey = getPlayerKey(actor, actorIndex);
        const saved = state.setup?.tbIntroConfigs?.[playerKey];
        const resolved = resolveSavedTbIntroConfig(saved, {
          players: rootState.players.players,
          actorIndex,
          roleId: step.roleId,
        });
        if (resolved && resolved.valid) {
          let prefillIndexes = resolved.playerIndexes;
          let prefillBmrSecondaryIndex = -1;
          if (
            step.roleId === "dianxiaoer" &&
            resolved.playerIndexes.length === 2
          ) {
            const drunkIdx = resolved.playerIndexes.includes(
              resolved.drunkPlayerIndex,
            )
              ? resolved.drunkPlayerIndex
              : resolved.playerIndexes[1];
            const guestIdx = resolved.playerIndexes.find(
              (idx) => idx !== drunkIdx,
            );
            prefillIndexes = [guestIdx, drunkIdx];
            prefillBmrSecondaryIndex = drunkIdx;
          }
          base = {
            ...emptySelection(),
            stepId: step.id,
            playerIndexes: prefillIndexes,
            bmrSecondaryIndex: prefillBmrSecondaryIndex,
            characterId: resolved.characterId,
            librarianZeroOutsiders: Boolean(resolved.zeroOutsiders),
          };
        }
      }
    }
    if (
      step &&
      state.phase === "firstNight" &&
      step.roleId === "grandmother" &&
      state.selection.stepId !== step.id
    ) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      const grandchildIdx = findGrandchildIndex(
        rootState.players.players,
        rootState.roles,
        getPlayerKey(rootState.players.players[actorIndex], actorIndex),
      );
      if (grandchildIdx >= 0 && grandchildIdx !== actorIndex) {
        let characterId = "";
        if (step.action?.characters) {
          const realId = getPlayerRealRoleId(
            rootState.players.players[grandchildIdx],
            rootState.roles,
          );
          const realRole = rootState.roles.get(realId);
          if (
            realRole &&
            (!step.action.characterTeams ||
              step.action.characterTeams.includes(realRole.team))
          ) {
            characterId = realId;
          }
        }
        base = {
          ...emptySelection(),
          stepId: step.id,
          playerIndexes: [grandchildIdx],
          characterId,
        };
      }
    }
    if (
      step &&
      state.phase === "firstNight" &&
      step.type === "bountyhunter-known" &&
      state.selection.stepId !== step.id
    ) {
      const knownIdx = findBountyKnownIndex(
        rootState.players.players,
        rootState.roles,
      );
      if (
        knownIdx >= 0 &&
        Array.isArray(step.candidateIndexes) &&
        step.candidateIndexes.includes(knownIdx)
      ) {
        base = {
          ...emptySelection(),
          stepId: step.id,
          playerIndexes: [knownIdx],
        };
      }
    }
    if (
      step &&
      step.roleId === "gossip" &&
      state.gossipStatementTrue &&
      state.selection.stepId !== step.id
    ) {
      base = {
        ...emptySelection(),
        stepId: step.id,
        abilityConfirmed: true,
      };
    }
    if (step?.action?.selectionMode === "sage") {
      const normalizedIndexes = normalizeSageSelectionIndexes(
        step,
        base.playerIndexes,
        rootState.players.players,
      );
      return {
        ...base,
        stepId: step.id,
        playerIndexes: normalizedIndexes,
      };
    }
    return base;
  },
  tbIntroSetupItems: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const configs = state.setup?.tbIntroConfigs || {};
    const draft = state.tbIntroDraft;
    const items = [];
    players.forEach((player, playerIndex) => {
      const roleId = resolveTbIntroSeatRoleId(player);
      if (!roleId) return;
      const meta = TB_INTRO_META[roleId];
      if (!meta) return;
      const playerKey = getPlayerKey(player, playerIndex);
      const roleObj = roles?.get(roleId);
      const resolved = resolveSavedTbIntroConfig(configs[playerKey], {
        players,
        actorIndex: playerIndex,
        roleId,
      });
      items.push({
        playerIndex,
        playerKey,
        roleId,
        roleName: roleObj?.name || roleId,
        teamTarget: meta.teamTarget,
        teamLabel: meta.teamLabel,
        allowZeroOutsiders: Boolean(meta.allowZeroOutsiders),
        isDrunkDisguise: hasFalseGoodRole(player, roles),
        config: resolved,
        configured: Boolean(resolved?.valid),
        isActive: Boolean(
          draft && draft.playerKey === playerKey && draft.roleId === roleId,
        ),
      });
    });
    return items;
  },
  isTbIntroConfigured: (state, getters) =>
    getters.tbIntroSetupItems.every(
      (item) =>
        (item.isDrunkDisguise && item.roleId !== "noble") || item.configured,
    ),
  setupAutoStatus: (state, getters, rootState) =>
    getSetupAutoStatus({ state, getters, rootState }),
  activeEvilTwinTask: (state, getters, rootState) => {
    const task = state.pendingEvilTwinTask;
    if (!task) return null;
    const players = rootState.players.players;
    const sourcePlayerIndex = resolveEvilTwinSourceIndex(
      players,
      task.sourcePlayerIndex,
      task.sourcePlayerKey,
    );
    if (sourcePlayerIndex < 0) return null;
    const sourcePlayer = players[sourcePlayerIndex];
    const sourceAlignment = getAlignmentForEvilTwin(sourcePlayer, state.phase);
    const targetAlignment =
      sourceAlignment === "evil"
        ? "good"
        : sourceAlignment === "good"
        ? "evil"
        : "";
    const twinPlayerIndex =
      task.stage === "reconfigure"
        ? -1
        : resolveEvilTwinTwinIndex(players, task);
    const twinPlayer = twinPlayerIndex >= 0 ? players[twinPlayerIndex] : null;
    const previousTwinPlayerIndex = task.previousTwinPlayerKey
      ? findPlayerIndexByKey(players, task.previousTwinPlayerKey)
      : Number.isInteger(task.previousTwinPlayerIndex) &&
        task.previousTwinPlayerIndex >= 0 &&
        task.previousTwinPlayerIndex < players.length
      ? task.previousTwinPlayerIndex
      : -1;
    const candidateIndexes =
      task.stage === "reconfigure"
        ? getEvilTwinCandidateIndexes(players, sourcePlayerIndex, state.phase)
        : [];
    const rawPendingTargetIndex =
      task.stage === "reconfigure"
        ? task.pendingTargetKey
          ? findPlayerIndexByKey(players, task.pendingTargetKey)
          : Number.isInteger(task.pendingTargetIndex)
          ? task.pendingTargetIndex
          : -1
        : -1;
    const pendingTargetIndex = candidateIndexes.includes(rawPendingTargetIndex)
      ? rawPendingTargetIndex
      : -1;
    const lastStepId = state.stepHistoryIds[state.stepHistoryIds.length - 1];
    const canUndoTrigger = Boolean(
      (state.undoStack && state.undoStack.length > 0) ||
        (["firstNight", "otherNight"].includes(state.phase) &&
          task.triggerStepId &&
          lastStepId === task.triggerStepId &&
          state.stepTransactions[task.triggerStepId]),
    );
    return {
      ...task,
      sourcePlayerIndex,
      sourcePlayer,
      sourceAlignment,
      targetAlignment,
      twinPlayerIndex,
      twinPlayer,
      pendingTargetIndex,
      previousTwinPlayerIndex,
      candidateIndexes,
      canUndoTrigger,
    };
  },
  activeRedHerringTask: (state, getters, rootState) => {
    const task = state.pendingRedHerringTask;
    if (!task) return null;
    if (["setup", "ended"].includes(state.phase)) return null;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const sourcePlayerIndex = resolveRedHerringSourceIndex(
      players,
      roles,
      task.sourcePlayerIndex,
      task.sourcePlayerKey,
    );
    if (sourcePlayerIndex < 0) return null;
    const sourcePlayer = players[sourcePlayerIndex];
    const sourcePlayerKey = getPlayerKey(sourcePlayer, sourcePlayerIndex);
    const previousRedHerringPlayerIndex = task.previousRedHerringPlayerKey
      ? findPlayerIndexByKey(players, task.previousRedHerringPlayerKey)
      : Number.isInteger(task.previousRedHerringPlayerIndex) &&
        task.previousRedHerringPlayerIndex >= 0 &&
        task.previousRedHerringPlayerIndex < players.length
      ? task.previousRedHerringPlayerIndex
      : -1;
    const candidateIndexes = getRedHerringCandidateIndexes(players, roles);
    const lastStepId = state.stepHistoryIds[state.stepHistoryIds.length - 1];
    const canUndoTrigger = Boolean(
      (state.undoStack && state.undoStack.length > 0) ||
        (["firstNight", "otherNight"].includes(state.phase) &&
          task.triggerStepId &&
          lastStepId === task.triggerStepId &&
          state.stepTransactions[task.triggerStepId]),
    );
    return {
      ...task,
      sourcePlayerIndex,
      sourcePlayerKey,
      sourcePlayer,
      gained: isGainedFortuneTellerSource(sourcePlayer),
      previousRedHerringPlayerIndex,
      candidateIndexes,
      canUndoTrigger,
    };
  },
  isArbitraryDeathPanelActive: (state, getters) =>
    Boolean(
      state.phase === "otherNight" &&
        state.arbitraryDeathsTonight &&
        state.arbitraryDeathPanelOpen &&
        !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
    ),
  isSweetheartPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "sweetheart",
      "sweetheartDeathWindowInfo",
      state.sweetheartPanelOpen,
    ),
  isKlutzPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "klutz",
      "klutzDeathWindowInfo",
      state.klutzPanelOpen,
    ),
  isMadnessPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "madness",
      "madnessWindowInfo",
      state.madnessPanelOpen,
    ),
  isAlsaahirPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "alsaahir",
      "alsaahirWindowInfo",
      state.alsaahirPanelOpen,
    ),
  savantWindowInfo: dayInfoWindow("savant"),
  jugglerWindowInfo: dayInfoWindow("juggler"),
  activeDayInfo: (state, getters) => {
    if (!state.dayInfoPanel) return null;
    const info = getActiveWindowInfo(
      state,
      getters,
      state.dayInfoPanel,
      state.dayInfoPanel + "WindowInfo",
    );
    return info?.active && !getters.activeEvilTwinTask && !getters.activeRedHerringTask
      ? info : null;
  },
  isArtistPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "artist",
      "artistWindowInfo",
      state.artistPanelOpen,
    ),
  isAmnesiacPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "amnesiac",
      "amnesiacWindowInfo",
      state.amnesiacPanelOpen,
    ),
  isDamselPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "damsel",
      "damselGuessWindowInfo",
      state.damselPanelOpen,
    ),
  isSlayerPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "slayer",
      "slayerWindowInfo",
      state.slayerPanelOpen,
    ),
  pendingDeathEvent: (state, getters, rootState) => {
    if (state.phase === "ended") return null;
    if (state.boomStage) {
      const keep = state.boomStage === "keep";
      return {
        name: "炸弹人",
        prompt: resolveUiCopy(
          state.copyOverrides,
          keep ? "instantBoomdandyKeepPrompt" : "instantBoomdandyKillPrompt",
        ),
        count: keep ? 3 : 1,
        selected: state.boomSelection,
      };
    }
    if (state.pixiePending)
      return {
        name: "小精灵",
        prompt: resolveUiCopy(state.copyOverrides, "instantPixiePrompt", {
          roleName: rootState.roles.get(state.pixiePending)?.name || "",
        }),
        count: 0,
        selected: [],
      };
    return null;
  },
  isPsychopathPanelActive: (state, getters) =>
    Boolean(
      getters.psychopathKillWindowInfo.active &&
        state.psychopathPanelOpen &&
        !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
    ),
  isTinkerPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "tinker",
      "tinkerWindowInfo",
      state.tinkerPanelOpen,
    ),
  isMoonchildPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "moonchild",
      "moonchildWindowInfo",
      state.moonchildPanelOpen,
    ),
  isFishermanPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "fisherman",
      "fishermanWindowInfo",
      state.fishermanPanelOpen,
    ),
  isGossipPanelActive: (state, getters) =>
    isInstantPanelOpen(
      state,
      getters,
      "gossip",
      "gossipWindowInfo",
      state.gossipPanelOpen,
    ),
  isGoblinPanelActive: (state, getters) =>
    Boolean(
      getters.goblinWindowInfo.active &&
        state.goblinPanelOpen &&
        !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
    ),
  isMezephelesPanelActive: (state, getters) =>
    Boolean(
      getters.mezephelesWindowInfo.active &&
        state.mezephelesPanelOpen &&
        !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
    ),
  isAtheistEdition: (_state, _getters, rootState) =>
    isAtheistInEdition(rootState.edition, rootState.roles),
  redHerringSourceIndex: (state, getters, rootState) => {
    const {
      roles,
      players: { players },
    } = rootState;
    const step = getters.activeActionStep;
    if (
      step?.roleId === "fortuneteller" &&
      ["fortuneteller", "drunk", "marionette", "bianlianshi"].includes(
        step.sourceRoleId,
      )
    ) {
      const index = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
      if (players[index]) return index;
    }
    const gained = players.findIndex(
      (player) =>
        getPlayerSourceRoleId(player, roles) === "bianlianshi" &&
        player.gainedRole?.id === "fortuneteller",
    );
    if (gained >= 0) return gained;
    const native = players.findIndex(
      (p) => p.role?.id === "fortuneteller" && !hasFalseGoodRole(p, roles),
    );
    return native >= 0
      ? native
      : players.findIndex(
          (p) =>
            p.role?.id === "fortuneteller" ||
            (["drunk", "marionette"].includes(p?.role?.id) &&
              p.gainedRole?.id === "fortuneteller"),
        );
  },
  selectedTargetPlayerIndexes: (state, getters, rootState) => {
    if (state.phase === "setup" && state.tbIntroDraft) {
      return state.tbIntroDraft.playerIndexes || [];
    }
    if (state.selectingRedHerring) {
      const source = getters.redHerringSourceIndex;
      const idx = getRedHerringPlayerIndex(
        rootState.players.players,
        rootState.roles,
        getPlayerKey(rootState.players.players[source], source),
      );
      return idx >= 0 ? [idx] : [];
    }
    if (state.phase === "setup" && state.selectingGrandchild) {
      const idx = findGrandchildIndex(
        rootState.players.players,
        rootState.roles,
      );
      return idx >= 0 ? [idx] : [];
    }
    if (state.phase === "setup" && state.selectingBountyEvil) {
      const idx = findBountyEvilIndex(
        rootState.players.players,
        rootState.roles,
      );
      return idx >= 0 ? [idx] : [];
    }
    if (state.phase === "setup" && state.selectingBountyKnown) {
      const idx = findBountyKnownIndex(
        rootState.players.players,
        rootState.roles,
      );
      return idx >= 0 ? [idx] : [];
    }
    if (
      state.selectingLunaticMinions &&
      (state.phase === "setup" ||
        (state.phase === "firstNight" &&
          getters.activeActionStep?.roleId === "lunatic"))
    ) {
      const { puppet, minions } = getters.lunaticTeam;
      return state.selectingLunaticMinions === "marionette"
        ? (puppet >= 0 ? [puppet] : [])
        : minions;
    }
    const task = getters.activeEvilTwinTask;
    if (task) {
      if (task.stage === "reconfigure") {
        return task.pendingTargetIndex >= 0 ? [task.pendingTargetIndex] : [];
      }
      if (task.stage === "introduce") {
        return [];
      }
      return task.twinPlayerIndex >= 0 ? [task.twinPlayerIndex] : [];
    }
    if (getters.activeRedHerringTask) {
      return [];
    }
    if (getters.pendingDeathEvent) return getters.pendingDeathEvent.selected;
    if (getters.isArbitraryDeathPanelActive) {
      if (getters.arbitraryDeathWindowInfo.windowExpired) return [];
      const players = rootState.players.players;
      return (state.arbitraryDeathSelection || []).filter((idx) => {
        const player = players[idx];
        return Boolean(player && !player.isDead);
      });
    }
    if (getters.isSweetheartPanelActive) {
      const info = getActiveWindowInfo(
        state,
        getters,
        "sweetheart",
        "sweetheartDeathWindowInfo",
      );
      if (info.handled) {
        return info.record && info.record.targetPlayerIndex >= 0
          ? [info.record.targetPlayerIndex]
          : [];
      }
      return info.pendingTargetIndex >= 0 ? [info.pendingTargetIndex] : [];
    }
    if (getters.isKlutzPanelActive) {
      const info = getActiveWindowInfo(
        state,
        getters,
        "klutz",
        "klutzDeathWindowInfo",
      );
      if (info.handled) {
        return info.record && info.record.targetPlayerIndex >= 0
          ? [info.record.targetPlayerIndex]
          : [];
      }
      return info.pendingTargetIndex >= 0 ? [info.pendingTargetIndex] : [];
    }
    if (getters.isMadnessPanelActive) {
      const info = getActiveWindowInfo(
        state,
        getters,
        "madness",
        "madnessWindowInfo",
      );
      const selected = info.candidates.find(
        (item) => item.key === info.selectedKey,
      );
      return selected && selected.playerIndex >= 0
        ? [selected.playerIndex]
        : [];
    }
    if (getters.activeDayInfo) {
      if (getters.activeDayInfo.roleId === "juggler") {
        const list = getters.activeDayInfo.handled
          ? getters.activeDayInfo.record?.guesses || []
          : state.jugglerDraftGuesses || [];
        const indexes = list
          .map((g) => g.index)
          .filter((idx) => Number.isInteger(idx) && idx >= 0);
        if (
          !getters.activeDayInfo.handled &&
          state.jugglerPickRequest &&
          Number.isInteger(state.jugglerPickRequest.playerIndex)
        ) {
          indexes.push(state.jugglerPickRequest.playerIndex);
        }
        return Array.from(new Set(indexes));
      }
      return [];
    }
    if (getters.isAlsaahirPanelActive || getters.isArtistPanelActive) {
      return [];
    }
    if (getters.isAmnesiacPanelActive) {
      return [];
    }
    if (getters.isDamselPanelActive) {
      return state.damselSelection >= 0 ? [state.damselSelection] : [];
    }
    if (getters.isSlayerPanelActive) {
      const { selectedIndex } = getActiveWindowInfo(
        state,
        getters,
        "slayer",
        "slayerWindowInfo",
      );
      return selectedIndex >= 0 ? [selectedIndex] : [];
    }
    if (getters.isPsychopathPanelActive) {
      return state.psychopathSelection >= 0 ? [state.psychopathSelection] : [];
    }
    if (getters.isTinkerPanelActive) {
      return [];
    }
    if (getters.isMoonchildPanelActive) {
      const info = getActiveWindowInfo(
        state,
        getters,
        "moonchild",
        "moonchildWindowInfo",
      );
      if (info.handled) {
        return info.targetIndex >= 0 ? [info.targetIndex] : [];
      }
      return info.pendingTargetIndex >= 0 ? [info.pendingTargetIndex] : [];
    }
    if (
      getters.isFishermanPanelActive ||
      getters.isGossipPanelActive ||
      getters.isGoblinPanelActive
    ) {
      return [];
    }
    if (getters.isMezephelesPanelActive) {
      const info = getters.mezephelesWindowInfo;
      if (info.handled) {
        return info.pendingTargetIndex >= 0
          ? [info.pendingTargetIndex]
          : info.convertedPlayerIndex >= 0
          ? [info.convertedPlayerIndex]
          : [];
      }
      return info.selectedIndex >= 0 ? [info.selectedIndex] : [];
    }
    if (
      getters.currentSelection?.followUpNotify?.kind === "snakecharmer" ||
      getters.currentSelection?.followUpNotify?.kind === "fanggu" ||
      getters.currentSelection?.followUpNotify?.kind === "cerenovus"
    ) {
      return [];
    }
    return getters.currentSelection.playerIndexes;
  },
  canSelectPlayer: (state, getters, rootState) => (playerIndex) => {
    if (state.phase === "setup" && state.tbIntroDraft) {
      if (state.tbIntroDraft.zeroOutsiders) return false;
      const candidate = rootState.players.players[playerIndex];
      return Boolean(
        candidate && playerIndex !== state.tbIntroDraft.playerIndex,
      );
    }
    if (state.phase === "setup" && state.selectingRedHerring) {
      const players = rootState.players.players || [];
      const roles = rootState.roles;
      const realFtIdx = players.findIndex(
        (p) => p.role?.id === "fortuneteller" && !hasFalseGoodRole(p, roles),
      );
      const drunkFtIdx =
        realFtIdx >= 0
          ? -1
          : players.findIndex(
              (p) =>
                (p.role?.id === "fortuneteller" &&
                  hasFalseGoodRole(p, roles)) ||
                (["drunk", "marionette"].includes(p?.role?.id) &&
                  p.gainedRole?.id === "fortuneteller"),
            );
      const isDrunkFt = realFtIdx < 0 && drunkFtIdx >= 0;
      const candidate = players[playerIndex];
      return Boolean(
        (realFtIdx >= 0 || drunkFtIdx >= 0) &&
          candidate &&
          candidate.role?.team !== "traveler" &&
          (isDrunkFt || getPlayerAlignment(candidate, roles) === "good"),
      );
    }
    if (state.phase === "setup" && state.selectingGrandchild) {
      const players = rootState.players.players || [];
      const roles = rootState.roles;
      const realGmIdx = players.findIndex(
        (p) => p.role?.id === "grandmother" && !hasFalseGoodRole(p, roles),
      );
      const drunkGmIdx =
        realGmIdx >= 0
          ? -1
          : players.findIndex(
              (p) =>
                (p.role?.id === "grandmother" && hasFalseGoodRole(p, roles)) ||
                (["drunk", "marionette"].includes(p?.role?.id) &&
                  p.gainedRole?.id === "grandmother"),
            );
      const gmIndex = realGmIdx >= 0 ? realGmIdx : drunkGmIdx;
      const isDrunkGm = realGmIdx < 0 && drunkGmIdx >= 0;
      const candidate = players[playerIndex];
      return Boolean(
        gmIndex >= 0 &&
          candidate &&
          playerIndex !== gmIndex &&
          candidate.role?.team !== "traveler" &&
          (isDrunkGm || getPlayerAlignment(candidate, roles) === "good"),
      );
    }
    if (state.phase === "setup" && state.selectingBountyEvil) {
      return getBountyEvilCandidateIndexes({
        players: rootState.players.players || [],
        roles: rootState.roles,
        fabled: rootState.players.fabled || [],
      }).includes(playerIndex);
    }
    if (state.phase === "setup" && state.selectingBountyKnown) {
      return getBountyKnownCandidateIndexes({
        players: rootState.players.players || [],
        roles: rootState.roles,
      }).includes(playerIndex);
    }
    if (
      state.selectingLunaticMinions &&
      (state.phase === "setup" ||
        (state.phase === "firstNight" &&
          getters.activeActionStep?.roleId === "lunatic"))
    ) {
      const { neighbors, candidates } = getters.lunaticTeam;
      return (state.selectingLunaticMinions === "marionette" ? neighbors : candidates)
        .includes(playerIndex);
    }
    const task = getters.activeEvilTwinTask;
    if (task) {
      if (task.stage !== "reconfigure") return false;
      return task.candidateIndexes.includes(playerIndex);
    }
    const redHerringTask = getters.activeRedHerringTask;
    if (redHerringTask) {
      return redHerringTask.candidateIndexes.includes(playerIndex);
    }
    const player = rootState.players.players[playerIndex];
    if (getters.pendingDeathEvent)
      return Boolean(state.boomStage && player && !player.isDead);
    if (getters.isArbitraryDeathPanelActive) {
      if (getters.arbitraryDeathWindowInfo.windowExpired) {
        return false;
      }
      return Boolean(player && !player.isDead);
    }
    if (getters.isSweetheartPanelActive) {
      if (
        getActiveWindowInfo(
          state,
          getters,
          "sweetheart",
          "sweetheartDeathWindowInfo",
        ).handled
      ) {
        return false;
      }
      return Boolean(player);
    }
    if (getters.isKlutzPanelActive) {
      if (
        getActiveWindowInfo(state, getters, "klutz", "klutzDeathWindowInfo")
          .handled
      ) {
        return false;
      }
      return Boolean(player && !player.isDead);
    }
    if (getters.isMadnessPanelActive) {
      return false;
    }
    if (getters.activeDayInfo) {
      if (
        getters.activeDayInfo.roleId === "juggler" &&
        !getters.activeDayInfo.handled &&
        (state.jugglerDraftGuesses || []).length < 5
      ) {
        return Boolean(player);
      }
      return false;
    }
    if (getters.isAlsaahirPanelActive || getters.isArtistPanelActive) {
      return false;
    }
    if (getters.isAmnesiacPanelActive) {
      return false;
    }
    if (getters.isDamselPanelActive) {
      return Boolean(player && player.role?.team !== "traveler");
    }
    if (getters.isSlayerPanelActive) {
      return Boolean(
        !getActiveWindowInfo(state, getters, "slayer", "slayerWindowInfo")
          .handled &&
          player &&
          !player.isDead,
      );
    }
    if (getters.isPsychopathPanelActive) {
      return Boolean(player && !player.isDead);
    }
    if (getters.isTinkerPanelActive) {
      return false;
    }
    if (getters.isMoonchildPanelActive) {
      if (
        getActiveWindowInfo(state, getters, "moonchild", "moonchildWindowInfo")
          .handled
      )
        return false;
      return Boolean(player && !player.isDead);
    }
    if (
      getters.isFishermanPanelActive ||
      getters.isGossipPanelActive ||
      getters.isGoblinPanelActive
    ) {
      return false;
    }
    if (getters.isMezephelesPanelActive) {
      if (getters.mezephelesWindowInfo.handled) return false;
      return Boolean(player && getPlayerAlignment(player) === "good");
    }
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action || !player) return false;
    if (step.roleId === "pixie")
      return playerIndex !== step.sourcePlayerIndex && player.role?.team === "townsfolk";
    if (action.mezephelesMode) {
      if (state.phase === "firstNight") return false;
      return getPlayerAlignment(player) === "good";
    }
    if (!action.players) return false;
    if (action.confirmBeforeUse && !getters.currentSelection.abilityConfirmed)
      return false;
    if (action.aliveOnly && player.isDead) return false;
    if (action.deadOnly && !player.isDead) return false;
    if (step.type === "bountyhunter-known")
      return step.candidateIndexes.includes(playerIndex);
    if (action.candidates) return action.candidates.includes(playerIndex);
    if (
      action.learnAlignment &&
      step.informationPolicy === "true" &&
      getPlayerAlignment(player, rootState.roles) !== action.learnAlignment
    )
      return false;
    if (action.goodOnly && getPlayerAlignment(player) !== "good") return false;
    if (action.excludeTravelers && player.role.team === "traveler")
      return false;
    if (action.travelersOnly && player.role?.team !== "traveler") return false;
    if (
      action.excludeSelf &&
      (step.actorIndexes || step.playerIndexes || []).includes(playerIndex)
    )
      return false;
    if (action.excludeLastTarget && step.lastTargetKey) {
      const candidateKey = getPlayerKey(player, playerIndex);
      if (candidateKey === step.lastTargetKey) {
        const hasAlternative = rootState.players.players.some(
          (other, otherIdx) => {
            if (otherIdx === playerIndex || !other) return false;
            if (action.aliveOnly && other.isDead) return false;
            if (action.excludeTravelers && other.role?.team === "traveler")
              return false;
            return true;
          },
        );
        if (hasAlternative) return false;
      }
    }
    if (
      action.excludeOtherDemons &&
      player.role.team === "demon" &&
      !(step.actorIndexes || []).includes(playerIndex)
    )
      return false;
    if (action.selectionMode === "sage") {
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (lockedKiller >= 0 && playerIndex === lockedKiller) {
        return false;
      }
      if (
        step.informationPolicy === "false" &&
        isPlayerDemon(player, rootState.roles)
      ) {
        return false;
      }
      return true;
    }
    if (action.selectionMode === "vigormortis") {
      const selection = getters.currentSelection;
      const selected = selection.playerIndexes;
      if (
        !needsVigormortisPoisonSelection(
          state,
          step,
          rootState.players.players,
          rootState.roles,
          selection,
        )
      ) {
        return true;
      }
      if (selected[0] === playerIndex) return true;
      return getVigormortisPoisonCandidates(
        rootState.players.players,
        selected[0],
      ).includes(playerIndex);
    }
    if (
      action.allowZeroOutsiders &&
      getters.currentSelection.librarianZeroOutsiders
    ) {
      return false;
    }
    if (getters.currentSelection.followUpNotify) {
      if (getters.currentSelection.followUpNotify.kind === "widow") {
        return getPlayerAlignment(player) === "good";
      }
      return false;
    }
    return true;
  },
  isCurrentArbitraryDemonKillStep: (state, getters, rootState) =>
    isArbitraryDemonKillStep(state, getters.currentStep, rootState.roles),
  vigormortisPoisonStepActive: (state, getters, rootState) =>
    needsVigormortisPoisonSelection(
      state,
      getters.currentStep,
      rootState.players.players,
      rootState.roles,
      getters.currentSelection,
    ),
  arbitraryDeathWindowInfo: (state, getters, rootState) => {
    if (state.phase !== "otherNight" || !state.arbitraryDeathsTonight) {
      return {
        active: false,
        panelOpen: false,
        remainingDemons: [],
        scenario: "",
        recommendation: "",
        pendingIndexes: [],
        killedPlayers: [],
        noDeathConfirmed: false,
        handled: false,
        pastDemonWindow: false,
        windowExpired: false,
        closingReminder: false,
      };
    }
    const players = rootState.players.players;
    const remainingDemons = getters.remainingNightSteps
      .filter((step) => isKillingDemonStep(step, rootState.roles))
      .map((step) => ({
        stepId: step.id,
        roleId: step.roleId,
        roleName: step.roleName,
        playerIndex: step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1,
      }));
    const pendingIndexes = (state.arbitraryDeathSelection || []).filter(
      (idx) => {
        const player = players[idx];
        return Boolean(player && !player.isDead);
      },
    );
    const killedPlayers = (state.arbitraryDeathPanelKilledKeys || [])
      .map((playerKey) => {
        const playerIndex = findPlayerIndexByKey(players, playerKey);
        const player = playerIndex >= 0 ? players[playerIndex] : null;
        if (!player || !player.isDead) return null;
        return {
          playerIndex,
          playerKey,
          name: player.name,
          roleName: player.role?.name || "",
          team: player.role?.team || "",
        };
      })
      .filter(Boolean);
    const noDeathConfirmed = Boolean(state.arbitraryDeathNoDeathConfirmed);
    const handled = killedPlayers.length > 0 || noDeathConfirmed;
    const maxKillingDemonOrder = getScriptMaxKillingDemonOrder(rootState.roles);
    const nextStep = getters.remainingNightSteps[0] || null;
    const pastDemonWindow =
      remainingDemons.length === 0 &&
      (!nextStep ||
        (maxKillingDemonOrder > 0 && nextStep.order > maxKillingDemonOrder));
    const windowExpired = pastDemonWindow && handled;
    const closingReminder = pastDemonWindow && !handled;
    return {
      active: true,
      panelOpen: Boolean(
        state.arbitraryDeathPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      remainingDemons,
      scenario: state.arbitraryDeathScenario || "",
      recommendation: state.arbitraryDeathRecommendation || "",
      pendingIndexes,
      killedPlayers,
      noDeathConfirmed,
      handled,
      pastDemonWindow,
      windowExpired,
      closingReminder,
    };
  },
  sweetheartDeathWindowInfo: (_state, getters) =>
    getters._sweetheartDeathWindowInfo(false),
  _sweetheartDeathWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      sweetheartIndex: -1,
      sweetheartKey: "",
      sweetheartLabel: "",
      healthStatus: "healthy",
      pendingTargetIndex: -1,
      record: null,
    };
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return empty;
    }
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const currentPhaseKey = getPhaseInstanceKey(state);
    const records = state.sweetheartHandledRecords || {};

    let pendingItem = null;
    let handledItem = null;

    players.forEach((player, index) => {
      if (!player || !player.isDead) return;
      const isPhilo = isPhilosopherSeat(player, roles);
      const isSweetheart = onlyPhilosopher
        ? isPhilo && player.gainedRole?.id === "sweetheart"
        : player.role?.id === "sweetheart" ||
          (!isPhilo && player.gainedRole?.id === "sweetheart");
      if (!isSweetheart || isPlayerTheMarionette(player, roles)) return;
      const playerKey = getPlayerKey(player, index);
      const runtime = state.roleStates?.[playerKey] || {};
      const record = records[playerKey] || null;
      if (!runtime.deathHandled) {
        if (!pendingItem) {
          pendingItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: false,
            record: null,
          };
        }
      } else if (record && record.phaseKey === currentPhaseKey) {
        if (!handledItem) {
          handledItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: true,
            record,
          };
        }
      }
    });

    const activeItem = pendingItem || handledItem;
    if (!activeItem) return empty;

    const pendingTargetIndex =
      !activeItem.handled &&
      Number.isInteger(state.sweetheartSelection) &&
      state.sweetheartSelection >= 0 &&
      Boolean(players[state.sweetheartSelection])
        ? state.sweetheartSelection
        : -1;

    let resolvedRecord = null;
    if (activeItem.record) {
      const resolvedTargetIdx =
        activeItem.record.mode === "drunk"
          ? resolveExecutionPlayerIndex(players, {
              playerKey: activeItem.record.targetPlayerKey,
              playerIndex: activeItem.record.targetPlayerIndex,
            })
          : -1;
      const resolvedTarget =
        resolvedTargetIdx >= 0 ? players[resolvedTargetIdx] : null;
      resolvedRecord = {
        ...activeItem.record,
        targetPlayerIndex: resolvedTargetIdx,
        targetLabel: resolvedTarget
          ? formatPlayerLabel(resolvedTarget, resolvedTargetIdx)
          : "",
      };
    }

    return {
      active: true,
      panelOpen: Boolean(
        state.sweetheartPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      handled: Boolean(activeItem.handled),
      sweetheartIndex: activeItem.playerIndex,
      sweetheartKey: activeItem.playerKey,
      sweetheartLabel: formatPlayerLabel(
        activeItem.player,
        activeItem.playerIndex,
      ),
      healthStatus: getPlayerHealthStatus(activeItem.player, roles),
      pendingTargetIndex,
      record: resolvedRecord,
    };
  },
  klutzDeathWindowInfo: (_state, getters) =>
    getters._klutzDeathWindowInfo(false),
  _klutzDeathWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      klutzIndex: -1,
      klutzKey: "",
      klutzLabel: "",
      healthStatus: "healthy",
      pendingTargetIndex: -1,
      record: null,
    };
    if (state.phase !== "day") {
      return empty;
    }
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const currentPhaseKey = getPhaseInstanceKey(state);
    const records = state.klutzHandledRecords || {};

    let pendingItem = null;
    let handledItem = null;

    players.forEach((player, index) => {
      if (!player || !player.isDead) return;
      const isPhilo = isPhilosopherSeat(player, roles);
      const isKlutz = onlyPhilosopher
        ? isPhilo && player.gainedRole?.id === "klutz"
        : player.role?.id === "klutz" ||
          (!isPhilo && player.gainedRole?.id === "klutz");
      if (!isKlutz) return;
      const playerKey = getPlayerKey(player, index);
      const runtime = state.roleStates?.[playerKey] || {};
      const record = records[playerKey] || null;
      if (!runtime.deathHandled) {
        if (!pendingItem) {
          pendingItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: false,
            record: null,
          };
        }
      } else if (record && record.phaseKey === currentPhaseKey) {
        if (!handledItem) {
          handledItem = {
            player,
            playerIndex: index,
            playerKey,
            handled: true,
            record,
          };
        }
      }
    });

    const activeItem = pendingItem || handledItem;
    if (!activeItem) return empty;

    const pendingTarget =
      !activeItem.handled &&
      Number.isInteger(state.klutzSelection) &&
      state.klutzSelection >= 0
        ? players[state.klutzSelection]
        : null;
    const pendingTargetIndex =
      pendingTarget && !pendingTarget.isDead ? state.klutzSelection : -1;

    let resolvedRecord = null;
    if (activeItem.record) {
      const resolvedTargetIdx =
        activeItem.record.mode === "selected"
          ? resolveExecutionPlayerIndex(players, {
              playerKey: activeItem.record.targetPlayerKey,
              playerIndex: activeItem.record.targetPlayerIndex,
            })
          : -1;
      const resolvedTarget =
        resolvedTargetIdx >= 0 ? players[resolvedTargetIdx] : null;
      resolvedRecord = {
        ...activeItem.record,
        targetPlayerIndex: resolvedTargetIdx,
        targetLabel: resolvedTarget
          ? formatPlayerLabel(resolvedTarget, resolvedTargetIdx)
          : "",
      };
    }

    return {
      active: true,
      panelOpen: Boolean(state.klutzPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled: Boolean(activeItem.handled),
      klutzIndex: activeItem.playerIndex,
      klutzKey: activeItem.playerKey,
      klutzLabel: formatPlayerLabel(activeItem.player, activeItem.playerIndex),
      healthStatus: getPlayerHealthStatus(activeItem.player, roles),
      pendingTargetIndex,
      record: resolvedRecord,
    };
  },
  madnessWindowInfo: (_state, getters) => getters._madnessWindowInfo(false),
  _madnessWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      candidates: [],
      selectedKey: "",
      executedEntries: [],
    };
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return empty;
    }
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const cerenovusRole = roles?.get("cerenovus");
    const cerenovusMadName = cerenovusRole?.reminders?.[0];

    const cerenovusSources = onlyPhilosopher
      ? []
      : players.filter(
          (player) =>
            player &&
            (player.role?.id === "cerenovus" ||
              player.gainedRole?.id === "cerenovus"),
        );
    const activeCerenovusSource =
      cerenovusSources.find(
        (player) => !player.isDead || hasRetainedAbility(player, roles),
      ) ||
      cerenovusSources[0] ||
      null;
    let cerenovusSourceWarning = "";
    if (!activeCerenovusSource) {
      cerenovusSourceWarning = resolveUiCopy(
        state.copyOverrides,
        "instantCerenovusAbsentWarning",
      );
    } else if (
      activeCerenovusSource.isDead &&
      !hasRetainedAbility(activeCerenovusSource, roles)
    ) {
      cerenovusSourceWarning = resolveUiCopy(
        state.copyOverrides,
        "instantCerenovusDeadWarning",
      );
    } else {
      const status = getPlayerHealthStatus(activeCerenovusSource, roles);
      if (status !== "healthy") {
        cerenovusSourceWarning =
          status === "both"
            ? "洗脑师当前同时中毒且醉酒，能力失效"
            : status === "poisoned"
            ? "洗脑师当前中毒，能力失效"
            : "洗脑师当前醉酒，能力失效";
      }
    }

    const candidates = [];

    if (!onlyPhilosopher) {
      players.forEach((player, index) => {
        if (!player) return;
        const madReminder = (player.reminders || []).find(
          (reminder) =>
            reminder &&
            reminder.role === "cerenovus" &&
            (reminderHasEffect(reminder, "mad", roles) ||
              (cerenovusMadName && reminder.name === cerenovusMadName)),
        );
        if (madReminder) {
          const madRoleId = madReminder.storytellerCharacterId || "";
          const madRoleName = madRoleId ? roles?.get(madRoleId)?.name || "" : "";
          candidates.push({
            key: `cerenovus:${index}`,
            source: "cerenovus",
            sourceName: "洗脑师",
            sourceLabel: "洗脑师疯狂",
            playerIndex: index,
            playerKey: getPlayerKey(player, index),
            playerLabel: formatPlayerLabel(player, index),
            isDead: Boolean(player.isDead),
            madRoleId,
            madRoleName,
            detailText: madRoleName
              ? `需对「${madRoleName}」保持疯狂`
              : "需对洗脑师指定角色保持疯狂",
            sourceWarning: cerenovusSourceWarning,
          });
        }
      });
    }

    players.forEach((player, index) => {
      if (!player) return;
      const isPhilo = isPhilosopherSeat(player, roles);
      const isMutant = onlyPhilosopher
        ? isPhilo && player.gainedRole?.id === "mutant"
        : player.role?.id === "mutant" ||
          (!isPhilo && player.gainedRole?.id === "mutant");
      if (!isMutant || isPlayerTheMarionette(player, roles)) return;
      if (player.isDead && !hasRetainedAbility(player, roles)) return;
      const status = getPlayerHealthStatus(player, roles);
      const sourceWarning =
        status === "both"
          ? "畸形秀演员当前同时中毒且醉酒，能力失效"
          : status === "poisoned"
          ? "畸形秀演员当前中毒，能力失效"
          : status === "drunk"
          ? "畸形秀演员当前醉酒，能力失效"
          : "";
      candidates.push({
        key: `mutant:${index}`,
        source: "mutant",
        sourceName: "畸形秀演员",
        sourceLabel: "畸形秀演员疯狂",
        playerIndex: index,
        playerKey: getPlayerKey(player, index),
        playerLabel: formatPlayerLabel(player, index),
        isDead: Boolean(player.isDead),
        madRoleId: "",
        madRoleName: "",
        detailText: resolveUiCopy(state.copyOverrides, "instantMutantDetail"),
        sourceWarning,
      });
    });

    const executedEntries = getters.dayExecutionEntries.filter(
      (entry) => entry.source === "cerenovus" || entry.source === "mutant",
    );
    const active = candidates.length > 0 || executedEntries.length > 0;
    if (!active) return empty;

    const validSelected = candidates.some(
      (item) => item.key === state.madnessSelectionKey,
    )
      ? state.madnessSelectionKey
      : candidates.length === 1
      ? candidates[0].key
      : "";

    return {
      active: true,
      panelOpen: Boolean(state.madnessPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled: executedEntries.length > 0,
      candidates,
      selectedKey: validSelected,
      executedEntries,
    };
  },
  damselGuessWindowInfo: (_state, getters) =>
    getters._damselGuessWindowInfo(false),
  _damselGuessWindowInfo: (state, _getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      damselIndex: -1,
      selectedIndex: -1,
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const damselIndex = players.findIndex((p) =>
      onlyPhilosopher
        ? isPhilosopherSeat(p, roles) && p.gainedRole?.id === "damsel"
        : p.role?.id === "damsel",
    );
    const hasMinion = players.some((p) => p.role?.team === "minion");
    if (damselIndex < 0 || !hasMinion) return empty;
    const damselRole = rootState.roles.get("damsel");
    const usedReminderName = damselRole?.reminders?.[0] || "已被猜测";
    const handled = players.some((p) =>
      (p.reminders || []).some(
        (r) => r.role === "damsel" && r.name === usedReminderName,
      ),
    );
    return {
      active: true,
      panelOpen: Boolean(state.damselPanelOpen),
      handled,
      damselIndex,
      selectedIndex: state.damselSelection,
    };
  },
  slayerWindowInfo: (_state, getters) => getters._slayerWindowInfo(false),
  _slayerWindowInfo: (state, _getters, rootState) => (onlyPhilosopher = false) => {
    const inactive = {
      active: false,
      handled: false,
      slayerIndex: -1,
      selectedIndex: -1,
      evaluation: null,
    };
    if (state.phase !== "day") return inactive;
    const { roles } = rootState;
    const players = rootState.players.players;
    const matchesSeat = (player) =>
      onlyPhilosopher
        ? isPhilosopherSeat(player, roles) && player.gainedRole?.id === "slayer"
        : isSlayerSeat(player);
    const available = onlyPhilosopher
      ? (() => {
          const idx = players.findIndex(
            (player, playerIndex) =>
              matchesSeat(player) &&
              !player.isDead &&
              !isAbilitySpentForSeat({
                player,
                playerIndex,
                roleId: "slayer",
                roles,
                roleStates: state.roleStates,
              }),
          );
          return idx >= 0 ? { index: idx, player: players[idx] } : null;
        })()
      : findAvailableSlayerSeat(players, roles, state.roleStates);
    const slayerIndex =
      available?.index ??
      players.findIndex(
        (player, playerIndex) =>
          matchesSeat(player) &&
          isAbilitySpentForSeat({
            player,
            playerIndex,
            roleId: "slayer",
            roles,
            roleStates: state.roleStates,
          }),
      );
    if (slayerIndex < 0) return inactive;
    const target = players[state.slayerSelection];
    const selected = available && target && !target.isDead;
    return {
      active: true,
      handled: !available,
      slayerIndex,
      selectedIndex: selected ? state.slayerSelection : -1,
      evaluation: selected
        ? evaluateSlayerShot({
            slayer: available.player,
            target,
            roles,
            registerRecluseAsDemon: state.slayerRegisterRecluse,
          })
        : null,
    };
  },
  psychopathKillWindowInfo: (state, _getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      psychopathIndex: -1,
      selectedIndex: -1,
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const active = canUsePsychopathDayKill({
      players,
      dayNominations: state.dayNominations,
    });
    if (!active) return empty;
    return {
      active: true,
      panelOpen: Boolean(state.psychopathPanelOpen),
      psychopathIndex: findAlivePsychopathIndex(players),
      selectedIndex: state.psychopathSelection,
    };
  },
  tinkerWindowInfo: (_state, getters) => getters._tinkerWindowInfo(false),
  _tinkerWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      tinkerIndex: -1,
      tinkerKey: "",
      tinkerLabel: "",
      healthStatus: "healthy",
      protection: { dies: true, reason: "", consumesFool: false },
    };
    if (!["firstNight", "otherNight", "day"].includes(state.phase)) {
      return empty;
    }
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const tinkerIndex = players.findIndex((p) =>
      onlyPhilosopher
        ? isPhilosopherSeat(p, roles) && p.gainedRole?.id === "tinker"
        : p && p.role?.id === "tinker",
    );
    if (tinkerIndex < 0) return empty;
    const tinker = players[tinkerIndex];
    const hasTinkerDeadReminder = (tinker.reminders || []).some((r) =>
      reminderHasEffect(r, "tinkerDead"),
    );
    if (tinker.isDead && !hasTinkerDeadReminder) {
      return empty;
    }
    const handled = Boolean(tinker.isDead && hasTinkerDeadReminder);
    const protection = handled
      ? { dies: true, reason: "", consumesFool: false }
      : evaluateNightKillProtection({
          target: tinker,
          targetIndex: tinkerIndex,
          roles,
          roleStates: state.roleStates,
          isDemonKill: false,
        });
    return {
      active: true,
      panelOpen: Boolean(state.tinkerPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled,
      tinkerIndex,
      tinkerKey: getPlayerKey(tinker, tinkerIndex),
      tinkerLabel: formatPlayerLabel(tinker, tinkerIndex),
      healthStatus: getPlayerHealthStatus(tinker, roles),
      protection,
    };
  },
  moonchildWindowInfo: (_state, getters) => getters._moonchildWindowInfo(false),
  _moonchildWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      moonchildIndex: -1,
      moonchildKey: "",
      moonchildLabel: "",
      healthStatus: "healthy",
      pendingTargetIndex: -1,
      targetIndex: -1,
      targetLabel: "",
      targetIsGood: false,
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const isMoonchildSeat = (player) =>
      Boolean(
        player &&
          player.isDead &&
          (onlyPhilosopher
            ? isPhilosopherSeat(player, roles) &&
              player.gainedRole?.id === "moonchild"
            : player.role?.id === "moonchild" ||
              (player.role?.id === "bianlianshi" &&
                player.gainedRole?.id === "moonchild")),
      );
    let moonchildIndex = players.findIndex((p, idx) => {
      if (!isMoonchildSeat(p)) return false;
      const rt = state.roleStates?.[getPlayerKey(p, idx)] || {};
      return !rt.moonchildChosen && !rt.deathHandled;
    });
    if (moonchildIndex < 0) {
      moonchildIndex = players.findIndex((p, idx) => {
        if (!isMoonchildSeat(p)) return false;
        const rt = state.roleStates?.[getPlayerKey(p, idx)] || {};
        return Boolean(rt.moonchildChosen && !rt.deathHandled);
      });
    }
    if (moonchildIndex < 0) return empty;
    const moonchild = players[moonchildIndex];
    const moonchildKey = getPlayerKey(moonchild, moonchildIndex);
    const runtime = state.roleStates?.[moonchildKey] || {};
    const handled = Boolean(runtime.moonchildChosen);
    const pendingTarget =
      !handled &&
      Number.isInteger(state.moonchildSelection) &&
      state.moonchildSelection >= 0
        ? players[state.moonchildSelection]
        : null;
    const pendingTargetIndex =
      pendingTarget && !pendingTarget.isDead ? state.moonchildSelection : -1;
    let targetIndex = -1;
    if (handled && runtime.moonchildTargetKey) {
      targetIndex = findPlayerIndexByKey(players, runtime.moonchildTargetKey);
      if (targetIndex < 0 && Number.isInteger(runtime.moonchildTargetIndex)) {
        targetIndex = runtime.moonchildTargetIndex;
      }
    }
    const targetPlayer = targetIndex >= 0 ? players[targetIndex] : null;
    return {
      active: true,
      panelOpen: Boolean(
        state.moonchildPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      handled,
      moonchildIndex,
      moonchildKey,
      moonchildLabel: formatPlayerLabel(moonchild, moonchildIndex),
      healthStatus: getPlayerHealthStatus(moonchild, roles),
      pendingTargetIndex,
      targetIndex,
      targetLabel: targetPlayer
        ? formatPlayerLabel(targetPlayer, targetIndex)
        : "",
      targetIsGood: targetPlayer
        ? getPlayerAlignment(targetPlayer) === "good"
        : false,
    };
  },
  fishermanWindowInfo: (_state, getters) => getters._fishermanWindowInfo(false),
  _fishermanWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      fishermanIndex: -1,
      fishermanKey: "",
      fishermanLabel: "",
      healthStatus: "healthy",
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const fishermanIndex = onlyPhilosopher
      ? players.findIndex(
          (p) =>
            isPhilosopherSeat(p, roles) && p.gainedRole?.id === "fisherman",
        )
      : (() => {
          const pixieIndex = players.findIndex(
            (p) => pixieHasAbility(p, "fisherman") && !p.isDead,
          );
          return pixieIndex >= 0
            ? pixieIndex
            : players.findIndex((p) => p.role?.id === "fisherman");
        })();
    if (fishermanIndex < 0) return empty;
    const fisherman = players[fishermanIndex];
    const fishermanKey = getPlayerKey(fisherman, fishermanIndex);
    const handled = isAbilitySpentForSeat({
      player: fisherman,
      playerIndex: fishermanIndex,
      roleId: "fisherman",
      roles,
      roleStates: state.roleStates,
    });
    if (fisherman.isDead && !handled) return empty;
    return {
      active: true,
      panelOpen: Boolean(
        state.fishermanPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      handled,
      fishermanIndex,
      fishermanKey,
      fishermanLabel: formatPlayerLabel(fisherman, fishermanIndex),
      healthStatus: getPlayerHealthStatus(fisherman, roles),
    };
  },
  gossipWindowInfo: (_state, getters) => getters._gossipWindowInfo(false),
  _gossipWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      gossipIndex: -1,
      gossipKey: "",
      gossipLabel: "",
      healthStatus: "healthy",
      statementTrue: false,
      note: "",
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const gossipIndex = players.findIndex((p) =>
      onlyPhilosopher
        ? isPhilosopherSeat(p, roles) &&
          p.gainedRole?.id === "gossip" &&
          !p.isDead
        : p && p.role?.id === "gossip" && !p.isDead,
    );
    if (gossipIndex < 0) return empty;
    const gossip = players[gossipIndex];
    return {
      active: true,
      panelOpen: Boolean(state.gossipPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled: Boolean(state.gossipStatementTrue),
      gossipIndex,
      gossipKey: getPlayerKey(gossip, gossipIndex),
      gossipLabel: formatPlayerLabel(gossip, gossipIndex),
      healthStatus: getPlayerHealthStatus(gossip, roles),
      statementTrue: Boolean(state.gossipStatementTrue),
      note: state.gossipNote || "",
    };
  },
  goblinWindowInfo: (state, getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      claimed: false,
      goblinIndex: -1,
      goblinKey: "",
      goblinLabel: "",
      healthStatus: "healthy",
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const goblinIndex = players.findIndex(
      (p) => p && p.role?.id === "goblin" && !p.isDead,
    );
    if (goblinIndex < 0) return empty;
    const goblin = players[goblinIndex];
    const claimed = hasGoblinClaimed(goblin, roles);
    return {
      active: true,
      panelOpen: Boolean(state.goblinPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled: Boolean(claimed),
      claimed: Boolean(claimed),
      goblinIndex,
      goblinKey: getPlayerKey(goblin, goblinIndex),
      goblinLabel: formatPlayerLabel(goblin, goblinIndex),
      healthStatus: getPlayerHealthStatus(goblin, roles),
    };
  },
  mezephelesWindowInfo: (state, getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      used: false,
      mezephelesIndex: -1,
      mezephelesKey: "",
      mezephelesLabel: "",
      secretWord: "",
      healthStatus: "healthy",
      selectedIndex: -1,
      pendingTargetIndex: -1,
      pendingTargetLabel: "",
      convertedPlayerIndex: -1,
      convertedPlayerLabel: "",
    };
    if (!["day", "otherNight"].includes(state.phase)) return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const mezephelesIndex = players.findIndex(
      (p) => p && p.role?.id === "mezepheles",
    );
    if (mezephelesIndex < 0) return empty;
    const mezepheles = players[mezephelesIndex];
    const mezephelesKey = getPlayerKey(mezepheles, mezephelesIndex);
    const runtime = state.roleStates?.[mezephelesKey] || {};
    const used = Boolean(runtime.used);
    let pendingTargetIndex = -1;
    if (!used && runtime.mezephelesSpokenTargetKey) {
      pendingTargetIndex = findPlayerIndexByKey(
        players,
        runtime.mezephelesSpokenTargetKey,
      );
      if (
        pendingTargetIndex < 0 &&
        Number.isInteger(runtime.mezephelesSpokenTargetIndex)
      ) {
        pendingTargetIndex = runtime.mezephelesSpokenTargetIndex;
      }
    }
    const handled = Boolean(used || pendingTargetIndex >= 0);
    if (mezepheles.isDead && !handled) return empty;
    const selectedPlayer =
      !handled &&
      Number.isInteger(state.mezephelesSelection) &&
      state.mezephelesSelection >= 0
        ? players[state.mezephelesSelection]
        : null;
    const selectedIndex =
      selectedPlayer && getPlayerAlignment(selectedPlayer) === "good"
        ? state.mezephelesSelection
        : -1;
    const pendingPlayer =
      pendingTargetIndex >= 0 ? players[pendingTargetIndex] : null;
    const convertedPlayerIndex =
      used && Number.isInteger(runtime.convertedPlayerIndex)
        ? runtime.convertedPlayerIndex
        : -1;
    const convertedPlayer =
      convertedPlayerIndex >= 0 ? players[convertedPlayerIndex] : null;
    return {
      active: true,
      panelOpen: Boolean(
        state.mezephelesPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      handled,
      used,
      mezephelesIndex,
      mezephelesKey,
      mezephelesLabel: formatPlayerLabel(mezepheles, mezephelesIndex),
      secretWord: runtime.secretWord || "",
      healthStatus: getPlayerHealthStatus(mezepheles, roles),
      selectedIndex,
      pendingTargetIndex,
      pendingTargetLabel: pendingPlayer
        ? formatPlayerLabel(pendingPlayer, pendingTargetIndex)
        : "",
      convertedPlayerIndex,
      convertedPlayerLabel: convertedPlayer
        ? formatPlayerLabel(convertedPlayer, convertedPlayerIndex)
        : "",
    };
  },
  bianlianshiWindowInfo: (state, _getters, rootState) => {
    const { roles, edition } = rootState;
    const actors = [];
    const roleName = (id) => roles.get(id)?.name || "";
    rootState.players.players.forEach((player, playerIndex) => {
      if (
        player.isDead ||
        getPlayerSourceRoleId(player, roles) !== "bianlianshi"
      )
        return;
      const playerKey = getPlayerKey(player, playerIndex);
      const runtime = state.roleStates[playerKey] || {};
      const currentGainedRoleId = player.gainedRole?.id || "";
      const pendingRoleId = runtime.bianlianshiPendingRoleId || "";
      const usedRoleIds = runtime.bianlianshiUsedRoleIds || [];
      actors.push({
        playerIndex,
        playerKey,
        playerName: player.name,
        abilityActive: isPlayerAbilityActive(player, roles),
        healthStatus: getPlayerHealthStatus(player, roles),
        currentGainedRoleId,
        currentGainedRoleName: roleName(currentGainedRoleId),
        pendingRoleId,
        pendingRoleName: roleName(pendingRoleId),
        usedRoleIds: [...usedRoleIds],
        usedRoleNames: usedRoleIds.map(roleName),
        availableRoles: (edition?.roles || [])
          .map((id) => roles.get(id))
          .filter((role) => isBianlianshiChoice(role, edition))
          .map(({ id, name, team }) => ({
            id,
            name,
            team,
            used: usedRoleIds.includes(id),
          })),
      });
    });
    const pendingCount = actors.filter((actor) => actor.pendingRoleId).length;
    return {
      available: state.phase === "day" && actors.length > 0,
      actors,
      pendingCount,
      handled: pendingCount > 0,
    };
  },
  zealotVoteReminder: (state, getters, rootState) => {
    if (state.phase !== "day") return "";
    const players = rootState.players.players;
    const index = zealot.requiredVoter(players, rootState.roles);
    return index < 0
      ? ""
      : `狂热者 · ${formatPlayerLabel(players[index], index)} 本次必须投票`;
  },
  alsaahirWindowInfo: (_state, getters) => getters._alsaahirWindowInfo(false),
  _alsaahirWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    if (state.phase !== "day") return { active: false };
    const players = rootState.players.players;
    const roles = rootState.roles;
    const index = players.findIndex((player, i) => {
      if (!player || player.isDead) return false;
      const isPhilo = isPhilosopherSeat(player, roles);
      const matches = onlyPhilosopher
        ? isPhilo && player.gainedRole?.id === "alsaahir"
        : player.role?.id === "alsaahir" ||
          (!isPhilo && player.gainedRole?.id === "alsaahir");
      return (
        matches &&
        state.roleStates[getPlayerKey(player, i)]?.alsaahirDay !== state.day
      );
    });
    if (index < 0) return { active: false };
    const actor = players[index];
    return {
      active: true,
      index,
      enabled: isPlayerAbilityActive(actor, rootState.roles),
      label: formatPlayerLabel(actor, index),
    };
  },
  artistWindowInfo: (_state, getters) => getters._artistWindowInfo(false),
  _artistWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      artistIndex: -1,
      artistKey: "",
      artistLabel: "",
      healthStatus: "healthy",
      note: "",
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    let pendingItem = null;
    let handledTodayItem = null;

    players.forEach((player, index) => {
      if (!player || player.isDead) return;
      const isPhilo = isPhilosopherSeat(player, roles);
      if (onlyPhilosopher) {
        if (!isPhilo || player.gainedRole?.id !== "artist") return;
      } else if (
        player.role?.id !== "artist" &&
        !(
          (getPlayerSourceRoleId(player, roles) === "bianlianshi" ||
            player.role?.id === "marionette") &&
          player.gainedRole?.id === "artist"
        )
      )
        return;
      const playerKey = getPlayerKey(player, index);
      const isGained = isGainedAbilitySeat(player, "artist");
      const spent = isAbilitySpentForSeat({
        player,
        playerIndex: index,
        roleId: "artist",
        roles,
        roleStates: state.roleStates,
      });
      if (!spent) {
        if (!pendingItem) {
          pendingItem = { player, index, playerKey, handled: false };
        }
      } else {
        const runtime = state.roleStates?.[playerKey];
        const usedToday = isGained
          ? Boolean(
              runtime?.gainedAbilityUsed &&
                runtime?.gainedAbilityUsedNight === state.night,
            )
          : Boolean(
              runtime?.used &&
                runtime?.roleId === "artist" &&
                runtime?.usedNight === state.night,
            );
        if (!handledTodayItem && usedToday) {
          handledTodayItem = { player, index, playerKey, handled: true };
        }
      }
    });

    const activeItem = pendingItem || handledTodayItem;
    if (!activeItem) return empty;
    return {
      active: true,
      panelOpen: Boolean(state.artistPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask),
      handled: activeItem.handled,
      isMarionette: isPlayerTheMarionette(activeItem.player, roles),
      artistIndex: activeItem.index,
      artistKey: activeItem.playerKey,
      artistLabel: formatPlayerLabel(activeItem.player, activeItem.index),
      healthStatus: getPlayerHealthStatus(activeItem.player, roles),
      note: state.artistNote || "",
    };
  },
  philosopherInstantWindowInfo: (state, getters, rootState) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      philosopherIndex: -1,
      gainedRoleId: "",
      eventKey: "",
      roleName: "",
      tone: "is-artist",
      attention: false,
      windowInfo: null,
    };
    const entry = findPhilosopherInstantEntry(
      rootState.players.players || [],
      rootState.roles,
    );
    if (!entry) return empty;
    const windowByKey = {
      artist: () => getters._artistWindowInfo(true),
      savant: () => dayInfoWindow("savant", true)(state, getters, rootState),
      fisherman: () => getters._fishermanWindowInfo(true),
      juggler: () => dayInfoWindow("juggler", true)(state, getters, rootState),
      amnesiac: () => getters._amnesiacWindowInfo(true),
      alsaahir: () => getters._alsaahirWindowInfo(true),
      slayer: () => getters._slayerWindowInfo(true),
      gossip: () => getters._gossipWindowInfo(true),
      sweetheart: () => getters._sweetheartDeathWindowInfo(true),
      klutz: () => getters._klutzDeathWindowInfo(true),
      madness: () => getters._madnessWindowInfo(true),
      damsel: () => getters._damselGuessWindowInfo(true),
      tinker: () => getters._tinkerWindowInfo(true),
      moonchild: () => getters._moonchildWindowInfo(true),
    };
    const windowInfo = windowByKey[entry.eventKey]?.() || null;
    if (!windowInfo?.active) return empty;
    const blocked = Boolean(
      getters.activeEvilTwinTask || getters.activeRedHerringTask,
    );
    const panelOpenMap = {
      savant: state.dayInfoPanel === "savant",
      juggler: state.dayInfoPanel === "juggler",
      artist: state.artistPanelOpen,
      fisherman: state.fishermanPanelOpen,
      amnesiac: state.amnesiacPanelOpen,
      alsaahir: state.alsaahirPanelOpen,
      slayer: state.slayerPanelOpen,
      gossip: state.gossipPanelOpen,
      sweetheart: state.sweetheartPanelOpen,
      klutz: state.klutzPanelOpen,
      madness: state.madnessPanelOpen,
      damsel: state.damselPanelOpen,
      tinker: state.tinkerPanelOpen,
      moonchild: state.moonchildPanelOpen,
    };
    return {
      active: true,
      panelOpen: Boolean(
        state.philosopherInstantMode &&
          panelOpenMap[entry.eventKey] &&
          !blocked,
      ),
      handled: Boolean(windowInfo.handled),
      philosopherIndex: entry.playerIndex,
      gainedRoleId: entry.gainedRoleId,
      eventKey: entry.eventKey,
      roleName:
        rootState.roles?.get?.(entry.gainedRoleId)?.name ||
        entry.player?.gainedRole?.name ||
        "",
      tone: entry.tone,
      attention: Boolean(entry.attention),
      windowInfo,
    };
  },
  amnesiacWindowInfo: (_state, getters) => getters._amnesiacWindowInfo(false),
  _amnesiacWindowInfo: (state, getters, rootState) => (onlyPhilosopher = false) => {
    const empty = {
      active: false,
      panelOpen: false,
      handled: false,
      amnesiacIndex: -1,
      amnesiacKey: "",
      amnesiacLabel: "",
      healthStatus: "healthy",
      todayGuessLabel: "",
    };
    if (state.phase !== "day") return empty;
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    let pendingItem = null;
    let handledTodayItem = null;

    players.forEach((player, index) => {
      if (!player || player.isDead) return;
      const isPhilo = isPhilosopherSeat(player, roles);
      if (onlyPhilosopher) {
        if (!isPhilo || player.gainedRole?.id !== "amnesiac") return;
      } else if (
        player.role?.id !== "amnesiac" &&
        !(
          getPlayerSourceRoleId(player, roles) === "bianlianshi" &&
          player.gainedRole?.id === "amnesiac"
        )
      ) {
        return;
      }
      const playerKey = getPlayerKey(player, index);
      const record = state.amnesiacGuessRecords?.[playerKey];
      const handledToday = Boolean(record && record.day === state.day);
      if (!handledToday) {
        if (!pendingItem) {
          pendingItem = {
            player,
            index,
            playerKey,
            handled: false,
            todayGuessLabel: "",
          };
        }
      } else if (!handledTodayItem) {
        handledTodayItem = {
          player,
          index,
          playerKey,
          handled: true,
          todayGuessLabel: record.ratingLabel || "",
        };
      }
    });

    const activeItem = pendingItem || handledTodayItem;
    if (!activeItem) return empty;
    return {
      active: true,
      panelOpen: Boolean(
        state.amnesiacPanelOpen && !getters.activeEvilTwinTask && !getters.activeRedHerringTask,
      ),
      handled: activeItem.handled,
      amnesiacIndex: activeItem.index,
      amnesiacKey: activeItem.playerKey,
      amnesiacLabel: formatPlayerLabel(activeItem.player, activeItem.index),
      healthStatus: getPlayerHealthStatus(activeItem.player, roles),
      todayGuessLabel: activeItem.todayGuessLabel,
    };
  },
  isActionComplete: (state, getters, rootState) => {
    const step = getters.activeActionStep;
    const action = step && step.action;
    if (!action) return true;
    const selection = getters.currentSelection;
    if (selection.followUpNotify) {
      if (selection.followUpNotify.kind === "widow") {
        const pickedIndex =
          selection.playerIndexes.length === 1
            ? selection.playerIndexes[0]
            : -1;
        const pickedPlayer =
          pickedIndex >= 0 ? rootState.players.players[pickedIndex] : null;
        return (
          Boolean(pickedPlayer && getPlayerAlignment(pickedPlayer) === "good") ||
          getWidowKnowsPlayerIndex(rootState.players.players, rootState.roles) >=
            0
        );
      }
      return true;
    }
    const seats = rootState.players.players;
    if (
      awakeningTarget(step, selection.playerIndexes, seats, rootState.roles) >=
        0 &&
      !awakeningRoles(seats, rootState.roles).some(
        (r) => r.id === selection.characterSlots.awaken,
      )
    )
      return false;
    if (step.roleId === "alchemist")
      return absentMinions(seats, rootState.roles).some((r) => r.id === selection.characterId);
    if (step.roleId === "pixie")
      return selection.playerIndexes.length === 1 &&
        selection.playerIndexes[0] !== step.sourcePlayerIndex &&
        seats[selection.playerIndexes[0]]?.role?.team === "townsfolk";
    if (step.roleId === "langzhong" && !selection.secretWord.trim())
      return false;
    if (step.roleId === "shugenja") {
      const options = directions(
        seats,
        step.sourcePlayerIndex,
        step.informationPolicy,
        rootState.roles,
      );
      return (
        options.length === 1 ||
        SHUGENJA_DIRECTIONS.includes(selection.secretWord)
      );
    }
    if (step.roleId === "general") {
      return GENERAL_SIGNALS.includes(selection.secretWord);
    }
    if (action.allowZeroOutsiders && selection.librarianZeroOutsiders) {
      return true;
    }
    if (
      (action.selectionMode === "po" || action.poMode) &&
      !action.poCharged &&
      selection.bmrOption === "charge"
    ) {
      return true;
    }
    if (action.selectionMode === "alhadikhia") {
      return resolveAlHadikhiaOutcome({
        players: rootState.players.players,
        selectedPlayerIndexes: selection.playerIndexes,
        choices: selection.alhadikhiaChoices,
        roles: rootState.roles,
      }).valid;
    }
    if (action.engineerMode) {
      if (!selection.engineerTargetTeam) return true;
      if (selection.engineerTargetTeam === "demon") {
        return (
          rootState.roles.get(selection.characterId)?.team === "demon" &&
          rootState.players.players.some((p) => p.role?.team === "demon")
        );
      }
      if (selection.engineerTargetTeam === "minion") {
        const minionCount = (rootState.players.players || []).filter(
          (p) => p.role?.team === "minion",
        ).length;
        const chosen = (selection.engineerCharacterIds || []).filter(Boolean);
        return (
          minionCount > 0 &&
          chosen.length === minionCount &&
          new Set(chosen).size === minionCount &&
          chosen.every((id) => rootState.roles.get(id)?.team === "minion")
        );
      }
      return true;
    }
    if (action.mezephelesMode) {
      return true;
    }
    if (action.characterOnHitRoleId) {
      if (!selection.abilityConfirmed || selection.playerIndexes.length !== 1)
        return false;
      const hitTarget = rootState.players.players[selection.playerIndexes[0]];
      if (
        hitTarget?.role?.id === action.characterOnHitRoleId &&
        step.abilityActive
      ) {
        return (
          rootState.roles.get(selection.characterId)?.team ===
            action.characterTeam &&
          !rootState.players.players.some(
            (p) => p.role?.id === selection.characterId,
          )
        );
      }
      return true;
    }
    if (action.multiSelect) {
      const minPlayers = action.minPlayers ?? 0;
      const maxPlayers = action.maxPlayers ?? Infinity;
      return (
        (!action.confirmBeforeUse || selection.abilityConfirmed) &&
        selection.playerIndexes.length >= minPlayers &&
        selection.playerIndexes.length <= maxPlayers
      );
    }
    const requiredPlayers =
      action.selectionMode === "vigormortis"
        ? needsVigormortisPoisonSelection(
            state,
            step,
            rootState.players.players,
            rootState.roles,
            selection,
          )
          ? 2
          : 1
        : action.players || 0;
    const hasRequiredCharacters = (() => {
      if (!action.characters) return true;
      if (
        Array.isArray(action.characterSlots) &&
        action.characterSlots.length
      ) {
        const slots = selection.characterSlots || {};
        if (step.roleId === "yinyangshi")
          return validYinyangshi(step, slots, seats, rootState.roles);
        return action.characterSlots.every((slot) => Boolean(slots[slot.key]));
      }
      return Boolean(selection.characterId);
    })();
    const sageValid = (() => {
      if (action.selectionMode !== "sage") return true;
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (
        lockedKiller >= 0 &&
        !selection.playerIndexes.includes(lockedKiller)
      ) {
        return false;
      }
      if (
        step.informationPolicy === "false" &&
        selection.playerIndexes.some(
          (idx) => rootState.players.players[idx]?.role?.team === "demon",
        )
      ) {
        return false;
      }
      return true;
    })();
    const impValid = (() => {
      if (action.selectionMode !== "imp") return true;
      if (!selection.playerIndexes.length) return false;
      if (!step.abilityActive) return true;
      const targetIndex = selection.playerIndexes[0];
      const target = rootState.players.players[targetIndex];
      if (isImpSelfTarget(step, targetIndex)) {
        const candidates = getImpStarpassCandidates(
          rootState.players.players,
          step.sourcePlayerIndex ?? step.actorIndexes?.[0],
          rootState.roles,
        );
        if (!candidates.length) return true;
        return candidates.includes(selection.impSecondaryIndex);
      }
      if (isImpTargetActiveMayor(target, rootState.roles)) {
        const mode = selection.impDecision || "bounce";
        if (mode === "bounce") {
          const bounceCandidates = getImpMayorBounceCandidates(
            rootState.players.players,
            targetIndex,
          );
          if (!bounceCandidates.length) return true;
          return bounceCandidates.includes(selection.impSecondaryIndex);
        }
      }
      return true;
    })();
    return (
      (!action.confirmBeforeUse || selection.abilityConfirmed) &&
      selection.playerIndexes.length === requiredPlayers &&
      hasRequiredCharacters &&
      sageValid &&
      impValid
    );
  },
  highlightedPlayerIndexes: (state, getters) => {
    if (getters.pendingDeathEvent) return [];
    const task = getters.activeEvilTwinTask;
    if (task) {
      if (task.stage === "introduce") {
        const indexes = [];
        if (task.sourcePlayerIndex >= 0) indexes.push(task.sourcePlayerIndex);
        if (
          task.twinPlayerIndex >= 0 &&
          !indexes.includes(task.twinPlayerIndex)
        ) {
          indexes.push(task.twinPlayerIndex);
        }
        return indexes;
      }
      return task.sourcePlayerIndex >= 0 ? [task.sourcePlayerIndex] : [];
    }
    const redHerringTask = getters.activeRedHerringTask;
    if (redHerringTask) {
      return redHerringTask.sourcePlayerIndex >= 0
        ? [redHerringTask.sourcePlayerIndex]
        : [];
    }
    if (getters.isArbitraryDeathPanelActive) {
      return [];
    }
    if (getters.isSweetheartPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "sweetheart",
        "sweetheartDeathWindowInfo",
      ).sweetheartIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isKlutzPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "klutz",
        "klutzDeathWindowInfo",
      ).klutzIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isMadnessPanelActive) {
      return [];
    }
    if (getters.isAlsaahirPanelActive) {
      return [
        getActiveWindowInfo(state, getters, "alsaahir", "alsaahirWindowInfo")
          .index,
      ];
    }
    if (getters.activeDayInfo) return [getters.activeDayInfo.index];
    if (getters.isArtistPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "artist",
        "artistWindowInfo",
      ).artistIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isAmnesiacPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "amnesiac",
        "amnesiacWindowInfo",
      ).amnesiacIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isDamselPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "damsel",
        "damselGuessWindowInfo",
      ).damselIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isSlayerPanelActive) {
      return [
        getActiveWindowInfo(state, getters, "slayer", "slayerWindowInfo")
          .slayerIndex,
      ];
    }
    if (getters.isPsychopathPanelActive) {
      const idx = getters.psychopathKillWindowInfo.psychopathIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isTinkerPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "tinker",
        "tinkerWindowInfo",
      ).tinkerIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isMoonchildPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "moonchild",
        "moonchildWindowInfo",
      ).moonchildIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isFishermanPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "fisherman",
        "fishermanWindowInfo",
      ).fishermanIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isGossipPanelActive) {
      const idx = getActiveWindowInfo(
        state,
        getters,
        "gossip",
        "gossipWindowInfo",
      ).gossipIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isGoblinPanelActive) {
      const idx = getters.goblinWindowInfo.goblinIndex;
      return idx >= 0 ? [idx] : [];
    }
    if (getters.isMezephelesPanelActive) {
      const idx = getters.mezephelesWindowInfo.mezephelesIndex;
      return idx >= 0 ? [idx] : [];
    }
    const followUp = getters.currentSelection?.followUpNotify;
    if (followUp?.kind === "widow") {
      return [];
    }
    if (
      followUp?.kind === "snakecharmer" &&
      followUp.stage === "newDemon" &&
      Number.isInteger(followUp.actorIndex) &&
      followUp.actorIndex >= 0
    ) {
      return [followUp.actorIndex];
    }
    if (followUp && Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0) {
      return [followUp.targetIndex];
    }
    return getters.activeActionStep && !getters.activeActionStep.skipDead
      ? getters.activeActionStep.playerIndexes
      : [];
  },
  referenceHighlight: (state, getters, rootState) => {
    const evilTwinTask = getters.activeEvilTwinTask;
    if (evilTwinTask) {
      if (evilTwinTask.stage === "introduce") {
        const indexes = [];
        if (evilTwinTask.sourcePlayerIndex >= 0) {
          indexes.push(evilTwinTask.sourcePlayerIndex);
        }
        if (
          evilTwinTask.twinPlayerIndex >= 0 &&
          !indexes.includes(evilTwinTask.twinPlayerIndex)
        ) {
          indexes.push(evilTwinTask.twinPlayerIndex);
        }
        if (indexes.length) {
          return {
            team: "eviltwin-spotlight",
            spotlightOnly: true,
            playerIndexes: indexes,
          };
        }
      }
      return { team: "", playerIndexes: [] };
    }
    if (
      state.selectingLunaticMinions ||
      state.pendingEvilTwinTask ||
      state.pendingRedHerringTask ||
      getters.isArbitraryDeathPanelActive ||
      getters.isSweetheartPanelActive ||
      getters.isKlutzPanelActive ||
      getters.isMadnessPanelActive ||
      getters.isAlsaahirPanelActive ||
      getters.activeDayInfo ||
      getters.isArtistPanelActive ||
      getters.isAmnesiacPanelActive ||
      getters.isDamselPanelActive ||
      getters.isSlayerPanelActive ||
      getters.pendingDeathEvent ||
      getters.isPsychopathPanelActive ||
      getters.isTinkerPanelActive ||
      getters.isMoonchildPanelActive ||
      getters.isFishermanPanelActive ||
      getters.isGossipPanelActive ||
      getters.isGoblinPanelActive ||
      getters.isMezephelesPanelActive
    ) {
      return { team: "", playerIndexes: [] };
    }
    const step = getters.activeActionStep;
    if (!step || step.skipDead) {
      return { team: "", playerIndexes: [] };
    }
    const followUp = getters.currentSelection?.followUpNotify;
    if (followUp) {
      if (
        followUp.kind === "cerenovus" &&
        Number.isInteger(followUp.actorIndex) &&
        followUp.actorIndex >= 0
      ) {
        return {
          team: "minion",
          playerIndexes: [followUp.actorIndex],
        };
      }
      if (
        (followUp.kind === "exorcist" || followUp.kind === "nightwatchman") &&
        Number.isInteger(followUp.actorIndex) &&
        followUp.actorIndex >= 0
      ) {
        return {
          team: "townsfolk",
          playerIndexes: [followUp.actorIndex],
        };
      }
      return { team: "", playerIndexes: [] };
    }
    if (step.roleId === "minion-info") {
      if (state.lilMonstaInPlay)
        return { team: "minion", playerIndexes: step.playerIndexes };
      return {
        team: "demon",
        playerIndexes: rootState.players.players
          .map((player, index) => (player.role?.team === "demon" ? index : -1))
          .filter((index) => index >= 0),
      };
    }
    if (step.roleId === "marionette") {
      return { team: "minion", playerIndexes: [step.marionetteIndex] };
    }
    if (step.isPoppyGrowerMasked) return { team: "", playerIndexes: [] };
    if (step.roleId === "demon-info") {
      return {
        team: "minion",
        spotlightOnly: true,
        playerIndexes: rootState.players.players
          .map((player, index) =>
            player.role?.team === "minion" && player.role.id !== "marionette"
              ? index
              : -1,
          )
          .filter((index) => index >= 0),
      };
    }
    if (state.phase === "firstNight" && step.roleId === "lunatic") {
      const players = rootState.players.players || [];
      if (
        hasEvilRecognition({
          players,
          edition: rootState.edition,
        })
      ) {
        const { minions, puppet } = getters.lunaticTeam;
        const fakeMinionIndexes = puppet >= 0 ? [...minions, puppet] : minions;
        if (fakeMinionIndexes.length) {
          return {
            team: "minion",
            playerIndexes: fakeMinionIndexes,
          };
        }
      }
    }
    if (step.roleId === "empath") {
      const players = rootState.players.players;
      const actorIndexes = step.actorIndexes?.length
        ? step.actorIndexes
        : step.playerIndexes || [];
      const neighborSet = new Set();
      actorIndexes.forEach((actorIdx) => {
        findAliveNeighbors(players, actorIdx).forEach((idx) => {
          if (!actorIndexes.includes(idx)) {
            neighborSet.add(idx);
          }
        });
      });
      const playerIndexes = Array.from(neighborSet);
      const evilPlayerIndexes = playerIndexes.filter(
        (idx) => getPlayerAlignment(players[idx], rootState.roles) === "evil",
      );
      return {
        team: "empath-neighbors",
        playerIndexes,
        evilPlayerIndexes,
      };
    }
    if (getters.vigormortisPoisonStepActive) {
      const selectedMinionIndex = getters.currentSelection.playerIndexes[0];
      return {
        team: "vigormortis-poison",
        playerIndexes: getVigormortisPoisonCandidates(
          rootState.players.players,
          selectedMinionIndex,
        ),
        lockedDim: true,
      };
    }
    return { team: "", playerIndexes: [] };
  },
  progress: (state, getters) => {
    const hasUnlistedReviewStep = Boolean(
      state.reviewStep?.id &&
        !state.stepHistoryIds.includes(state.reviewStep.id) &&
        !getters.remainingNightSteps.some(
          (step) =>
            step.id === state.reviewStep.id ||
            (step.roleId === state.reviewStep.roleId &&
              step.order === state.reviewStep.order),
        ),
    );
    const total =
      state.stepHistoryIds.length +
      getters.remainingNightSteps.length +
      (hasUnlistedReviewStep ? 1 : 0);
    return {
      current: total ? Math.min(state.stepHistoryIds.length + 1, total) : 0,
      total,
    };
  },
  nightOverviewSteps: (state, getters, rootState) =>
    buildNightOverviewSteps({
      state,
      nightSteps: getters.nightSteps,
      remainingNightSteps: getters.remainingNightSteps,
      currentStep: getters.currentStep,
      players: rootState.players.players,
      roles: rootState.roles,
    }),
  isMastermindActive: (state) => Boolean(state.mastermindState?.active),
  isMastermindDay: (state) =>
    Boolean(
      state.mastermindState?.active &&
        state.phase === "day" &&
        state.day > (state.mastermindState.triggerDay || 0),
    ),
  potentialEnd: (state, getters, rootState) => {
    const players = rootState.players.players;
    if (!players.length || state.phase === "setup" || state.phase === "ended")
      return "";
    if (getters.isMastermindDay) {
      return "主谋日生效！今日若有玩家被处决，其阵营直接落败；无人处决则入夜时善良获胜。";
    }
    if (getters.isMastermindActive) {
      return "主谋能力生效中：恶魔已死于处决，明日白天为最终主谋日。";
    }
    const alive = players.filter((player) =>
      isPlayerActuallyAlive(player, rootState.roles),
    );
    const demons = players.filter((player) =>
      isPlayerDemon(player, rootState.roles),
    );
    const allDemonsDead =
      !state.pendingLilMonstaKey &&
      demons.length > 0 &&
      demons.every((player) => !isPlayerActuallyAlive(player, rootState.roles));
    const hasEvilTwin = players.some(
      (player) => player.role?.id === "eviltwin",
    );
    if (allDemonsDead) {
      return hasEvilTwin
        ? resolveUiCopy(state.copyOverrides, "potentialEndDemonDeadTwin")
        : resolveUiCopy(state.copyOverrides, "potentialEndDemonDead");
    }
    if (alive.length <= 2) {
      return resolveUiCopy(state.copyOverrides, "potentialEndTwoAlive");
    }
    if (getters.leviathanStatus.active) {
      if (
        getters.leviathanStatus.goodExecutions >= LEVIATHAN_GOOD_EXECUTION_LIMIT
      ) {
        return "利维坦在场且已处决 1 名善良玩家，再处决善良玩家将导致邪恶直接获胜！";
      }
      if (state.phase === "day" && state.day >= LEVIATHAN_MAX_DAYS) {
        return "利维坦第 5 天！今日未处决利维坦将在入夜时判定邪恶获胜。";
      }
    }
    return "";
  },
  wokeTonightPlayerIndexes: (state, getters) => {
    const wokeStepSet = new Set([
      ...(state.completedStepIds || []),
      ...(state.wokeSkippedStepIds || []),
    ]);
    const woke = new Set();
    (getters.nightSteps || []).forEach((step) => {
      if (!wokeStepSet.has(step.id)) return;
      if (step.playerWoke === false) return;
      if (
        step.roleId === "teensyville-info" ||
        step.roleId === "minion-info" ||
        step.roleId === "demon-info" ||
        step.roleId === "leviathan"
      ) {
        return;
      }
      (step.actorIndexes || []).forEach((idx) => {
        if (Number.isInteger(idx) && idx >= 0) woke.add(idx);
      });
    });
    return Array.from(woke);
  },
  leviathanStatus: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const roles = rootState.roles;
    const inPlay = players.some((p) => p.role?.id === "leviathan");
    const active = Boolean(findActiveLeviathan(players, roles));
    const currentDay =
      getLeviathanDayFromPlayers(players, roles) || state.day || 0;
    const goodExecutions = countLeviathanGoodExecutions(players, roles);
    return {
      inPlay,
      active,
      currentDay,
      goodExecutions,
      maxDays: LEVIATHAN_MAX_DAYS,
      goodLimit: LEVIATHAN_GOOD_EXECUTION_LIMIT,
    };
  },
  isActiveVortox: (state, getters, rootState) =>
    rootState.players.players.some(
      (player) =>
        player.role?.id === "vortox" &&
        isPlayerAbilityActive(player, rootState.roles),
    ),
  dayExecutionEntries: (state, getters, rootState) => {
    const players = rootState.players.players;
    return (state.dayExecutions || [])
      .map((entry) => {
        const resolvedIndex = resolveExecutionPlayerIndex(players, entry);
        return {
          ...entry,
          resolvedIndex,
          player: resolvedIndex >= 0 ? players[resolvedIndex] : null,
        };
      })
      .filter((entry) => entry.resolvedIndex >= 0 && entry.player);
  },
  canExecuteAgain: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    return players.some((player) => {
      if (player.isDead) return false;
      return (
        player.role?.id === "butcher" || player.gainedRole?.id === "butcher"
      );
    });
  },
  isExecutingDay: (state) =>
    Boolean(state.phase === "day" && state.manualStep?.kind === "execution"),
  isExilingDay: (state) =>
    Boolean(state.phase === "day" && state.manualStep?.kind === "exile"),
  hasAliveTraveler: (state, getters, rootState) =>
    (rootState.players.players || []).some(
      (player) => player?.role?.team === "traveler" && !player.isDead,
    ),
  activeVote: (state, getters, rootState) =>
    state.phase === "day" &&
    !state.manualStep &&
    !rootState.session?.nomination &&
    state.activeVoteEntryId
      ? getters.dayNominationEntries.find(
          (entry) => entry.id === state.activeVoteEntryId,
        )
      : null,
  activeVoteOrderByKey: (state, getters, rootState) => {
    const vote = getters.activeVote;
    if (!vote || vote.voteCountOnly) return {};
    return computeVoteOrderMap(
      rootState.players.players || [],
      vote.voterKeys || [],
      vote.resolvedNomineeIndex,
    );
  },
  isNominatingDay: (state, getters, rootState) =>
    Boolean(
      state.phase === "day" &&
        !getters.pendingDeathEvent &&
        state.nominationMode &&
        !state.manualStep &&
        !rootState.session?.nomination,
    ),
  dayNominationEntries: (state, getters, rootState) => {
    const players = rootState.players.players || [];
    const markedPlayer = rootState.session?.markedPlayer;
    return (state.dayNominations || [])
      .map((entry) => {
        const resolvedNominatorIndex = resolveExecutionPlayerIndex(players, {
          playerKey: entry.nominatorKey,
          playerIndex: entry.nominatorIndex,
        });
        const resolvedNomineeIndex = resolveExecutionPlayerIndex(players, {
          playerKey: entry.nomineeKey,
          playerIndex: entry.nomineeIndex,
        });
        return {
          ...entry,
          threshold:
            entry.voteStatus === "voting"
              ? voteThreshold(players, entry.isExile)
              : entry.threshold,
          voterIndexes: (entry.voterKeys || [])
            .map((key) => findPlayerIndexByKey(players, key))
            .filter((i) => i >= 0),
          resolvedNominatorIndex,
          resolvedNomineeIndex,
          nominator:
            resolvedNominatorIndex >= 0
              ? players[resolvedNominatorIndex]
              : null,
          nominee:
            resolvedNomineeIndex >= 0 ? players[resolvedNomineeIndex] : null,
          isMarked:
            resolvedNomineeIndex >= 0 && markedPlayer === resolvedNomineeIndex,
        };
      })
      .filter(
        (entry) =>
          entry.resolvedNominatorIndex >= 0 &&
          entry.resolvedNomineeIndex >= 0 &&
          entry.nominator &&
          entry.nominee,
      );
  },
  dayNominatorIndexes: (state, getters) => [
    ...new Set(
      getters.dayNominationEntries.map((entry) => entry.resolvedNominatorIndex),
    ),
  ],
  dayNomineeIndexes: (state, getters) => [
    ...new Set(
      getters.dayNominationEntries.map((entry) => entry.resolvedNomineeIndex),
    ),
  ],
  markedExecutionCandidate: (state, getters, rootState) => {
    const idx = rootState.session?.markedPlayer;
    if (!Number.isInteger(idx) || idx < 0) return null;
    const player = rootState.players.players[idx];
    if (!player || player.role?.team === "traveler") return null;
    return { index: idx, player };
  },
  canUndo: (state) =>
    Boolean(
      (Array.isArray(state.undoStack) && state.undoStack.length > 0) ||
        (state.phase === "ended" && state.endUndo?.players),
    ),
  nextUndoEntry: (state) => {
    const stack = Array.isArray(state.undoStack) ? state.undoStack : [];
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      if (!stack[i]?.automatic) return stack[i];
    }
    return stack[stack.length - 1] || null;
  },
  nextUndoLabel: (state, getters) => getters.nextUndoEntry?.label || "",
};
