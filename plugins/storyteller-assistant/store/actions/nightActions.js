import {
  syncXaan,
  convertTyphon,
  moveBaby,
  resolveSpecialStep,
} from "../helpers/xwn";
import pixie from "../../engine/roles/pixie";
import { awakeningTarget, awakeningRoles } from "../../engine/roles/wudaozhe";
import { getRoleBehavior } from "../../engine/roles";
import { isBianlianshiChoice } from "../../engine/roles/bianlianshi";
import {
  getEvilTwinPlayerIndex,
  getPlayerSourceRoleId,
} from "../../engine/grimoire";
import {
  evaluateVictory,
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerHealthSnapshot,
  hydratePlayerSnapshot,
  isPlayerFakeDead,
  isRoleAbilityActive,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  getLleechHostIndex,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isSourceBoundReminder,
  snapshotPlayers,
} from "../../engine/rules";
import { getNoDashiiPoisonTargets } from "../../engine/roles/nodashii";
import { getWidowGoodCandidates } from "../../engine/roles/widow";
import { getPhilosopherDrunkTargets } from "../../engine/roles/philosopher";
import {
  getImpStarpassCandidates,
  isImpSelfTarget,
  isImpTargetActiveMayor,
} from "../../engine/roles/imp";
import { findScarletWomanTakeoverTarget } from "../../engine/roles/scarletwoman";
import { checkMayorPeacefulDayWin } from "../../engine/roles/tbDay";
import { evaluateLeviathanDayEnd } from "../../engine/roles/leviathan";
import {
  daoshiProtects,
  evaluateNightKillProtection,
  findActiveGoonTrigger,
  getTeaLadyProtectedTargets,
} from "../../engine/roles/bmrProtection";
import {
  defaultSailorDrunkMode,
  resolveGrandmotherDemonKillCascades,
} from "../../engine/roles/bmrTownsfolk";
import {
  SUSPENDED_EFFECTS_KEY,
  keepDemonKillReminder,
  clearRoleReminder,
  clearRemindersByKeyPrefix,
  getPlayerKey,
  resolveExecutionPlayerIndex,
  applyLeviathanNightDayReminder,
  clearStorytellerReminder,
  clearInactiveContinuousReminders,
  normalizeReminderMetadata,
  expireRoleReminders,
  tickCourtierDrunkReminders,
  markDayDeathReminders,
  applyFoolUsedReminder,
  applyZombuulFakeDeath,
  clearZombuulFakeDeath,
  syncCannibalPoisonedState,
  applyResurrection,
} from "../helpers/reminders";
import { getEvilTwinCandidateIndexes, syncEvilTwinTask } from "../helpers/evilTwin";
import { syncRedHerringTask } from "../helpers/redHerring";
import {
  getSageLockedKillerIndex,
  isArbitraryDemonKillStep,
  needsVigormortisPoisonSelection,
} from "../helpers/nightSteps";
import {
  cloneState,
  SHROUD_DROP_SETTLE_MS,
  DEMON_KILL_SETTLE_MS,
  DEMON_KILL_ANIMATION_DURATION_MS,
  PRE_ROLE_STATUS_BEAT_MS,
} from "../helpers/state";
import {
  snapshotStepState,
  captureUndoSnapshot,
  createUndoEntry,
} from "../helpers/undo";

function expireBianlianshiRoles(state, rootState, commit) {
  const pending = [];
  rootState.players.players.forEach((player, playerIndex) => {
    if (getPlayerSourceRoleId(player, rootState.roles) !== "bianlianshi")
      return;
    const playerKey = getPlayerKey(player, playerIndex);
    const runtime = state.roleStates[playerKey] || {};
    const roleId = runtime.bianlianshiPendingRoleId;
    const used = runtime.bianlianshiUsedRoleIds || [];
    if (roleId) pending.push({ playerIndex, playerKey, roleId, used });
    const previous = player.gainedRole?.id || runtime.bianlianshiGainedRoleId;
    if (!previous && !roleId) return;
    if (previous) {
      commit(
        "players/setGainedRole",
        { playerIndex, role: {} },
        { root: true },
      );
      clearStorytellerReminder(commit, {
        key: `ability-used-${playerIndex}-${previous}`,
      });
      if (previous === "grandmother") {
        clearStorytellerReminder(commit, {
          key: `grandmother-grandchild-${playerKey}`,
        });
      }
      if (previous === "fortuneteller") {
        clearStorytellerReminder(commit, {
          key: `fortuneteller-red-herring-${playerKey}`,
        });
      }
    }
    commit("patchRoleState", {
      playerKey,
      patch: {
        bianlianshiGainedNight: 0,
        bianlianshiGainedRoleId: "",
        bianlianshiMoonchildNight:
          previous === "moonchild" &&
          player.isDead &&
          runtime.moonchildChosen &&
          runtime.moonchildTargetKey &&
          !runtime.deathHandled
            ? state.night + 1
            : 0,
        used: false,
        usedNight: 0,
        gainedAbilityUsed: false,
        gainedAbilityUsedNight: 0,
        deathHandled: previous === "moonchild" && Boolean(runtime.deathHandled),
      },
    });
  });
  return pending;
}

function grantBianlianshiRoles(state, rootState, commit, pending) {
  pending.forEach(({ playerIndex, playerKey, roleId, used }) => {
    const player = rootState.players.players[playerIndex];
    const role = rootState.roles.get(roleId);
    const label = `变脸师（${formatPlayerLabel(player, playerIndex)}）`;
    const patch = { bianlianshiPendingRoleId: "" };
    let reason = "";
    if (player.isDead) reason = "已死亡";
    else if (!isPlayerAbilityActive(player, rootState.roles))
      reason = "醉酒或中毒";
    else if (
      used.includes(roleId) ||
      !isBianlianshiChoice(role, rootState.edition)
    )
      reason = "角色不可用";
    if (!reason) {
      commit("players/setGainedRole", { playerIndex, role }, { root: true });
      patch.bianlianshiUsedRoleIds = [...used, roleId];
      patch.bianlianshiGainedNight = state.night;
      patch.bianlianshiGainedRoleId = roleId;
    }
    commit("patchRoleState", { playerKey, patch });
    commit("addEvent", {
      type: "night",
      text: reason
        ? `${label}${reason}，变脸未生效`
        : `${label}获得${role.name}能力`,
    });
  });
}

const HUNDUN_POISON = "hundun-poison";

