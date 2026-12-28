import {
  getRedHerringPlayerIndex,
  getUndertakerExecutedIndex,
} from "../grimoire";
import {
  canRegisterAsEvil,
  canRegisterAsGood,
  formatPlayerLabel,
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerSoberAndHealthy,
  isPlayerTheMarionette,
  isPlayerTheDrunk,
  isPlayerDemon,
} from "../rules";

const getRole = (roles, roleId) =>
  roles && typeof roles.get === "function" ? roles.get(roleId) : null;

const getPlayerDisplayRoleInfo = (player, roles) => {
  if (!player || !player.role?.id) {
    return { realRoleId: "", realRoleName: "未分配角色", isDrunk: false };
  }
  if (isPlayerTheMarionette(player, roles)) {
    const role = getRole(roles, "marionette");
    const name = role?.name || "提线木偶";
    return {
      realRoleId: "marionette",
      realRoleName: name,
      shortRoleName: name,
      role,
      isDrunk: false,
    };
  }
  const isDrunk = isPlayerTheDrunk(player, roles);
  if (isDrunk) {
    const drunkRole = getRole(roles, "drunk");
    const drunkName = drunkRole?.name || "酒鬼";
    const disguiseName =
      player.role.id === "drunk"
        ? player.gainedRole?.name || player.gainedRole?.id || ""
        : player.role.name || player.role.id;
    return {
      realRoleId: "drunk",
      realRoleName: disguiseName
        ? `${drunkName}（以为自己是${disguiseName}）`
        : drunkName,
      shortRoleName: drunkName,
      role: drunkRole || player.role,
      isDrunk: true,
    };
  }
  return {
    realRoleId: player.role.id,
    realRoleName: player.role.name || player.role.id,
    shortRoleName: player.role.name || player.role.id,
    role: player.role,
    isDrunk: false,
  };
};

export const calculateChefPairs = (players = [], roles = null) => {
  const count = players.length;
  if (count < 2) {
    return {
      baseCount: 0,
      minCount: 0,
      maxCount: 0,
      interferences: [],
    };
  }

  const isBaseEvil = (player) => getPlayerAlignment(player, roles) === "evil";
  const countPairs = (evilFlags) => {
    let pairs = 0;
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      if (evilFlags[i] && evilFlags[next]) {
        pairs += 1;
      }
    }
    return pairs;
  };

  const baseFlags = players.map(isBaseEvil);
  const baseCount = countPairs(baseFlags);

  const flexibleIndexes = [];
  const interferences = [];
  players.forEach((player, index) => {
    if (canRegisterAsEvil(player, roles)) {
      flexibleIndexes.push(index);
      interferences.push(
        `${formatPlayerLabel(player, index)}（陌客）可被当作邪恶`,
      );
    } else if (canRegisterAsGood(player, roles)) {
      flexibleIndexes.push(index);
      interferences.push(
        `${formatPlayerLabel(player, index)}（间谍）可被当作善良`,
      );
    }
  });

  let minCount = baseCount;
  let maxCount = baseCount;
  if (flexibleIndexes.length > 0 && flexibleIndexes.length <= 6) {
    const combos = 1 << flexibleIndexes.length;
    for (let mask = 0; mask < combos; mask += 1) {
      const flags = [...baseFlags];
      flexibleIndexes.forEach((seatIdx, bit) => {
        flags[seatIdx] = Boolean((mask >> bit) & 1);
      });
      const val = countPairs(flags);
      if (val < minCount) minCount = val;
      if (val > maxCount) maxCount = val;
    }
  }

  return {
    baseCount,
    minCount,
    maxCount,
    interferences,
  };
};

