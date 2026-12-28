import { COMMON_ROLE_ACTIONS } from "./actions";
import bountyhunter from "./bountyhunter";
import xaan from "./xaan";
import lilmonsta from "./lilmonsta";
import lordoftyphon from "./lordoftyphon";
import alhadikhia from "./alhadikhia";
import amnesiac from "./amnesiac";
import alchemist from "./alchemist";
import pixie from "./pixie";
import highpriestess from "./highpriestess";
import heretic from "./heretic";
import boomdandy from "./boomdandy";
import shugenja from "./shugenja";
import dianxiaoer from "./dianxiaoer";
import langzhong from "./langzhong";
import wudaozhe from "./wudaozhe";
import hatter from "./hatter";
import nichen from "./nichen";
import { yinyangshi, daoshi, nightwatchman, acrobat, yangguren, taowu } from "./ccml";
import lleech from "./lleech";
import hundun from "./hundun";
import steward from "./steward";
import alsaahir from "./alsaahir";
import bingbi from "./bingbi";
import zealot from "./zealot";
import artist from "./artist";
import atheist from "./atheist";
import balloonist from "./balloonist";
import barber from "./barber";
import {
  foolBehavior,
  goonBehavior,
  mastermindBehavior,
  minstrelBehavior,
  pacifistBehavior,
  tealadyBehavior,
} from "./bmrProtection";
import {
  courtierBehavior,
  exorcistBehavior,
  gamblerBehavior,
  gossipBehavior,
  grandmotherBehavior,
  innkeeperBehavior,
  professorBehavior,
  sailorBehavior,
} from "./bmrTownsfolk";
import {
  assassinBehavior,
  devilsadvocateBehavior,
  godfatherBehavior,
  moonchildBehavior,
  tinkerBehavior,
} from "./bmrOutsidersMinions";
import {
  poBehavior,
  pukkaBehavior,
  shabalothBehavior,
  zombuulBehavior,
} from "./bmrDemons";
import butler from "./butler";
import bianlianshi from "./bianlianshi";
import cannibal from "./cannibal";
import cerenovus from "./cerenovus";
import chambermaid from "./chambermaid";
import damsel from "./damsel";
import marionette from "./marionette";
import drunk from "./drunk";
import engineer from "./engineer";
import fanggu from "./fanggu";
import farmer from "./farmer";
import fearmonger from "./fearmonger";
import fisherman from "./fisherman";
import general from "./general";
import goblin from "./goblin";
import golem from "./golem";
import huntsman from "./huntsman";
import imp from "./imp";
import juggler from "./juggler";
import klutz from "./klutz";
import leviathan from "./leviathan";
import lunatic from "./lunatic";
import mezepheles from "./mezepheles";
import monk from "./monk";
import noble from "./noble";
import nodashii from "./nodashii";
import pithag from "./pithag";
import philosopher from "./philosopher";
import poisoner from "./poisoner";
import politician from "./politician";
import poppygrower from "./poppygrower";
import psychopath from "./psychopath";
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
  alhadikhia,
  amnesiac,
  alchemist,
  pixie,
  highpriestess,
  heretic,
  boomdandy,
  shugenja,
  dianxiaoer,
  langzhong,
  wudaozhe,
  hatter,
  nichen,
  yinyangshi,
  daoshi,
  nightwatchman,
  acrobat,
  yangguren,
  lleech,
  taowu,
  hundun,
  steward,
  alsaahir,
  bingbi,
  zealot,
  artist,
  assassin: assassinBehavior,
  atheist,
  bountyhunter,
  xaan,
  lilmonsta,
  lordoftyphon,
  balloonist,
  barber,
  butler,
  bianlianshi,
  cannibal,
  cerenovus,
  chambermaid,
  courtier: courtierBehavior,
  damsel,
  devilsadvocate: devilsadvocateBehavior,
  drunk,
  marionette,
  engineer,
  exorcist: exorcistBehavior,
  fanggu,
  farmer,
  fearmonger,
  fisherman,
  fool: foolBehavior,
  fortuneteller: fortunetellerBehavior,
  gambler: gamblerBehavior,
  general,
  goblin,
  godfather: godfatherBehavior,
  golem,
  goon: goonBehavior,
  gossip: gossipBehavior,
  grandmother: grandmotherBehavior,
  huntsman,
  imp,
  innkeeper: innkeeperBehavior,
  investigator: investigatorBehavior,
  juggler,
  klutz,
  leviathan,
  librarian: librarianBehavior,
  lunatic,
  mastermind: mastermindBehavior,
  mezepheles,
  minstrel: minstrelBehavior,
  monk,
  moonchild: moonchildBehavior,
  noble,
  nodashii,
  pacifist: pacifistBehavior,
  pithag,
  philosopher,
  po: poBehavior,
  poisoner,
  politician,
  poppygrower,
  professor: professorBehavior,
  psychopath,
  pukka: pukkaBehavior,
  ravenkeeper,
  sage,
  sailor: sailorBehavior,
  scarletwoman,
  seamstress,
  shabaloth: shabalothBehavior,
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
  tealady: tealadyBehavior,
  tinker: tinkerBehavior,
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
  zombuul: zombuulBehavior,
});

const INFORMATION_ROLES = new Set([
  "noble",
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
  // Bad Moon Rising information roles
  "grandmother",
  "godfather",
  // Teensyville (No Greater Joy & Laissez un Faire) information roles
  "chambermaid",
  "bountyhunter",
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
  let currentRole = baseRole;
  const visited = new Set();
  for (let depth = 0; depth < 4 && currentRole?.id; depth += 1) {
    if (visited.has(currentRole.id)) break;
    visited.add(currentRole.id);
    const behavior = getRoleBehavior(currentRole.id);
    if (!behavior.resolveNightRole) {
      if (depth === 0 && player?.gainedRole?.id) {
        currentRole = roles.get(player.gainedRole.id) || player.gainedRole;
        continue;
      }
      break;
    }
    const nextRole = behavior.resolveNightRole({
      baseRole: currentRole,
      player,
      runtime,
      roles,
      night,
      players,
    });
    if (!nextRole || nextRole.id === currentRole.id) {
      return nextRole || currentRole;
    }
    currentRole = nextRole;
  }
  return currentRole;
};

export const isRoleAbilitySpent = ({
  sourceRoleId,
  effectiveRoleId,
  runtime,
  night,
  hasUsedReminder = false,
}) => {
  if (sourceRoleId === "marionette") {
    return (
      runtime.perceivedRoleUsed === effectiveRoleId &&
      runtime.gainedAbilityUsedNight < night
    );
  }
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
