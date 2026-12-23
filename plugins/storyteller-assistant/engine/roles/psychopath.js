import { formatPlayerLabel, isPlayerAbilityActive } from "../rules";

export const hasPsychopathAbility = (player) =>
  player?.role?.id === "psychopath" || (["alchemist", "pixie"].includes(player?.role?.id) && player.gainedRole?.id === "psychopath");

export const findActivePsychopathIndex = (players = [], roles = null) =>
  players.findIndex(
    (player) =>
      hasPsychopathAbility(player) &&
      !player.isDead &&
      isPlayerAbilityActive(player, roles),
  );

export const findAlivePsychopathIndex = (players = []) =>
  players.findIndex(
    (player) => hasPsychopathAbility(player) && !player.isDead,
  );

export const canUsePsychopathDayKill = ({
  players = [],
  dayNominations = [],
}) => {
  if ((dayNominations || []).length > 0) return false;
  return findAlivePsychopathIndex(players) >= 0;
};

export const evaluatePsychopathExecution = ({
  target,
  targetIndex,
  roles = null,
  roshamboOutcome = "lose",
}) => {
  if (!target || !hasPsychopathAbility(target)) {
    return { isPsychopath: false, survives: false, note: "" };
  }
  const active = isPlayerAbilityActive(target, roles);
  if (!active) {
    return {
      isPsychopath: true,
      abilityActive: false,
      survives: false,
      note: `${formatPlayerLabel(
        target,
        targetIndex,
      )}（精神病患者）当前醉酒或中毒，处决直接死亡`,
    };
  }
  const survives = roshamboOutcome === "win" || roshamboOutcome === "tie";
  return {
    isPsychopath: true,
    abilityActive: true,
    survives,
    note: survives
      ? `${formatPlayerLabel(target, targetIndex)}（精神病患者）猜拳${
          roshamboOutcome === "win" ? "获胜" : "平局"
        }，免于处决死亡`
      : `${formatPlayerLabel(
          target,
          targetIndex,
        )}（精神病患者）猜拳落败，死于处决`,
  };
};

export default {
  id: "psychopath",
};
