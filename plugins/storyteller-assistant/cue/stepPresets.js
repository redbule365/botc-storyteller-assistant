import { getEvilTwinPlayerIndex } from "../engine/grimoire";
import { getPlayerAlignment } from "../engine/rules";

const formatSeat = (players, index) => {
  const player = players[index];
  if (!player) return `${index + 1}号`;
  const seat = `${index + 1}号`;
  const name = (player.name || "").trim();
  if (!name || name === seat) return seat;
  return `${seat}（${name}）`;
};

const getAlignmentColor = (alignment) =>
  alignment === "evil" ? "#d64545" : "#4b7db4";

export const buildEvilTwinTaskPresetCards = ({
  task = null,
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
  const sourceColor = getAlignmentColor(
    task.sourceAlignment || getPlayerAlignment(sourcePlayer),
  );
  const twinColor = getAlignmentColor(
    task.targetAlignment || getPlayerAlignment(twinPlayer),
  );
  const twinRole =
    (twinPlayer.role?.id && twinPlayer.role) ||
    getRoleFromMap(roles, task.newRoleId);
  const evilTwinRole =
    getRoleFromMap(roles, "eviltwin") ||
    (sourcePlayer.role?.id === "eviltwin" ? sourcePlayer.role : null);

  if (task.stage === "notifyRoleChange") {
    const newRoleName = twinRole?.name || task.newRoleName || "新角色";
    return [
      makePresetCard({
        id: "eviltwin_role_changed",
        title: "对立双子角色变更",
        content: `你的对立双子（<span style="color: ${twinColor}">${twinSeat}</span>）\n现在是 <span style="color: ${twinColor}">${newRoleName}</span>`,
        icon: "👯",
        fontSize: 46,
        roles: twinRole ? [twinRole] : [],
        storytellerNote: `向镜像双子（${evilTwinSeat}）展示对立双子的新角色：${newRoleName}`,
        badge: "即时通知",
      }),
    ];
  }

  return [
    makePresetCard({
      id: "eviltwin_reconfig_to_evil",
      title: "告知镜像双子",
      content: `你的新对立双子是\n<span style="color: ${twinColor}">${twinSeat}</span>`,
      icon: "👯",
      fontSize: 48,
      roles: twinRole ? [twinRole] : [],
      storytellerNote: `向镜像双子（${evilTwinSeat}）展示新对立双子及其角色（左滑切到给对立双子看）`,
      badge: "双子互认",
    }),
    makePresetCard({
      id: "eviltwin_reconfig_to_twin",
      title: "告知新对立双子",
      content: `你的对立双子是\n<span style="color: ${sourceColor}">${evilTwinSeat}</span>`,
      icon: "👯",
      fontSize: 48,
      roles: evilTwinRole ? [evilTwinRole] : [],
      storytellerNote: `向新对立双子（${twinSeat}）展示镜像双子`,
      badge: "双子互认",
    }),
  ];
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

const computeClockmakerDistance = (players) => {
  const count = players.length;
  if (!count) return null;
  const demonIndexes = [];
  const minionIndexes = [];
  players.forEach((player, idx) => {
    if (player?.role?.team === "demon") demonIndexes.push(idx);
    if (player?.role?.team === "minion") minionIndexes.push(idx);
  });
  if (!demonIndexes.length || !minionIndexes.length) return null;
  let best = Infinity;
  demonIndexes.forEach((dIdx) => {
    minionIndexes.forEach((mIdx) => {
      const diff = Math.abs(dIdx - mIdx);
      const dist = Math.min(diff, count - diff);
      if (dist < best) best = dist;
    });
  });
  return Number.isFinite(best) ? best : null;
};

const computeDeadEvilCount = (players) =>
  players.filter(
    (player) =>
      player && player.isDead && getPlayerAlignment(player) === "evil",
  ).length;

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
}) => ({
  id: sourceCardId ? `bound_${sourceCardId}` : `preset_${id}`,
  sourceCardId,
  title,
  content,
  icon,
  fontSize,
  roles: roles.filter((role) => role && role.id),
  storytellerNote,
  badge,
  isPreset: true,
});

