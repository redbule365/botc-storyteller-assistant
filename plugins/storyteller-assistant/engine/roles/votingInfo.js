import {
  getPlayerRealRoleId,
  getPlayerRealTeam,
} from "../rules/players";
import { resolveUiCopy } from "../../copy/storage";

export function evaluateVotingInfo({
  roleId,
  players,
  roles,
  previousDayNominations = [],
  copyOverrides = null,
}) {
  const flower = roleId === "flowergirl";
  if (!flower && roleId !== "towncrier") return null;
  const text = (key, vars) => resolveUiCopy(copyOverrides, key, vars).trim();
  const warnings = new Set();
  const addWarn = (line) => {
    if (line) warnings.add(line);
  };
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
  let hasMatch = false;
  let counted = 0;
  previousDayNominations.forEach((entry, i) => {
    if (flower && entry.voteStatus !== "locked") return;
    if (flower && entry.voteCountOnly) {
      addWarn(text("helperFlowergirlCountOnlyWarning"));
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
        addWarn(
          text(
            flower
              ? "helperFlowergirlRecluseWarning"
              : "helperTowncrierRecluseWarning",
            { seat },
          ),
        );
      }
      if (!flower && person.roleId === "spy") {
        addWarn(text("helperTowncrierSpyWarning", { seat }));
      }
      if (person.team === (flower ? "demon" : "minion")) {
        hasMatch = true;
        const line = flower
          ? text("helperFlowergirlVoteDetail", {
              nominationIndex: i + 1,
              seat,
            })
          : text("helperTowncrierNominationDetail", {
              nominationIndex: i + 1,
              seat,
              nomineeSeat: entry.nomineeIndex + 1 + "号",
            });
        if (line) details.push(line);
      }
    }
  });
  const result = hasMatch ? "是" : "否";
  const headlineKey = flower
    ? "helperFlowergirlHeadline"
    : "helperTowncrierHeadline";
  const hasCustomRoleHeadline =
    typeof copyOverrides?.ui?.[headlineKey] === "string";
  const hasLegacyHeadline =
    !hasCustomRoleHeadline &&
    typeof copyOverrides?.ui?.helperVotingHeadline === "string";
  const headline = hasLegacyHeadline
    ? resolveUiCopy(copyOverrides, "helperVotingHeadline", {
        roleLabel: flower ? "恶魔投票" : "爪牙提名",
        result,
      }).trim()
    : text(headlineKey, { result });
  let finalDetails = details;
  if (!hasMatch) {
    const emptyLine = flower
      ? counted
        ? text("helperFlowergirlNoVoteDetail", { count: counted })
        : text("helperFlowergirlNoRecordDetail")
      : counted
      ? text("helperTowncrierNoNominationDetail")
      : text("helperTowncrierNoRecordDetail");
    finalDetails = emptyLine ? [emptyLine] : [];
  }
  return {
    headline,
    result,
    details: finalDetails,
    warnings: [...warnings],
  };
}
