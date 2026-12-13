import { COMMON_ROLE_ACTIONS } from "./actions";
import amnesiac from "./amnesiac";
import artist from "./artist";
import balloonist from "./balloonist";
import barber from "./barber";
import butler from "./butler";
import cannibal from "./cannibal";
import cerenovus from "./cerenovus";
import chambermaid from "./chambermaid";
import drunk from "./drunk";
import fanggu from "./fanggu";
import fisherman from "./fisherman";
import goblin from "./goblin";
import imp from "./imp";
import juggler from "./juggler";
import klutz from "./klutz";
import leviathan from "./leviathan";
import lunatic from "./lunatic";
import monk from "./monk";
import nodashii from "./nodashii";
import pithag from "./pithag";
import philosopher from "./philosopher";
import poisoner from "./poisoner";
import ravenkeeper from "./ravenkeeper";
import sage from "./sage";
import scarletwoman from "./scarletwoman";
import seamstress from "./seamstress";
import snakecharmer from "./snakecharmer";
import sweetheart from "./sweetheart";
import {
  fortunetellerBehavior,
  investigatorBehavior,
  librarianBehavior,
  undertakerBehavior,
  washerwomanBehavior,
} from "./tbInfo";
import vigormortis from "./vigormortis";
import vortox from "./vortox";
import widow from "./widow";
import witch from "./witch";

const getSpecialRoleBehaviors = () => ({
  amnesiac,
  artist,
  balloonist,
  barber,
  butler,
  cannibal,
  cerenovus,
  chambermaid,
  drunk,
  fanggu,
  fisherman,
  fortuneteller: fortunetellerBehavior,
  goblin,
  imp,
  investigator: investigatorBehavior,
  juggler,
  klutz,
  leviathan,
  librarian: librarianBehavior,
  lunatic,
  monk,
  nodashii,
  pithag,
  philosopher,
  poisoner,
  ravenkeeper,
  sage,
  scarletwoman,
  seamstress,
  slayer: {
    id: "slayer",
    oncePerGame: true,
    usedReminderIndex: 0,
    reminders: {
      0: { lifecycle: "usage", effect: "abilityUsed" },
    },
  },
  snakecharmer,
  sweetheart,
  undertaker: undertakerBehavior,
  vigormortis,
  virgin: {
    id: "virgin",
    oncePerGame: true,
    usedReminderIndex: 0,
    reminders: {
      0: { lifecycle: "usage", effect: "abilityUsed" },
    },
  },
  vortox,
  washerwoman: washerwomanBehavior,
  widow,
  witch,
});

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
  // Trouble Brewing information roles
  "washerwoman",
  "librarian",
  "investigator",
  "chef",
  "empath",
  "fortuneteller",
  "undertaker",
  "ravenkeeper",
  // Teensyville (No Greater Joy & Laissez un Faire) information roles
  "chambermaid",
  "balloonist",
  "amnesiac",
  "fisherman",
]);

export const getRoleBehavior = (roleId) => {
  const special = getSpecialRoleBehaviors()[roleId] || {};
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