export default {
  syncXaan,
  convertTyphon,
  syncHundunPoison({ state, rootState, commit }) {
    const { roles } = rootState;
    const players = rootState.players.players;
    const eligible = (player) =>
      getPlayerRealTeam(player, roles) !== "traveler" &&
      getPlayerAlignment(player, roles) === "good";
    commit(
      "players/filterAllReminders",
      (reminder, player) =>
        reminder.storytellerKey !== HUNDUN_POISON || eligible(player),
      { root: true },
    );
    players.forEach((player, playerIndex) => {
      if (!eligible(player)) return;
      commit(
        "players/addReminderIfMissing",
        {
          playerIndex,
          reminder: {
            role: "hundun",
            imageAlt: "hundun",
            name: roles.get("hundun").reminders[1],
            storytellerKey: HUNDUN_POISON,
            storytellerNight: state.night,
            ...getRoleBehavior("hundun").reminders[1],
          },
        },
        { root: true },
      );
    });
  },
  beginNight({ state, rootState, commit, dispatch }, deadPlayerIndexes = []) {
    const beforeUndo = captureUndoSnapshot(state, rootState, {
      isNight: false,
    });
    const previousPlayers = snapshotPlayers(rootState.players.players);
    const previousRoleStates = cloneState(state.roleStates);
    const previousSpecialWinCandidates = [...state.specialWinCandidates];
    const previousDayExecutions = cloneState(state.dayExecutions || []);
    const previousMarkedPlayer = rootState.session.markedPlayer;
    const payload = Array.isArray(deadPlayerIndexes)
      ? { deadPlayerIndexes }
      : deadPlayerIndexes;
    const players = rootState.players.players;
    const hasExecutionToday = (state.dayExecutions || []).some((entry) => {
      const idx = resolveExecutionPlayerIndex(players, entry);
      return idx >= 0 && players[idx]?.role?.team !== "traveler";
    });
    const activeVortox = players.find(
      (player) =>
        player.role?.id === "vortox" &&
        isPlayerAbilityActive(player, rootState.roles),
    );
    commit("setApplyingTransaction", true);
    if (!hasExecutionToday && activeVortox) {
      commit("addSpecialWinCandidate", {
        roleId: "vortox",
        team: getPlayerAlignment(activeVortox),
        condition: "noExecution",
        reason: "涡流在场，今天没有玩家被处决",
      });
    }
    const mayorWin = checkMayorPeacefulDayWin({
      players,
      hasExecutionToday,
      roles: rootState.roles,
    });
    if (mayorWin) {
      commit("addSpecialWinCandidate", mayorWin);
    }
    const leviathanDayEnd = evaluateLeviathanDayEnd({
      players,
      currentDay: state.day,
      roles: rootState.roles,
    });
    if (leviathanDayEnd.evilWins) {
      commit("addSpecialWinCandidate", {
        roleId: "leviathan",
        team: "evil",
        condition: "dayFiveEnded",
        reason: leviathanDayEnd.reason,
      });
    }
    if (
      state.mastermindState?.active &&
      state.day > (state.mastermindState.triggerDay || 0)
    ) {
      commit("setMastermindState", null);
      commit("addEvent", {
        type: "day",
        text: "主谋日结束且无人被处决，主谋能力结束",
      });
    }

    dispatch("reconcileGameState", {
      mutationType: "storyteller/checkDuskVictory",
      previousPlayers,
      previousRoleStates,
      previousSpecialWinCandidates,
      previousDayExecutions,
      previousMarkedPlayer,
    });
    if (state.phase === "ended") {
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "phase",
          label: "入夜触发终局",
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return true;
    }

    if (!hasExecutionToday) {
      commit("addEvent", {
        type: "day",
        text: "今日平安日，无人被处决",
      });
    }
    if (state.roleStates[HUNDUN_POISON])
      commit("clearPlayerRoleState", HUNDUN_POISON);
    const pending = expireBianlianshiRoles(state, rootState, commit);
    commit("beginNight", payload.deadPlayerIndexes || []);
    commit("session/setMarkedPlayer", -1, { root: true });
    commit("expireSuspendedContinuousEffects", {
      timing: "night",
      night: state.night,
      roles: rootState.roles,
    });
    expireRoleReminders(commit, {
      timing: "night",
      night: state.night,
      roles: rootState.roles,
    });
    tickCourtierDrunkReminders(commit, {
      roles: rootState.roles,
      night: state.night,
    });
    grantBianlianshiRoles(state, rootState, commit, pending);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/beginNight",
      previousPlayers,
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "phase",
        label: `进入第 ${state.night} 个夜晚`,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
    return state.phase === "ended";
  },
  syncNoDashiiPoison({ rootState, commit }) {
    const players = rootState.players.players;
    const demonIndex = players.findIndex(
      (player) =>
        player.role?.id === "nodashii" &&
        isPlayerAbilityActive(player, rootState.roles),
    );
    const role = rootState.roles.get("nodashii");
    const reminderName = role?.reminders?.[1];
    if (!reminderName) return;
    const desiredIndexes =
      demonIndex < 0
        ? []
        : getNoDashiiPoisonTargets(players, demonIndex, rootState.roles).filter(
            (playerIndex) =>
              awakeningTarget(
                { abilityActive: true, sourcePlayerIndex: demonIndex },
                [playerIndex],
                players,
                rootState.roles,
              ) < 0,
          );
    const desiredSet = new Set(desiredIndexes);
    const currentIndexes = players
      .map((player, index) =>
        (player.reminders || []).some(
          (r) => r?.role === "nodashii" && r?.name === reminderName,
        )
          ? index
          : -1,
      )
      .filter((index) => index >= 0);
    if (
      currentIndexes.length === desiredIndexes.length &&
      currentIndexes.every((idx) => desiredSet.has(idx))
    ) {
      return;
    }
    clearRoleReminder(commit, { role: "nodashii", name: reminderName });
    desiredIndexes.forEach((playerIndex) => {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "nodashii",
            imageAlt: "nodashii",
            name: reminderName,
            lifecycle: "continuous",
            effect: "poisoned",
            sourceBound: true,
            storytellerKey: `nodashii-poisoned-${playerIndex}`,
          },
        },
        { root: true },
      );
    });
  },
  syncPhilosopherDrunk({ rootState, commit }) {
    const players = rootState.players.players;
    const role = rootState.roles.get("philosopher");
    const reminderName = role?.reminders?.[0];
    if (!reminderName) return;
    const desiredTargets = getPhilosopherDrunkTargets(players, rootState.roles);
    const desiredKeys = desiredTargets
      .map(
        ({ playerIndex, storytellerKey }) => `${playerIndex}:${storytellerKey}`,
      )
      .sort();
    const currentKeys = [];
    players.forEach((player, playerIndex) => {
      (player.reminders || []).forEach((reminder) => {
        if (reminder.role === "philosopher" && reminder.name === reminderName) {
          currentKeys.push(`${playerIndex}:${reminder.storytellerKey || ""}`);
        }
      });
    });
    currentKeys.sort();
    if (
      desiredKeys.length !== currentKeys.length ||
      !desiredKeys.every((key, index) => key === currentKeys[index])
    ) {
      clearRoleReminder(commit, { role: "philosopher", name: reminderName });
      desiredTargets.forEach(({ playerIndex, storytellerKey }) => {
        commit(
          "players/setManagedReminder",
          {
            playerIndex,
            reminder: {
              role: "philosopher",
              imageAlt: "philosopher",
              name: reminderName,
              lifecycle: "continuous",
              effect: "drunk",
              sourceBound: true,
              storytellerKey,
            },
          },
          { root: true },
        );
      });
    }
    syncCannibalPoisonedState(commit, {
      players: rootState.players.players,
      roles: rootState.roles,
    });
  },
  syncTeaLadyProtection({ rootState, commit }) {
    const players = rootState.players.players;
    const role = rootState.roles.get("tealady");
    const reminderName = role?.reminders?.[0];
    if (!reminderName) return;
    const desiredTargets = getTeaLadyProtectedTargets(players, rootState.roles);
    const desiredKeys = desiredTargets
      .map(
        ({ playerIndex, storytellerKey }) => `${playerIndex}:${storytellerKey}`,
      )
      .sort();
    const currentKeys = [];
    players.forEach((player, playerIndex) => {
      (player.reminders || []).forEach((reminder) => {
        if (reminder.role === "tealady" && reminder.name === reminderName) {
          currentKeys.push(`${playerIndex}:${reminder.storytellerKey || ""}`);
        }
      });
    });
    currentKeys.sort();
    if (
      desiredKeys.length === currentKeys.length &&
      desiredKeys.every((key, index) => key === currentKeys[index])
    ) {
      return;
    }
    clearRoleReminder(commit, { role: "tealady", name: reminderName });
    desiredTargets.forEach(({ playerIndex, storytellerKey }) => {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: "tealady",
            imageAlt: "tealady",
            name: reminderName,
            lifecycle: "continuous",
            effect: "tealadyProtected",
            sourceBound: true,
            storytellerKey,
          },
        },
        { root: true },
      );
    });
  },
  initializeGameEffects({ dispatch }) {
    dispatch("syncNoDashiiPoison");
    dispatch("syncXaan");
    dispatch("syncPhilosopherDrunk");
    dispatch("syncTeaLadyProtection");
  },
  completeNightStep({ state, rootState, getters, commit, dispatch }, step) {
    if (!step) return;
    if (
      step.type === "typhon-setup" &&
      !getters.nightSteps.find((s) => s.id === step.id)?.typhonReady
    )
      return;
    if (
      [
        "bountyhunter-evil",
        "bountyhunter-known",
        "lilmonsta-hold",
        "lilmonsta-kill",
      ].includes(step.type) &&
      (step.id !== getters.activeActionStep?.id ||
        (step.action?.soloOffer
          ? !getters.currentSelection.abilityConfirmed
          : !getters.currentSelection.playerIndexes.length))
    )
      return;
    if (
      step.id === getters.activeActionStep?.id &&
      !getters.isActionComplete &&
      (getters.currentSelection?.followUpNotify?.kind === "widow" ||
        ["alchemist", "pixie", "highpriestess", "langzhong", "shugenja", "general", "dianxiaoer", "yinyangshi", "nightwatchman", "lleech", "taowu", "daoshi", "fearmonger"].includes(step.roleId) ||
        awakeningTarget(
          step,
          getters.currentSelection.playerIndexes,
          rootState.players.players,
          rootState.roles,
        ) >= 0)
    )
      return;
    commit("setSelectingLunaticMinions", false);
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const beforeStepState = snapshotStepState(state);
    const previousRoleStates = cloneState(state.roleStates);

    commit("setApplyingTransaction", true);
    const selection = {
      ...getters.currentSelection,
      playerIndexes: [...getters.currentSelection.playerIndexes],
      characterSlots: { ...(getters.currentSelection.characterSlots || {}) },
    };
    const isArbitraryDemon = isArbitraryDemonKillStep(
      state,
      step,
      rootState.roles,
    );
    const blockedByArbitrary =
      isArbitraryDemon && selection.demonKillDecision !== "allow";
    const snakeCharmerFollowUp =
      step.roleId === "snakecharmer" &&
      selection.followUpNotify?.kind === "snakecharmer"
        ? selection.followUpNotify
        : null;
    const alreadyResolvedSnakeCharmer = Boolean(snakeCharmerFollowUp);
    const alreadyResolvedExorcist = Boolean(
      step.roleId === "exorcist" &&
        selection.followUpNotify?.kind === "exorcist",
    );
    const alreadyResolvedCerenovus = Boolean(
      step.roleId === "cerenovus" &&
        selection.followUpNotify?.kind === "cerenovus",
    );
    const alreadyResolvedNightwatchman = Boolean(
      step.roleId === "nightwatchman" &&
        selection.followUpNotify?.kind === "nightwatchman",
    );
    const alreadyResolvedWidow = Boolean(
      step.roleId === "widow" && selection.followUpNotify?.kind === "widow",
    );
    const alreadyResolvedFanggu = Boolean(
      step.roleId === "fanggu" && selection.followUpNotify?.kind === "fanggu",
    );
    if (snakeCharmerFollowUp?.stage === "newDemon") {
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          ...snakeCharmerFollowUp,
          stage: "oldDemon",
        },
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}唤醒原恶魔`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    const alreadyResolvedAction =
      alreadyResolvedSnakeCharmer ||
      alreadyResolvedExorcist ||
      alreadyResolvedCerenovus ||
      alreadyResolvedNightwatchman ||
      alreadyResolvedWidow ||
      alreadyResolvedFanggu;
    if (step.action && !alreadyResolvedAction) {
      const selectedPlayers = selection.playerIndexes
        .map((playerIndex) =>
          formatPlayerLabel(rootState.players.players, playerIndex),
        )
        .filter(Boolean)
        .join("、");
      const character =
        Array.isArray(step.action.characterSlots) &&
        step.action.characterSlots.length
          ? step.action.characterSlots
              .map((slot) => {
                const roleId = selection.characterSlots?.[slot.key];
                return roleId ? rootState.roles.get(roleId)?.name : "";
              })
              .filter(Boolean)
              .join(" / ")
          : selection.characterId
          ? rootState.roles.get(selection.characterId)?.name
          : "";
      const description = [selectedPlayers, character]
        .filter(Boolean)
        .join("；角色：");
      const suffix = isArbitraryDemon
        ? blockedByArbitrary
          ? "（生死无常夜：阻止死亡，目标存活）"
          : "（生死无常夜：放行击杀）"
        : "";
      commit("addEvent", {
        type: "night",
        text: `${step.roleName}确认选择：${description}${suffix}`,
        details: { stepId: step.id },
      });
    }
    let snakeCharmerSwapInfo = null;
    if (
      step.roleId === "snakecharmer" &&
      step.abilityActive &&
      !alreadyResolvedSnakeCharmer &&
      selection.playerIndexes.length === 1
    ) {
      const actorIndex =
        step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      const targetIndex = selection.playerIndexes[0];
      const actor = rootState.players.players[actorIndex];
      const target = rootState.players.players[targetIndex];
      if (actor && target && target.role?.team === "demon") {
        const isPhilosopher = step.sourceRoleId === "philosopher";
        const newCharmerRoleId = isPhilosopher
          ? "philosopher"
          : actor.role?.id || step.sourceRoleId || "snakecharmer";
        snakeCharmerSwapInfo = {
          kind: "snakecharmer",
          stage: "newDemon",
          actorIndex,
          targetIndex,
          newDemonRoleId: target.role.id,
          newDemonAlignment: getPlayerAlignment(target),
          newCharmerRoleId,
          newCharmerAlignment: getPlayerAlignment(actor),
        };
      }
    }
    const exorcistHitDemonTargetIndex =
      step.roleId === "exorcist" &&
      step.abilityActive &&
      !alreadyResolvedExorcist &&
      selection.playerIndexes.length === 1 &&
      rootState.players.players[selection.playerIndexes[0]]?.role?.team ===
        "demon"
        ? selection.playerIndexes[0]
        : -1;
    const exorcistHitDemonRoleId =
      exorcistHitDemonTargetIndex >= 0
        ? rootState.players.players[exorcistHitDemonTargetIndex]?.role?.id || ""
        : "";
    const nightwatchmanNotifyTargetIndex =
      step.roleId === "nightwatchman" &&
      step.abilityActive &&
      !alreadyResolvedNightwatchman &&
      selection.playerIndexes.length === 1 &&
      rootState.players.players[selection.playerIndexes[0]]
        ? selection.playerIndexes[0]
        : -1;
    const cerenovusNotifyTargetIndex =
      step.roleId === "cerenovus" &&
      step.abilityActive &&
      !alreadyResolvedCerenovus &&
      selection.playerIndexes.length === 1 &&
      selection.characterId &&
      rootState.players.players[selection.playerIndexes[0]]
        ? selection.playerIndexes[0]
        : -1;
    const widowActorIndex =
      step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
    const widowTargetIndex =
      selection.playerIndexes.length === 1 ? selection.playerIndexes[0] : -1;
    const widowSelfPoisoned = Boolean(
      step.roleId === "widow" &&
        step.abilityActive &&
        !alreadyResolvedWidow &&
        widowTargetIndex >= 0 &&
        widowTargetIndex === widowActorIndex,
    );
    const widowNeedsFollowUp = Boolean(
      step.roleId === "widow" &&
        step.abilityActive &&
        !alreadyResolvedWidow &&
        widowTargetIndex >= 0 &&
        widowTargetIndex !== widowActorIndex &&
        getWidowGoodCandidates(rootState.players.players).length > 0,
    );
    const wasFangguJumpUsed = Boolean(state.fangguJumpUsed);
    if (
      (step.actorIndexes?.length || step.type === "lilmonsta-hold") &&
      !alreadyResolvedAction
    ) {
      dispatch("completeRoleAction", {
        step,
        characterId: selection.characterId,
        characterSlots: selection.characterSlots,
        selectedPlayerIndexes: selection.playerIndexes,
        demonKillDecision: selection.demonKillDecision,
        impDecision: selection.impDecision,
        impSecondaryIndex: selection.impSecondaryIndex,
        librarianZeroOutsiders: selection.librarianZeroOutsiders,
        bmrOption: selection.bmrOption,
        bmrSecondaryIndex: selection.bmrSecondaryIndex,
        alhadikhiaChoices: selection.alhadikhiaChoices,
        engineerTargetTeam: selection.engineerTargetTeam,
        engineerCharacterIds: selection.engineerCharacterIds,
        damselTargetIndex: selection.damselTargetIndex,
        secretWord: selection.secretWord,
      });
    }
    if (snakeCharmerSwapInfo) {
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: snakeCharmerSwapInfo,
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}命中恶魔`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    if (exorcistHitDemonTargetIndex >= 0) {
      const actorIndex =
        step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          kind: "exorcist",
          actorIndex,
          targetIndex: exorcistHitDemonTargetIndex,
          demonRoleId: exorcistHitDemonRoleId,
        },
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}命中恶魔`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    if (cerenovusNotifyTargetIndex >= 0) {
      const actorIndex =
        step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          kind: "cerenovus",
          actorIndex,
          targetIndex: cerenovusNotifyTargetIndex,
          characterId: selection.characterId,
        },
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}唤醒目标`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    if (nightwatchmanNotifyTargetIndex >= 0) {
      const actorIndex =
        step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          kind: "nightwatchman",
          actorIndex,
          targetIndex: nightwatchmanNotifyTargetIndex,
        },
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}告知玩家`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    if (widowSelfPoisoned) {
      commit("addEvent", {
        type: "night",
        text: "寡妇对自己下毒，能力失效，不会有善良玩家得知寡妇在场",
        details: { stepId: step.id },
      });
    }
    if (widowNeedsFollowUp) {
      commit("setReviewStep", step);
      commit("setSelectionPlayers", {
        stepId: step.id,
        playerIndexes: [],
      });
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          kind: "widow",
          actorIndex: widowActorIndex,
        },
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}通知善良玩家`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    const fangguTransformedTargetIndex =
      step.roleId === "fanggu" &&
      !alreadyResolvedFanggu &&
      !wasFangguJumpUsed &&
      Boolean(state.fangguJumpUsed) &&
      selection.playerIndexes.length === 1 &&
      rootState.players.players[selection.playerIndexes[0]]
        ? selection.playerIndexes[0]
        : -1;
    if (fangguTransformedTargetIndex >= 0) {
      const actorIndex =
        step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      commit("setReviewStep", step);
      commit("setSelectionFollowUpNotify", {
        stepId: step.id,
        notify: {
          kind: "fanggu",
          actorIndex,
          targetIndex: fangguTransformedTargetIndex,
        },
      });
      dispatch("reconcileGameState", {
        mutationType: "storyteller/completeNightStep",
        previousPlayers: beforePlayers,
        previousRoleStates,
        triggerStepId: step.id,
      });
      commit(
        "pushUndoEntry",
        createUndoEntry({
          kind: "night-step",
          label: `${step.roleName}转化外来者`,
          reviewStep: step,
          before: beforeUndo,
        }),
      );
      commit("setApplyingTransaction", false);
      return;
    }
    const hasLaterDemonStepTonight =
      step.roleId === "demon-info" &&
      (getters.nightSteps || []).some(
        (candidate) =>
          candidate &&
          candidate.id !== step.id &&
          !candidate.isRoleChangeNotify &&
          candidate.team === "demon" &&
          candidate.roleId !== "demon-info" &&
          candidate.roleId !== "lunatic" &&
          !state.completedStepIds.includes(candidate.id) &&
          Number(candidate.order) > Number(step.order),
      );
    if (
      !step.isRoleChangeNotify &&
      step.team === "demon" &&
      step.roleId !== "lunatic" &&
      !hasLaterDemonStepTonight
    ) {
      const lunaticRole = rootState.roles.get("lunatic");
      const attackNames = lunaticRole?.reminders?.length
        ? lunaticRole.reminders
        : ["被选择1", "被选择2", "被选择3"];
      attackNames.forEach((name) => {
        clearRoleReminder(commit, { role: "lunatic", name });
      });
      const lunaticIndex = rootState.players.players.findIndex(
        (p) => getPlayerRealRoleId(p, rootState.roles) === "lunatic",
      );
      if (lunaticIndex >= 0) {
        const lunaticPlayer = rootState.players.players[lunaticIndex];
        const lunaticKey =
          lunaticPlayer?.storytellerId ||
          lunaticPlayer?.id ||
          String(lunaticIndex);
        if (state.roleStates?.[lunaticKey]?.lunaticNoTargetNight) {
          commit("patchRoleState", {
            playerKey: lunaticKey,
            patch: { lunaticNoTargetNight: null },
          });
        }
      }
    }
    if (step.roleId === "leviathan" && step.abilityActive) {
      const dayNum = applyLeviathanNightDayReminder(commit, {
        players: rootState.players.players,
        night: state.night,
        roles: rootState.roles,
      });
      if (dayNum > 0) {
        commit("addEvent", {
          type: "night",
          text: `利维坦天数推进至第 ${dayNum} 天（天亮时向所有玩家宣布）`,
          details: { stepId: step.id, dayNum },
        });
      }
    }
    if (step.isRoleChangeNotify) {
      commit("patchRoleState", {
        playerKey: step.notifyPlayerKey,
        patch: { roleChangeNotify: null },
      });
    }
    if (step.isScarletWomanNotify) {
      const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
      const actorPlayer = rootState.players.players[actorIdx];
      if (actorPlayer) {
        commit("setScarletWomanNotifyPending", {
          playerKey: getPlayerKey(actorPlayer, actorIdx),
          pending: false,
        });
      }
    }
    if (step.roleId === "bingbi") {
      const index = step.sourcePlayerIndex;
      clearStorytellerReminder(commit, {
        key: `bingbi-day-${getPlayerKey(rootState.players.players[index], index)}`,
      });
    }
    if (step.roleId === "nichen" && !step.action) {
      const i = step.sourcePlayerIndex;
      commit("patchRoleState", {
        playerKey: getPlayerKey(rootState.players.players[i], i),
        patch: { nemesisWake: null },
      });
    }
    if (alreadyResolvedWidow && selection.playerIndexes.length === 1) {
      const knowsIndex = selection.playerIndexes[0];
      const knowsPlayer = rootState.players.players[knowsIndex];
      if (knowsPlayer) {
        const widowRole = rootState.roles.get("widow");
        const reminderName = widowRole?.remindersGlobal?.[0] || "被知晓";
        clearRoleReminder(commit, { role: "widow", name: reminderName });
        commit(
          "players/setManagedReminder",
          {
            playerIndex: knowsIndex,
            reminder: {
              role: "widow",
              imageAlt: "widow",
              name: reminderName,
              lifecycle: "event",
              effect: "widowKnows",
              storytellerKey: `widow-knows-${getPlayerKey(knowsPlayer, knowsIndex)}`,
            },
          },
          { root: true },
        );
        commit("addEvent", {
          type: "night",
          text: `寡妇知情：已通知 ${formatPlayerLabel(
            knowsPlayer,
            knowsIndex,
          )} 寡妇在场`,
          details: { stepId: step.id },
        });
      }
    }
    commit("completeStep", step);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/completeNightStep",
      previousPlayers: beforePlayers,
      previousRoleStates,
      triggerStepId: step.id,
    });
    if (
      state.phase === "otherNight" &&
      state.arbitraryDeathsTonight &&
      !state.arbitraryDeathClosingPrompted &&
      getters.arbitraryDeathWindowInfo.closingReminder &&
      !getters.activeEvilTwinTask &&
      !getters.activeRedHerringTask &&
      !getters.pendingDeathEvent
    ) {
      commit("setArbitraryDeathClosingPrompted", true);
      commit("setArbitraryDeathPanelOpen", true);
    }
    commit("saveStepTransaction", {
      step,
      before: beforePlayers,
      after: snapshotPlayers(rootState.players.players),
      beforeStepState,
      afterStepState: snapshotStepState(state),
      selection,
      result: "completed",
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "night-step",
        label: step.action
          ? `${step.roleName}确认选择`
          : `完成 ${step.roleName}`,
        reviewStep: step,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  skipNightStep({ state, rootState, getters, commit, dispatch }, payload) {
    const step = payload?.step || payload;
    const automatic = Boolean(payload?.automatic);
    const woke = Boolean(!automatic && payload?.woke);
    if (step?.type === "bountyhunter-evil" ||
        (step?.type === "lilmonsta-hold" &&
          (!step.action?.soloOffer || !woke || step.id !== getters.currentStep?.id)))
      return;
    if (!step) return;
    commit("setSelectingLunaticMinions", false);
    const beforeUndo = captureUndoSnapshot(state, rootState, { isNight: true });
    const beforePlayers = snapshotPlayers(rootState.players.players);
    const beforeStepState = snapshotStepState(state);
    const previousRoleStates = cloneState(state.roleStates);
    const selection = cloneState(state.selection);
    commit("setApplyingTransaction", true);
    if (step.roleId === "yangguren")
      clearRemindersByKeyPrefix(commit, "yangguren-nom-");
    if (step.roleId === "hatter")
      clearRemindersByKeyPrefix(commit, "hatter-tea-");
    if (step.deathTrigger && step.actorIndexes?.length) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes[0];
      const actor = rootState.players.players[actorIndex];
      commit("markDeathHandled", {
        playerKey: actor?.storytellerId || actor?.id || String(actorIndex),
        roleId: step.sourceRoleId || step.roleId,
      });
    }
    if (step.roleId === "leviathan" && step.abilityActive) {
      const dayNum = applyLeviathanNightDayReminder(commit, {
        players: rootState.players.players,
        night: state.night,
        roles: rootState.roles,
      });
      if (dayNum > 0) {
        commit("addEvent", {
          type: "night",
          text: `利维坦天数推进至第 ${dayNum} 天（天亮时向所有玩家宣布）`,
          details: { stepId: step.id, dayNum },
        });
      }
    }
    if (step.isRoleChangeNotify) {
      commit("patchRoleState", {
        playerKey: step.notifyPlayerKey,
        patch: { roleChangeNotify: null },
      });
    }
    if (step.isScarletWomanNotify) {
      const actorIdx = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
      const actorPlayer = rootState.players.players[actorIdx];
      if (actorPlayer) {
        commit("setScarletWomanNotifyPending", {
          playerKey: getPlayerKey(actorPlayer, actorIdx),
          pending: false,
        });
      }
    }
    commit("skipStep", woke ? { step, woke: true } : step);
    dispatch("reconcileGameState", {
      mutationType: "storyteller/skipNightStep",
      previousPlayers: beforePlayers,
      previousRoleStates,
    });
    if (
      state.phase === "otherNight" &&
      state.arbitraryDeathsTonight &&
      !state.arbitraryDeathClosingPrompted &&
      getters.arbitraryDeathWindowInfo.closingReminder &&
      !getters.activeEvilTwinTask &&
      !getters.activeRedHerringTask &&
      !getters.pendingDeathEvent
    ) {
      commit("setArbitraryDeathClosingPrompted", true);
      commit("setArbitraryDeathPanelOpen", true);
    }
    commit("saveStepTransaction", {
      step,
      before: beforePlayers,
      after: snapshotPlayers(rootState.players.players),
      beforeStepState,
      afterStepState: snapshotStepState(state),
      selection,
      result: automatic ? "automatic-skipped" : "skipped",
    });
    commit(
      "pushUndoEntry",
      createUndoEntry({
        kind: "night-step",
        label: `跳过 ${step.roleName}`,
        automatic,
        reviewStep: step,
        before: beforeUndo,
      }),
    );
    commit("setApplyingTransaction", false);
  },
  undoLastAction({ state, rootState, commit }) {
    if (!Array.isArray(state.undoStack) || !state.undoStack.length) {
      return false;
    }
    let restored = false;
    let entry = null;

    commit("setApplyingTransaction", true);
    try {
      do {
        if (!state.undoStack.length) break;
        entry = state.undoStack[state.undoStack.length - 1];
        commit("popUndoEntry");
        const before = entry?.before;
        if (!before?.storyteller || !Array.isArray(before.players)) {
          continue;
        }

        commit(
          "players/restoreSnapshot",
          {
            snapshot: before.players,
            roles: rootState.roles,
            preserveNames: true,
          },
          { root: true },
        );

        if (Array.isArray(before.bluffs)) {
          const currentBluffs = (rootState.players.bluffs || []).map(
            (role) => role?.id || "",
          );
          if (JSON.stringify(currentBluffs) !== JSON.stringify(before.bluffs)) {
            if (before.bluffs.length === 0) {
              commit("players/setBluff", {}, { root: true });
            } else {
              before.bluffs.forEach((roleId, index) => {
                commit(
                  "players/setBluff",
                  {
                    index,
                    role: roleId ? rootState.roles.get(roleId) || {} : {},
                  },
                  { root: true },
                );
              });
            }
          }
        }

        if (Array.isArray(before.fabled)) {
          const currentFabled = (rootState.players.fabled || []).map((item) =>
            item && typeof item === "object" ? item.id || item : item,
          );
          const targetFabled = before.fabled.map((item) =>
            item && typeof item === "object" ? item.id || item : item,
          );
          if (JSON.stringify(currentFabled) !== JSON.stringify(targetFabled)) {
            commit(
              "players/setFabled",
              {
                fabled: before.fabled.map((item) =>
                  item && typeof item === "object" && item.id
                    ? rootState.fabled?.get(item.id) || cloneState(item)
                    : item,
                ),
              },
              { root: true },
            );
          }
        }

        if (
          Number.isInteger(before.markedPlayer) &&
          rootState.session?.markedPlayer !== before.markedPlayer
        ) {
          commit("session/setMarkedPlayer", before.markedPlayer, {
            root: true,
          });
        }

        if (
          typeof before.isNight === "boolean" &&
          Boolean(rootState.grimoire?.isNight) !== before.isNight
        ) {
          commit("toggleNight", before.isNight, { root: true });
        }

        commit("restoreUndoSnapshot", {
          snapshot: before.storyteller,
          reviewStep: entry.reviewStep || null,
        });
        restored = true;
      } while (entry?.automatic && state.undoStack.length > 0);
    } finally {
      commit("setApplyingTransaction", false);
    }
    return restored;
  },
  undoPreviousNightStep({ state, dispatch }) {
    if (Array.isArray(state.undoStack) && state.undoStack.length > 0) {
      return dispatch("undoLastAction");
    }
    return false;
  },
  reconcileGameState(
    { state, rootState, getters, commit, dispatch },
    {
      mutationType,
      mutationPayload,
      previousPlayers = [],
      previousRoleStates = state.roleStates,
      previousSpecialWinCandidates = state.specialWinCandidates,
      previousDayExecutions = state.dayExecutions,
      previousMarkedPlayer = rootState.session?.markedPlayer,
      triggerStepId = "",
    } = {},
  ) {
    if (["setup", "ended"].includes(state.phase)) return;
    const players = rootState.players.players;
    dispatch("syncXaan");
    const undoSpecialWinCandidates = [...(previousSpecialWinCandidates || [])];
    if (
      mutationType === "players/setGainedRole" &&
      !mutationPayload?.role?.id
    ) {
      const targetIndex = mutationPayload?.playerIndex;
      const targetPlayer = players[targetIndex];
      const targetKey = targetPlayer
        ? getPlayerKey(targetPlayer, targetIndex)
        : "";
      if (targetKey && state.roleStates[targetKey]?.roleId === "philosopher") {
        commit("clearPlayerRoleState", targetKey);
      }
    }
    if (
      mutationType === "players/update" &&
      mutationPayload?.property === "isDead" &&
      mutationPayload.value === false
    ) {
      const revived = mutationPayload.player;
      commit(
        "clearDeathHandled",
        revived?.storytellerId ||
          revived?.id ||
          String(players.indexOf(revived)),
      );
    }
    normalizeReminderMetadata(commit, {
      roles: rootState.roles,
      night: state.night,
    });
    const poison = state.roleStates[HUNDUN_POISON];
    if (poison?.active) dispatch("syncHundunPoison");
    const sourceRoleIds = new Set();
    players.forEach((player) => {
      (player.reminders || []).forEach((reminder) => {
        if (reminder.sourceBound) sourceRoleIds.add(reminder.role);
        else {
          const behavior = getRoleBehavior(reminder.role);
          const role = rootState.roles.get(reminder.role);
          const index = role?.reminders?.indexOf(reminder.name) ?? -1;
          if (behavior.reminders?.[index]?.sourceBound) {
            sourceRoleIds.add(reminder.role);
          }
        }
      });
    });
    const suspended = {
      ...(state.roleStates[SUSPENDED_EFFECTS_KEY] || {}),
    };
    delete suspended.philosopher;
    Object.keys(suspended).forEach((roleId) => sourceRoleIds.add(roleId));

    const previous = hydratePlayerSnapshot(previousPlayers, rootState.roles);
    if (rootState.roles.has("juggler") && previous.length) {
      players.forEach((player, index) => {
        const hasJuggler =
          player.role?.id === "juggler" || player.gainedRole?.id === "juggler";
        if (!hasJuggler) return;
        const playerKey = getPlayerKey(player, index);
        const prior = previous.find((p, i) => getPlayerKey(p, i) === playerKey);
        const hadJuggler = Boolean(
          prior &&
            (prior.role?.id === "juggler" || prior.gainedRole?.id === "juggler"),
        );
        if (!prior || hadJuggler) return;
        commit("patchRoleState", {
          playerKey,
          patch: { jugglerFirstDay: state.night, jugglerRecords: [] },
        });
      });
    }
    if (rootState.roles.has("hatter")) {
      const before = new Map(previous.map((p, i) => [getPlayerKey(p, i), p]));
      players.forEach((player, index) => {
        const key = getPlayerKey(player, index);
        const prior = before.get(key);
        if (!player.isDead || !prior || prior.isDead) return;
        if (
          prior.role.id === "hatter" &&
          isPlayerAbilityActive(prior, rootState.roles)
        ) {
          commit(
            "players/setManagedReminder",
            {
              playerIndex: index,
              reminder: {
                role: "hatter",
                imageAlt: "hatter",
                name: prior.role.reminders[0],
                storytellerKey: "hatter-tea-" + key,
                ...getRoleBehavior("hatter").reminders[0],
              },
            },
            { root: true },
          );
        }
      });
    }
    const isSource = (player, roleId) => {
      const source = getPlayerSourceRoleId(player, rootState.roles);
      if (roleId === "philosopher") return source === roleId;
      return (
        player.role?.id === roleId ||
        (["bianlianshi", "alchemist", "pixie"].includes(source) && player.gainedRole?.id === roleId)
      );
    };
    const sourcePlayersFor = (roleId, list = players) =>
      list.filter((player) => isSource(player, roleId));
    const sourcePlayerKeysFor = (roleId, list = players) =>
      list
        .map((player, index) => ({ player, key: getPlayerKey(player, index) }))
        .filter(({ player }) => isSource(player, roleId))
        .map(({ key }) => key);
    const sourceIsActive = (roleId) =>
      sourcePlayersFor(roleId).some((source) =>
        roleId === "dianxiaoer"
          ? isPlayerSoberAndHealthy(source, rootState.roles)
          : isPlayerAbilityActive(source, rootState.roles),
      );

    if (previous.length) {
      Object.keys(suspended).forEach((roleId) => {
        const previousKeys = sourcePlayerKeysFor(roleId, previous);
        if (!previousKeys.length) return;
        const currentKeySet = new Set(sourcePlayerKeysFor(roleId, players));
        if (!previousKeys.some((key) => currentKeySet.has(key))) {
          delete suspended[roleId];
        }
      });
    }

    const inactiveRoleIds = [...sourceRoleIds].filter((roleId) => {
      // 痢蛭死亡后，异端宿主仍中毒。
      if (roleId === "lleech" &&
          players[getLleechHostIndex(players, rootState.roles)]?.role?.id === "heretic" &&
          sourcePlayersFor(roleId).some((p) => p.isDead)) return false;
      return !sourceIsActive(roleId);
    });
    inactiveRoleIds.forEach((roleId) => {
      if (roleId === "philosopher") return;
      if (!sourcePlayersFor(roleId).length) {
        delete suspended[roleId];
        return;
      }
      const currentEntries = [];
      players.forEach((player, playerIndex) => {
        (player.reminders || []).forEach((reminder) => {
          if (
            reminder.role === roleId &&
            isSourceBoundReminder(reminder, rootState.roles)
          ) {
            currentEntries.push({
              playerKey: getPlayerKey(player, playerIndex),
              reminder: { ...reminder },
            });
          }
        });
      });
      if (currentEntries.length) suspended[roleId] = currentEntries;
    });
    if (inactiveRoleIds.length) {
      clearInactiveContinuousReminders(commit, {
        inactiveRoleIds,
        roles: rootState.roles,
      });
    }

    Object.entries(suspended).forEach(([roleId, entries]) => {
      if (!sourceIsActive(roleId)) return;
      entries.forEach(({ playerKey, reminder }) => {
        const playerIndex = players.findIndex(
          (player, index) => getPlayerKey(player, index) === playerKey,
        );
        if (playerIndex >= 0) {
          commit(
            "players/addReminderIfMissing",
            { playerIndex, reminder },
            { root: true },
          );
        }
      });
      delete suspended[roleId];
    });
    commit("setSuspendedContinuousEffects", suspended);

    const hostIndex = getLleechHostIndex(players, rootState.roles);
    if (hostIndex >= 0 && players[hostIndex].isDead) {
      const demon = players.find((p) =>
        p.role?.id === "lleech" && isPlayerAbilityActive(p, rootState.roles),
      );
      if (demon) {
        commit("players/update", { player: demon, property: "isDead", value: true }, { root: true });
        if (players[hostIndex].role?.id !== "heretic")
          clearRoleReminder(commit, { role: "lleech", name: demon.role.reminders[1] });
        commit("addEvent", { type: "death", text: "宿主死亡，痢蛭立即死亡" });
      }
    }

    const noDashiiBecameActive =
      !isRoleAbilityActive(previous, "nodashii", rootState.roles) &&
      isRoleAbilityActive(players, "nodashii", rootState.roles);
    const rolesOrSeatingDiffers =
      previous.length > 0 &&
      (previous.length !== players.length ||
        players.some((player, index) => {
          const prev = previous[index];
          if (!prev) return true;
          return (
            getPlayerKey(prev, index) !== getPlayerKey(player, index) ||
            prev.role?.id !== player.role?.id
          );
        }));
    const seatingOrRolesChanged =
      rolesOrSeatingDiffers ||
      [
        "players/changeRole",
        "players/bulkChangeRoles",
        "players/swapRoles",
        "players/move",
        "players/swap",
      ].includes(mutationType);
    if (noDashiiBecameActive || seatingOrRolesChanged) {
      dispatch("syncNoDashiiPoison");
    }
    dispatch("syncPhilosopherDrunk");
    dispatch("syncTeaLadyProtection");

    if (
      state.phase === "day" &&
      mutationType === "players/update" &&
      mutationPayload?.property === "isDead" &&
      mutationPayload.value === true &&
      mutationPayload.player
    ) {
      const deadIdx = players.indexOf(mutationPayload.player);
      if (deadIdx >= 0) {
        markDayDeathReminders(commit, {
          players,
          targetIndex: deadIdx,
          target: mutationPayload.player,
          roles: rootState.roles,
          night: state.night,
        });
      }
    }

    if (
      state.mastermindState?.active &&
      !isRoleAbilityActive(players, "mastermind", rootState.roles)
    ) {
      commit("setMastermindState", null);
      commit("addEvent", {
        type: state.phase === "day" ? "day" : "night",
        text: "主谋已死亡或能力失效，主谋额外回合中止",
      });
    }

    syncEvilTwinTask({ state, rootState, commit }, { previous, triggerStepId });
    syncRedHerringTask({ state, rootState, commit }, { triggerStepId });

    // Scarlet Woman automatic takeover check (must run BEFORE victory evaluation)
    const swTakeover = findScarletWomanTakeoverTarget({
      players,
      previous,
      roles: rootState.roles,
    });
    if (state.pendingLilMonstaKey) {
      const heir = players.findIndex(
        (p, i) =>
          getPlayerKey(p, i) === state.pendingLilMonstaKey &&
          !p.isDead &&
          p.role.id === "scarletwoman",
      );
      if (heir < 0) commit("setPendingLilMonsta", "");
      else if (state.phase === "otherNight") {
        moveBaby(commit, rootState.roles, heir, state.night);
        commit("setPendingLilMonsta", "");
        commit("addEvent", { type: "night", text: "红唇女郎接管小怪宝" });
      }
    } else if (swTakeover?.demonRole.id === "lilmonsta") {
      const i = swTakeover.scarletWomanIndex;
      if (state.phase === "day")
        commit("setPendingLilMonsta", getPlayerKey(players[i], i));
      else {
        moveBaby(commit, rootState.roles, i, state.night);
        commit("addEvent", { type: "night", text: "红唇女郎接管小怪宝" });
      }
    } else if (swTakeover) {
      const { scarletWomanIndex, demonRole } = swTakeover;
      const swPlayer = players[scarletWomanIndex];
      const swRole = rootState.roles.get("scarletwoman");
      const hasActiveDemonKill =
        Object.keys(state.demonKillAnimations || {}).length > 0;
      const prevByKey = new Map(
        previous.map((player, index) => [getPlayerKey(player, index), player]),
      );
      const hasNewDeath = players.some((player, index) => {
        const prev = prevByKey.get(getPlayerKey(player, index));
        return Boolean(prev && !prev.isDead && player.isDead);
      });
      const hasPreRoleHealthChange = players.some((player, index) => {
        const prev = prevByKey.get(getPlayerKey(player, index));
        if (!prev) return false;
        const prevHealth = getPlayerHealthSnapshot(prev, rootState.roles);
        const currHealth = getPlayerHealthSnapshot(player, rootState.roles);
        return (
          prevHealth.status !== currHealth.status ||
          currHealth.drunkCount > prevHealth.drunkCount ||
          currHealth.poisonedCount > prevHealth.poisonedCount
        );
      });
      const baseDeathDelayMs = hasActiveDemonKill
        ? DEMON_KILL_SETTLE_MS
        : hasNewDeath
        ? SHROUD_DROP_SETTLE_MS
        : 0;
      const roleChangeDelayMs =
        baseDeathDelayMs +
        (hasPreRoleHealthChange ? PRE_ROLE_STATUS_BEAT_MS : 0);
      dispatch("animateRoleChanges", {
        playerIndexes: [scarletWomanIndex],
        delayMs: roleChangeDelayMs,
      });
      commit(
        "players/changeRole",
        {
          playerIndex: scarletWomanIndex,
          role: demonRole,
          preserveAlignment: true,
          roles: rootState.roles,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
      commit(
        "players/setManagedReminder",
        {
          playerIndex: scarletWomanIndex,
          reminder: {
            role: "scarletwoman",
            imageAlt: "scarletwoman",
            name: swRole?.reminders?.[0] || "是恶魔",
            lifecycle: "identity",
            effect: "scarletWomanDemon",
            storytellerKey: `scarletwoman-demon-${getPlayerKey(
              swPlayer,
              scarletWomanIndex,
            )}`,
          },
        },
        { root: true },
      );
      if (demonRole.id === "nodashii") {
        if (suspended.nodashii) {
          delete suspended.nodashii;
          commit("setSuspendedContinuousEffects", suspended);
        }
        dispatch("syncNoDashiiPoison");
      }
      commit("setScarletWomanNotifyPending", {
        playerKey: getPlayerKey(swPlayer, scarletWomanIndex),
        pending: true,
      });
      commit("addEvent", {
        type: state.phase === "day" ? "day" : "night",
        text: `红唇女郎（${formatPlayerLabel(
          swPlayer,
          scarletWomanIndex,
        )}）在 ≥5 人存活时接班成为${demonRole.name}`,
      });
    }

    if (
      mutationType === "players/update" &&
      mutationPayload?.property === "isDead" &&
      mutationPayload.value === true
    ) {
      const executedPlayerIndex = players.indexOf(mutationPayload.player);
      const evilTwin = players.find(
        (candidate) =>
          candidate.role?.id === "eviltwin" &&
          isPlayerAbilityActive(candidate, rootState.roles),
      );
      const goodTwinIndex = getEvilTwinPlayerIndex(players);
      if (
        evilTwin &&
        executedPlayerIndex === rootState.session.markedPlayer &&
        executedPlayerIndex === goodTwinIndex &&
        getPlayerAlignment(mutationPayload.player) !==
          getPlayerAlignment(evilTwin)
      ) {
        commit("addSpecialWinCandidate", {
          roleId: "eviltwin",
          team: getPlayerAlignment(evilTwin),
          condition: "goodTwinExecuted",
          reason: "镜像双子的对立阵营双子被处决",
        });
      }
    }

    if (rootState.roles.has("pixie")) {
      const actor = pixie.actor(players, rootState.roles);
      const target = players.find((p, index) =>
        p.isDead && p.reminders?.some((r) => r.effect === "pixieMad") &&
        previous.some((old, j) => !old.isDead && getPlayerKey(old, j) === getPlayerKey(p, index)),
      );
      if (target) {
        clearRoleReminder(commit, { role: "pixie", name: rootState.roles.get("pixie").reminders[0] });
        if (actor >= 0) commit("setPixiePending", target.role.id);
      }
      if (actor < 0 && state.pixiePending) commit("setPixiePending", "");
    }
    if (state.boomStage) return;
    // 新双子与对立双子同时入场，不能在指定对立双子前结算无恶魔胜利。
    const twinTask = state.pendingEvilTwinTask;
    if (
      twinTask?.stage === "reconfigure" &&
      twinTask.reason === "created" &&
      getEvilTwinCandidateIndexes(players, twinTask.sourcePlayerIndex, state.phase).length
    ) return;
    const result = evaluateVictory({
      lilMonstaInPlay: state.lilMonstaInPlay,
      pendingLilMonstaKey: state.pendingLilMonstaKey,
      players,
      roles: rootState.roles,
      specialCandidates: state.specialWinCandidates,
      mastermindActive: Boolean(state.mastermindState?.active),
    });
    if (poison && !poison.active) {
      if (result) commit("clearPlayerRoleState", HUNDUN_POISON);
      else {
        const waitingForDeath = getters.nightSteps.some((step) => {
          const index = step.sourcePlayerIndex;
          return (
            step.deathTrigger &&
            getPlayerKey(players[index], index) === poison.victim
          );
        });
        if (getters.pendingDeathEvent || waitingForDeath) return;
        commit("patchRoleState", {
          playerKey: HUNDUN_POISON,
          patch: { active: true },
        });
        // Reconcile once with poison active so source-bound effects stop immediately.
        return dispatch("reconcileGameState", {
          mutationType: "storyteller/hundunPoison",
          previousPlayers: snapshotPlayers(players),
          previousRoleStates,
        });
      }
    }
    if (!result) return;

    commit("setEndUndo", {
      players: previousPlayers,
      roleStates: previousRoleStates,
      specialWinCandidates: undoSpecialWinCandidates,
      dayExecutions: cloneState(previousDayExecutions || []),
      markedPlayer: previousMarkedPlayer,
      phase: state.phase,
      mutationType,
      mutationPayload:
        mutationPayload && mutationPayload.property
          ? { property: mutationPayload.property }
          : null,
    });
    commit("finish", {
      winner: result.team === "good" ? "善良" : "邪恶",
      reason: result.reason,
      edition: rootState.edition.name,
      players: players.map((player) => ({
        name: player.name,
        role: player.role.name,
        roleId: player.role.id,
        alignment: getPlayerAlignment(player),
        isDead: player.isDead,
      })),
    });
  },
  undoGameEnd({ state, rootState, commit, dispatch }) {
    if (Array.isArray(state.undoStack) && state.undoStack.length > 0) {
      return dispatch("undoLastAction");
    }
    if (state.phase !== "ended" || !state.endUndo?.players) return;
    const {
      players,
      phase,
      roleStates,
      specialWinCandidates,
      dayExecutions,
      markedPlayer,
    } = state.endUndo;
    commit("setApplyingTransaction", true);
    commit(
      "players/restoreSnapshot",
      { snapshot: players, roles: rootState.roles, preserveNames: true },
      { root: true },
    );
    commit("restoreRoleStates", roleStates || {});
    commit("restoreSpecialWinCandidates", specialWinCandidates || []);
    if (Array.isArray(dayExecutions)) {
      commit("restoreDayExecutions", dayExecutions);
    }
    if (Number.isInteger(markedPlayer)) {
      commit("session/setMarkedPlayer", markedPlayer, { root: true });
    }
    commit("resumeFromEnd", { phase });
    commit("setApplyingTransaction", false);
  },
  completeRoleAction(
    { state, rootState, commit, dispatch },
    {
      step,
      characterId,
      characterSlots = {},
      selectedPlayerIndexes = [],
      demonKillDecision = "block",
      impDecision = "",
      impSecondaryIndex = -1,
      librarianZeroOutsiders = false,
      bmrOption = "",
      bmrSecondaryIndex = -1,
      alhadikhiaChoices = [],
      engineerTargetTeam = "",
      engineerCharacterIds = [],
      damselTargetIndex = -1,
      secretWord = "",
    },
  ) {
    if (
      !step ||
      resolveSpecialStep(
        { state, rootState, commit },
        step,
        selectedPlayerIndexes,
      ) ||
      !step.actorIndexes.length
    )
      return;
    if (
      step.type === "bountyhunter-known" &&
      !step.candidateIndexes.includes(selectedPlayerIndexes[0])
    )
      return;
    if (
      step.isRoleChangeNotify ||
      (step.action?.engineerMode && !engineerTargetTeam) ||
      (step.roleId === "huntsman" && !selectedPlayerIndexes.length)
    )
      return;
    const isArbitraryDemon = isArbitraryDemonKillStep(
      state,
      step,
      rootState.roles,
    );
    const blockedByArbitraryDeaths =
      isArbitraryDemon && demonKillDecision !== "allow";
    if (blockedByArbitraryDeaths) return;

    const playerIndex = step.sourcePlayerIndex ?? step.actorIndexes[0];
    const player = rootState.players.players[playerIndex];
    const behavior = getRoleBehavior(
      step.abilityStateScope === "gained"
        ? step.roleId
        : step.sourceRoleId || step.roleId,
    );

    const seats = rootState.players.players;
    const awakened = awakeningTarget(
      step,
      selectedPlayerIndexes,
      seats,
      rootState.roles,
    );
    if (awakened >= 0) {
      const role = awakeningRoles(seats, rootState.roles).find(
        (r) => r.id === characterSlots.awaken,
      );
      if (!role) return;
      const playerKey = getPlayerKey(seats[awakened], awakened);
      commit("clearPlayerRoleState", playerKey);
      commit(
        "players/changeRole",
        { playerIndex: awakened, role, sourceRoleId: "wudaozhe" },
        { root: true },
      );
      commit("patchRoleState", {
        playerKey,
        patch: {
          roleChangeNotify: {
            night: state.night,
            order: step.order + 0.001,
            sourceStepId: step.id,
            roleId: role.id,
          },
        },
      });
      if (step.awakeningIndex >= 0) dispatch("syncNoDashiiPoison");
      dispatch("animateRoleChanges", [awakened]);
      commit("addEvent", {
        type: "night",
        text: awakened + 1 + "号悟道者变为" + role.name,
      });
    }

    // Goon interceptor: first active player choosing Goon at night becomes drunk until dusk,
    // Goon flips to their alignment, and the choosing player's night action fails.
    const puppet = step.sourceRoleId === "marionette";
    let effectiveAbilityActive = !puppet && Boolean(step.abilityActive);
    const goonTrigger =
      !puppet &&
      findActiveGoonTrigger({
        players: rootState.players.players,
        roles: rootState.roles,
        step,
        selectedPlayerIndexes,
        night: state.night,
      });
    if (goonTrigger) {
      const goonRole = rootState.roles.get("goon");
      const goonDrunkName = goonRole?.reminders?.[0] || "醉酒";
      clearRoleReminder(commit, { role: "goon", name: goonDrunkName });
      commit(
        "players/setManagedReminder",
        {
          playerIndex: goonTrigger.actorIndex,
          reminder: {
            role: "goon",
            imageAlt: "goon",
            name: goonDrunkName,
            lifecycle: "duration",
            effect: "drunk",
            sourceBound: false,
            expires: "nextDusk",
            storytellerNight: state.night,
            storytellerKey: `goon-drunk-${getPlayerKey(
              goonTrigger.goonPlayer,
              goonTrigger.goonIndex,
            )}`,
          },
        },
        { root: true },
      );
      commit(
        "players/update",
        {
          player: goonTrigger.goonPlayer,
          property: "alignment",
          value: goonTrigger.newAlignment,
        },
        { root: true },
      );
      commit("addEvent", {
        type: "night",
        text: `莽夫（${goonTrigger.goonLabel}）今晚首次被 ${step.roleName}（${
          goonTrigger.actorLabel
        }）选中：${goonTrigger.actorLabel}醉酒至下个黄昏，莽夫转为${
          goonTrigger.newAlignment === "evil" ? "邪恶" : "善良"
        }阵营`,
      });
      // Assassin kills even if for some reason the target could not die (including Goon interception).
      if (step.roleId !== "assassin") {
        effectiveAbilityActive = false;
      }
    }

    if (effectiveAbilityActive && step.team === "demon" && state.phase === "otherNight" && daoshiProtects(state.roleStates, state.night)) {
      commit("addEvent", { type: "night", text: "道士保护，恶魔击杀无效" });
      return;
    }
    if (
      effectiveAbilityActive &&
      ([
        "lordoftyphon",
        "lilmonsta",
        "fanggu",
        "hundun",
        "nodashii",
        "vigormortis",
        "vortox",
      ].includes(step.roleId) ||
        (step.roleId === "imp" && rootState.roles.has("daoshi"))) &&
      selectedPlayerIndexes.length
    ) {
      const targetIndex = selectedPlayerIndexes[0];
      const target = rootState.players.players[targetIndex];
      if (step.roleId === "hundun" && target?.isDead) return;
      if (target) {
        const protection = evaluateNightKillProtection({
          target,
          targetIndex,
          players: rootState.players.players,
          roles: rootState.roles,
          roleStates: state.roleStates,
          night: state.night,
          isDemonKill: true,
        });
        if (!protection.dies) {
          if (protection.consumesFool) {
            applyFoolUsedReminder(commit, {
              playerIndex: targetIndex,
              player: target,
              roles: rootState.roles,
              night: state.night,
            });
          }
          commit("addEvent", {
            type: "night",
            text: `${step.roleName}选择${formatPlayerLabel(
              target,
              targetIndex,
            )}，但${protection.reason}`,
          });
          return;
        }
      }
    }
    const effects =
      !puppet && behavior.onUse
        ? behavior.onUse({
            players: rootState.players.players,
            roles: rootState.roles,
            step,
            night: state.night,
            characterId,
            characterSlots,
            selectedPlayerIndexes,
            impDecision,
            impSecondaryIndex,
            librarianZeroOutsiders,
            bmrOption,
            bmrSecondaryIndex,
            alhadikhiaChoices,
            engineerTargetTeam,
            engineerCharacterIds,
            damselTargetIndex,
            secretWord,
            fabled: rootState.players.fabled || [],
            initialEvilCount:
              Array.isArray(state.setup?.initialAlignments) &&
              state.setup.initialAlignments.length
                ? state.setup.initialAlignments.filter((a) => a === "evil")
                    .length
                : null,
            roleStates: state.roleStates,
            fangguJumpUsed: Boolean(state.fangguJumpUsed),
          })
        : {};

    if (!effectiveAbilityActive && !goonTrigger) {
      commit("addEvent", {
        type: "warning",
        text: `${step.roleName}当前醉酒、中毒或没有能力，本次操作不产生效果`,
      });
    }

    // Even when drunk/poisoned, Exorcist / Devil's Advocate still record lastTargetKey ("different to last night")
    if (
      !effectiveAbilityActive &&
      step.action?.excludeLastTarget &&
      selectedPlayerIndexes.length &&
      player
    ) {
      const targetIdx = selectedPlayerIndexes[0];
      const targetPlayer = rootState.players.players[targetIdx];
      if (targetPlayer) {
        commit("patchRoleState", {
          playerKey: getPlayerKey(player, playerIndex),
          patch: {
            lastTargetKey: getPlayerKey(targetPlayer, targetIdx),
            lastTargetNight: state.night,
          },
        });
      }
    }

    // If Po was charged and drunk/poisoned (or hit Goon) on its 3-attack night, clear the charge token
    if (!effectiveAbilityActive && step.roleId === "po" && step.poCharged) {
      const poRole = rootState.roles.get("po");
      const chargeName = poRole?.reminders?.[1] || "攻击三次";
      clearRoleReminder(commit, { role: "po", name: chargeName });
    }

    const action = step.action || {};
    if (
      (effectiveAbilityActive || action.learnAlignment) &&
      !effects.suppressGenericReminder &&
      action.reminderIndex !== undefined
    ) {
      const effectiveRole = rootState.roles.get(step.roleId);
      const global = step.roleId === "lilmonsta";
      const reminderName =
        effectiveRole?.[global ? "remindersGlobal" : "reminders"]?.[
          action.reminderIndex
        ];
      const definition = getRoleBehavior(step.roleId)[
        global ? "remindersGlobal" : "reminders"
      ]?.[action.reminderIndex];
      const sourceKey =
        step.roleId === "monk" ? getPlayerKey(player, playerIndex) : "";
      if (action.uniqueReminder && reminderName) {
        clearRoleReminder(commit, {
          role: step.roleId,
          name: reminderName,
          sourceKey,
          includeLegacy: step.sourceRoleId !== "bianlianshi",
        });
      }
      if (reminderName) {
        const reminderTargets =
          action.reminderTargets === "first"
            ? selectedPlayerIndexes.slice(0, 1)
            : selectedPlayerIndexes;
        reminderTargets.forEach((selectedPlayerIndex) => {
          commit(
            "players/setManagedReminder",
            {
              playerIndex: selectedPlayerIndex,
              reminder: {
                role: step.roleId,
                imageAlt: step.roleId,
                name: reminderName,
                storytellerKey: step.id,
                ...(global
                  ? { storytellerSourceId: getPlayerKey(player, playerIndex) }
                  : {}),
                ...(sourceKey ? { storytellerSourceKey: sourceKey } : {}),
                storytellerNight: state.night,
                ...(characterId ? { storytellerCharacterId: characterId } : {}),
                ...(definition || {}),
              },
            },
            { root: true },
          );
        });
        if (
          step.roleId === "witch" &&
          definition?.effect === "cursed" &&
          reminderTargets.length
        ) {
          dispatch("animateTokenEffects", {
            playerIndexes: reminderTargets,
            type: "witch-curse",
          });
        }
      }
    }

    const demonKillAnimatedIndexes = [];
    if (
      step.team === "demon" &&
      selectedPlayerIndexes.length &&
      !blockedByArbitraryDeaths &&
      !effects.suppressDemonKill &&
      effectiveAbilityActive
    ) {
      const targetIndex = selectedPlayerIndexes[0];
      const target = rootState.players.players[targetIndex];
      if (target) {
        const wasAlive = !target.isDead;
        if (wasAlive) demonKillAnimatedIndexes.push(targetIndex);
        commit(
          "players/update",
          { player: target, property: "isDead", value: true },
          { root: true },
        );
        if (
          step.roleId === "hundun" &&
          wasAlive &&
          target.isDead &&
          getNoDashiiPoisonTargets(seats, playerIndex, rootState.roles).includes(
            targetIndex,
          )
        ) {
          commit("patchRoleState", {
            playerKey: HUNDUN_POISON,
            patch: { victim: getPlayerKey(target, targetIndex) },
          });
        }
      }
    }
    const isBladeKillStep =
      step.roleId === "godfather" || step.roleId === "assassin";
    if ((step.team === "demon" || isBladeKillStep) && effectiveAbilityActive) {
      (effects.deaths || []).forEach((deadPlayerIndex) => {
        const deadPlayer = rootState.players.players[deadPlayerIndex];
        if (deadPlayer && !deadPlayer.isDead) {
          demonKillAnimatedIndexes.push(deadPlayerIndex);
        }
      });
      (effects.zombuulFakeDeadIndexes || []).forEach((fakeDeadIndex) => {
        const fakeDeadPlayer = rootState.players.players[fakeDeadIndex];
        if (fakeDeadPlayer && !fakeDeadPlayer.isDead) {
          demonKillAnimatedIndexes.push(fakeDeadIndex);
        }
      });
      (effects.zombuulTrueDeadIndexes || []).forEach((trueDeadIndex) => {
        const trueDeadPlayer = rootState.players.players[trueDeadIndex];
        if (
          trueDeadPlayer &&
          isPlayerFakeDead(trueDeadPlayer, rootState.roles)
        ) {
          demonKillAnimatedIndexes.push(trueDeadIndex);
        }
      });
    }
    if (demonKillAnimatedIndexes.length) {
      dispatch(
        "animateDemonKills",
        isBladeKillStep
          ? { playerIndexes: demonKillAnimatedIndexes, variant: "blade" }
          : demonKillAnimatedIndexes,
      );
    }

    if (step.oncePerGame) {
      clearStorytellerReminder(commit, { key: step.id });
    }
    (effects.clearReminders || []).forEach((payload) => {
      if (!effectiveAbilityActive) return;
      clearStorytellerReminder(commit, payload);
    });
    (effects.clearRoleReminders || []).forEach((payload) => {
      if (!effectiveAbilityActive) return;
      clearRoleReminder(commit, payload);
    });
    (effects.roleSwaps || []).forEach((payload) => {
      if (!effectiveAbilityActive) return;
      dispatch("animateRoleChanges", [
        payload.firstPlayerIndex,
        payload.secondPlayerIndex,
      ]);
      const swappedSourceRoleIds = [];
      [payload.firstPlayerIndex, payload.secondPlayerIndex].forEach(
        (swappedPlayerIndex) => {
          const swappedPlayer = rootState.players.players[swappedPlayerIndex];
          const sourceRoleId = getPlayerSourceRoleId(
            swappedPlayer,
            rootState.roles,
          );
          swappedSourceRoleIds.push(sourceRoleId);
          if (swappedPlayer) {
            commit(
              "clearPlayerRoleState",
              swappedPlayer.storytellerId ||
                swappedPlayer.id ||
                String(swappedPlayerIndex),
            );
          }
        },
      );
      commit(
        "players/swapRoles",
        {
          ...payload,
          roles: rootState.roles,
          sourceRoleIds: swappedSourceRoleIds,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
    });
    (effects.roleChanges || []).forEach((payload, index) => {
      if (!effectiveAbilityActive) return;
      const changedPlayer = rootState.players.players[payload.playerIndex];
      const shouldNotify = ["engineer", "huntsman"].includes(step.roleId);
      if (shouldNotify && changedPlayer?.role?.id === payload.role.id) return;
      if (step.roleId === "pithag") {
        dispatch("animateTokenEffects", {
          playerIndexes: [payload.playerIndex],
          type: "pithag-transform",
        });
      } else {
        dispatch("animateRoleChanges", [payload.playerIndex]);
      }
      if (!payload.sourceRoleId && changedPlayer) {
        commit(
          "clearPlayerRoleState",
          changedPlayer.storytellerId ||
            changedPlayer.id ||
            String(payload.playerIndex),
        );
      }
      const currentSourceRoleId = getPlayerSourceRoleId(
        changedPlayer,
        rootState.roles,
      );
      commit(
        "players/changeRole",
        {
          ...payload,
          sourceRoleId:
            payload.sourceRoleId ||
            (currentSourceRoleId !== changedPlayer?.role?.id
              ? currentSourceRoleId
              : ""),
          roles: rootState.roles,
          shouldKeepReminder: keepDemonKillReminder,
        },
        { root: true },
      );
      if (changedPlayer && shouldNotify) {
        commit("patchRoleState", {
          playerKey: getPlayerKey(changedPlayer, payload.playerIndex),
          patch: {
            roleChangeNotify: {
              night: state.night,
              // Each completion advances the night cursor by 0.0001.
              order: Number(step.order) + (index + 1) / 1000,
              sourceStepId: step.id,
              roleId: payload.role.id,
            },
          },
        });
      }
    });
    (effects.abilityProjections || []).forEach((payload) => {
      if (!effectiveAbilityActive) return;
      commit(
        "players/setGainedRole",
        {
          playerIndex: payload.playerIndex,
          role: payload.role,
        },
        { root: true },
      );
    });
    (effects.alignmentChanges || []).forEach(
      ({ playerIndex: changedPlayerIndex, alignment }) => {
        if (!effectiveAbilityActive) return;
        const changedPlayer = rootState.players.players[changedPlayerIndex];
        if (changedPlayer) {
          commit(
            "players/update",
            { player: changedPlayer, property: "alignment", value: alignment },
            { root: true },
          );
        }
      },
    );
    if (effectiveAbilityActive && effects.markFangguJumpUsed) {
      commit("setFangguJumpUsed", true);
    }
    const revivedIndexes = [];
    (effects.revivals || []).forEach((revivedIndex) => {
      if (!effectiveAbilityActive) return;
      const revivedPlayer = rootState.players.players[revivedIndex];
      if (revivedPlayer) {
        const wasDead = Boolean(revivedPlayer.isDead);
        applyResurrection(commit, {
          playerIndex: revivedIndex,
          player: revivedPlayer,
          roles: rootState.roles,
        });
        if (wasDead) {
          revivedIndexes.push(revivedIndex);
        }
      }
    });
    if (revivedIndexes.length) {
      dispatch("animateRevivals", { playerIndexes: revivedIndexes });
    }
    const trueDeadAfterSlashIndexes = [];
    const trueDeadDirectIndexes = [];
    (effects.zombuulTrueDeadIndexes || []).forEach((zombuulIdx) => {
      if (!effectiveAbilityActive) return;
      const zombuulPlayer = rootState.players.players[zombuulIdx];
      if (zombuulPlayer) {
        const wasFakeDead = isPlayerFakeDead(zombuulPlayer, rootState.roles);
        clearZombuulFakeDeath(commit, {
          playerIndex: zombuulIdx,
          player: zombuulPlayer,
        });
        if (wasFakeDead) {
          if (demonKillAnimatedIndexes.includes(zombuulIdx)) {
            trueDeadAfterSlashIndexes.push(zombuulIdx);
          } else {
            trueDeadDirectIndexes.push(zombuulIdx);
          }
        }
      }
    });
    if (trueDeadAfterSlashIndexes.length) {
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: trueDeadAfterSlashIndexes,
        mode: "true-dead",
        afterDemonKill: true,
      });
    }
    if (trueDeadDirectIndexes.length) {
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: trueDeadDirectIndexes,
        mode: "true-dead",
        afterDemonKill: false,
      });
    }

    const fakeDeadAfterSlashIndexes = [];
    const fakeDeadDirectIndexes = [];
    (effects.zombuulFakeDeadIndexes || []).forEach((zombuulIdx) => {
      if (!effectiveAbilityActive) return;
      const zombuulPlayer = rootState.players.players[zombuulIdx];
      if (zombuulPlayer) {
        const wasAlive = !zombuulPlayer.isDead;
        applyZombuulFakeDeath(commit, {
          playerIndex: zombuulIdx,
          player: zombuulPlayer,
        });
        if (wasAlive) {
          if (demonKillAnimatedIndexes.includes(zombuulIdx)) {
            fakeDeadAfterSlashIndexes.push(zombuulIdx);
          } else {
            fakeDeadDirectIndexes.push(zombuulIdx);
          }
        }
      }
    });
    if (fakeDeadAfterSlashIndexes.length) {
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: fakeDeadAfterSlashIndexes,
        mode: "enter",
        afterDemonKill: true,
      });
    }
    if (fakeDeadDirectIndexes.length) {
      dispatch("animateFakeDeathTransitions", {
        playerIndexes: fakeDeadDirectIndexes,
        mode: "enter",
        afterDemonKill: false,
      });
    }
    (effects.foolUsedIndexes || []).forEach((foolIdx) => {
      if (!effectiveAbilityActive) return;
      const foolPlayer = rootState.players.players[foolIdx];
      if (foolPlayer) {
        applyFoolUsedReminder(commit, {
          playerIndex: foolIdx,
          player: foolPlayer,
          roles: rootState.roles,
          night: state.night,
        });
      }
    });
    (effects.deaths || []).forEach((deadPlayerIndex) => {
      if (!effectiveAbilityActive) return;
      const deadPlayer = rootState.players.players[deadPlayerIndex];
      if (deadPlayer) {
        commit(
          "players/update",
          { player: deadPlayer, property: "isDead", value: true },
          { root: true },
        );
      }
    });
    (effects.roleStateUpdates || []).forEach((update) => {
      if (!effectiveAbilityActive && !update.applyWhenInactive) return;
      commit("patchRoleState", update);
    });
    if (effects.clearStorytellerKeyPrefix) {
      clearRemindersByKeyPrefix(commit, effects.clearStorytellerKeyPrefix);
    }
    (effects.reminders || []).forEach((reminder) => {
      if (!effectiveAbilityActive && !reminder.applyWhenInactive) return;
      commit(
        "players/setManagedReminder",
        {
          playerIndex: reminder.playerIndex,
          reminder: reminder.reminder,
        },
        { root: true },
      );
    });
    if (effectiveAbilityActive && effects.eventText) {
      commit("addEvent", { type: "night", text: effects.eventText });
    }
    if (step.team === "demon" && effectiveAbilityActive) {
      const gmCascades = resolveGrandmotherDemonKillCascades({
        players: rootState.players.players,
        roles: rootState.roles,
        night: state.night,
        roleStates: state.roleStates,
      });
      const gmAnimatedIndexes = [];
      gmCascades.forEach((cascade) => {
        const gmPlayer = rootState.players.players[cascade.playerIndex];
        if (!gmPlayer) return;
        if (cascade.consumesFool) {
          applyFoolUsedReminder(commit, {
            playerIndex: cascade.playerIndex,
            player: gmPlayer,
            roles: rootState.roles,
            night: state.night,
          });
        }
        if (cascade.dies) {
          commit(
            "players/update",
            { player: gmPlayer, property: "isDead", value: true },
            { root: true },
          );
          if (cascade.reminder) {
            commit(
              "players/setManagedReminder",
              {
                playerIndex: cascade.playerIndex,
                reminder: cascade.reminder,
              },
              { root: true },
            );
          }
          gmAnimatedIndexes.push(cascade.playerIndex);
        }
        if (cascade.eventText) {
          commit("addEvent", { type: "night", text: cascade.eventText });
        }
      });
      if (gmAnimatedIndexes.length) {
        dispatch("animateDemonKills", {
          playerIndexes: gmAnimatedIndexes,
          delayMs: demonKillAnimatedIndexes.length
            ? DEMON_KILL_ANIMATION_DURATION_MS
            : 0,
        });
      }
    }
    if (effectiveAbilityActive && effects.arbitraryDeathsTonight) {
      commit("setArbitraryDeathsTonight", {
        active: true,
        scenario: effects.arbitraryDeathScenario || "",
        recommendation: effects.arbitraryDeathRecommendation || "",
      });
      commit("setArbitraryDeathPanelOpen", true);
    }
    if (step.deathTrigger) {
      commit("markDeathHandled", {
        playerKey: player?.storytellerId || player?.id || String(playerIndex),
        roleId: step.sourceRoleId || step.roleId,
      });
    }
    if (
      !step.oncePerGame ||
      (!effectiveAbilityActive && !behavior.consumesWhenInactive)
    )
      return;

    commit("useRoleAbility", {
      playerIndex,
      playerKey: player?.storytellerId || player?.id || String(playerIndex),
      roleId: step.sourceRoleId || step.roleId,
      characterId: effectiveAbilityActive ? characterId : "",
      night: state.night,
      perceivedRoleUsed: puppet ? step.roleId : "",
      scope: step.abilityStateScope,
    });
    if (step.usedReminderName) {
      commit(
        "players/setManagedReminder",
        {
          playerIndex,
          reminder: {
            role: step.sourceRoleId || step.roleId,
            imageAlt: step.sourceRoleId || step.roleId,
            name: step.usedReminderName,
            storytellerKey: `ability-used-${playerIndex}-${
              step.sourceRoleId || step.roleId
            }`,
          },
        },
        { root: true },
      );
    }
  },
  selectPlayer({ state, rootState, getters, commit, dispatch }, playerIndex) {
    if (state.phase === "setup" && state.tbIntroDraft) {
      return dispatch("toggleTbIntroDraftPlayer", playerIndex);
    }
    if (state.selectingRedHerring) {
      return dispatch("configureRedHerringPlayer", playerIndex);
    }
    if (state.phase === "setup" && state.selectingGrandchild) {
      return dispatch("configureGrandchildPlayer", playerIndex);
    }
    if (state.phase === "setup" && state.selectingBountyEvil) {
      return dispatch("configureBountyEvilPlayer", playerIndex);
    }
    if (state.phase === "setup" && state.selectingBountyKnown) {
      return dispatch("configureBountyKnownPlayer", playerIndex);
    }
    if (
      state.selectingLunaticMinions &&
      (state.phase === "setup" ||
        (state.phase === "firstNight" &&
          getters.activeActionStep?.roleId === "lunatic"))
    ) {
      return dispatch("toggleLunaticMinionPlayer", playerIndex);
    }
    if (state.pendingEvilTwinTask) {
      if (state.pendingEvilTwinTask.stage === "reconfigure") {
        if (
          state.phase === "setup" ||
          state.pendingEvilTwinTask.reason === "setup"
        ) {
          return dispatch("configureEvilTwinPlayer", playerIndex);
        }
        return dispatch("toggleEvilTwinTaskTarget", playerIndex);
      }
      return;
    }
    if (state.pendingRedHerringTask) {
      return dispatch("resolveRedHerringTaskPlayer", playerIndex);
    }
    if (getters.pendingDeathEvent) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      const selected = [...state.boomSelection];
      const index = selected.indexOf(playerIndex);
      if (index >= 0) selected.splice(index, 1);
      else if (state.boomStage === "point") selected.splice(0, 1, playerIndex);
      else if (selected.length < 3) selected.push(playerIndex);
      commit("setBoomSelection", selected);
      return;
    }
    if (getters.isArbitraryDeathPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      const selected = [...(state.arbitraryDeathSelection || [])];
      const existing = selected.indexOf(playerIndex);
      if (existing >= 0) selected.splice(existing, 1);
      else selected.push(playerIndex);
      commit("setArbitraryDeathSelection", selected);
      return;
    }
    if (getters.isSweetheartPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setSweetheartSelection",
        state.sweetheartSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isKlutzPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setKlutzSelection",
        state.klutzSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isDamselPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setDamselSelection",
        state.damselSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isSlayerPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setSlayerSelection",
        state.slayerSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isPsychopathPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setPsychopathSelection",
        state.psychopathSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isMoonchildPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setMoonchildSelection",
        state.moonchildSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.isMezephelesPanelActive) {
      if (!getters.canSelectPlayer(playerIndex)) return;
      commit(
        "setMezephelesSelection",
        state.mezephelesSelection === playerIndex ? -1 : playerIndex,
      );
      return;
    }
    if (getters.activeDayInfo) {
      if (
        getters.activeDayInfo.roleId === "juggler" &&
        getters.canSelectPlayer(playerIndex)
      ) {
        commit("setJugglerPickRequest", { playerIndex, editIndex: -1 });
      }
      return;
    }
    if (
      getters.isMadnessPanelActive ||
      getters.isAlsaahirPanelActive ||
      getters.isArtistPanelActive ||
      getters.isAmnesiacPanelActive ||
      getters.isTinkerPanelActive ||
      getters.isFishermanPanelActive ||
      getters.isGossipPanelActive ||
      getters.isGoblinPanelActive
    ) {
      return;
    }
    const step = getters.activeActionStep;
    if (!step || !getters.canSelectPlayer(playerIndex)) return;
    const action = step.action;
    if (
      state.selection.stepId !== step.id &&
      ["tbIntro", "grandmother"].includes(action.selectionMode)
    ) {
      const prefilledSelection = getters.currentSelection;
      if (prefilledSelection.stepId === step.id) {
        commit("setSelectionPlayers", {
          stepId: step.id,
          playerIndexes: [...prefilledSelection.playerIndexes],
        });
        if (prefilledSelection.bmrSecondaryIndex >= 0) {
          commit("setSelectionBmrSecondaryIndex", {
            stepId: step.id,
            playerIndex: prefilledSelection.bmrSecondaryIndex,
          });
        }
        if (prefilledSelection.characterId) {
          commit("setSelectionCharacter", {
            stepId: step.id,
            characterId: prefilledSelection.characterId,
          });
        }
        if (prefilledSelection.librarianZeroOutsiders) {
          commit("setSelectionLibrarianZeroOutsiders", {
            stepId: step.id,
            enabled: true,
          });
        }
      }
    }
    if (
      state.selection.stepId !== step.id &&
      step.roleId === "gossip" &&
      getters.currentSelection.abilityConfirmed
    ) {
      commit("confirmSelectionAbility", step.id);
    }
    const selected =
      state.selection.stepId === step.id
        ? [...state.selection.playerIndexes]
        : [];
    const existing = selected.indexOf(playerIndex);
    if (action.multiSelect) {
      const maxPlayers = action.maxPlayers ?? Infinity;
      if (existing >= 0) selected.splice(existing, 1);
      else if (selected.length < maxPlayers) selected.push(playerIndex);
      else if (maxPlayers === 1) selected.splice(0, 1, playerIndex);
      else return;
      commit("setSelectionPlayers", {
        stepId: step.id,
        playerIndexes: selected,
      });
      return;
    }
    const previousSelected =
      state.selection.stepId === step.id
        ? [...state.selection.playerIndexes]
        : [];
    if (action.selectionMode === "sage") {
      const sageSelected = [...getters.currentSelection.playerIndexes];
      const lockedKiller = getSageLockedKillerIndex(
        step,
        rootState.players.players,
      );
      if (lockedKiller >= 0) {
        if (playerIndex === lockedKiller) return;
        const decoyIndex = sageSelected.find((idx) => idx !== lockedKiller);
        const nextSelected =
          decoyIndex === playerIndex
            ? [lockedKiller]
            : [lockedKiller, playerIndex];
        commit("setSelectionPlayers", {
          stepId: step.id,
          playerIndexes: nextSelected,
        });
        return;
      }
      const sageExisting = sageSelected.indexOf(playerIndex);
      if (sageExisting >= 0) sageSelected.splice(sageExisting, 1);
      else if (sageSelected.length < action.players)
        sageSelected.push(playerIndex);
      else return;
      commit("setSelectionPlayers", {
        stepId: step.id,
        playerIndexes: sageSelected,
      });
      return;
    }
    if (action.selectionMode === "vigormortis") {
      const needsPoison = needsVigormortisPoisonSelection(
        state,
        step,
        rootState.players.players,
        rootState.roles,
        getters.currentSelection,
      );
      if (selected.length > 0 && selected[0] === playerIndex) {
        selected.splice(0, selected.length);
      } else if (needsPoison) {
        if (selected[1] === playerIndex) {
          selected.splice(1, 1);
        } else {
          selected.splice(1, selected.length - 1, playerIndex);
        }
      } else {
        selected.splice(0, selected.length, playerIndex);
      }
    } else {
      const maxPlayers = action.players;
      if (existing >= 0) selected.splice(existing, 1);
      else if (selected.length < maxPlayers) selected.push(playerIndex);
      else if (maxPlayers === 1) selected.splice(0, 1, playerIndex);
      else return;
    }

    commit("setSelectionPlayers", { stepId: step.id, playerIndexes: selected });

    if (
      action.selectionMode === "grandmother" &&
      action.characters &&
      selected.length === 1 &&
      !state.selection.characterId
    ) {
      const targetRoleId = getPlayerRealRoleId(
        rootState.players.players[selected[0]],
        rootState.roles,
      );
      const targetRole = rootState.roles.get(targetRoleId);
      if (
        targetRole &&
        (!action.characterTeams ||
          action.characterTeams.includes(targetRole.team))
      ) {
        commit("setSelectionCharacter", {
          stepId: step.id,
          characterId: targetRole.id,
        });
      }
    }

    if (action.characterOnHitRoleId && state.selection.characterId) {
      commit("setSelectionCharacter", { stepId: step.id, characterId: "" });
    }

    if (
      (action.selectionMode === "po" || action.poMode) &&
      !action.poCharged
    ) {
      if (state.selection.bmrOption === "charge") {
        commit("setSelectionBmrOption", { stepId: step.id, option: "" });
      }
    }

    if (action.selectionMode === "sailor") {
      if (!selected.length) {
        commit("setSelectionBmrOption", { stepId: step.id, option: "" });
      } else {
        const sailorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
        commit("setSelectionBmrOption", {
          stepId: step.id,
          option: defaultSailorDrunkMode({
            sailorIndex,
            targetIndex: selected[0],
            players: rootState.players.players,
          }),
        });
      }
    }

    if (
      action.selectionMode === "innkeeper" ||
      step.roleId === "dianxiaoer"
    ) {
      if (selected.length < 2) {
        commit("setSelectionBmrSecondaryIndex", {
          stepId: step.id,
          playerIndex: -1,
        });
      } else if (!selected.includes(state.selection.bmrSecondaryIndex)) {
        commit("setSelectionBmrSecondaryIndex", {
          stepId: step.id,
          playerIndex: selected[0],
        });
      }
    }

    if (action.selectionMode === "imp") {
      if (!selected.length) {
        commit("setSelectionImpDecision", { stepId: step.id, decision: "" });
        commit("setSelectionImpSecondaryIndex", {
          stepId: step.id,
          playerIndex: -1,
        });
      } else {
        const targetIndex = selected[0];
        const target = rootState.players.players[targetIndex];
        if (isImpSelfTarget(step, targetIndex)) {
          const candidates = getImpStarpassCandidates(
            rootState.players.players,
            step.sourcePlayerIndex ?? step.actorIndexes?.[0],
            rootState.roles,
          );
          commit("setSelectionImpDecision", {
            stepId: step.id,
            decision: "starpass",
          });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: candidates[0] ?? -1,
          });
        } else if (isImpTargetActiveMayor(target, rootState.roles)) {
          commit("setSelectionImpDecision", {
            stepId: step.id,
            decision: "bounce",
          });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: -1,
          });
        } else {
          commit("setSelectionImpDecision", { stepId: step.id, decision: "" });
          commit("setSelectionImpSecondaryIndex", {
            stepId: step.id,
            playerIndex: -1,
          });
        }
      }
    }

    if (
      step.roleId === "dreamer" &&
      Array.isArray(action.characterSlots) &&
      action.characterSlots.length
    ) {
      const hadPreviousTarget = previousSelected.length > 0;
      const currentSlots =
        state.selection.stepId === step.id
          ? { ...(state.selection.characterSlots || {}) }
          : {};
      if (!selected.length) {
        commit("setSelectionCharacterSlots", {
          stepId: step.id,
          characterSlots: {},
        });
      } else {
        const targetRole = rootState.players.players[selected[0]]?.role;
        const realRoleId = targetRole?.id || "";
        const realRoleTeam = targetRole?.team || "";
        const matchedSlot = action.characterSlots.find((slot) =>
          (slot.teams || []).includes(realRoleTeam),
        );
        let nextSlots = hadPreviousTarget ? {} : { ...currentSlots };
        if (step.informationPolicy === "true") {
          if (matchedSlot && realRoleId) {
            nextSlots[matchedSlot.key] = realRoleId;
          }
        } else if (step.informationPolicy === "false" && realRoleId) {
          Object.keys(nextSlots).forEach((key) => {
            if (nextSlots[key] === realRoleId) {
              delete nextSlots[key];
            }
          });
        }
        commit("setSelectionCharacterSlots", {
          stepId: step.id,
          characterSlots: nextSlots,
        });
      }
    }
  },
};
