import { getPlayerKey } from "../store/helpers/reminders";
import { validYinyangshi } from "../engine/roles/ccml";
import { SHUGENJA_DIRECTIONS, directions } from "../engine/roles/shugenja";
import { GENERAL_SIGNALS } from "../engine/roles/general";
import { activeSnakeScreen, screenCards, twinTaskDefaults } from "../copy/nightScreens";
import projectCards from "./cards.json";
import { getEvilTwinPlayerIndex } from "../engine/grimoire";
import { computeTbInfoHelper } from "../engine/roles/tbInfo";
import { isImpSelfTarget } from "../engine/roles/imp";
import { calculateChambermaidInfo } from "../engine/roles/chambermaid";
import {
  BALLOONIST_TEAM_LABELS,
  getBalloonistCandidates,
} from "../engine/roles/balloonist";
import {
  didLunaticChooseNoTargetTonight,
  evaluateLunaticNight,
  getLunaticTeam,
  getLunaticAttackIndexes,
} from "../engine/roles/lunatic";
import { getInPlayOutsiders } from "../engine/roles/bmrOutsidersMinions";
import { getWidowKnowsPlayerIndex } from "../engine/roles/widow";
import {
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
} from "../engine/rules";

const formatSeat = (players, index) => formatPlayerLabel(players, index);

const getAlignmentColor = (alignment) =>
  alignment === "evil" ? "#d64545" : "#4b7db4";

const twinTaskIds = new Set([
  "eviltwin_reconfig_to_evil",
  "eviltwin_reconfig_to_twin",
  "eviltwin_role_changed",
]);

const findTemplate = (library, id) =>
  library.find((card) => card.id === id) ||
  projectCards.cards.find((card) => card.id === id);

const alignedVariables = (alignment, roleName, seat) => {
  const color = getAlignmentColor(alignment);
  const paint = (text) => `<span style="color: ${color}">${text}</span>`;
  return {
    targetRole: roleName,
    alignment: paint(alignment === "evil" ? "邪恶" : "善良"),
    alignedRole: paint(roleName),
    alignedSeat: paint(seat),
  };
};

const isForOpposingTwin = id =>
  id === "eviltwin_reconfig_to_twin" || id === "eviltwin_to_good";

const twinCards = (overrides, stage) =>
  overrides?.screens?.["eviltwin." + stage]?.common?.cards;

export const buildEvilTwinTaskPresetCards = ({
  libraryCards = [],
  task = null,
  copyOverrides = {},
  players = [],
  roles = null,
} = {}) => {
  if (!task || !["introduce", "notifyRoleChange"].includes(task.stage)) {
    return [];
  }
  const sourceIdx = task.sourcePlayerIndex;
  const twinIdx = task.twinPlayerIndex;
  const sourcePlayer = sourceIdx >= 0 ? players[sourceIdx] : null;
  const twinPlayer = twinIdx >= 0 ? players[twinIdx] : null;
  if (!sourcePlayer || !twinPlayer) return [];

  const evilTwinSeat = formatSeat(players, sourceIdx);
  const twinSeat = formatSeat(players, twinIdx);
  const sourceAlignment = task.sourceAlignment || getPlayerAlignment(sourcePlayer);
  const twinAlignment = task.targetAlignment || getPlayerAlignment(twinPlayer);
  const twinRole =
    (twinPlayer.role?.id && twinPlayer.role) ||
    getRoleFromMap(roles, task.newRoleId);
  const evilTwinRole =
    getRoleFromMap(roles, "eviltwin") ||
    (sourcePlayer.role?.id === "eviltwin" ? sourcePlayer.role : null);

  const buildCard = (id, storytellerNote) => {
    const card = findTemplate(libraryCards, id);
    if (!card) return null;
    const toTwin = isForOpposingTwin(id);
    const role = toTwin ? evilTwinRole : twinRole;
    const seat = toTwin ? evilTwinSeat : twinSeat;
    const variables = {
      goodTwinSeat: twinSeat,
      evilTwinSeat,
      actorSeat: evilTwinSeat,
      targetPlayers: seat,
      ...alignedVariables(
        toTwin ? sourceAlignment : twinAlignment,
        role?.name || (toTwin ? "镜像双子" : task.newRoleName || "新角色"),
        seat,
      ),
    };
    return makePresetCard({
      ...card,
      sourceCardId: id,
      content: interpolateCueContent(card.content, variables),
      roles: mergeUniqueRoles(
        card.showTokens ? [role] : [],
        resolveCueTokenRoles(card.tokenRoles, roles),
      ),
      storytellerNote,
      badge: task.stage === "notifyRoleChange" ? "即时通知" : "双子互认",
    });
  };
  const changed = task.stage === "notifyRoleChange";
  const refs = twinCards(copyOverrides, task.stage) ?? twinTaskDefaults[task.stage];
  return refs.map(({ id }) => {
    const note = isForOpposingTwin(id)
      ? `向新对立双子（${twinSeat}）展示镜像双子`
      : changed
        ? `向镜像双子（${evilTwinSeat}）展示对立双子的新角色：${twinRole?.name || task.newRoleName || "新角色"}`
        : `向镜像双子（${evilTwinSeat}）展示新对立双子及其角色`;
    return buildCard(id, note);
  }).filter(Boolean);
};

const getRoleFromMap = (roles, roleId) => {
  if (!roleId || !roles) return null;
  if (typeof roles.get === "function") return roles.get(roleId) || null;
  return roles[roleId] || null;
};

export const resolveCueTokenRoles = (tokenRoleIds = [], roles = null) => {
  if (!Array.isArray(tokenRoleIds) || !tokenRoleIds.length || !roles) return [];
  const seen = new Set();
  const resolved = [];
  tokenRoleIds.forEach((roleId) => {
    const role = getRoleFromMap(roles, roleId);
    if (!role || !role.id || seen.has(role.id)) return;
    seen.add(role.id);
    resolved.push(role);
  });
  return resolved;
};

const mergeUniqueRoles = (...roleLists) => {
  const seen = new Set();
  const merged = [];
  roleLists.forEach((list) => {
    (list || []).forEach((role) => {
      if (!role || !role.id || seen.has(role.id)) return;
      seen.add(role.id);
      merged.push(role);
    });
  });
  return merged;
};

const makePresetCard = ({
  id,
  title,
  content,
  icon = "🃏",
  fontSize = 56,
  roles = [],
  storytellerNote = "",
  badge = "本步推荐",
  sourceCardId = "",
  defaultActive = false,
}) => ({
  id: sourceCardId ? `bound_${id || sourceCardId}` : `preset_${id}`,
  sourceCardId,
  title,
  content,
  icon,
  fontSize,
  roles: roles.filter((role) => role && role.id),
  storytellerNote,
  badge,
  defaultActive: Boolean(defaultActive),
  isPreset: true,
});

export const getDefaultStepPresetIndex = (cards = []) => {
  if (!Array.isArray(cards) || !cards.length) return 0;
  const idx = cards.findIndex((card) => Boolean(card?.defaultActive));
  return idx >= 0 ? idx : 0;
};

const isBarberSwapTemplateCard = (card) =>
  Boolean(
    card &&
      (card.showTokens ||
        (typeof card.content === "string" &&
          card.content.includes("{{targetRole}}"))),
  );

const buildDefaultBarberWakeCard = (roles = null, storytellerNote = "") => {
  const barberRole = getRoleFromMap(roles, "barber");
  return makePresetCard({
    id: "barber_wake",
    title: "理发师",
    content: "理发师已死亡\n可选择两名玩家交换角色",
    icon: "💈",
    fontSize: 48,
    roles: barberRole ? [barberRole] : [],
    storytellerNote: storytellerNote || "唤醒恶魔，确认是否交换两名玩家的角色",
  });
};

const policyNote = (step) => {
  if (!step) return "";
  if (step.informationPolicy === "false") {
    return "涡流生效：请向镇民展示错误信息（玩家屏不会显示本提示）";
  }
  if (step.informationPolicy === "arbitrary") {
    return "当前醉酒或中毒：可自由选择真/假卡片（玩家屏不会显示本提示）";
  }
  return "";
};

const resolveStepNight = (step, night) => {
  if (Number(night) > 0) return Number(night);
  const match = String(step?.id || "").match(/otherNight-(\d+)/);
  return match ? Number(match[1]) || 1 : 1;
};