export const findAliveNeighbors = (players = [], seatIndex = -1) => {
  const count = players.length;
  if (seatIndex < 0 || seatIndex >= count || count < 2) return [];

  let left = -1;
  for (let offset = 1; offset < count; offset += 1) {
    const idx = (seatIndex - offset + count) % count;
    if (!players[idx]?.isDead) {
      left = idx;
      break;
    }
  }

  let right = -1;
  for (let offset = 1; offset < count; offset += 1) {
    const idx = (seatIndex + offset) % count;
    if (!players[idx]?.isDead) {
      right = idx;
      break;
    }
  }

  const neighbors = [];
  if (left >= 0) neighbors.push(left);
  if (right >= 0 && right !== left) neighbors.push(right);
  return neighbors;
};

export const calculateEmpathInfo = (
  players = [],
  empathIndex = -1,
  roles = null,
) => {
  const neighborIndexes = findAliveNeighbors(players, empathIndex);
  let baseCount = 0;
  let minCount = 0;
  let maxCount = 0;
  const interferences = [];

  neighborIndexes.forEach((idx) => {
    const neighbor = players[idx];
    const evil = getPlayerAlignment(neighbor, roles) === "evil";
    if (evil) baseCount += 1;

    if (canRegisterAsEvil(neighbor, roles)) {
      maxCount += 1;
      interferences.push(
        `邻座 ${formatPlayerLabel(neighbor, idx)}（陌客）可被当作邪恶`,
      );
    } else if (canRegisterAsGood(neighbor, roles)) {
      maxCount += 1;
      interferences.push(
        `邻座 ${formatPlayerLabel(neighbor, idx)}（间谍）可被当作善良`,
      );
    } else if (evil) {
      minCount += 1;
      maxCount += 1;
    }
  });

  return {
    neighborIndexes,
    baseCount,
    minCount,
    maxCount,
    interferences,
  };
};

export const calculateFortuneTellerInfo = (
  players = [],
  selectedIndexes = [],
  roles = null,
  actorIndex = -1,
) => {
  const actor = players[actorIndex];
  const sourceKey = actor
    ? actor.storytellerId || actor.id || String(actorIndex)
    : "";
  const redHerringIndex = getRedHerringPlayerIndex(players, roles, sourceKey);
  const validSelected = (selectedIndexes || []).filter(
    (idx) => idx >= 0 && idx < players.length,
  );
  const interferences = [];
  let hitDemon = false;
  let hitRedHerring = false;

  validSelected.forEach((idx) => {
    const player = players[idx];
    if (!player) return;
    if (isPlayerDemon(player, roles)) {
      hitDemon = true;
    }
    if (idx === redHerringIndex) {
      hitRedHerring = true;
    }
    if (canRegisterAsEvil(player, roles)) {
      interferences.push(
        `${formatPlayerLabel(player, idx)}（陌客）可被当作恶魔`,
      );
    }
    if (canRegisterAsGood(player, roles)) {
      interferences.push(
        `${formatPlayerLabel(player, idx)}（间谍）可被当作善良`,
      );
    }
  });

  return {
    redHerringIndex,
    hitDemon,
    hitRedHerring,
    baseAnswer: hitDemon || hitRedHerring,
    interferences,
  };
};

export const TB_INTRO_ROLE_IDS = [
  "washerwoman",
  "librarian",
  "investigator",
  "noble",
  "dianxiaoer",
  "steward",
];

export const TB_INTRO_META = {
  noble: { targetCount: 3 },
  dianxiaoer: { targetCount: 2 },
  steward: { targetCount: 1 },
  washerwoman: {
    teamTarget: "townsfolk",
    teamLabel: "镇民",
    allowZeroOutsiders: false,
  },
  librarian: {
    teamTarget: "outsider",
    teamLabel: "外来者",
    allowZeroOutsiders: true,
  },
  investigator: {
    teamTarget: "minion",
    teamLabel: "爪牙",
    allowZeroOutsiders: false,
  },
};

