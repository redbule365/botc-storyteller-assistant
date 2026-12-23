import { awakeningTarget } from "../../engine/roles/wudaozhe";
import { getNoDashiiPoisonTargets } from "../../engine/roles/nodashii";
import { diedByDay } from "../../engine/roles/bingbi";
import {
  getRoleBehavior,
  isRoleAbilitySpent,
  resolveNightRole,
} from "../../engine/roles";
import { countNonTravelers, hasEvilRecognition } from "@/teensyville";
import {
  getEvilTwinPlayerIndex,
  getPlayerSourceRoleId,
  hasRoleReminder,
} from "../../engine/grimoire";
import {
  findMarionetteIndex,
  isPlayerTheMarionette,
  getInformationPolicy,
  getPlayerHealthStatus,
  hasRetainedAbility,
  isPlayerAbilityActive,
  isPlayerSoberAndHealthy,
  isZombuulFakeDead,
  reminderHasEffect,
} from "../../engine/rules";
import { findSageKillerIndex } from "../../engine/roles/sage";
import { getVigormortisPoisonCandidates } from "../../engine/roles/vigormortis";
import { evaluateLunaticNight } from "../../engine/roles/lunatic";
import { isPoppyGrowerBlockingRecognition } from "../../engine/roles/poppygrower";
import { resolveRoleReminder, resolveSystemStepCopy } from "../../copy/storage";

export const NON_NIGHT_KILLING_DEMONS = new Set(["leviathan", "riot"]);

export const getSageLockedKillerIndex = (step, players = []) => {
  if (
    step?.action?.selectionMode !== "sage" ||
    step.informationPolicy !== "true"
  ) {
    return -1;
  }
  const idx = step.killerIndex;
  if (typeof idx !== "number" || idx < 0 || idx >= players.length) return -1;
  if (idx === step.sourcePlayerIndex) return -1;
  const killer = players[idx];
  if (!killer || killer.role?.team === "traveler") return -1;
  return idx;
};

export const normalizeSageSelectionIndexes = (
  step,
  rawIndexes = [],
  players = [],
) => {
  const validIndexes = (rawIndexes || []).filter((idx) => {
    const player = players[idx];
    if (!player) return false;
    if (idx === step.sourcePlayerIndex) return false;
    if (player.role?.team === "traveler") return false;
    if (step.informationPolicy === "false" && player.role?.team === "demon") {
      return false;
    }
    return true;
  });
  const unique = Array.from(new Set(validIndexes));
  const lockedKiller = getSageLockedKillerIndex(step, players);
  if (lockedKiller >= 0) {
    const decoy = unique.find((idx) => idx !== lockedKiller);
    return decoy !== undefined ? [lockedKiller, decoy] : [lockedKiller];
  }
  return unique.slice(0, 2);
};

export const isNightKillingDemonRole = (role) =>
  Boolean(
    role &&
      role.team === "demon" &&
      Number(role.otherNight) > 0 &&
      !NON_NIGHT_KILLING_DEMONS.has(role.id),
  );

export const isKillingDemonStep = (step, roles) =>
  Boolean(
    step &&
      !step.isRoleChangeNotify &&
      step.team === "demon" &&
      !step.skipDead &&
      isNightKillingDemonRole(
        roles?.get(step.roleId) || {
          id: step.roleId,
          team: step.team,
          otherNight: step.order,
        },
      ),
  );

export const isArbitraryDemonKillStep = (state, step, roles) =>
  Boolean(
    state.phase === "otherNight" &&
      state.arbitraryDeathsTonight &&
      step &&
      step.abilityActive &&
      isKillingDemonStep(step, roles),
  );

export const needsVigormortisPoisonSelection = (
  state,
  step,
  players,
  roles,
  selection,
) => {
  if (!step || step.action?.selectionMode !== "vigormortis") return false;
  if (!step.abilityActive) return false;
  if (
    isArbitraryDemonKillStep(state, step, roles) &&
    selection?.demonKillDecision !== "allow"
  ) {
    return false;
  }
  const firstIndex = selection?.playerIndexes?.[0];
  if (firstIndex === undefined) return false;
  const killed = players[firstIndex];
  if (killed?.role?.team !== "minion") return false;
  return getVigormortisPoisonCandidates(players, firstIndex).length > 0;
};