const buildStepRuntimeContext = ({
  edition,
  step,
  players = [],
  bluffs = [],
  roles = null,
  selection = null,
  setup = null,
  roleStates = null,
  night = null,
}) => {
  const selectedPlayers = (selection?.playerIndexes || []).filter(
    (idx) => idx >= 0 && idx < players.length,
  );
  const selectedRole = getRoleFromMap(roles, selection?.characterId);
  const selectedGoodRole = getRoleFromMap(
    roles,
    selection?.characterSlots?.good,
  );
  const selectedEvilRole = getRoleFromMap(
    roles,
    selection?.characterSlots?.evil,
  );
  const validBluffs = step?.recognitionKey
    ? []
    : (bluffs || []).filter((role) => role && role.id);
  const demonSeats = players
    .map((player, idx) =>
      player?.role?.team === "demon" ? formatSeat(players, idx) : "",
    )
    .filter(Boolean);
  const minionSeats = step?.isPoppyGrowerMasked
    ? []
    : players
        .map((player, idx) =>
          player?.role?.team === "minion" && player.role.id !== "marionette"
            ? formatSeat(players, idx)
            : "",
        )
        .filter(Boolean);

  const twinIdx = getEvilTwinPlayerIndex(players);
  const goodTwinSeat =
    twinIdx >= 0 ? formatSeat(players, twinIdx) : "（未标记善良双子）";
  const evilTwinSeat =
    step?.roleId === "eviltwin" && step.sourcePlayerIndex >= 0
      ? formatSeat(players, step.sourcePlayerIndex)
      : "（未找到镜像双子）";
  const lunaticIndex = players.findIndex(
    (p) => getPlayerRealRoleId(p, roles) === "lunatic",
  );
  const lunaticSeat =
    lunaticIndex >= 0 ? formatSeat(players, lunaticIndex) : "（未找到疯子）";
  const { puppet, minions: configuredLunaticMinionIndexes } = getLunaticTeam({
    players, roles, edition, setup,
  });
  const lunaticMarionetteSeat = puppet >= 0 ? formatSeat(players, puppet) : "";
  const lunaticMinionSeatsList = configuredLunaticMinionIndexes.map((idx) =>
    formatSeat(players, idx),
  );
  const lunaticMinionSeats = lunaticMinionSeatsList.length
    ? lunaticMinionSeatsList.join("、")
    : "他们";
  const configuredLunaticBluffs = (setup?.lunaticBluffIds || [])
    .map((id) => getRoleFromMap(roles, id))
    .filter((role) => role && role.id);
  const lunaticBluffs = configuredLunaticBluffs.length
    ? configuredLunaticBluffs
    : validBluffs;
  const inPlayOutsiders = getInPlayOutsiders(players, roles);
  const inPlayOutsiderRoles = mergeUniqueRoles(
    inPlayOutsiders.map((o) => o.role).filter(Boolean),
  );
  const inPlayOutsiderNames = Array.from(
    new Set(inPlayOutsiders.map((o) => o.roleName).filter(Boolean)),
  );
  const outsiderRoles = inPlayOutsiderNames.length
    ? inPlayOutsiderNames.join(" / ")
    : "无";

  const sourcePlayer =
    step?.sourcePlayerIndex >= 0 ? players[step.sourcePlayerIndex] : null;
  const currentDemonRole =
    (step?.roleId === "scarletwoman" && sourcePlayer?.role?.team === "demon"
      ? sourcePlayer.role
      : null) ||
    players.find((player) => !player?.isDead && player?.role?.team === "demon")
      ?.role ||
    players.find((player) => player?.role?.team === "demon")?.role ||
    null;

  const tbInfo = step?.roleId
    ? computeTbInfoHelper({ step, players, roles, selection })
    : null;

  let contextRoles = [];
  if (step?.roleId === "demon-info") {
    contextRoles = validBluffs;
  } else if (step?.roleId === "lunatic") {
    contextRoles = lunaticBluffs;
  } else if (selectedRole) {
    contextRoles = [selectedRole];
  } else if (step?.roleId === "eviltwin") {
    const twinRole = twinIdx >= 0 ? players[twinIdx]?.role : null;
    if (twinRole && twinRole.id) contextRoles = [twinRole];
  } else if (step?.roleId === "dreamer") {
    const pickedRoles = [selectedGoodRole, selectedEvilRole].filter(Boolean);
    if (pickedRoles.length) {
      contextRoles = pickedRoles;
    } else if (selectedPlayers.length && step.informationPolicy === "true") {
      const realRole = players[selectedPlayers[0]]?.role;
      if (realRole && realRole.id) contextRoles = [realRole];
    }
  } else if (step?.roleId === "snakecharmer") {
    const resolved =
      selection?.followUpNotify?.kind === "snakecharmer"
        ? selection.followUpNotify
        : null;
    if (resolved?.stage === "newDemon" && resolved.newDemonRoleId) {
      const demonRole = getRoleFromMap(roles, resolved.newDemonRoleId);
      if (demonRole) contextRoles = [demonRole];
    } else if (resolved?.newCharmerRoleId) {
      const charmerRole = getRoleFromMap(roles, resolved.newCharmerRoleId);
      if (charmerRole) contextRoles = [charmerRole];
    }
  } else if (step?.roleId === "fanggu") {
    const fangguRole = getRoleFromMap(roles, "fanggu");
    if (fangguRole) {
      contextRoles = [fangguRole];
    }
  } else if (step?.roleId === "barber" && selectedPlayers.length === 2) {
    contextRoles = selectedPlayers
      .map((idx) => players[idx]?.role)
      .filter((role) => role && role.id);
  } else if (step?.roleId === "undertaker" && tbInfo?.executedRole) {
    contextRoles = [tbInfo.executedRole];
  } else if (step?.roleId === "grandmother" && selectedPlayers.length) {
    const id = getPlayerRealRoleId(players[selectedPlayers[0]], roles);
    contextRoles = [getRoleFromMap(roles, id)].filter(Boolean);
  } else if (step?.roleId === "godfather") {
    contextRoles = inPlayOutsiderRoles;
  } else if (step?.roleId === "ravenkeeper" && tbInfo?.targetRole) {
    contextRoles = [tbInfo.targetRole];
  } else if (step?.roleId === "scarletwoman" && currentDemonRole) {
    contextRoles = [currentDemonRole];
  } else if (step?.roleId === "yinyangshi") {
    const slots = selection?.characterSlots || {};
    if (roles && validYinyangshi(step, slots, players, roles)) {
      contextRoles = (step.action?.characterSlots || [])
        .map((slot) => getRoleFromMap(roles, slots[slot.key]))
        .filter((role) => role && role.id);
    }
  } else if (step?.roleId === "pixie" && selectedPlayers.length) {
    const pickedRole = players[selectedPlayers[0]]?.role;
    if (pickedRole && pickedRole.id) contextRoles = [pickedRole];
  }

  if (step?.isRoleChangeNotify && sourcePlayer?.role) {
    contextRoles = [sourcePlayer.role];
  }

  const targetRoleText =
    selectedRole?.name ||
    (contextRoles.length === 1 ? contextRoles[0].name : "") ||
    (step?.roleId === "ravenkeeper" ? "（请先点选目标）" : "（请填写角色）");

  const formatSageSeatPair = (indexes = []) => {
    if (!Array.isArray(indexes) || indexes.length !== 2) return "";
    return [...indexes]
      .sort((a, b) => a - b)
      .map((idx) => `${idx + 1}号`)
      .join(" / ");
  };

  const sageSeats =
    step?.roleId === "sage" ? formatSageSeatPair(selectedPlayers) : "";

  let answer = "0";
  let shugenjaDirection = "";
  let generalSignal = "";
  if (step?.roleId === "shugenja") {
    const options = directions(
      players,
      step.sourcePlayerIndex,
      step.informationPolicy,
      roles,
    );
    shugenjaDirection = SHUGENJA_DIRECTIONS.includes(selection?.secretWord)
      ? selection.secretWord
      : options.length === 1
      ? options[0]
      : "";
    answer = shugenjaDirection;
  } else if (step?.roleId === "general") {
    generalSignal = GENERAL_SIGNALS.includes(selection?.secretWord)
      ? selection.secretWord
      : "";
    answer = generalSignal;
  } else if (step?.roleId === "langzhong") {
    answer = selection?.secretWord?.trim() || "";
  } else if (typeof tbInfo?.referenceNumber === "number") {
    answer = String(Math.max(0, tbInfo.referenceNumber));
  } else if (typeof tbInfo?.baseAnswer === "boolean") {
    answer = tbInfo.baseAnswer ? "是" : "否";
  }

  const orderedSelectedPlayers =
    step?.roleId === "dianxiaoer"
      ? [...selectedPlayers].sort((a, b) => a - b)
      : selectedPlayers;
  const nightwatchmanFollowUp =
    step?.roleId === "nightwatchman" &&
    selection?.followUpNotify?.kind === "nightwatchman"
      ? selection.followUpNotify
      : null;
  const actorIndex =
    nightwatchmanFollowUp &&
    Number.isInteger(nightwatchmanFollowUp.actorIndex) &&
    nightwatchmanFollowUp.actorIndex >= 0
      ? nightwatchmanFollowUp.actorIndex
      : step?.sourcePlayerIndex;
  let jugglerRecord;
  if (step?.roleId === "juggler") {
    const key = getPlayerKey(players[actorIndex], actorIndex);
    jugglerRecord = roleStates?.[key]?.jugglerRecords?.find(
      (record) => record.day === night - 1,
    );
    answer = String(jugglerRecord?.count ?? 0);
  }
  const actorSeat =
    Number.isInteger(actorIndex) && actorIndex >= 0
      ? formatSeat(players, actorIndex)
      : "";

  const variables = {
    dayNumber: String(Math.min(night, 5)),
    targetRole: targetRoleText,
    goodRole: selectedGoodRole?.name || "（未选善良角色）",
    evilRole: selectedEvilRole?.name || "（未选邪恶角色）",
    bluffs: validBluffs.length
      ? validBluffs.map((role) => role.name).join(" / ")
      : "（未配置伪装）",
    demonSeats: demonSeats.length ? demonSeats.join("、") : "（未找到恶魔）",
    marionetteSeat: Number.isInteger(step?.marionetteIndex)
      ? formatSeat(players, step.marionetteIndex)
      : "",
    actorSeat,
    minionSeats: minionSeats.length ? minionSeats.join("、") : "（未找到爪牙）",
    targetPlayers: orderedSelectedPlayers.length
      ? orderedSelectedPlayers.map((idx) => formatSeat(players, idx)).join("、")
      : "（未点选目标）",
    sageSeats,
    goodTwinSeat,
    evilTwinSeat,
    lunaticSeat,
    lunaticMinionSeats,
    lunaticMarionetteSeat,
    lunaticAttackSeats: (() => {
      const seats = getLunaticAttackIndexes(players, roles).map((idx) =>
        formatSeat(players, idx),
      );
      if (seats.length) return seats.join("、");
      return didLunaticChooseNoTargetTonight({
        players,
        roles,
        roleStates,
        night: resolveStepNight(step, night),
      })
        ? "没有选择目标"
        : "";
    })(),
    outsiderRoles,
    currentDemon: currentDemonRole?.name || "（未找到恶魔）",
    answer,
  };

  const noteParts = [];
  if (step?.roleId === "juggler") {
    noteParts.push(jugglerRecord
      ? "按身份猜中 " + answer + " 项，特殊判定或醉毒可编辑数字"
      : "未记录猜测，可编辑数字");
  }
  if (["clockmaker", "oracle", "seamstress"].includes(step?.roleId) && tbInfo)
    noteParts.push(tbInfo.headline, ...tbInfo.interferences);
  if (step?.roleId === "minion-info" && demonSeats.length) {
    noteParts.push(`恶魔座位：${demonSeats.join("、")}`);
  }
  if (step?.roleId === "demon-info") {
    if (lunaticIndex >= 0) {
      noteParts.push(`疯子座位：${lunaticSeat}（请先告知真恶魔）`);
    }
    if (minionSeats.length)
      noteParts.push(`爪牙座位：${minionSeats.join("、")}`);
    if (validBluffs.length) {
      noteParts.push(`伪装：${validBluffs.map((r) => r.name).join(" / ")}`);
    }
  }
  if (step?.roleId === "lunatic") {
    if (lunaticMinionSeatsList.length) {
      noteParts.push(`疯子假爪牙：${lunaticMinionSeatsList.join("、")}`);
    }
    if (lunaticMarionetteSeat) {
      noteParts.push(`疯子假提线木偶：${lunaticMarionetteSeat}`);
    }
    if (configuredLunaticBluffs.length) {
      noteParts.push(
        `疯子假伪装：${configuredLunaticBluffs.map((r) => r.name).join(" / ")}`,
      );
    }
    if (demonSeats.length && lunaticIndex >= 0) {
      noteParts.push(
        `告知真恶魔（${demonSeats.join("、")}）疯子是 ${lunaticSeat}`,
      );
    }
  }
  if (step?.roleId === "dreamer" && selectedPlayers.length) {
    const realRole = players[selectedPlayers[0]]?.role;
    if (realRole?.name) {
      noteParts.push(`目标真实角色：${realRole.name}`);
    }
  }
  if (step?.roleId === "sage" && selectedPlayers.length === 2) {
    const sortedPlayers = [...selectedPlayers]
      .sort((a, b) => a - b)
      .map((idx) => formatSeat(players, idx))
      .join(" / ");
    noteParts.push(`已选展示：${sortedPlayers}`);
  }
  if (step?.roleId === "godfather") {
    noteParts.push(
      inPlayOutsiderNames.length
        ? `在场外来者：${inPlayOutsiderNames.join(" / ")}`
        : "本局无外来者在场",
    );
  }
  if (step?.roleId === "ravenkeeper" && tbInfo?.headline) {
    noteParts.push(tbInfo.headline);
  }
  const pNote = policyNote(step);
  if (pNote) noteParts.push(pNote);

  return {
    selectedPlayers,
    selectedRole,
    selectedGoodRole,
    selectedEvilRole,
    validBluffs,
    demonSeats,
    minionSeats,
    lunaticIndex,
    lunaticSeat,
    lunaticMinionSeatsList,
    configuredLunaticBluffs,
    lunaticBluffs,
    contextRoles,
    shugenjaDirection,
    generalSignal,
    nightwatchmanFollowUp,
    variables,
    storytellerNote: noteParts.join("；"),
  };
};