export const buildTbIntroReminders = ({
  roleId,
  players = [],
  roles = null,
  characterId = "",
  selectedPlayerIndexes = [],
  keyPrefix = "",
  drunkPlayerIndex = -1,
  abilityActive = true,
}) => {
  if (!selectedPlayerIndexes.length) return [];
  const role = getRole(roles, roleId);
  const primaryReminderName = role?.reminders?.[0];
  if (roleId === "noble" || roleId === "steward") {
    return selectedPlayerIndexes.map((playerIndex, index) => ({
      playerIndex,
      applyWhenInactive: true,
      reminder: {
        role: roleId,
        imageAlt: roleId,
        name: primaryReminderName || "得知",
        lifecycle: "permanent",
        effect: "seen",
        storytellerKey: `${keyPrefix}-${index}`,
      },
    }));
  }
  if (roleId === "dianxiaoer") {
    if (selectedPlayerIndexes.length !== 2) return [];
    const drunkIdx = selectedPlayerIndexes.includes(drunkPlayerIndex)
      ? drunkPlayerIndex
      : selectedPlayerIndexes[1];
    const guestIdx = selectedPlayerIndexes.find((i) => i !== drunkIdx);
    const ordered = [guestIdx, drunkIdx];
    return ordered.map((playerIndex, index) => ({
      playerIndex,
      applyWhenInactive: true,
      reminder: {
        role: roleId,
        imageAlt: roleId,
        name: role?.reminders?.[index] || (index === 0 ? "熟客" : "醉酒"),
        lifecycle: index === 0 ? "permanent" : "continuous",
        effect: index === 1 && abilityActive ? "drunk" : "seen",
        sourceBound: Boolean(abilityActive) && index === 1,
        storytellerKey: `${keyPrefix}-${index}`,
      },
    }));
  }
  const wrongReminderName = role?.reminders?.[1];
  if (!primaryReminderName || !wrongReminderName) return [];

  // Determine which of the two selected players actually matches characterId
  let primaryIndex = selectedPlayerIndexes[0];
  let wrongIndex = selectedPlayerIndexes[1];
  if (
    characterId &&
    selectedPlayerIndexes.length === 2 &&
    getPlayerRealRoleId(players[selectedPlayerIndexes[1]], roles) ===
      characterId &&
    getPlayerRealRoleId(players[selectedPlayerIndexes[0]], roles) !==
      characterId
  ) {
    primaryIndex = selectedPlayerIndexes[1];
    wrongIndex = selectedPlayerIndexes[0];
  }

  const prefix = keyPrefix || `tb-intro-${roleId}`;
  const reminders = [];
  if (primaryIndex !== undefined) {
    reminders.push({
      playerIndex: primaryIndex,
      applyWhenInactive: true,
      reminder: {
        role: roleId,
        imageAlt: roleId,
        name: primaryReminderName,
        lifecycle: "event",
        effect: `${roleId}Target`,
        storytellerKey: `${prefix}-primary`,
      },
    });
  }
  if (wrongIndex !== undefined) {
    reminders.push({
      playerIndex: wrongIndex,
      applyWhenInactive: true,
      reminder: {
        role: roleId,
        imageAlt: roleId,
        name: wrongReminderName,
        lifecycle: "event",
        effect: `${roleId}Wrong`,
        storytellerKey: `${prefix}-wrong`,
      },
    });
  }
  return reminders;
};

const buildIntroTwoPlayerOnUse =
  (roleId, teamTarget) =>
  ({ players, roles, step, characterId, selectedPlayerIndexes = [] }) => {
    if (!selectedPlayerIndexes.length) return {};
    const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
    const actor = actorIndex >= 0 ? players[actorIndex] : null;
    const playerKey =
      actor?.storytellerId || actor?.id || String(Math.max(actorIndex, 0));
    const reminders = buildTbIntroReminders({
      roleId,
      players,
      roles,
      characterId,
      selectedPlayerIndexes,
      keyPrefix: `tb-intro-${playerKey}-${roleId}`,
    });

    const roleName = getRole(roles, characterId)?.name || "";
    const labels = selectedPlayerIndexes
      .map((idx) => formatPlayerLabel(players, idx))
      .join("、");
    return {
      suppressGenericReminder: true,
      clearStorytellerKeyPrefix: `tb-intro-${playerKey}-`,
      reminders,
      eventText: roleName
        ? `${step.roleName}得知：${labels} 之一是${roleName}`
        : `${step.roleName}（${teamTarget}）信息已记录`,
    };
  };