const parseYesNoFromHint = (step) => {
  const hint = step?.informationHint || "";
  if (hint.includes("必须回答：是") || hint === "回答：是") return "yes";
  if (hint.includes("必须回答：否") || hint === "回答：否") return "no";
  return "";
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

const buildStepRuntimeContext = ({
  step,
  players = [],
  bluffs = [],
  roles = null,
  selection = null,
}) => {
  const selectedPlayers = (selection?.playerIndexes || []).filter(
    (idx) => idx >= 0 && idx < players.length,
  );
  const selectedRole = getRoleFromMap(roles, selection?.characterId);
  const validBluffs = (bluffs || []).filter((role) => role && role.id);
  const demonSeats = players
    .map((player, idx) =>
      player?.role?.team === "demon" ? formatSeat(players, idx) : "",
    )
    .filter(Boolean);
  const minionSeats = players
    .map((player, idx) =>
      player?.role?.team === "minion" ? formatSeat(players, idx) : "",
    )
    .filter(Boolean);

  let answer = "";
  const yesNo = parseYesNoFromHint(step);
  if (yesNo === "yes") answer = "是";
  else if (yesNo === "no") answer = "否";
  else if (step?.roleId === "clockmaker") {
    const dist = computeClockmakerDistance(players);
    answer =
      dist !== null && step.informationPolicy !== "false" ? String(dist) : "";
  } else if (step?.roleId === "oracle") {
    answer =
      step.informationPolicy !== "false"
        ? String(computeDeadEvilCount(players))
        : "";
  } else if (step?.roleId === "seamstress" && selectedPlayers.length === 2) {
    const a1 = getPlayerAlignment(players[selectedPlayers[0]]);
    const a2 = getPlayerAlignment(players[selectedPlayers[1]]);
    if (a1 && a2) {
      const same = step.informationPolicy === "false" ? a1 !== a2 : a1 === a2;
      answer = same ? "是（同阵营）" : "否（不同阵营）";
    }
  }

  const twinIdx = getEvilTwinPlayerIndex(players);
  const goodTwinSeat =
    twinIdx >= 0 ? formatSeat(players, twinIdx) : "（未标记善良双子）";
  const evilTwinSeat =
    step?.roleId === "eviltwin" && step.sourcePlayerIndex >= 0
      ? formatSeat(players, step.sourcePlayerIndex)
      : "（未找到镜像双子）";

  let contextRoles = [];
  if (step?.roleId === "demon-info") {
    contextRoles = validBluffs;
  } else if (selectedRole) {
    contextRoles = [selectedRole];
  } else if (step?.roleId === "eviltwin") {
    const twinRole = twinIdx >= 0 ? players[twinIdx]?.role : null;
    if (twinRole && twinRole.id) contextRoles = [twinRole];
  } else if (step?.roleId === "dreamer" && selectedPlayers.length) {
    const realRole = players[selectedPlayers[0]]?.role;
    if (realRole && realRole.id) contextRoles = [realRole];
  } else if (step?.roleId === "snakecharmer" && selectedPlayers.length) {
    const targetRole = players[selectedPlayers[0]]?.role;
    if (targetRole && targetRole.team === "demon") contextRoles = [targetRole];
  } else if (step?.roleId === "fanggu") {
    const fangguRole = getRoleFromMap(roles, "fanggu");
    if (fangguRole) {
      contextRoles = [fangguRole];
    }
  } else if (step?.roleId === "barber" && selectedPlayers.length === 2) {
    contextRoles = selectedPlayers
      .map((idx) => players[idx]?.role)
      .filter((role) => role && role.id);
  }

  const targetRoleText =
    selectedRole?.name ||
    (contextRoles.length === 1 ? contextRoles[0].name : "") ||
    "（请填写角色）";

  const variables = {
    targetRole: targetRoleText,
    bluffs: validBluffs.length
      ? validBluffs.map((role) => role.name).join(" / ")
      : "（未配置伪装）",
    answer: answer || "（请填写结果）",
    demonSeats: demonSeats.length ? demonSeats.join("、") : "（未找到恶魔）",
    minionSeats: minionSeats.length ? minionSeats.join("、") : "（未找到爪牙）",
    targetPlayers: selectedPlayers.length
      ? selectedPlayers.map((idx) => formatSeat(players, idx)).join("、")
      : "（未点选目标）",
    goodTwinSeat,
    evilTwinSeat,
  };

  const noteParts = [];
  if (step?.roleId === "minion-info" && demonSeats.length) {
    noteParts.push(`恶魔座位：${demonSeats.join("、")}`);
  }
  if (step?.roleId === "demon-info") {
    if (minionSeats.length)
      noteParts.push(`爪牙座位：${minionSeats.join("、")}`);
    if (validBluffs.length) {
      noteParts.push(`伪装：${validBluffs.map((r) => r.name).join(" / ")}`);
    }
  }
  if (step?.informationHint) {
    noteParts.push(step.informationHint);
  }
  const pNote = policyNote(step);
  if (pNote) noteParts.push(pNote);

  return {
    selectedPlayers,
    selectedRole,
    validBluffs,
    demonSeats,
    minionSeats,
    contextRoles,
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
    content = "以下三名角色不在场\n（尚未配置恶魔伪装）";
  }

  const fixedTokenRoles = resolveCueTokenRoles(
    configuredCard?.tokenRoles,
    roles,
  );
  const mergedRoles = mergeUniqueRoles(validBluffs, fixedTokenRoles);

  return makePresetCard({
    id: "demon_bluffs_fullscreen",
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
  step,
  players = [],
  bluffs = [],
  roles = null,
  selection = null,
  libraryCards = [],
}) => {
  if (!step || !step.roleId) return [];

  const ctx = buildStepRuntimeContext({
    step,
    players,
    bluffs,
    roles,
    selection,
  });

  // 1) Check configured cards bound to this role/step
  const matchRoleIds = new Set([step.roleId]);
  if (step.sourceRoleId) matchRoleIds.add(step.sourceRoleId);

  const boundCards = (libraryCards || []).filter(
    (card) =>
      Array.isArray(card.boundRoles) &&
      card.boundRoles.some((roleId) => matchRoleIds.has(roleId)),
  );

  if (boundCards.length) {
    const orderedCards = [...boundCards];
    if (step.roleId === "flowergirl" || step.roleId === "towncrier") {
      const recommended = parseYesNoFromHint(step);
      if (recommended === "no") {
        const yesIdx = orderedCards.findIndex((c) => c.id === "answer_yes");
        const noIdx = orderedCards.findIndex((c) => c.id === "answer_no");
        if (yesIdx >= 0 && noIdx > yesIdx) {
          [orderedCards[yesIdx], orderedCards[noIdx]] = [
            orderedCards[noIdx],
            orderedCards[yesIdx],
          ];
        }
      }
    } else if (
      step.roleId === "seamstress" &&
      ctx.selectedPlayers.length === 2
    ) {
      const a1 = getPlayerAlignment(players[ctx.selectedPlayers[0]]);
      const a2 = getPlayerAlignment(players[ctx.selectedPlayers[1]]);
      if (a1 && a2) {
        const same = step.informationPolicy === "false" ? a1 !== a2 : a1 === a2;
        if (!same) {
          const sameIdx = orderedCards.findIndex(
            (c) => c.id === "seamstress_same",
          );
          const diffIdx = orderedCards.findIndex(
            (c) => c.id === "seamstress_diff",
          );
          if (sameIdx >= 0 && diffIdx > sameIdx) {
            [orderedCards[sameIdx], orderedCards[diffIdx]] = [
              orderedCards[diffIdx],
              orderedCards[sameIdx],
            ];
          }
        }
      }
    }

    const evilTwinRole =
      step.roleId === "eviltwin" ? getRoleFromMap(roles, "eviltwin") : null;

    return orderedCards.map((card) => {
      let dynamicRoles = card.showTokens ? ctx.contextRoles : [];
      if (
        card.showTokens &&
        step.roleId === "eviltwin" &&
        card.id === "eviltwin_to_good"
      ) {
        dynamicRoles = evilTwinRole ? [evilTwinRole] : [];
      }
      const fixedRoles = resolveCueTokenRoles(card.tokenRoles, roles);
      const cardRoles = mergeUniqueRoles(dynamicRoles, fixedRoles);
      return makePresetCard({
        id: card.id,
        sourceCardId: card.id,
        title: card.title,
        content: interpolateCueContent(card.content, ctx.variables),
        icon: card.icon || "🃏",
        fontSize: card.fontSize || 52,
        roles: cardRoles,
        storytellerNote: ctx.storytellerNote,
        badge: "角色绑定",
      });
    });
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
      cards.push(
        makePresetCard({
          id: "demon_info_minions",
          title: "爪牙信息",
          content: minionSeats.length === 1 ? "他是你的爪牙" : "他们是你的爪牙",
          icon: "👹",
          fontSize: 62,
          storytellerNote: minionSeats.length
            ? `爪牙座位：${minionSeats.join(
                "、",
              )}（亮牌后可左滑直接切到不在场角色）`
            : "请配合手势指向爪牙",
        }),
      );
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
      const targetText = selectedPlayers.length
        ? `被洗脑目标：${formatSeat(players, selectedPlayers[0])}`
        : "可在魔典中先点选目标与角色，会自动生成带圆牌的洗脑卡";
      cards.push(
        makePresetCard({
          id: "cerenovus_mad",
          title: "洗脑师提示",
          content: selectedRole
            ? `你被洗脑为：\n<span style="color: #d89454">${selectedRole.name}</span>`
            : "你被洗脑为：\n（请编辑填写善良角色）",
          icon: "🧠",
          fontSize: 52,
          roles: selectedRole ? [selectedRole] : [],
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
      const targetPlayer = selectedPlayers.length
        ? players[selectedPlayers[0]]
        : null;
      const isHitDemon = targetPlayer?.role?.team === "demon";
      if (isHitDemon) {
        cards.push(
          makePresetCard({
            id: "snakecharmer_new_demon",
            title: "新恶魔通知",
            content: `你是\n<span style="color: #d64545">${targetPlayer.role.name}</span>\n你是邪恶的`,
            icon: "🐍",
            fontSize: 48,
            roles: [targetPlayer.role],
            storytellerNote: "展示给原耍蛇人（现在成为新恶魔）",
          }),
        );
        const snakeRole = getRoleFromMap(roles, "snakecharmer");
        cards.push(
          makePresetCard({
            id: "snakecharmer_old_demon",
            title: "原恶魔通知",
            content: `你是\n<span style="color: #4b7db4">耍蛇人</span>\n你是善良的`,
            icon: "🐍",
            fontSize: 48,
            roles: snakeRole ? [snakeRole] : [],
            storytellerNote: `唤醒原恶魔（${formatSeat(
              players,
              selectedPlayers[0],
            )}）并告知其已变为善良且中毒的耍蛇人`,
          }),
        );
      } else {
        cards.push(
          makePresetCard({
            id: "snakecharmer_template",
            title: "角色与阵营变更",
            content: "你的角色与阵营已交换",
            icon: "🐍",
            fontSize: 52,
            storytellerNote:
              "若耍蛇人指中恶魔，点选目标后此处会自动生成双方亮牌卡",
          }),
        );
      }
      break;
    }

    case "fanggu": {
      const targetPlayer = selectedPlayers.length
        ? players[selectedPlayers[0]]
        : null;
      const fangguRole = getRoleFromMap(roles, "fanggu");
      if (targetPlayer?.role?.team === "outsider") {
        cards.push(
          makePresetCard({
            id: "fanggu_jump",
            title: "方古跳转通知",
            content: `你是\n<span style="color: #d64545">方古</span>\n你是邪恶的`,
            icon: "😈",
            fontSize: 52,
            roles: fangguRole ? [fangguRole] : [],
            storytellerNote: `若为首次杀外来者，唤醒 ${formatSeat(
              players,
              selectedPlayers[0],
            )} 展示此卡`,
          }),
        );
      }
      break;
    }

    case "barber": {
      if (selectedPlayers.length === 2) {
        const p1 = players[selectedPlayers[0]];
        const p2 = players[selectedPlayers[1]];
        cards.push(
          makePresetCard({
            id: "barber_swap_1",
            title: `告知 ${formatSeat(players, selectedPlayers[0])}`,
            content: `你的新角色是\n<span style="color: #d8b26e">${
              p2?.role?.name || "（新角色）"
            }</span>`,
            icon: "💈",
            fontSize: 50,
            roles: p2?.role?.id ? [p2.role] : [],
            storytellerNote: "理发师交换后通知第一位玩家",
          }),
        );
        cards.push(
          makePresetCard({
            id: "barber_swap_2",
            title: `告知 ${formatSeat(players, selectedPlayers[1])}`,
            content: `你的新角色是\n<span style="color: #d8b26e">${
              p1?.role?.name || "（新角色）"
            }</span>`,
            icon: "💈",
            fontSize: 50,
            roles: p1?.role?.id ? [p1.role] : [],
            storytellerNote: "理发师交换后通知第二位玩家",
          }),
        );
      }
      break;
    }

    case "flowergirl":
    case "towncrier": {
      const recommended = parseYesNoFromHint(step);
      const yesCard = makePresetCard({
        id: `${step.roleId}_yes`,
        title: recommended === "yes" ? "推荐回答：是" : "回答：是",
        content: `<span style="color: #5a9d6f">是</span>`,
        icon: "✅",
        fontSize: 80,
        storytellerNote: step.informationHint || note || "亮给玩家表示“是”",
      });
      const noCard = makePresetCard({
        id: `${step.roleId}_no`,
        title: recommended === "no" ? "推荐回答：否" : "回答：否",
        content: `<span style="color: #d64545">否</span>`,
        icon: "❌",
        fontSize: 80,
        storytellerNote: step.informationHint || note || "亮给玩家表示“否”",
      });
      if (recommended === "no") {
        cards.push(noCard, yesCard);
      } else {
        cards.push(yesCard, noCard);
      }
      break;
    }

    case "seamstress": {
      let computedSame = null;
      if (selectedPlayers.length === 2) {
        const a1 = getPlayerAlignment(players[selectedPlayers[0]]);
        const a2 = getPlayerAlignment(players[selectedPlayers[1]]);
        if (a1 && a2) computedSame = a1 === a2;
      }
      const effectiveSame =
        computedSame === null
          ? null
          : step.informationPolicy === "false"
          ? !computedSame
          : computedSame;
      const hintDetail =
        computedSame === null
          ? "点选两名目标后自动参考同/不同阵营"
          : `实际：${computedSame ? "同阵营" : "不同阵营"}${
              note ? `；${note}` : ""
            }`;

      const sameCard = makePresetCard({
        id: "seamstress_same",
        title: effectiveSame === true ? "推荐：同阵营（是）" : "同阵营（是）",
        content: `<span style="color: #5a9d6f">是</span>\n他们属于同一阵营`,
        icon: "🧵",
        fontSize: 54,
        storytellerNote: hintDetail,
      });
      const diffCard = makePresetCard({
        id: "seamstress_diff",
        title:
          effectiveSame === false ? "推荐：不同阵营（否）" : "不同阵营（否）",
        content: `<span style="color: #d64545">否</span>\n他们属于不同阵营`,
        icon: "🧵",
        fontSize: 54,
        storytellerNote: hintDetail,
      });
      if (effectiveSame === false) {
        cards.push(diffCard, sameCard);
      } else {
        cards.push(sameCard, diffCard);
      }
      break;
    }

    case "clockmaker": {
      const dist = computeClockmakerDistance(players);
      const displayVal =
        dist !== null && step.informationPolicy !== "false"
          ? String(dist)
          : "（请填写数字）";
      cards.push(
        makePresetCard({
          id: "clockmaker_num",
          title: "钟表匠数字",
          content: `数字是\n<span style="color: #d8b26e">${displayVal}</span>`,
          icon: "⏱️",
          fontSize: 64,
          storytellerNote:
            dist !== null
              ? `魔典测算实际距离：${dist}${note ? `；${note}` : ""}`
              : note || "点击编辑输入告知数字",
        }),
      );
      break;
    }

    case "oracle": {
      const deadEvil = computeDeadEvilCount(players);
      const displayVal =
        step.informationPolicy !== "false"
          ? String(deadEvil)
          : "（请填写错误数字）";
      cards.push(
        makePresetCard({
          id: "oracle_num",
          title: "神谕者数字",
          content: `死亡玩家中的邪恶数量\n<span style="color: #d8b26e">${displayVal}</span>`,
          icon: "🔮",
          fontSize: 54,
          storytellerNote: `当前死亡邪恶人数：${deadEvil}${
            note ? `；${note}` : ""
          }`,
        }),
      );
      break;
    }

    case "mathematician":
    case "juggler": {
      const label = step.roleId === "juggler" ? "猜中数量" : "能力异常人数";
      cards.push(
        makePresetCard({
          id: `${step.roleId}_num`,
          title: `${step.roleName}数字`,
          content: `${label}\n<span style="color: #d8b26e">0</span>`,
          icon: "🔢",
          fontSize: 60,
          storytellerNote: note || "可点击“编辑此卡”修改最终数字后全屏亮牌",
        }),
      );
      break;
    }

    case "dreamer": {
      const targetPlayer = selectedPlayers.length
        ? players[selectedPlayers[0]]
        : null;
      const realRole = targetPlayer?.role?.id ? targetPlayer.role : null;
      cards.push(
        makePresetCard({
          id: "dreamer_pair",
          title: "筑梦师信息",
          content: realRole
            ? `该玩家可能是：\n<span style="color: #4b7db4">${realRole.name}</span> / <span style="color: #d64545">（点击编辑填假角色）</span>`
            : "该玩家可能是：\n（请编辑填写一善一恶两个角色）",
          icon: "🌙",
          fontSize: 44,
          roles: realRole ? [realRole] : [],
          storytellerNote: realRole
            ? `目标真实角色：${realRole.name}${note ? `；${note}` : ""}`
            : note || "点选目标后可点击编辑补全另一个相反阵营角色",
        }),
      );
      break;
    }

    case "sage": {
      cards.push(
        makePresetCard({
          id: "sage_info",
          title: "贤者信息",
          content: "其中一名是杀死你的恶魔",
          icon: "🦉",
          fontSize: 52,
          storytellerNote: note || "亮牌后配合手势指向两名玩家",
        }),
      );
      break;
    }

    default:
      break;
  }

  return cards;
};
