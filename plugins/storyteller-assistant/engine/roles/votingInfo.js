import {
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerDrunk,
  isPlayerPoisoned,
} from "../rules/players";
import { getInformationPolicy } from "../rules/information";

export function evaluateVotingInfo({
  roleId,
  actor,
  players,
  roles,
  previousDayNominations = [],
}) {
  const flower = roleId === "flowergirl";
  if (!flower && roleId !== "towncrier") return null;
  const warnings = new Set();
  if (isPlayerDrunk(actor, roles)) warnings.add("自身醉酒");
  if (isPlayerPoisoned(actor, roles)) warnings.add("自身中毒");
  if (getInformationPolicy({ actor, players, roles }) === "false") {
    warnings.add("涡流生效，必须给假信息");
  }
  const lookup = (key, fallback) => {
    const index =
      key == null
        ? fallback
        : players.findIndex(
            (p, i) => (p.storytellerId || p.id || String(i)) === key,
          );
    return {
      index,
      roleId: getPlayerRealRoleId(players[index], roles),
      team: getPlayerRealTeam(players[index], roles),
    };
  };
  const details = [];
  let counted = 0;
  previousDayNominations.forEach((entry, i) => {
    if (flower && entry.voteStatus !== "locked") return;
    if (flower && entry.voteCountOnly) {
      warnings.add("存在仅计票数记录，请自行核对恶魔是否投票");
      return;
    }
    counted++;
    const actors = flower
      ? entry.voters ?? (entry.voterKeys || []).map((key) => lookup(key))
      : [
          entry.nominatorIdentity ??
            lookup(entry.nominatorKey, entry.nominatorIndex),
        ];
    for (const person of actors) {
      const seat = person.index + 1 + "号";
      if (person.roleId === "recluse") {
        warnings.add(seat + "陌客可能视为" + (flower ? "恶魔" : "爪牙"));
      }
      if (!flower && person.roleId === "spy")
        warnings.add(seat + "间谍可能视为善良角色");
      if (person.team === (flower ? "demon" : "minion")) {
        details.push(
          "第" +
            (i + 1) +
            "次提名：" +
            (flower
              ? "恶魔 " + seat + " 投了票"
              : "爪牙 " + seat + " 提名 " + (entry.nomineeIndex + 1) + "号"),
        );
      }
    }
  });
  return {
    result: details.length ? "是" : "否",
    details: details.length
      ? details
      : [
          flower
            ? counted
              ? "昨日" + counted + "次计票均无恶魔投票"
              : "昨日无计票记录"
            : counted
            ? "昨日无爪牙发起提名"
            : "昨日无提名",
        ],
    warnings: [...warnings],
  };
}