export const interpolateCueContent = (content = "", variables = {}) =>
  String(content || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (full, key) =>
    Object.prototype.hasOwnProperty.call(variables, key)
      ? variables[key]
      : full,
  );

export const buildBluffsCueCard = ({
  bluffs = [],
  libraryCards = [],
  roles = null,
} = {}) => {
  const validBluffs = (bluffs || []).filter((role) => role && role.id);
  const bluffsText = validBluffs.length
    ? validBluffs.map((role) => role.name).join(" / ")
    : "（未配置伪装）";
  const configuredCard =
    (!validBluffs.length && findTemplate(libraryCards, "bluffs_empty")) ||
    (libraryCards || []).find((card) => card && card.id === "absent") ||
    (libraryCards || []).find(
      (card) =>
        card &&
        Array.isArray(card.boundRoles) &&
        card.boundRoles.includes("demon-info") &&
        card.showTokens,
    );

  let content = "";
  if (validBluffs.length) {
    const rawContent = configuredCard?.content
      ? interpolateCueContent(configuredCard.content, { bluffs: bluffsText })
      : "以下三名角色不在场";
    content =
      rawContent.trim() === "以下三名角色不在场" && validBluffs.length !== 3
        ? "以下角色不在场"
        : rawContent;
  } else {
    content = interpolateCueContent(configuredCard?.content, { bluffs: bluffsText });
  }

  const fixedTokenRoles = resolveCueTokenRoles(
    configuredCard?.tokenRoles,
    roles,
  );
  const mergedRoles = mergeUniqueRoles(
    configuredCard?.showTokens === false ? [] : validBluffs,
    fixedTokenRoles,
  );

  return makePresetCard({
    id: "demon_bluffs_fullscreen",
    sourceCardId: configuredCard?.id || "absent",
    title: configuredCard?.title || "不在场角色",
    content,
    icon: configuredCard?.icon || "❌",
    fontSize: configuredCard?.fontSize || 52,
    roles: mergedRoles,
    storytellerNote: validBluffs.length
      ? `已带出魔典恶魔伪装：${bluffsText}`
      : "尚未配置恶魔伪装角色",
    badge: "恶魔伪装",
  });
};

/**
 * Generate context-aware player-facing cue cards for the current night step.
 * 1) User-configured cards bound to the current role/step take top priority,
 *    with dynamic {{variables}} and optional <Token> medallions resolved live.
 * 2) If no card is bound to this role/step, falls back to built-in smart presets.
 */