export const washerwomanBehavior = {
  id: "washerwoman",
  information: true,
  action: {
    players: 2,
    excludeSelf: true,
    characters: 1,
    characterTeams: ["townsfolk"],
    selectionMode: "tbIntro",
  },
  reminders: {
    0: { lifecycle: "event", effect: "washerwomanTarget" },
    1: { lifecycle: "event", effect: "washerwomanWrong" },
  },
  onUse: buildIntroTwoPlayerOnUse("washerwoman", "镇民"),
};

export const librarianBehavior = {
  id: "librarian",
  information: true,
  action: {
    players: 2,
    excludeSelf: true,
    characters: 1,
    characterTeams: ["outsider"],
    allowZeroOutsiders: true,
    selectionMode: "tbIntro",
  },
  reminders: {
    0: { lifecycle: "event", effect: "librarianTarget" },
    1: { lifecycle: "event", effect: "librarianWrong" },
  },
  onUse({
    players,
    roles,
    step,
    characterId,
    selectedPlayerIndexes = [],
    librarianZeroOutsiders = false,
  }) {
    if (librarianZeroOutsiders) {
      const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
      const actor = actorIndex >= 0 ? players[actorIndex] : null;
      const playerKey =
        actor?.storytellerId || actor?.id || String(Math.max(actorIndex, 0));
      return {
        suppressGenericReminder: true,
        clearStorytellerKeyPrefix: `tb-intro-${playerKey}-`,
        eventText: `${step.roleName}得知：本局没有外来者在场（0）`,
      };
    }
    return buildIntroTwoPlayerOnUse(
      "librarian",
      "外来者",
    )({
      players,
      roles,
      step,
      characterId,
      selectedPlayerIndexes,
    });
  },
};

export const investigatorBehavior = {
  id: "investigator",
  information: true,
  action: {
    players: 2,
    excludeSelf: true,
    characters: 1,
    characterTeams: ["minion"],
    selectionMode: "tbIntro",
  },
  reminders: {
    0: { lifecycle: "event", effect: "investigatorTarget" },
    1: { lifecycle: "event", effect: "investigatorWrong" },
  },
  onUse: buildIntroTwoPlayerOnUse("investigator", "爪牙"),
};

export const fortunetellerBehavior = {
  id: "fortuneteller",
  information: true,
  action: {
    players: 2,
  },
  reminders: {
    0: { lifecycle: "identity", effect: "redHerring" },
  },
};

export const undertakerBehavior = {
  id: "undertaker",
  information: true,
  reminders: {
    0: { lifecycle: "event", effect: "executedToday" },
  },
  shouldWake({ players, roles }) {
    return getUndertakerExecutedIndex(players, roles) >= 0;
  },
};

