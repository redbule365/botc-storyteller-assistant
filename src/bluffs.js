function isRoleAssignedInPlay(players, roleId) {
  return (players || []).some(
    (player) =>
      player?.role?.id === roleId ||
      (["drunk", "marionette", "wudaozhe"].includes(player?.role?.id) &&
        player?.gainedRole?.id === roleId),
  );
}

export function canChooseMarionetteRole(
  role,
  players,
  seatIndex = -1,
  bluffs = [],
) {
  return (
    ["townsfolk", "outsider"].includes(role?.team) &&
    !["drunk", "atheist", "lunatic"].includes(role.id) &&
    !bluffs.some((bluff) => bluff?.id === role.id) &&
    !isRoleAssignedInPlay(
      players.filter((_, i) => i !== seatIndex),
      role.id,
    )
  );
}

/**
 * 返回当前可用于恶魔伪装的善良角色列表（镇民与外来者，排除已在场或认知覆盖的角色）。
 */
export function getAvailableBluffRoles({
  roles,
  players = [],
  selectedIds = [],
} = {}) {
  const available = [];
  const selectedSet = new Set(selectedIds);
  const roleList = roles instanceof Map ? roles.values() : roles || [];

  for (const role of roleList) {
    if (!role || !role.id) continue;
    const isGoodTeam = role.team === "townsfolk" || role.team === "outsider";
    if (!isGoodTeam) continue;
    if (
      players.some(
        (p) => p.role?.id === "marionette" && p.gainedRole?.id === role.id,
      )
    )
      continue;
    if (!isRoleAssignedInPlay(players, role.id) || selectedSet.has(role.id)) {
      available.push(role);
    }
  }

  return available;
}

/**
 * 从可用善良角色中随机抽取指定数量的恶魔伪装角色。
 */
export function pickRandomBluffRoles({ roles, players = [], count = 3 } = {}) {
  const pool = getAvailableBluffRoles({ roles, players }).slice();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, count));
}

/**
 * 返回疯子伪装选择弹窗的角色视觉状态映射：
 * - 已在场的角色（含酒鬼/提线木偶/悟道者的认知覆盖角色）：暗化（dimmed）
 * - 真恶魔的伪装：已选标记 + 暗化（demon-bluff）
 * - 剩下的角色：高亮（highlight）
 */
export function getLunaticBluffRoleStates({
  roles,
  players = [],
  bluffs = [],
} = {}) {
  const roleList = roles instanceof Map ? Array.from(roles.values()) : roles || [];
  const goodRoles = roleList.filter(
    (role) =>
      role &&
      role.id &&
      (role.team === "townsfolk" || role.team === "outsider"),
  );

  const inPlayIds = new Set();
  (players || []).forEach((player) => {
    if (player?.role?.id) {
      inPlayIds.add(player.role.id);
    }
    if (
      ["drunk", "marionette", "wudaozhe"].includes(player?.role?.id) &&
      player?.gainedRole?.id
    ) {
      inPlayIds.add(player.gainedRole.id);
    }
  });

  const demonBluffOrder = new Map();
  (bluffs || []).forEach((entry) => {
    const id = typeof entry === "string" ? entry : entry?.id;
    if (id && !inPlayIds.has(id) && !demonBluffOrder.has(id)) {
      demonBluffOrder.set(id, demonBluffOrder.size + 1);
    }
  });

  const states = {};
  goodRoles.forEach((role) => {
    if (inPlayIds.has(role.id)) {
      states[role.id] = { tone: "dimmed" };
    } else if (demonBluffOrder.has(role.id)) {
      states[role.id] = {
        tone: "demon-bluff",
        badge: String(demonBluffOrder.get(role.id)),
      };
    } else {
      states[role.id] = { tone: "highlight" };
    }
  });

  return states;
}

const PERCEIVED_DRAG_ROLES = new Set([
  "drunk",
  "marionette",
  "lunatic",
  "wudaozhe",
]);

export function canDropPerceivedRoleTarget(
  roleId,
  players = [],
  sourceIndex = -1,
  targetIndex = -1,
) {
  if (!PERCEIVED_DRAG_ROLES.has(roleId)) return false;
  if (
    !Number.isInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= players.length ||
    targetIndex === sourceIndex
  ) {
    return false;
  }
  const target = players[targetIndex];
  const targetRole = target?.role;
  if (!targetRole?.id || PERCEIVED_DRAG_ROLES.has(targetRole.id)) return false;

  if (roleId === "drunk") {
    return targetRole.team === "townsfolk";
  }
  if (roleId === "lunatic") {
    return targetRole.team === "demon";
  }
  if (roleId === "wudaozhe") {
    return targetRole.team === "outsider";
  }
  if (roleId === "marionette") {
    if (!["townsfolk", "outsider"].includes(targetRole.team)) return false;
    if (targetRole.id === "atheist") return false;
    const hasDemon = players.some((p) => p?.role?.team === "demon");
    if (!hasDemon) return true;
    const count = players.length;
    if (count < 2) return false;
    const left = players[(targetIndex - 1 + count) % count];
    const right = players[(targetIndex + 1) % count];
    return left?.role?.team === "demon" || right?.role?.team === "demon";
  }
  return false;
}