export const buildStepPresetCards = ({
  copyOverrides = {},
  phase,
  step,
  players = [],
  bluffs = [],
  roles = null,
  selection = null,
  libraryCards = [],
  wokeTonightPlayerIndexes = [],
  edition = null,
  setup = null,
  roleStates = null,
  night = null,
}) => {
  if (!step || !step.roleId) return [];
  if (step.action?.storytellerChooses) return [];

  const resolvedNight = resolveStepNight(step, night);
  const ctx = buildStepRuntimeContext({
    edition,
    step,
    players,
    bluffs,
    roles,
    selection,
    setup,
    roleStates,
    night: resolvedNight,
  });

  const buildLunaticRevealToDemonCard = ({
    templateCard = null,
    defaultActive = false,
  } = {}) => {
    const lunaticRole = getRoleFromMap(roles, "lunatic");
    const fixedRoles = templateCard
      ? resolveCueTokenRoles(templateCard.tokenRoles, roles)
      : [];
    const cardRoles = mergeUniqueRoles(
      fixedRoles,
      !templateCard || templateCard.showTokens ? [lunaticRole] : [],
    );
    const content = templateCard?.content
      ? interpolateCueContent(templateCard.content, ctx.variables)
      : `<span style="color: #d89454">${ctx.lunaticSeat}</span>\n是<span style="color: #4b7db4">疯子</span>`;
    const note = ctx.demonSeats.length
      ? `唤醒真恶魔（${ctx.demonSeats.join("、")}）告知疯子是 ${
          ctx.lunaticSeat
        }`
      : `告知真恶魔疯子是 ${ctx.lunaticSeat}`;
    return makePresetCard({
      id: templateCard?.id || "lunatic_reveal_to_demon",
      sourceCardId: templateCard?.id || "lunatic_reveal_to_demon",
      title: templateCard?.title || "告知真恶魔疯子",
      content,
      icon: templateCard?.icon || "😵",
      fontSize: templateCard?.fontSize || 50,
      roles: cardRoles,
      storytellerNote: note,
      badge: templateCard ? "角色绑定" : "本步推荐",
      defaultActive,
    });
  };

  const buildLunaticAttackToDemonCard = ({
    stepRoleId = step.roleId,
    attackSeats = "",
    noTarget = false,
    defaultActive = true,
  } = {}) => {
    const templateCard = (libraryCards || []).find(
      (card) => card && card.id === "lunatic_attack_to_demon",
    );
    const lunaticRole = getRoleFromMap(roles, "lunatic");
    const fixedRoles = templateCard
      ? resolveCueTokenRoles(templateCard.tokenRoles, roles)
      : [];
    const cardRoles = mergeUniqueRoles(
      fixedRoles,
      !templateCard || templateCard.showTokens ? [lunaticRole] : [],
    );
    const displayTarget = noTarget ? "没有选择目标" : attackSeats;
    const rawTemplate = templateCard?.content;
    const content = rawTemplate
      ? interpolateCueContent(rawTemplate, {
          ...ctx.variables,
          lunaticChoice: noTarget ? "" : "选择了",
          lunaticAttackSeats: displayTarget,
        })
      : noTarget
        ? '疯子\n<span style="color: #d64545">没有选择目标</span>'
        : `疯子选择了\n<span style="color: #d64545">${attackSeats}</span>`;
    return makePresetCard({
      id: `${stepRoleId}_lunatic_attacks`,
      sourceCardId: templateCard?.id || "lunatic_attack_to_demon",
      title: templateCard?.title || "告知恶魔疯子目标",
      content,
      icon: templateCard?.icon || "🤪",
      fontSize: templateCard?.fontSize || 48,
      roles: cardRoles,
      storytellerNote: noTarget
        ? "先向真恶魔展示疯子今晚没有选择目标，再让真恶魔行动"
        : `先向真恶魔展示疯子今晚的选择（${attackSeats}），再让真恶魔行动`,
      badge: templateCard ? "角色绑定" : "本步推荐",
      defaultActive,
    });
  };

  const appendDemonStepLunaticAttackCard = (targetCards) => {
    if (
      step.team !== "demon" ||
      step.roleId === "demon-info" ||
      step.roleId === "lunatic" ||
      step.isRoleChangeNotify
    ) {
      return;
    }
    const alreadyHasCard = targetCards.some(
      (c) =>
        c &&
        (c.id === `preset_${step.roleId}_lunatic_attacks` ||
          c.id === `bound_${step.roleId}_lunatic_attacks`),
    );
    if (alreadyHasCard) return;
    const lunaticAttacks = getLunaticAttackIndexes(players, roles);
    const lunaticNoTarget =
      !lunaticAttacks.length &&
      didLunaticChooseNoTargetTonight({
        players,
        roles,
        roleStates,
        night: resolvedNight,
      });
    if (!lunaticAttacks.length && !lunaticNoTarget) return;
    const seats = lunaticAttacks.length
      ? lunaticAttacks.map((idx) => formatSeat(players, idx)).join("、")
      : "";
    targetCards.push(
      buildLunaticAttackToDemonCard({
        stepRoleId: step.roleId,
        attackSeats: seats,
        noTarget: lunaticNoTarget,
        defaultActive: true,
      }),
    );
  };

  const appendDemonInfoLunaticCards = (targetCards, revealTemplate = null) => {
    if (ctx.lunaticIndex < 0) return;
    targetCards.push(
      buildLunaticRevealToDemonCard({
        templateCard: revealTemplate || null,
        defaultActive: false,
      }),
    );
    const nonTravelers = players.filter(
      (p) => p.role?.team !== "traveler",
    ).length;
    const evalInfo = evaluateLunaticNight({
      players,
      night: 1,
      nonTravelers,
      edition,
      roles,
    });
    const lunaticAttacks = getLunaticAttackIndexes(players, roles);
    if (evalInfo.perceivedDemonId === "pukka" && lunaticAttacks.length) {
      const attackSeats = lunaticAttacks
        .map((idx) => formatSeat(players, idx))
        .join("、");
      targetCards.push(
        buildLunaticAttackToDemonCard({
          stepRoleId: "demon-info",
          attackSeats,
          defaultActive: false,
        }),
      );
    }
  };

  // 1) Check configured cards bound to this role/step
  const matchRoleIds = new Set([step.roleId]);
  if (step.sourceRoleId && step.sourceRoleId !== "marionette")
    matchRoleIds.add(step.sourceRoleId);

  // An explicit empty list means unlink all. Keep the game's timing and selection
  // checks below even when a storyteller overrides the default role bindings.
  const configuredRefs = step.roleId === "eviltwin"
    ? twinCards(copyOverrides, "first")
    : step.roleId === "cerenovus" && selection?.followUpNotify?.kind === "cerenovus"
      ? copyOverrides?.screens?.["cerenovus.followUp"]?.common?.cards
      : !selection?.followUpNotify && copyOverrides?.screens?.[step.roleId + "." + phase]?.common?.cards;
  const candidates = configuredRefs
    ? configuredRefs.map(({ id }) => findTemplate(libraryCards, id)).filter(Boolean)
    : libraryCards || [];
  const boundCards = candidates.filter(
    (card) =>
      (configuredRefs || card.boundRoles?.some((roleId) => matchRoleIds.has(roleId))) &&
      (step.roleId === "eviltwin" && configuredRefs || !twinTaskIds.has(card.id)) &&
      !(card.id === "chambermaid_num" && ctx.selectedPlayers.length !== 2) &&
      card.id !== "bluffs_empty" &&
      !(step.recognitionKey && (card.id === "absent" || card.content?.includes("{{bluffs}}"))) &&
      !(step.roleId === "exorcist" &&
        (card.id === "exorcist_notify_demon") !== (selection?.followUpNotify?.kind === "exorcist")) &&
      !(step.roleId === "cerenovus" &&
        (card.id === "mad_as") !== (selection?.followUpNotify?.kind === "cerenovus")) &&
      !(card.id === "imp_starpass_notify" && !isImpSelfTarget(step, ctx.selectedPlayers[0])) &&
      !(step.roleId === "librarian" &&
        card.id === (selection?.librarianZeroOutsiders ? "librarian_info" : "librarian_zero")) &&
      (step.action?.soloOffer
        ? card.id === "lilmonsta_offer"
        : card.id !== "lilmonsta_offer") &&
      !(
        step.roleId === "demon-info" &&
        !ctx.minionSeats.length &&
        (["minions", "custom_1796916176162_z10s"].includes(card.id) ||
          card.content?.includes("{{minionSeats}}"))
      ),
  );

  if (configuredRefs && !boundCards.length) return [];
  if (step.action?.soloOffer && !boundCards.length) {
    boundCards.push(projectCards.cards.find((card) => card.id === "lilmonsta_offer"));
  }
  if (step.roleId === "lunatic" && ctx.variables.lunaticMarionetteSeat && !boundCards.length) {
    boundCards.push(...projectCards.cards.filter((card) => card.boundRoles?.includes("lunatic")));
  }

  // Older saved cue libraries may predate these steps.
  if (
    !boundCards.length &&
    (step.isRoleChangeNotify || step.roleId === "noble")
  ) {
    const fallback = projectCards.cards.find((card) =>
      card.boundRoles?.includes(step.roleId),
    );
    if (fallback) boundCards.push(fallback);
  }

  const buildSnakeCharmerPresetCards = () => {
    const resolved =
      selection?.followUpNotify?.kind === "snakecharmer"
        ? selection.followUpNotify
        : null;
    const screen = activeSnakeScreen(step, selection?.followUpNotify);
    if (!screen) return [];
    const templates = screenCards(screen, copyOverrides,
      phase || (resolvedNight > 1 ? "otherNight" : "firstNight"),
      [...libraryCards, ...projectCards.cards]);
    if (!resolved) return templates.map((card, index) => makePresetCard({
      ...card, sourceCardId: card.id, defaultActive: index === 0,
      content: interpolateCueContent(card.content, {
        actorSeat: ctx.variables.actorSeat, targetPlayers: ctx.variables.targetPlayers,
      }),
      roles: resolveCueTokenRoles(card.tokenRoles, roles),
    }));
    const isPhilosopher = step.sourceRoleId === "philosopher";
    const actorIndex =
      typeof resolved.actorIndex === "number"
        ? resolved.actorIndex
        : step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
    const targetIndex =
      typeof resolved.targetIndex === "number" ? resolved.targetIndex : -1;
    const newDemonRole =
      getRoleFromMap(roles, resolved.newDemonRoleId) ||
      players[actorIndex]?.role ||
      null;
    const newDemonAlignment = resolved.newDemonAlignment || "evil";
    const fallbackCharmerRoleId = isPhilosopher
      ? "philosopher"
      : step.sourceRoleId || "snakecharmer";
    const newCharmerRole =
      getRoleFromMap(
        roles,
        resolved.newCharmerRoleId || fallbackCharmerRoleId,
      ) ||
      players[targetIndex]?.role ||
      null;
    const newCharmerAlignment = resolved.newCharmerAlignment || "good";

    if (!newDemonRole?.id) return [];

    const toNewDemon = resolved.stage === "newDemon";
    const role = toNewDemon ? newDemonRole : newCharmerRole;
    const alignment = toNewDemon ? newDemonAlignment : newCharmerAlignment;
    const charmerName = newCharmerRole?.name || (isPhilosopher ? "哲学家" : "舞蛇人");
    const roleName = role?.name || charmerName;
    const alignmentName = alignment === "evil" ? "邪恶" : "善良";
    const actorSeat = actorIndex >= 0 ? formatSeat(players, actorIndex) : `原${charmerName}`;
    const targetSeat = targetIndex >= 0 ? formatSeat(players, targetIndex) : "原恶魔";
    return templates.map((card, index) => makePresetCard({
      ...card,
      sourceCardId: card.id,
      title: !toNewDemon && card.title === "中毒的舞蛇人"
        ? `中毒的${charmerName}`
        : card.title,
      content: interpolateCueContent(card.content, {
        ...ctx.variables,
        ...alignedVariables(alignment, roleName, toNewDemon ? actorSeat : targetSeat),
      }),
      roles: mergeUniqueRoles(
        card.showTokens ? [role] : [],
        resolveCueTokenRoles(card.tokenRoles, roles),
      ),
      storytellerNote: toNewDemon
        ? `展示给原${charmerName}（${actorSeat}），现为${alignmentName}的${roleName}`
        : `唤醒原恶魔（${targetSeat}）展示，现为${alignmentName}且中毒的${roleName}`,
      badge: "角色绑定",
      defaultActive: index === 0,
    }));
  };

  if (boundCards.length) {
    if (step.roleId === "yinyangshi") {
      const slots = selection?.characterSlots || {};
      if (!roles || !validYinyangshi(step, slots, players, roles)) return [];
    }
    if (step.roleId === "nightwatchman") {
      if (!ctx.nightwatchmanFollowUp) return [];
      const targetIdx =
        Number.isInteger(ctx.nightwatchmanFollowUp.targetIndex) &&
        ctx.nightwatchmanFollowUp.targetIndex >= 0
          ? ctx.nightwatchmanFollowUp.targetIndex
          : ctx.selectedPlayers[0];
      const wakeNote =
        Number.isInteger(targetIdx) && targetIdx >= 0
          ? `唤醒${targetIdx + 1}号玩家`
          : "";
      return boundCards.map((card, idx) => {
        const dynamicRoles = card.showTokens ? ctx.contextRoles : [];
        const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
        const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
        return makePresetCard({
          id: card.id,
          sourceCardId: card.id,
          title: card.title,
          content: interpolateCueContent(card.content, ctx.variables),
          icon: card.icon || "🔦",
          fontSize: card.fontSize || 50,
          roles: cardRoles,
          storytellerNote: wakeNote || ctx.storytellerNote,
          badge: "角色绑定",
          defaultActive: idx === 0,
        });
      });
    }
    if (step.roleId === "shugenja" && !ctx.shugenjaDirection) return [];
    if (step.roleId === "general" && !ctx.generalSignal) return [];
    if (
      step.roleId === "langzhong" &&
      (ctx.selectedPlayers.length !== 1 || !selection?.secretWord?.trim())
    ) {
      return [];
    }
    if (step.roleId === "dianxiaoer" && ctx.selectedPlayers.length !== 2) {
      return [];
    }
    if (step.roleId === "highpriestess" && ctx.selectedPlayers.length !== 1) {
      return [];
    }
    if (step.roleId === "pixie" && !ctx.contextRoles.length) return [];
    if (step.roleId === "alchemist" && !ctx.selectedRole?.id) return [];
    if (
      (step.roleId === "steward" || step.roleId === "bingbi") &&
      ctx.selectedPlayers.length !== 1
    ) {
      return [];
    }
    if (
      step.type === "bountyhunter-evil" ||
      step.type === "lilmonsta-kill" ||
      step.type === "typhon-setup"
    ) {
      return [];
    }
    if (step.type === "bountyhunter-known") {
      if (ctx.selectedPlayers.length !== 1) return [];
      const infoCards = boundCards.filter(
        (card) => card.id !== "bountyhunter_evil_notify",
      );
      if (infoCards.length) {
        return infoCards.map((card, idx) =>
          makePresetCard({
            id: card.id,
            sourceCardId: card.id,
            title: card.title,
            content: interpolateCueContent(card.content, ctx.variables),
            icon: card.icon || "🎯",
            fontSize: card.fontSize || 44,
            roles: resolveCueTokenRoles(card.tokenRoles, roles),
            storytellerNote: ctx.storytellerNote,
            badge: "角色绑定",
            defaultActive: idx === 0,
          }),
        );
      }
    }
    if (step.type === "bountyhunter-notify") {
      const notifyCards = boundCards.filter(
        (card) => card.id === "bountyhunter_evil_notify",
      );
      if (notifyCards.length) {
        return notifyCards.map((card, idx) =>
          makePresetCard({
            id: card.id,
            sourceCardId: card.id,
            title: card.title,
            content: interpolateCueContent(card.content, ctx.variables),
            icon: card.icon || "👎",
            fontSize: card.fontSize || 54,
            roles: resolveCueTokenRoles(card.tokenRoles, roles),
            storytellerNote: ctx.storytellerNote,
            badge: "角色绑定",
            defaultActive: idx === 0,
          }),
        );
      }
    }
    if (step.roleId === "snakecharmer") {
      return buildSnakeCharmerPresetCards();
    }
    if (step.roleId === "fanggu") {
      const followUp =
        selection?.followUpNotify?.kind === "fanggu"
          ? selection.followUpNotify
          : null;
      const isFangguFollowUp = Boolean(followUp);
      const stageCards = boundCards.filter((card) =>
        isFangguFollowUp
          ? card.id === "fanggu_jump"
          : card.id !== "fanggu_jump",
      );
      if (stageCards.length) {
        const targetIdx = isFangguFollowUp
          ? Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0
            ? followUp.targetIndex
            : ctx.selectedPlayers[0]
          : -1;
        const wakeNote =
          isFangguFollowUp && Number.isInteger(targetIdx) && targetIdx >= 0
            ? `唤醒 ${formatSeat(players, targetIdx)}，展示此卡`
            : ctx.storytellerNote;
        const result = stageCards.map((card, idx) => {
          const dynamicRoles =
            isFangguFollowUp && card.showTokens ? ctx.contextRoles : [];
          const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
          const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
          return makePresetCard({
            id: card.id,
            sourceCardId: card.id,
            title: card.title,
            content: interpolateCueContent(card.content, ctx.variables),
            icon: card.icon || "😈",
            fontSize: card.fontSize || 52,
            roles: cardRoles,
            storytellerNote: wakeNote,
            badge: "角色绑定",
            defaultActive: idx === 0,
          });
        });
        if (!isFangguFollowUp) {
          appendDemonStepLunaticAttackCard(result);
        }
        return result;
      }
      if (!isFangguFollowUp) {
        const result = [];
        appendDemonStepLunaticAttackCard(result);
        return result;
      }
    }
    if (step.roleId === "widow") {
      const isWidowFollowUp = selection?.followUpNotify?.kind === "widow";
      const widowRole = getRoleFromMap(roles, "widow");
      const pickedIdx =
        isWidowFollowUp &&
        Array.isArray(selection?.playerIndexes) &&
        selection.playerIndexes.length === 1 &&
        Number.isInteger(selection.playerIndexes[0])
          ? selection.playerIndexes[0]
          : -1;
      const knowsIdx =
        pickedIdx >= 0 ? pickedIdx : getWidowKnowsPlayerIndex(players, roles);
      const knowsLabel =
        knowsIdx >= 0 ? formatSeat(players, knowsIdx) : "一名善良玩家";
      const stageCards = boundCards.filter((card) =>
        isWidowFollowUp
          ? card.id === "widow_in_play"
          : card.id !== "widow_in_play",
      );
      if (stageCards.length) {
        return stageCards.map((card, idx) => {
          const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
          const dynamicRoles =
            isWidowFollowUp && card.showTokens && widowRole ? [widowRole] : [];
          const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
          return makePresetCard({
            id: card.id,
            sourceCardId: card.id,
            title: card.title,
            content: interpolateCueContent(card.content, ctx.variables),
            icon: card.icon || "🕷️",
            fontSize: card.fontSize || (isWidowFollowUp ? 50 : 58),
            roles: cardRoles,
            storytellerNote: isWidowFollowUp
              ? `唤醒善良玩家（${knowsLabel}）展示此卡`
              : "先向寡妇展示魔典，让她指认中毒目标",
            badge: "角色绑定",
            defaultActive: idx === 0,
          });
        });
      }
    }
    if (step.roleId === "barber") {
      const wakeCards = boundCards.filter(
        (card) => !isBarberSwapTemplateCard(card),
      );
      const swapTemplateCards = boundCards.filter((card) =>
        isBarberSwapTemplateCard(card),
      );
      const barberPresets = wakeCards.map((card) => {
        const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
        return makePresetCard({
          id: card.id,
          sourceCardId: card.id,
          title: card.title,
          content: interpolateCueContent(card.content, ctx.variables),
          icon: card.icon || "💈",
          fontSize: card.fontSize || 48,
          roles: fixedRoles,
          storytellerNote: ctx.storytellerNote,
          badge: "角色绑定",
        });
      });

      if (!barberPresets.length) {
        barberPresets.push(
          buildDefaultBarberWakeCard(roles, ctx.storytellerNote),
        );
      }

      if (ctx.selectedPlayers.length === 2 && swapTemplateCards.length) {
        const p1Index = ctx.selectedPlayers[0];
        const p2Index = ctx.selectedPlayers[1];
        const p1 = players[p1Index];
        const p2 = players[p2Index];
        const swapPairs = [
          {
            suffix: "1",
            recipientIndex: p1Index,
            newRole: p2?.role?.id ? p2.role : null,
            note: "理发师交换后通知第一位玩家",
          },
          {
            suffix: "2",
            recipientIndex: p2Index,
            newRole: p1?.role?.id ? p1.role : null,
            note: "理发师交换后通知第二位玩家",
          },
        ];
        let markedDefaultSwap = false;
        swapTemplateCards.forEach((card) => {
          const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
          swapPairs.forEach((pair) => {
            const dynamicRoles =
              card.showTokens && pair.newRole ? [pair.newRole] : [];
            const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
            const pairVars = {
              ...ctx.variables,
              targetRole: pair.newRole?.name || "（新角色）",
              targetPlayers: formatSeat(players, pair.recipientIndex),
            };
            const isDefaultSwap = !markedDefaultSwap;
            markedDefaultSwap = true;
            barberPresets.push(
              makePresetCard({
                id: `${card.id}_swap_${pair.suffix}`,
                sourceCardId: card.id,
                title: `告知 ${formatSeat(players, pair.recipientIndex)}`,
                content: interpolateCueContent(card.content, pairVars),
                icon: card.icon || "💈",
                fontSize: card.fontSize || 48,
                roles: cardRoles,
                storytellerNote: ctx.storytellerNote
                  ? `${pair.note}；${ctx.storytellerNote}`
                  : pair.note,
                badge: "角色绑定",
                defaultActive: isDefaultSwap,
              }),
            );
          });
        });
      }

      return barberPresets;
    }

    const orderedCards = [...boundCards];
    if (step.roleId === "chambermaid" && ctx.selectedPlayers.length === 2) {
      const info = calculateChambermaidInfo({
        players,
        targetIndexes: ctx.selectedPlayers,
        wokePlayerIndexes: wokeTonightPlayerIndexes,
        roles,
      });
      ctx.variables.answer = String(info.count);
      const index = orderedCards.findIndex((card) => card.id === "chambermaid_num");
      if (index > 0) orderedCards.unshift(...orderedCards.splice(index, 1));
    }

    if (step.roleId === "lunatic") {
      const nonTravelers = players.filter(
        (p) => p.role?.team !== "traveler",
      ).length;
      const isFirstNight = Boolean(step.id?.startsWith("firstNight"));
      const evalInfo = evaluateLunaticNight({
        players,
        night: isFirstNight ? 1 : 2,
        nonTravelers,
        edition,
        roles,
      });
      const hasPuppet = Boolean(ctx.variables.lunaticMarionetteSeat);
      const filteredCards = orderedCards.filter((card) => {
        if (card.id === "lunatic_marionette") {
          return hasPuppet && evalInfo.showFakeMinionsAndBluffs;
        }
        if (card.id === "lunatic_to_demon" && hasPuppet && !ctx.lunaticMinionSeatsList.length) {
          return false;
        }
        if (
          card.id === "lunatic_reveal_to_demon" ||
          card.id === "lunatic_attack_to_demon"
        ) {
          return false;
        }
        if (
          (card.id === "lunatic_to_demon" ||
            card.id === "lunatic_fake_bluffs") &&
          !evalInfo.showFakeMinionsAndBluffs
        ) {
          return false;
        }
        return true;
      });
      // Old libraries append newly merged defaults after the bluff card.
      const puppetPos = filteredCards.findIndex((c) => c.id === "lunatic_marionette");
      const bluffPos = filteredCards.findIndex((c) => c.id === "lunatic_fake_bluffs");
      if (bluffPos >= 0 && puppetPos > bluffPos) {
        filteredCards.splice(bluffPos, 0, filteredCards.splice(puppetPos, 1)[0]);
      }
      const result = [];
      filteredCards.forEach((card) => {
        const dynamicRoles = card.showTokens && card.id !== "lunatic_marionette"
          ? ctx.contextRoles : [];
        const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
        const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
        let rawContent = card.content;
        if (
          card.id === "lunatic_fake_bluffs" &&
          typeof rawContent === "string" &&
          rawContent.trim() === "以下三名角色不在场" &&
          cardRoles.length > 0 &&
          cardRoles.length !== 3
        ) {
          rawContent = "以下角色不在场";
        }
        result.push(
          makePresetCard({
            id: card.id,
            sourceCardId: card.id,
            title: card.title,
            content: interpolateCueContent(rawContent, ctx.variables),
            icon: card.icon || "😵",
            fontSize: card.fontSize || 50,
            roles: cardRoles,
            storytellerNote: ctx.storytellerNote,
            badge: "角色绑定",
          }),
        );
      });
      return result;
    }

    const evilTwinRole =
      step.roleId === "eviltwin" ? getRoleFromMap(roles, "eviltwin") : null;

    const builtBoundCards = orderedCards.map((card) => {
      let dynamicRoles = card.showTokens ? ctx.contextRoles : [];
      let variables = ctx.variables;
      if (step.roleId === "eviltwin") {
        const toTwin = isForOpposingTwin(card.id);
        if (toTwin && card.showTokens) dynamicRoles = evilTwinRole ? [evilTwinRole] : [];
        const index = toTwin ? step.sourcePlayerIndex : getEvilTwinPlayerIndex(players);
        const player = players[index];
        if (player?.role) {
          const seat = formatSeat(players, index);
          variables = {
            ...variables, targetPlayers: seat,
            ...alignedVariables(getPlayerAlignment(player, roles), player.role.name, seat),
          };
        }
      }
      const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
      const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
      let rawContent = card.content;
      if (
        step.roleId === "dreamer" &&
        card.id === "dreamer_pair" &&
        typeof rawContent === "string" &&
        rawContent.includes("（点击编辑填假角色）")
      ) {
        rawContent = rawContent
          .replace("{{targetRole}}", "{{goodRole}}")
          .replace("（点击编辑填假角色）", "{{evilRole}}");
      }
      return makePresetCard({
        id: card.id,
        sourceCardId: card.id,
        title: card.title,
        content: interpolateCueContent(rawContent, variables),
        icon: card.icon || "🃏",
        fontSize: card.fontSize || 52,
        roles: cardRoles,
        storytellerNote: ctx.storytellerNote,
        badge: "角色绑定",
      });
    });

    if (step.roleId === "demon-info" && ctx.lunaticIndex >= 0) {
      const revealTemplate = (libraryCards || []).find(
        (card) => card && card.id === "lunatic_reveal_to_demon",
      );
      appendDemonInfoLunaticCards(builtBoundCards, revealTemplate || null);
    }

    appendDemonStepLunaticAttackCard(builtBoundCards);

    return builtBoundCards;
  }

  // 2) Fallback built-in smart presets when no custom card is bound
  const cards = [];
  const {
    selectedPlayers,
    selectedRole,
    validBluffs,
    demonSeats,
    minionSeats,
  } = ctx;
  const note = policyNote(step);

  switch (step.roleId) {
    case "marionette":
      return [
        makePresetCard({
          id: "marionette_reveal",
          title: "提线木偶",
          content: ctx.variables.marionetteSeat + "是你的提线木偶",
          roles: resolveCueTokenRoles(["marionette"], roles),
        }),
      ];
    case "minion-info": {
      cards.push(
        makePresetCard({
          id: "minion_info_demon",
          title: "恶魔信息",
          content: "他是恶魔",
          icon: "😈",
          fontSize: 64,
          storytellerNote: demonSeats.length
            ? `恶魔座位：${demonSeats.join("、")}（配合手势指向）`
            : "请配合手势指向恶魔座位",
        }),
      );
      if (demonSeats.length) {
        cards.push(
          makePresetCard({
            id: "minion_info_demon_seat",
            title: "恶魔信息（含座位）",
            content: `他是恶魔\n<span style="color: #d64545">${demonSeats.join(
              "、",
            )}</span>`,
            icon: "😈",
            fontSize: 54,
            storytellerNote: "如不方便打手势，可直接展示含座位号版本",
          }),
        );
      }
      break;
    }

    case "demon-info": {
      const bluffNames = validBluffs.map((role) => role.name).join(" / ");
      if (minionSeats.length)
        cards.push(
          makePresetCard({
            id: "demon_info_minions",
            title: "爪牙信息",
            content:
              minionSeats.length === 1 ? "他是你的爪牙" : "他们是你的爪牙",
            icon: "👹",
            fontSize: 62,
            storytellerNote: minionSeats.length
              ? `爪牙座位：${minionSeats.join(
                  "、",
                )}（亮牌后可左滑直接切到不在场角色）`
              : "请配合手势指向爪牙",
          }),
        );
      if (step.recognitionKey) break;
      cards.push(
        makePresetCard({
          id: "demon_info_bluffs",
          title: "不在场角色",
          content: validBluffs.length
            ? "以下三名角色不在场"
            : "以下三名角色不在场\n（尚未在魔典左下角配置伪装）",
          icon: "❌",
          fontSize: 48,
          roles: validBluffs,
          storytellerNote: validBluffs.length
            ? `已自动带出魔典伪装：${bluffNames}`
            : "可在魔典左下角先选好 3 个恶魔伪装角色，此处会自动展示圆牌",
        }),
      );
      appendDemonInfoLunaticCards(cards, null);
      break;
    }

    case "eviltwin": {
      const twinIdx = getEvilTwinPlayerIndex(players);
      const twinPlayer = twinIdx >= 0 ? players[twinIdx] : null;
      const evilTwinRole = getRoleFromMap(roles, "eviltwin");
      const actorIdx = step.sourcePlayerIndex;
      const actorPlayer = actorIdx >= 0 ? players[actorIdx] : null;
      const twinColor = getAlignmentColor(getPlayerAlignment(twinPlayer));
      const actorColor = getAlignmentColor(getPlayerAlignment(actorPlayer));
      if (twinPlayer && twinPlayer.role?.id) {
        cards.push(
          makePresetCard({
            id: "eviltwin_to_evil",
            title: "告知镜像双子",
            content: `你的对立双子是\n<span style="color: ${twinColor}">${formatSeat(
              players,
              twinIdx,
            )}</span>`,
            icon: "👯",
            fontSize: 48,
            roles: [twinPlayer.role],
            storytellerNote: `给镜像双子（${formatSeat(
              players,
              actorIdx,
            )}）展示对立双子及其角色`,
          }),
        );
        cards.push(
          makePresetCard({
            id: "eviltwin_to_good",
            title: "告知对立双子",
            content: `你的对立双子是\n<span style="color: ${actorColor}">${formatSeat(
              players,
              actorIdx,
            )}</span>`,
            icon: "👯",
            fontSize: 48,
            roles: evilTwinRole ? [evilTwinRole] : [],
            storytellerNote: `给对立双子（${formatSeat(
              players,
              twinIdx,
            )}）展示镜像双子`,
          }),
        );
      } else {
        cards.push(
          makePresetCard({
            id: "eviltwin_generic",
            title: "镜像双子互认",
            content: "你们是对立双子",
            icon: "👯",
            fontSize: 56,
            storytellerNote: "展示彼此座位与角色标记",
          }),
        );
      }
      break;
    }

    case "cerenovus": {
      const followUp =
        selection?.followUpNotify?.kind === "cerenovus"
          ? selection.followUpNotify
          : null;
      if (!followUp) break;
      const role =
        (followUp.characterId && roles?.get(followUp.characterId)) ||
        selectedRole;
      const targetIdx =
        Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0
          ? followUp.targetIndex
          : selectedPlayers[0];
      const targetText = Number.isInteger(targetIdx) && targetIdx >= 0
        ? `唤醒${formatSeat(players, targetIdx)}`
        : "可在魔典中先点选目标与角色，会自动生成带圆牌的洗脑卡";
      cards.push(
        makePresetCard({
          id: "cerenovus_mad",
          title: "洗脑师提示",
          content: role
            ? `你被洗脑为：\n<span style="color: #d89454">${role.name}</span>`
            : "你被洗脑为：\n（请编辑填写善良角色）",
          icon: "🧠",
          fontSize: 52,
          roles: role ? [role] : [],
          storytellerNote: targetText,
        }),
      );
      break;
    }

    case "pithag": {
      const targetText = selectedPlayers.length
        ? `变更目标：${formatSeat(players, selectedPlayers[0])}`
        : "选定目标与新角色后自动带出圆牌";
      cards.push(
        makePresetCard({
          id: "pithag_change",
          title: "角色变更通知",
          content: selectedRole
            ? `你是\n<span style="color: #7a6b8e">${selectedRole.name}</span>`
            : "你的新角色是：\n（请编辑填写角色）",
          icon: "🧙",
          fontSize: 54,
          roles: selectedRole ? [selectedRole] : [],
          storytellerNote: targetText,
        }),
      );
      break;
    }

    case "snakecharmer": {
      cards.push(...buildSnakeCharmerPresetCards());
      break;
    }

    case "fanggu": {
      const followUp =
        selection?.followUpNotify?.kind === "fanggu"
          ? selection.followUpNotify
          : null;
      if (!followUp) break;
      const fangguRole = getRoleFromMap(roles, "fanggu");
      const targetIdx =
        Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0
          ? followUp.targetIndex
          : selectedPlayers[0];
      cards.push(
        makePresetCard({
          id: "fanggu_jump",
          title: "外来接方古",
          content: `你现在是<span style="color: #d64545">邪恶</span>的<span style="color: #d64545">方古</span>`,
          icon: "😈",
          fontSize: 52,
          roles: fangguRole ? [fangguRole] : [],
          storytellerNote:
            Number.isInteger(targetIdx) && targetIdx >= 0
              ? `唤醒 ${formatSeat(players, targetIdx)}，展示此卡`
              : "唤醒新方古，展示此卡",
          defaultActive: true,
        }),
      );
      break;
    }

    case "barber": {
      cards.push(buildDefaultBarberWakeCard(roles, note));
      if (selectedPlayers.length === 2) {
        const p1 = players[selectedPlayers[0]];
        const p2 = players[selectedPlayers[1]];
        cards.push(
          makePresetCard({
            id: "barber_swap_1",
            title: `告知 ${formatSeat(players, selectedPlayers[0])}`,
            content: `你现在的角色是\n<span style="color: #d89454">${
              p2?.role?.name || "（新角色）"
            }</span>`,
            icon: "💈",
            fontSize: 48,
            roles: p2?.role?.id ? [p2.role] : [],
            storytellerNote: "理发师交换后通知第一位玩家",
            defaultActive: true,
          }),
        );
        cards.push(
          makePresetCard({
            id: "barber_swap_2",
            title: `告知 ${formatSeat(players, selectedPlayers[1])}`,
            content: `你现在的角色是\n<span style="color: #d89454">${
              p1?.role?.name || "（新角色）"
            }</span>`,
            icon: "💈",
            fontSize: 48,
            roles: p1?.role?.id ? [p1.role] : [],
            storytellerNote: "理发师交换后通知第二位玩家",
          }),
        );
      }
      break;
    }

    case "flowergirl":
    case "towncrier": {
      cards.push(
        makePresetCard({
          id: `${step.roleId}_yes`,
          title: "回答：是",
          content: `<span style="color: #5a9d6f">是</span>`,
          icon: "✅",
          fontSize: 80,
          storytellerNote: note || "亮给玩家表示“是”",
        }),
        makePresetCard({
          id: `${step.roleId}_no`,
          title: "回答：否",
          content: `<span style="color: #d64545">否</span>`,
          icon: "❌",
          fontSize: 80,
          storytellerNote: note || "亮给玩家表示“否”",
        }),
      );
      break;
    }

    case "seamstress": {
      cards.push(
        makePresetCard({
          id: "seamstress_same",
          title: "同阵营（是）",
          content: `<span style="color: #5a9d6f">是</span>\n他们属于同一阵营`,
          icon: "🧵",
          fontSize: 54,
          storytellerNote: note || "亮给玩家表示同阵营",
        }),
        makePresetCard({
          id: "seamstress_diff",
          title: "不同阵营（否）",
          content: `<span style="color: #d64545">否</span>\n他们属于不同阵营`,
          icon: "🧵",
          fontSize: 54,
          storytellerNote: note || "亮给玩家表示不同阵营",
        }),
      );
      break;
    }

    case "clockmaker": {
      cards.push(
        makePresetCard({
          id: "clockmaker_num",
          title: "钟表匠数字",
          content: `<span style="color: #d8b26e">${ctx.variables.answer}</span>`,
          icon: "⏱️",
          fontSize: 64,
          storytellerNote: note || "可点击“编辑此卡”修改最终数字后全屏亮牌",
        }),
      );
      break;
    }

    case "oracle": {
      cards.push(
        makePresetCard({
          id: "oracle_num",
          title: "神谕者数字",
          content: `<span style="color: #d8b26e">${ctx.variables.answer}</span>`,
          icon: "🔮",
          fontSize: 54,
          storytellerNote: note || "可点击“编辑此卡”修改最终数字后全屏亮牌",
        }),
      );
      break;
    }

    case "mathematician":
    case "juggler": {
      cards.push(
        makePresetCard({
          id: `${step.roleId}_num`,
          title: `${step.roleName}数字`,
          content: `<span style="color: #d8b26e">${ctx.variables.answer}</span>`,
          icon: "🔢",
          fontSize: 60,
          storytellerNote: note || "可点击“编辑此卡”修改最终数字后全屏亮牌",
        }),
      );
      break;
    }

    case "yinyangshi": {
      const slots = selection?.characterSlots || {};
      if (!roles || !validYinyangshi(step, slots, players, roles)) return [];
      const shown = step.action.characterSlots.map((slot) => roles.get(slots[slot.key]));
      return [makePresetCard({
        id: "yinyangshi_roles", title: "阴阳师信息", content: "其中有且只有两个角色在场",
        roles: shown, storytellerNote: note,
      })];
    }
    case "nightwatchman": {
      const followUp =
        selection?.followUpNotify?.kind === "nightwatchman"
          ? selection.followUpNotify
          : null;
      if (!followUp) return [];
      const actorIdx =
        Number.isInteger(followUp.actorIndex) && followUp.actorIndex >= 0
          ? followUp.actorIndex
          : step.sourcePlayerIndex;
      const targetIdx =
        Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0
          ? followUp.targetIndex
          : selectedPlayers[0];
      return [makePresetCard({
        id: "nightwatchman_reveal", title: "守夜人",
        content: (actorIdx + 1) + "号是守夜人",
        roles: [roles.get("nightwatchman")],
        storytellerNote: "唤醒" + (targetIdx + 1) + "号玩家",
        defaultActive: true,
      })];
    }
    case "dreamer": {
      const targetPlayer = selectedPlayers.length
        ? players[selectedPlayers[0]]
        : null;
      const realRole = targetPlayer?.role?.id ? targetPlayer.role : null;
      const goodRole = ctx.selectedGoodRole;
      const evilRole = ctx.selectedEvilRole;
      const dreamerRoles = [goodRole, evilRole].filter(Boolean);
      const goodName = goodRole?.name || "（未选善良角色）";
      const evilName = evilRole?.name || "（未选邪恶角色）";
      cards.push(
        makePresetCard({
          id: "dreamer_pair",
          title: "筑梦师信息",
          content: `该玩家可能是：\n<span style="color: #4b7db4">${goodName}</span> / <span style="color: #d64545">${evilName}</span>`,
          icon: "🌙",
          fontSize: 44,
          roles: dreamerRoles,
          storytellerNote:
            note ||
            (realRole
              ? `目标真实角色：${realRole.name}`
              : "请先点选目标并选择善良角色与邪恶角色"),
        }),
      );
      break;
    }

    case "sage": {
      const sageSeats = ctx.variables.sageSeats;
      cards.push(
        makePresetCard({
          id: "sage_info",
          title: "贤者信息",
          content: sageSeats
            ? `<span style="color: #d8b26e">${sageSeats}</span>\n其中一名是杀死你的恶魔`
            : "其中一名是杀死你的恶魔",
          icon: "🦉",
          fontSize: sageSeats ? 48 : 52,
          storytellerNote:
            ctx.storytellerNote ||
            note ||
            "请先点选两名玩家，或亮牌后配合手势指向",
        }),
      );
      break;
    }

    case "washerwoman":
    case "librarian":
    case "investigator": {
      const roleIcon =
        step.roleId === "washerwoman"
          ? "🧺"
          : step.roleId === "librarian"
          ? "📚"
          : "🔎";
      const color = step.roleId === "investigator" ? "#d64545" : "#4b7db4";
      if (step.roleId === "librarian" && selection?.librarianZeroOutsiders) {
        cards.push(
          makePresetCard({
            id: "librarian_zero",
            title: "场无外来者",
            content: `<span style="color: #d8b26e">0</span>`,
            icon: roleIcon,
            fontSize: 54,
            storytellerNote: note || "向图书管理员展示本局没有外来者在场",
            defaultActive: true,
          }),
        );
        break;
      }
      const seatText = selectedPlayers.length
        ? selectedPlayers.map((idx) => formatSeat(players, idx)).join(" / ")
        : "这两名玩家";
      const roleName = selectedRole?.name || "（请选择角色）";
      cards.push(
        makePresetCard({
          id: `${step.roleId}_info`,
          title: `${step.roleName}信息`,
          content: `<span style="color: #d8b26e">${seatText}</span>\n其中一名是 <span style="color: ${color}">${roleName}</span>`,
          icon: roleIcon,
          fontSize: 44,
          roles: selectedRole ? [selectedRole] : [],
          storytellerNote:
            note ||
            (selectedRole
              ? `展示角色圆牌：${selectedRole.name}`
              : "请先选择两名玩家和一个角色"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "chef": {
      const info = computeTbInfoHelper({ step, players, roles, selection });
      const refNum = Math.max(0, info?.referenceNumber ?? 0);
      cards.push(
        makePresetCard({
          id: "chef_num",
          title: `数字 ${refNum}（参考）`,
          content: `<span style="color: #d8b26e">${refNum}</span>`,
          icon: "👨‍🍳",
          fontSize: 58,
          storytellerNote: [info?.headline, note].filter(Boolean).join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "empath": {
      const info = computeTbInfoHelper({ step, players, roles, selection });
      const refNum = Math.max(0, info?.referenceNumber ?? 0);
      cards.push(
        makePresetCard({
          id: "empath_num",
          title: `数字 ${refNum}（参考）`,
          content: `<span style="color: #d8b26e">${refNum}</span>`,
          icon: "💗",
          fontSize: 56,
          storytellerNote: [info?.headline, info?.detail, note]
            .filter(Boolean)
            .join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "fortuneteller": {
      const info = computeTbInfoHelper({ step, players, roles, selection });
      const isYes = info?.baseAnswer === true;
      const isNo = info?.baseAnswer === false;
      cards.push(
        makePresetCard({
          id: "fortuneteller_yes",
          title: isYes ? "回答：是（参考）" : "回答：是",
          content: `<span style="color: #5a9d6f">是</span>\n他们之中有恶魔`,
          icon: "🔮",
          fontSize: 56,
          storytellerNote: [info?.headline, note].filter(Boolean).join("；"),
          defaultActive: isYes,
        }),
        makePresetCard({
          id: "fortuneteller_no",
          title: isNo ? "回答：否（参考）" : "回答：否",
          content: `<span style="color: #d64545">否</span>\n他们之中没有恶魔`,
          icon: "🔮",
          fontSize: 56,
          storytellerNote: [info?.headline, note].filter(Boolean).join("；"),
          defaultActive: isNo,
        }),
      );
      break;
    }

    case "undertaker": {
      const info = computeTbInfoHelper({ step, players, roles, selection });
      const role = info?.executedRole || null;
      const roleName = info?.executedRoleName || "（无处决角色）";
      cards.push(
        makePresetCard({
          id: "undertaker_info",
          title: "送葬者信息",
          content: `今天被处决的玩家是\n<span style="color: #d8b26e">${roleName}</span>`,
          icon: "⚰️",
          fontSize: 48,
          roles: role ? [role] : [],
          storytellerNote: [info?.headline, note].filter(Boolean).join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "shugenja":
    case "general":
    case "langzhong":
    case "dianxiaoer": {
      let content = "";
      if (step.roleId === "shugenja") {
        const options = directions(
          players,
          step.sourcePlayerIndex,
          step.informationPolicy,
          roles,
        );
        content = SHUGENJA_DIRECTIONS.includes(selection?.secretWord)
          ? selection.secretWord
          : options.length === 1
          ? options[0]
          : "";
      } else if (step.roleId === "general") {
        content = GENERAL_SIGNALS.includes(selection?.secretWord)
          ? selection.secretWord
          : "";
      } else if (step.roleId === "langzhong" && selectedPlayers.length === 1) {
        content = selection?.secretWord?.trim();
      } else if (step.roleId === "dianxiaoer" && selectedPlayers.length === 2) {
        content =
          [...selectedPlayers]
            .sort((a, b) => a - b)
            .map((i) => formatSeat(players, i))
            .join("、") + " 是善良玩家";
      }
      if (content)
        cards.push(
          makePresetCard({
            id: step.roleId + "_info",
            title: step.roleName + "信息",
            content,
            storytellerNote: note,
            fontSize: 44,
            defaultActive: true,
          }),
        );
      break;
    }
    case "highpriestess":
    case "pixie":
    case "alchemist": {
      const role = step.roleId === "alchemist"
        ? getRoleFromMap(roles, selection.characterId)
        : players[selectedPlayers[0]]?.role;
      const point = step.roleId === "highpriestess";
      if (point ? selectedPlayers.length !== 1 : !role?.id) break;
      cards.push(makePresetCard({
        id: step.roleId + "_info",
        title: step.roleName + "信息",
        content: point ? "请与" + formatSeat(players, selectedPlayers[0]) + "交流" : role.name,
        roles: point ? [] : [role],
        storytellerNote: note,
        fontSize: 44,
        defaultActive: true,
      }));
      break;
    }
    case "steward":
    case "bingbi": {
      if (selectedPlayers.length !== 1) break;
      const alignment = step.action.learnAlignment === "good" ? "善良" : "邪恶";
      cards.push(
        makePresetCard({
          id: `${step.roleId}_info`,
          title: `${step.roleName}信息`,
          content: `${formatSeat(players, selectedPlayers[0])} 是${alignment}玩家`,
          icon: "☞",
          storytellerNote: note,
          fontSize: 44,
          defaultActive: true,
        }),
      );
      break;
    }
    case "bountyhunter": {
      if (step.type === "bountyhunter-notify") {
        cards.push(
          makePresetCard({
            id: "bountyhunter_evil_notify",
            title: "赏金猎人转邪恶通知",
            content: '你现在是<span style="color: #d64545">邪恶</span>阵营',
            icon: "👎",
            storytellerNote: note,
            fontSize: 54,
            defaultActive: true,
          }),
        );
      } else if (
        step.type === "bountyhunter-known" &&
        selectedPlayers.length === 1
      ) {
        cards.push(
          makePresetCard({
            id: "bountyhunter_info",
            title: "赏金猎人信息",
            content: `<span style="color: #d64545">${formatSeat(players, selectedPlayers[0])}</span>是<span style="color: #d64545">邪恶</span>玩家`,
            icon: "🎯",
            storytellerNote: note,
            fontSize: 44,
            defaultActive: true,
          }),
        );
      }
      break;
    }
    case "lilmonsta": {
      if (step.type === "lilmonsta-hold") {
        cards.push(
          makePresetCard({
            id: "lilmonsta_hold",
            title: "小怪宝照看投票",
            content:
              '请共同指向一名玩家\n由他今晚照看<span style="color: #d64545">小怪宝</span>',
            icon: "👾",
            roles: resolveCueTokenRoles(["lilmonsta"], roles),
            storytellerNote: note,
            fontSize: 46,
            defaultActive: true,
          }),
        );
      }
      break;
    }
    case "ravenkeeper": {
      const info = computeTbInfoHelper({ step, players, roles, selection });
      const role = info?.targetRole || null;
      const roleName = info?.targetRoleName || "（请先点选目标）";
      cards.push(
        makePresetCard({
          id: "ravenkeeper_info",
          title: "守鸦人信息",
          content: `该玩家的角色是\n<span style="color: #d8b26e">${roleName}</span>`,
          icon: "🐦",
          fontSize: 48,
          roles: role ? [role] : [],
          storytellerNote: [info?.headline, note].filter(Boolean).join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "imp": {
      const impRole = getRoleFromMap(roles, "imp");
      const targetIdx = selectedPlayers[0];
      if (isImpSelfTarget(step, targetIdx)) {
        const heirIdx = selection?.impSecondaryIndex ?? -1;
        const heirLabel =
          heirIdx >= 0 && players[heirIdx]
            ? formatSeat(players, heirIdx)
            : "新小恶魔";
        cards.push(
          makePresetCard({
            id: "imp_starpass_notify",
            title: "传位新小恶魔",
            content: `你是\n<span style="color: #d64545">小恶魔</span>\n你是邪恶的`,
            icon: "😈",
            fontSize: 52,
            roles: impRole ? [impRole] : [],
            storytellerNote: `唤醒接班爪牙（${heirLabel}）展示此卡`,
            defaultActive: true,
          }),
        );
      }
      break;
    }

    case "scarletwoman": {
      const impRole = getRoleFromMap(roles, "imp");
      const targetPlayer =
        step.sourcePlayerIndex >= 0 ? players[step.sourcePlayerIndex] : null;
      const demonRole =
        (targetPlayer?.role?.team === "demon" && targetPlayer.role) || impRole;
      cards.push(
        makePresetCard({
          id: "scarletwoman_new_demon",
          title: "红唇女郎接班",
          content: `你是\n<span style="color: #d64545">${
            demonRole?.name || "小恶魔"
          }</span>`,
          icon: "💋",
          fontSize: 54,
          roles: demonRole ? [demonRole] : [],
          storytellerNote: "唤醒已接班的红唇女郎，展示“你是”与恶魔角色标记",
          defaultActive: true,
        }),
      );
      break;
    }

    case "spy": {
      cards.push(
        makePresetCard({
          id: "spy_grimoire",
          title: "间谍查看魔典",
          content: "请查看魔典",
          icon: "🕵️",
          fontSize: 60,
          storytellerNote: "将魔典界面展示给间谍查看",
          defaultActive: true,
        }),
      );
      break;
    }

    case "chambermaid": {
      const info = calculateChambermaidInfo({
        players,
        targetIndexes: selectedPlayers,
        wokePlayerIndexes: wokeTonightPlayerIndexes,
        roles,
      });
      const detail = info.targets.length
        ? info.targets
            .map((t) => `${t.label}（${t.woke ? "已唤醒" : "未唤醒"}）`)
            .join("、")
        : "请先在魔典点选两名存活玩家";
      const hasTwoTargets = info.targets.length === 2;
      const num = hasTwoTargets ? info.count : 0;
      cards.push(
        makePresetCard({
          id: "chambermaid_num",
          title: hasTwoTargets ? `唤醒人数：${num}（参考）` : "唤醒人数：0",
          content: `<span style="color: #d8b26e">${num}</span>`,
          icon: "🧹",
          fontSize: 54,
          storytellerNote: [detail, ...info.notes, note]
            .filter(Boolean)
            .join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "balloonist": {
      const info = getBalloonistCandidates({ players, roles });
      const targetIdx = selectedPlayers[0];
      const targetSeat =
        targetIdx !== undefined && targetIdx >= 0
          ? formatSeat(players, targetIdx)
          : "（请点选一名玩家）";
      const availableLabel = info.availableTeams
        .map((t) => BALLOONIST_TEAM_LABELS[t] || t)
        .join("、");
      const balloonistHint = info.lastSeen
        ? `上晚得知：${info.lastSeen.label}（${
            info.lastSeen.teamLabel || "未知"
          }）；今晚须选其他类型：${availableLabel}`
        : `首夜可任选一名玩家（可选类型：${availableLabel}）`;
      cards.push(
        makePresetCard({
          id: "balloonist_point",
          title: "气球驾驶员得知玩家",
          content: `今晚你得知的玩家是\n<span style="color: #4b7db4">${targetSeat}</span>`,
          icon: "🎈",
          fontSize: 50,
          storytellerNote: [balloonistHint, note].filter(Boolean).join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "amnesiac": {
      cards.push(
        makePresetCard({
          id: "amnesiac_wake",
          title: "失忆者夜间互动",
          content: "请选择或接收你的失忆者信息",
          icon: "❓",
          fontSize: 52,
          storytellerNote: ["按说书人预设的失忆者能力执行互动", note]
            .filter(Boolean)
            .join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "grandmother": {
      const targetIdx = selectedPlayers[0];
      const targetPlayer =
        targetIdx !== undefined && targetIdx >= 0 ? players[targetIdx] : null;
      const targetSeat = targetPlayer
        ? formatSeat(players, targetIdx)
        : "（请先点选孙子）";
      const targetRole =
        selectedRole || (targetPlayer?.role?.id ? targetPlayer.role : null);
      cards.push(
        makePresetCard({
          id: "grandmother_grandchild",
          title: "祖母得知孙子",
          content: `你的孙子是\n<span style="color: #4b7db4">${targetSeat}</span>`,
          icon: "👵",
          fontSize: 50,
          roles: targetRole ? [targetRole] : [],
          storytellerNote: [
            targetPlayer
              ? `指向 ${targetSeat} 并展示角色「${targetRole?.name || ""}」`
              : "在魔典中点选一名善良玩家作为孙子后自动带出圆牌",
            note,
          ]
            .filter(Boolean)
            .join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "exorcist": {
      const followUp =
        selection?.followUpNotify?.kind === "exorcist"
          ? selection.followUpNotify
          : null;
      if (!followUp) break;
      const exorcistRole = getRoleFromMap(roles, "exorcist");
      const actorIdx =
        Number.isInteger(followUp.actorIndex) && followUp.actorIndex >= 0
          ? followUp.actorIndex
          : step.sourcePlayerIndex;
      const actorSeat =
        actorIdx >= 0 ? formatSeat(players, actorIdx) : "（驱魔人）";
      const targetIdx =
        Number.isInteger(followUp.targetIndex) && followUp.targetIndex >= 0
          ? followUp.targetIndex
          : selectedPlayers[0];
      cards.push(
        makePresetCard({
          id: "exorcist_notify_demon",
          title: "告知恶魔被驱魔",
          content: `该角色的能力对你生效\n<span style="color: #4b7db4">${actorSeat}</span>`,
          icon: "✝️",
          fontSize: 48,
          roles: exorcistRole ? [exorcistRole] : [],
          storytellerNote: `唤醒恶魔（${formatSeat(
            players,
            targetIdx,
          )}），展示驱魔人标记并指向 ${actorSeat}，恶魔今晚不行动`,
          defaultActive: true,
        }),
      );
      break;
    }

    case "godfather": {
      const outsiders = getInPlayOutsiders(players, roles);
      const outsiderRoles = outsiders.map((o) => o.role).filter(Boolean);
      const outsiderNames = outsiders.map((o) => o.roleName).join(" / ");
      cards.push(
        makePresetCard({
          id: "godfather_outsiders",
          title: "教父得知在场外来者",
          content: outsiders.length ? "以下外来者在场" : "本局无外来者在场",
          icon: "🎩",
          fontSize: 52,
          roles: outsiderRoles,
          storytellerNote: [
            outsiders.length
              ? `在场外来者：${outsiderNames}`
              : "向教父示意本局没有外来者在场",
            note,
          ]
            .filter(Boolean)
            .join("；"),
          defaultActive: true,
        }),
      );
      break;
    }

    case "lunatic": {
      const nonTravelers = players.filter(
        (p) => p.role?.team !== "traveler",
      ).length;
      const evalInfo = evaluateLunaticNight({
        players,
        night: step.id?.startsWith("firstNight") ? 1 : 2,
        nonTravelers,
        edition,
        roles,
      });
      if (evalInfo.showFakeMinionsAndBluffs) {
        cards.push(
          makePresetCard({
            id: "lunatic_fake_bluffs",
            title: "向疯子展示伪装（7人+）",
            content: "这些角色不在场",
            icon: "🎭",
            fontSize: 54,
            roles: validBluffs,
            storytellerNote: "7人及以上局向疯子展示任意“爪牙”与3个善良伪装角色",
          }),
        );
      }
      break;
    }

    case "widow": {
      const isWidowFollowUp = selection?.followUpNotify?.kind === "widow";
      const widowRole = getRoleFromMap(roles, "widow");
      const pickedIdx =
        isWidowFollowUp &&
        Array.isArray(selection?.playerIndexes) &&
        selection.playerIndexes.length === 1 &&
        Number.isInteger(selection.playerIndexes[0])
          ? selection.playerIndexes[0]
          : -1;
      const knowsIdx =
        pickedIdx >= 0 ? pickedIdx : getWidowKnowsPlayerIndex(players, roles);
      const knowsLabel =
        knowsIdx >= 0 ? formatSeat(players, knowsIdx) : "一名善良玩家";
      if (isWidowFollowUp) {
        cards.push(
          makePresetCard({
            id: "widow_in_play",
            title: "通知善良玩家寡妇在场",
            content: `场上有一名<span style="color: #d64545">寡妇</span>`,
            icon: "🕷️",
            fontSize: 50,
            roles: widowRole ? [widowRole] : [],
            storytellerNote: `唤醒善良玩家（${knowsLabel}）展示此卡`,
            defaultActive: true,
          }),
        );
      } else {
        cards.push(
          makePresetCard({
            id: "widow_grimoire",
            title: "寡妇查看魔典",
            content: "请查看魔典",
            icon: "🕷️",
            fontSize: 58,
            storytellerNote: "先向寡妇展示魔典，让她指认中毒目标",
            defaultActive: true,
          }),
        );
      }
      break;
    }

    case "leviathan": {
      const dayMatch = String(step.id || "").match(/otherNight-(\d+)/);
      const dayNum = dayMatch ? Math.min(Number(dayMatch[1]) || 2, 5) : 1;
      cards.push(
        makePresetCard({
          id: `leviathan_day_${dayNum}`,
          title: `利维坦第 ${dayNum} 天公告`,
          content: `利维坦在场\n今天是 <span style="color: #d64545">第 ${dayNum} 天</span>`,
          icon: "🐉",
          fontSize: 52,
          storytellerNote: "天亮时向所有玩家公开宣布（利维坦无需唤醒）",
          defaultActive: true,
        }),
      );
      break;
    }

    default:
      break;
  }

  appendDemonStepLunaticAttackCard(cards);

  return cards;
};