export const computeTbInfoHelper = ({
  step,
  players = [],
  roles = null,
  selection = null,
}) => {
  if (!step || !step.roleId) return null;
  const actorIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0] ?? -1;
  const actor = actorIndex >= 0 ? players[actorIndex] : null;
  const interferences = [];

  if (
    actor &&
    !isPlayerTheDrunk(actor, roles) &&
    !isPlayerSoberAndHealthy(actor, roles)
  ) {
    interferences.push("该玩家当前处于中毒/醉酒状态，信息可真可假");
  }

  if (isPlayerTheMarionette(actor, roles))
    interferences.push("提线木偶，信息可任意");
  switch (step.roleId) {
    case "clockmaker": {
      if (players.some((p) => canRegisterAsEvil(p, roles)))
        interferences.push("陌客可视为恶魔或爪牙");
      const teams = players.map((p) =>
        isPlayerDemon(p, roles) ? "demon" : getPlayerRealTeam(p, roles),
      );
      let distance = Infinity;
      teams.forEach((team, demon) => {
        if (team !== "demon") return;
        teams.forEach((other, minion) => {
          if (other !== "minion") return;
          const gap = Math.abs(demon - minion);
          distance = Math.min(distance, gap, teams.length - gap);
        });
      });
      const referenceNumber = Number.isFinite(distance) ? distance : 0;
      return {
        roleId: step.roleId,
        referenceNumber,
        headline: "最近爪牙距离：" + referenceNumber,
        interferences,
      };
    }
    case "oracle": {
      if (players.some((p) => p.isDead && canRegisterAsEvil(p, roles)))
        interferences.push("死亡陌客可视为邪恶");
      const referenceNumber = players.filter(
        (p) => p.isDead && getPlayerAlignment(p, roles) === "evil",
      ).length;
      return {
        roleId: step.roleId,
        referenceNumber,
        headline: "死亡邪恶玩家：" + referenceNumber,
        interferences,
      };
    }
    case "seamstress": {
      const selected = (selection?.playerIndexes || [])
        .map((i) => players[i])
        .filter(Boolean);
      if (selected.length !== 2) return null;
      const baseAnswer =
        getPlayerAlignment(selected[0], roles) ===
        getPlayerAlignment(selected[1], roles);
      if (selected.some((p) => canRegisterAsEvil(p, roles)))
        interferences.push("陌客可视为邪恶");
      return {
        roleId: step.roleId,
        baseAnswer,
        headline: baseAnswer ? "同阵营" : "不同阵营",
        interferences,
      };
    }
    case "washerwoman":
    case "librarian":
    case "investigator": {
      const targetTeam =
        step.roleId === "washerwoman"
          ? "townsfolk"
          : step.roleId === "librarian"
          ? "outsider"
          : "minion";
      const teamLabel =
        targetTeam === "townsfolk"
          ? "镇民"
          : targetTeam === "outsider"
          ? "外来者"
          : "爪牙";
      const matchingSeats =
        step.roleId === "librarian"
          ? players
              .map((player, index) => ({ player, index }))
              .filter(
                ({ player, index }) =>
                  index !== actorIndex &&
                  getPlayerRealTeam(player, roles) === targetTeam,
              )
          : [];
      if (targetTeam === "outsider") {
        players.forEach((player, index) => {
          if (index !== actorIndex && canRegisterAsGood(player, roles)) {
            interferences.push(
              `${formatPlayerLabel(player, index)}（间谍）可被当作${teamLabel}`,
            );
          }
        });
      } else if (targetTeam === "minion") {
        players.forEach((player, index) => {
          if (index !== actorIndex && canRegisterAsEvil(player, roles)) {
            interferences.push(
              `${formatPlayerLabel(player, index)}（陌客）可被当作爪牙`,
            );
          }
        });
      }
      const drunkSeat = players.findIndex((p) => isPlayerTheDrunk(p, roles));
      if (targetTeam === "outsider" && drunkSeat >= 0) {
        interferences.push(
          `${formatPlayerLabel(
            players,
            drunkSeat,
          )} 真实身份为酒鬼（外来者），可作为图书管理员目标`,
        );
      }

      return {
        roleId: step.roleId,
        headline: "",
        zeroOutsidersSuggested:
          step.roleId === "librarian" && matchingSeats.length === 0,
        interferences,
      };
    }

    case "chef": {
      const calc = calculateChefPairs(players, roles);
      const allInterferences = [...interferences, ...calc.interferences];
      return {
        roleId: "chef",
        headline: "",
        referenceNumber: calc.baseCount,
        minNumber: calc.minCount,
        maxNumber: calc.maxCount,
        interferences: allInterferences,
      };
    }

    case "empath": {
      const calc = calculateEmpathInfo(players, actorIndex, roles);
      const allInterferences = [...interferences, ...calc.interferences];
      const neighborNames = calc.neighborIndexes
        .map((idx) => formatPlayerLabel(players, idx))
        .join("、");
      const rangeText =
        calc.minCount !== calc.maxCount
          ? `（受干扰范围：${calc.minCount} ~ ${calc.maxCount}）`
          : "";
      return {
        roleId: "empath",
        headline: `基准参考：${calc.baseCount} 名邪恶邻座${rangeText}`,
        detail: neighborNames ? `当前存活邻座：${neighborNames}` : "",
        referenceNumber: calc.baseCount,
        minNumber: calc.minCount,
        maxNumber: calc.maxCount,
        neighborIndexes: calc.neighborIndexes,
        interferences: allInterferences,
      };
    }

    case "fortuneteller": {
      const selected = selection?.playerIndexes || [];
      const calc = calculateFortuneTellerInfo(
        players,
        selected,
        roles,
        actorIndex,
      );
      const allInterferences = [...interferences, ...calc.interferences];
      const rhLabel =
        calc.redHerringIndex >= 0
          ? formatPlayerLabel(players, calc.redHerringIndex)
          : "未指定";
      if (selected.length < 2) {
        return {
          roleId: "fortuneteller",
          headline: `请点选 2 名玩家（当前宿敌：${rhLabel}）`,
          baseAnswer: null,
          redHerringIndex: calc.redHerringIndex,
          interferences: allInterferences,
        };
      }
      const reasons = [];
      if (calc.hitDemon) reasons.push("命中恶魔");
      if (calc.hitRedHerring) reasons.push("命中宿敌");
      return {
        roleId: "fortuneteller",
        headline: calc.baseAnswer
          ? `基准判定：是（${reasons.join(" + ")}）`
          : "基准判定：否（无恶魔且无宿敌）",
        detail: `宿敌：${rhLabel}`,
        baseAnswer: calc.baseAnswer,
        redHerringIndex: calc.redHerringIndex,
        interferences: allInterferences,
      };
    }

    case "undertaker": {
      const executedIndex = getUndertakerExecutedIndex(players, roles);
      if (executedIndex < 0 || !players[executedIndex]) {
        return {
          roleId: "undertaker",
          headline: "今日无处决记录",
          executedIndex: -1,
          executedRole: null,
          interferences,
        };
      }
      const executedPlayer = players[executedIndex];
      const roleInfo = getPlayerDisplayRoleInfo(executedPlayer, roles);
      if (canRegisterAsEvil(executedPlayer, roles)) {
        interferences.push("被处决者为陌客，可被当作爪牙或恶魔");
      }
      if (canRegisterAsGood(executedPlayer, roles)) {
        interferences.push("被处决者为间谍，可被当作镇民或外来者");
      }
      return {
        roleId: "undertaker",
        headline: `今日处决：${formatPlayerLabel(
          executedPlayer,
          executedIndex,
        )} · ${roleInfo.realRoleName}`,
        executedIndex,
        executedRole: roleInfo.role,
        executedRoleName: roleInfo.shortRoleName,
        interferences,
      };
    }

    case "ravenkeeper": {
      const selected = selection?.playerIndexes || [];
      if (!selected.length || !players[selected[0]]) {
        return {
          roleId: "ravenkeeper",
          headline: "请点选 1 名玩家查看其真实角色",
          targetIndex: -1,
          targetRole: null,
          interferences,
        };
      }
      const targetIndex = selected[0];
      const targetPlayer = players[targetIndex];
      const roleInfo = getPlayerDisplayRoleInfo(targetPlayer, roles);
      if (canRegisterAsEvil(targetPlayer, roles)) {
        interferences.push("目标为陌客，可被当作爪牙或恶魔");
      }
      if (canRegisterAsGood(targetPlayer, roles)) {
        interferences.push("目标为间谍，可被当作镇民或外来者");
      }
      return {
        roleId: "ravenkeeper",
        headline: `真实角色：${formatPlayerLabel(
          targetPlayer,
          targetIndex,
        )} · ${roleInfo.realRoleName}`,
        targetIndex,
        targetRole: roleInfo.role,
        targetRoleName: roleInfo.shortRoleName,
        interferences,
      };
    }

    default:
      return null;
  }
};
