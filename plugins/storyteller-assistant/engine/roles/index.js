import { COMMON_ROLE_ACTIONS } from "./actions";
import artist from "./artist";
import barber from "./barber";
import cerenovus from "./cerenovus";
import fanggu from "./fanggu";
import juggler from "./juggler";
import klutz from "./klutz";
import nodashii from "./nodashii";
import pithag from "./pithag";
import philosopher from "./philosopher";
import sage from "./sage";
import seamstress from "./seamstress";
import snakecharmer from "./snakecharmer";
import sweetheart from "./sweetheart";
import vigormortis from "./vigormortis";
import vortox from "./vortox";
import witch from "./witch";

const SPECIAL_ROLE_BEHAVIORS = {
  artist,
  barber,
  cerenovus,
  fanggu,
  juggler,
  klutz,
  nodashii,
  pithag,
  philosopher,
  sage,
  seamstress,
  snakecharmer,
  sweetheart,
  vigormortis,
  vortox,
  witch,
};

const INFORMATION_ROLES = new Set([
  "clockmaker",
  "dreamer",
  "mathematician",
  "flowergirl",
  "towncrier",
  "oracle",
  "savant",
  "seamstress",
  "artist",
  "juggler",
  "sage",
]);

export const getRoleBehavior = (roleId) => {
  const special = SPECIAL_ROLE_BEHAVIORS[roleId] || {};
  return {
    ...special,
    information: special.information || INFORMATION_ROLES.has(roleId),
    action: special.action || COMMON_ROLE_ACTIONS[roleId] || null,
  };
};

export const resolveNightRole = ({
  baseRole,
  player,
  runtime,
  roles,
  night,
  players,
}) => {
  const behavior = getRoleBehavior(baseRole.id);
  if (behavior.resolveNightRole) {
    return behavior.resolveNightRole({
      baseRole,
      player,
      runtime,
      roles,
      night,
      players,
    });
  }
  if (player?.gainedRole?.id) {
    return roles.get(player.gainedRole.id) || player.gainedRole;
  }
  return baseRole;
};

export const isRoleAbilitySpent = ({
  sourceRoleId,
  effectiveRoleId,
  runtime,
  night,
  hasUsedReminder = false,
}) => {
  const sourceBehavior = getRoleBehavior(sourceRoleId);
  if (sourceBehavior.usedReminderIndex !== undefined) {
    if (runtime.used && runtime.usedNight >= night) return false;
    return Boolean(hasUsedReminder || runtime.used);
  }
  if (!runtime.used || runtime.usedNight >= night) return false;
  if (sourceRoleId === "philosopher" && effectiveRoleId !== sourceRoleId) {
    const gainedBehavior = getRoleBehavior(effectiveRoleId);
    return Boolean(
      gainedBehavior.oncePerGame &&
        runtime.gainedAbilityUsed &&
        runtime.gainedAbilityUsedNight < night,
    );
  }
  return Boolean(sourceBehavior.oncePerGame);
};