export const emptySelection = () => ({
  stepId: "",
  playerIndexes: [],
  characterId: "",
  characterSlots: {},
  abilityConfirmed: false,
  demonKillDecision: "block",
  impDecision: "",
  impSecondaryIndex: -1,
  librarianZeroOutsiders: false,
  bmrOption: "",
  bmrSecondaryIndex: -1,
  alhadikhiaChoices: ["", "", ""],
  engineerTargetTeam: "",
  engineerCharacterIds: [],
  damselTargetIndex: -1,
  secretWord: "",
  snakeCharmerResolved: null,
});

export const buildNightSteps = (state, rootState) => {
  if (!["firstNight", "otherNight"].includes(state.phase)) return [];
  const orderKey = state.phase === "firstNight" ? "firstNight" : "otherNight";
  const reminderKey =
    state.phase === "firstNight" ? "firstNightReminder" : "otherNightReminder";
  const steps = [];

  const nonTravelerCount = countNonTravelers(rootState.players.players);
  const teensyContext = {
    players: rootState.players.players,
    nonTravelers: nonTravelerCount,
    edition: rootState.edition,
  };
  const seats = rootState.players.players;
  const poisoner = seats.findIndex(
    (p) =>
      p.role?.id === "nodashii" && isPlayerAbilityActive(p, rootState.roles),
  );
  if (poisoner >= 0 && rootState.roles.has("wudaozhe")) {
    const target = awakeningTarget(
      { abilityActive: true, sourcePlayerIndex: poisoner },
      getNoDashiiPoisonTargets(seats, poisoner, rootState.roles),
      seats,
      rootState.roles,
    );
    if (target >= 0)
      steps.push({
        id: "nodashii-awaken-" + state.night + "-" + target,
        order: state.nightCursorOrder,
        roleId: "wudaozhe",
        roleName: "悟道者",
        team: "townsfolk",
        sourcePlayerIndex: target,
        awakeningIndex: target,
        actorIndexes: [target],
        playerIndexes: [target],
        abilityActive: true,
        action: { players: 0 },
        reminder: "诺-达鲺致毒前，选择不在场镇民。",
      });
  }
  const chaosIndex = seats.findIndex(
    (p) => p.role?.id === "hundun" && !p.isDead,
  );
  const chaos = seats[chaosIndex];
  const chaosKey =
    chaos && (chaos.storytellerId || chaos.id || String(chaosIndex));
  const recognition =
    !!chaos && !!state.roleStates[chaosKey]?.recognitionPending;
  const recognitionOrder = Math.max(
    34,
    state.roleStates[chaosKey]?.recognitionOrder || 0,
  );
  const masked =
    !!chaos && !recognition && !state.roleStates[chaosKey]?.evilRecognized;
  if (
    (state.phase === "firstNight" || recognition) &&
    hasEvilRecognition(teensyContext)
  ) {
    const poppyBlocking =
      masked ||
      isPoppyGrowerBlockingRecognition(
        rootState.players.players,
        rootState.roles,
      );
    const minionInfoCopy = resolveSystemStepCopy(
      state.copyOverrides,
      "minion-info",
    );
    const demonInfoCopy = resolveSystemStepCopy(
      state.copyOverrides,
      "demon-info",
    );
    const minionIndexes = rootState.players.players
      .map((p, i) =>
        p.role.team === "minion" && !isPlayerTheMarionette(p, rootState.roles)
          ? i
          : -1,
      )
      .filter((i) => i >= 0);
    if (!poppyBlocking && minionIndexes.length) {
      steps.push({
        id: recognition
          ? "hundun-minion-info-" + state.night
          : "firstNight-minion-info",
        recognitionKey: recognition ? chaosKey : "",
        order: recognition ? recognitionOrder : 5,
        roleId: "minion-info",
        roleName: minionInfoCopy.roleName,
        team: "minion",
        playerIndexes: minionIndexes,
        reminder: minionInfoCopy.reminder,
      });
    }
    const demonIndexes = rootState.players.players
      .map((player, index) => (player.role.team === "demon" ? index : -1))
      .filter((index) => index >= 0);
    if (demonIndexes.length || !poppyBlocking) {
      steps.push({
        id: recognition
          ? "hundun-demon-info-" + state.night
          : "firstNight-demon-info",
        recognitionKey: recognition ? chaosKey : "",
        order: recognition ? recognitionOrder + 0.002 : 8,
        roleId: "demon-info",
        roleName: poppyBlocking
          ? `${demonInfoCopy.roleName}（仅伪装）`
          : demonInfoCopy.roleName,
        team: "demon",
        playerIndexes: demonIndexes,
        reminder: recognition
          ? "告知恶魔爪牙名单。"
          : poppyBlocking
          ? "互认受限：跳过恶魔与爪牙互认，仅向恶魔展示 3 个不在场善良角色作为伪装。"
          : demonInfoCopy.reminder,
        isPoppyGrowerMasked: poppyBlocking,
      });
    }
  }

  const revealIndex =
    (state.phase === "firstNight" && !masked) || recognition
      ? findMarionetteIndex(rootState.players.players, rootState.roles)
      : -1;
  rootState.players.players.forEach((player, index) => {
    const baseRole = player.role || {};
    const puppet = isPlayerTheMarionette(player, rootState.roles);
    const sourceRoleId = puppet
      ? "marionette"
      : getPlayerSourceRoleId(player, rootState.roles);
    const sourceRole = rootState.roles.get(sourceRoleId) || baseRole;
    const playerKey = player.storytellerId || player.id || String(index);
    if (index === revealIndex) {
      const demons = rootState.players.players
        .map((p, i) => (p.role?.team === "demon" ? i : -1))
        .filter((i) => i >= 0);
      if (demons.length)
        steps.push({
          id: "firstNight-marionette-reveal-" + playerKey,
          order: recognition ? recognitionOrder + 0.001 : 12,
          roleId: "marionette",
          roleName: "提线木偶",
          team: "minion",
          playerIndexes: demons,
          marionetteIndex: index,
          reminder: "唤醒恶魔，告知" + (index + 1) + "号是提线木偶",
        });
    }
    const runtime =
      state.roleStates[playerKey] || state.roleStates[index] || {};
    const role = resolveNightRole({
      baseRole: sourceRole,
      player,
      runtime,
      roles: rootState.roles,
      night: state.night,
      players: rootState.players.players,
    });
    if (
      state.phase === "otherNight" &&
      runtime.scarletWomanNotifyPending &&
      !player.isDead
    ) {
      const swRole = rootState.roles.get("scarletwoman");
      steps.push({
        id: `otherNight-${state.night}-scarletwoman-notify-${playerKey}`,
        order: Number(swRole?.otherNight) || 19,
        roleId: "scarletwoman",
        sourceRoleId: "scarletwoman",
        roleName: `${swRole?.name || "红唇女郎"}（接班恶魔）`,
        team: "demon",
        playerIndexes: [index],
        playerNames: [player.name],
        isDead: false,
        skipDead: false,
        ability: swRole?.ability || "",
        reminder: resolveRoleReminder(
          state.copyOverrides,
          "scarletwoman",
          "otherNight",
          swRole?.otherNightReminder || "",
        ),
        actorIndexes: [index],
        sourcePlayerIndex: index,
        killerIndex: -1,
        action: null,
        oncePerGame: false,
        abilityStateScope: "base",
        usedReminderName: "",
        informationPolicy: "",
        healthStatus: getPlayerHealthStatus(player, rootState.roles),
        abilityActive: true,
        deathTrigger: "",
        isScarletWomanNotify: true,
      });
    }
    const notify = runtime.roleChangeNotify;
    if (
      notify &&
      notify.night === state.night &&
      baseRole.id === notify.roleId
    ) {
      steps.push({
        id: `${notify.sourceStepId}-notify-${playerKey}`,
        order: notify.order,
        roleId: "role-change-notify",
        roleName: "改角通知",
        team: baseRole.team,
        playerIndexes: [index],
        playerNames: [player.name],
        actorIndexes: [index],
        sourcePlayerIndex: index,
        abilityActive: true,
        action: null,
        isRoleChangeNotify: true,
        notifyPlayerKey: playerKey,
        reminder: `唤醒 ${index + 1} 号，告知其新角色「${baseRole.name}」`,
      });
    }
    const firstWake =
      sourceRoleId === "bianlianshi" &&
      runtime.bianlianshiGainedNight === state.night &&
      player.gainedRole?.id &&
      role.firstNight &&
      (!role.otherNight ||
        ["grandmother", "chef", "investigator"].includes(role.id));
    const pixieAlchemist = sourceRoleId === "pixie" && role.id === "alchemist" &&
      runtime.pixieAlchemistNight === state.night;
    const wakePhase = firstWake || pixieAlchemist ? "firstNight" : state.phase;
    if (!role[wakePhase] || (puppet && role.id === "lunatic")) return;
    if (role.id === "damsel" && state.phase === "otherNight") return;
    if (role.id === "tinker") return;
    if (
      role.id === "mezepheles" &&
      state.phase === "otherNight" &&
      runtime.used
    )
      return;
    const sourceBehavior = getRoleBehavior(sourceRoleId);
    const effectiveBehavior = getRoleBehavior(role.id);
    if (effectiveBehavior.instantDeathEvent || sourceBehavior.instantDeathEvent)
      return;
    const deathTrigger =
      effectiveBehavior.deathTrigger || sourceBehavior.deathTrigger || "";
    const worksWhenDead = Boolean(
      effectiveBehavior.worksWhenDead || sourceBehavior.worksWhenDead,
    );
    if (
      isRoleAbilitySpent({
        sourceRoleId,
        effectiveRoleId: role.id,
        runtime,
        night: state.night,
        hasUsedReminder:
          sourceRole.reminders &&
          getRoleBehavior(sourceRoleId).usedReminderIndex !== undefined
            ? hasRoleReminder(
                player,
                sourceRoleId,
                sourceRole.reminders[
                  getRoleBehavior(sourceRoleId).usedReminderIndex
                ],
              )
            : false,
      })
    )
      return;
    const killedByDemonTonight = (player.reminders || []).some(
      (reminder) =>
        reminder.storytellerNight === state.night &&
        reminderHasEffect(reminder, "killedByDemon", rootState.roles),
    );
    const diedTonight =
      killedByDemonTonight ||
      (player.isDead && !(state.nightDeadPlayerIndexes || []).includes(index));
    if (deathTrigger === "demonKill" && !killedByDemonTonight) return;
    if (
      deathTrigger === "bingbiDeath" &&
      !diedTonight &&
      !diedByDay(player, state.night)
    )
      return;
    if (deathTrigger === "nightDeath" && !diedTonight) return;
    if (deathTrigger && runtime.deathHandled) return;
    if (deathTrigger && !player.isDead) return;
    const fakeDeadZombuul = isZombuulFakeDead(player, rootState.roles);
    if (
      player.isDead &&
      !deathTrigger &&
      !worksWhenDead &&
      !fakeDeadZombuul &&
      !hasRetainedAbility(player, rootState.roles)
    )
      return;
    const configuredTwinIndex = getEvilTwinPlayerIndex(
      rootState.players.players,
    );
    const nemesisWake = role.id === "nichen" && wakePhase === "otherNight";
    const actorIndexes = nemesisWake
      ? seats.flatMap((p, i) =>
          (p.storytellerId || p.id || String(i)) === runtime.nemesisWake
            ? [i]
            : [],
        )
      : role.id === "barber"
      ? rootState.players.players
          .map((candidate, candidateIndex) =>
            candidate.role.team === "demon" && !candidate.isDead
              ? candidateIndex
              : -1,
          )
          .filter((candidateIndex) => candidateIndex >= 0)
      : role.id === "damsel" && state.phase === "firstNight"
      ? rootState.players.players
          .map((candidate, candidateIndex) =>
            candidate.role.team === "minion" &&
            !isPlayerTheMarionette(candidate, rootState.roles)
              ? candidateIndex
              : -1,
          )
          .filter((candidateIndex) => candidateIndex >= 0)
      : [index];
    const playerIndexes = [...actorIndexes];
    if (
      state.phase === "firstNight" &&
      role.id === "eviltwin" &&
      configuredTwinIndex >= 0 &&
      configuredTwinIndex < rootState.players.players.length &&
      configuredTwinIndex !== index
    ) {
      playerIndexes.push(configuredTwinIndex);
    }
    if (
      state.phase === "otherNight" &&
      role.id === "lunatic" &&
      !evaluateLunaticNight({
        players: rootState.players.players,
        night: state.night,
        nonTravelers: nonTravelerCount,
        edition: rootState.edition,
        roles: rootState.roles,
      }).needsNightAttackChoice
    ) {
      return;
    }
    if (
      effectiveBehavior.shouldWake &&
      !effectiveBehavior.shouldWake({
        phase: wakePhase,
        player,
        playerIndex: index,
        players: rootState.players.players,
        roles: rootState.roles,
        runtime,
        night: state.night,
        nonTravelers: nonTravelerCount,
        edition: rootState.edition,
      })
    )
      return;
    const stepConfig = effectiveBehavior.getStepConfig
      ? effectiveBehavior.getStepConfig({
          phase: wakePhase,
          player,
          playerIndex: index,
          players: rootState.players.players,
          roles: rootState.roles,
          runtime,
          night: state.night,
          nonTravelers: nonTravelerCount,
          edition: rootState.edition,
        }) || {}
      : {};
    const resolvedAction =
      stepConfig.action !== undefined
        ? stepConfig.action
        : effectiveBehavior.action;
    const playerWoke =
      stepConfig.playerWoke !== undefined
        ? Boolean(stepConfig.playerWoke)
        : effectiveBehavior.playerWoke !== false;
    const isGainedAbility = Boolean(role.id && role.id !== sourceRoleId);
    const informationPolicy =
      puppet || effectiveBehavior.information
        ? getInformationPolicy({
            actor: player,
            players: rootState.players.players,
            roles: rootState.roles,
          })
        : "";
    const killerIndex =
      role.id === "sage"
        ? findSageKillerIndex({
            player,
            players: rootState.players.players,
            roles: rootState.roles,
            night: state.night,
          })
        : -1;
    const stepOrder =
      state.phase === "firstNight" && role.id === "lunatic"
        ? 7.5
        : role[wakePhase];
    const extraAttack = role.id === "taowu" && runtime.taowuExtraNight === state.night;
    steps.push({
      id: `${state.phase}-${state.night}-${sourceRoleId}-${role.id}-${playerKey}${extraAttack ? "-extra" : ""}`,
      extraAttack,
      order: extraAttack ? stepOrder + 0.01 : stepOrder,
      roleId: role.id,
      sourceRoleId,
      roleName: isGainedAbility
        ? sourceRoleId === "drunk" || puppet
          ? `${role.name}（${sourceRole.name}）`
          : sourceRoleId === "bianlianshi" || sourceRoleId === "cannibal"
          ? `${sourceRole.name}（${role.name}）`
          : `${sourceRole.name}（${role.name}能力）`
        : role.id === "lunatic" &&
          player.gainedRole?.team === "demon" &&
          player.gainedRole?.name
        ? `${role.name}（${player.gainedRole.name}）`
        : role.name,
      team:
        isGainedAbility && (sourceRoleId === "drunk" || puppet)
          ? sourceRole.team
          : role.team,
      playerIndexes,
      playerNames: [player.name],
      isDead: player.isDead,
      skipDead:
        player.isDead &&
        !deathTrigger &&
        !worksWhenDead &&
        !fakeDeadZombuul &&
        !hasRetainedAbility(player, rootState.roles),
      ability: role.ability,
      reminder:
        (extraAttack && "梼杌可再击杀一名玩家。") ||
        stepConfig.reminder ||
        resolveRoleReminder(
          state.copyOverrides,
          role.id,
          wakePhase,
          role[`${wakePhase}Reminder`] || "",
        ),
      actorIndexes,
      sourcePlayerIndex: index,
      killerIndex,
      action: resolvedAction,
      playerWoke,
      lastTargetKey: runtime.lastTargetKey || "",
      poCharged: Boolean(stepConfig.poCharged),
      grandchildIndex:
        typeof stepConfig.grandchildIndex === "number"
          ? stepConfig.grandchildIndex
          : -1,
      oncePerGame: isGainedAbility
        ? Boolean(effectiveBehavior.oncePerGame)
        : Boolean(sourceBehavior.oncePerGame),
      abilityStateScope: isGainedAbility ? "gained" : "base",
      usedReminderName:
        !isGainedAbility && sourceBehavior.usedReminderIndex !== undefined
          ? sourceRole.reminders[sourceBehavior.usedReminderIndex]
          : "",
      informationPolicy,
      healthStatus: getPlayerHealthStatus(player, rootState.roles),
      abilityActive:
        nemesisWake || role.id === "hatter" || role.id === "yangguren"
          ? true
          : (worksWhenDead && player.isDead) || fakeDeadZombuul
          ? isPlayerSoberAndHealthy(player, rootState.roles)
          : isPlayerAbilityActive(player, rootState.roles),
      deathTrigger,
    });
  });

  rootState.players.fabled.forEach((role) => {
    if (!role[orderKey]) return;
    steps.push({
      id: `${state.phase}-${state.night}-${role.id}-fabled`,
      order: role[orderKey],
      roleId: role.id,
      roleName: role.name,
      team: role.team,
      playerIndexes: [],
      ability: role.ability,
      reminder: role[reminderKey] || "",
    });
  });

  // 完成一步后游标前进 0.0001，同序时保留原角色的顺序。
  for (const step of steps) {
    if (
      ["nichen", "langzhong"].includes(step.roleId) &&
      steps.some((other) => other !== step && other.order === step.order)
    ) {
      step.order += 0.01;
    }
  }
  steps.sort((a, b) => a.order - b.order);

  return steps;
};
