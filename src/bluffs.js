function isRoleAssignedInPlay(players, roleId) {
  return (players || []).some(
    (player) =>
      player?.role?.id === roleId ||
      (["drunk", "marionette"].includes(player?.role?.id) &&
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
