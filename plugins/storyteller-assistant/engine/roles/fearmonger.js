import {
  formatPlayerLabel,
  getPlayerAlignment,
  isPlayerAbilityActive,
} from "../rules";
import { makeRoleWinCandidate } from "../rules/victory";

const getPlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const hasFearmongerCapability = (player) =>
  Boolean(
    player &&
      (player.role?.id === "fearmonger" ||
        player.gainedRole?.id === "fearmonger"),
  );

export const hasFearmongerMark = (player, sourceKey = "") => {
  if (!player || !Array.isArray(player.reminders)) return false;
  return player.reminders.some((reminder) => {
    if (!reminder || reminder.role !== "fearmonger") return false;
    if (
      sourceKey &&
      reminder.storytellerKey &&
      reminder.storytellerKey.startsWith("fearmonger-target-")
    ) {
      return reminder.storytellerKey === `fearmonger-target-${sourceKey}`;
    }
    return true;
  });
};

export const isFearmongerTargetChanged = (sourceRuntime, targetKey) => {
  if (!targetKey) return false;
  return sourceRuntime?.lastTargetKey !== targetKey;
};

export const evaluateFearmongerExecution = ({
  target,
  targetIndex,
  nominatorIndex = -1,
  players = [],
  roles = null,
}) => {
  if (!target || !Number.isInteger(nominatorIndex) || nominatorIndex < 0) {
    return { triggers: false, candidate: null, reason: "" };
  }
  const nominator = players[nominatorIndex];
  if (!hasFearmongerCapability(nominator)) {
    return { triggers: false, candidate: null, reason: "" };
  }
  const nominatorKey = getPlayerKey(nominator, nominatorIndex);
  if (!hasFearmongerMark(target, nominatorKey)) {
    return { triggers: false, candidate: null, reason: "" };
  }
  if (!isPlayerAbilityActive(nominator, roles)) {
    return {
      triggers: false,
      candidate: null,
      reason: "恐惧之灵处于中毒/醉酒或已死亡状态，能力未生效",
    };
  }
  const targetAlignment = getPlayerAlignment(target, roles);
  const losingTeamLabel = targetAlignment === "evil" ? "邪恶" : "善良";
  const reason = `恐惧之灵（${formatPlayerLabel(
    nominator,
    nominatorIndex,
  )}）提名并处决了带有恐惧标记的 ${formatPlayerLabel(
    target,
    targetIndex,
  )}，${losingTeamLabel}阵营落败`;
  return {
    triggers: true,
    candidate: makeRoleWinCandidate({
      roleId: "fearmonger",
      player: target,
      condition: "fearmongerExecuted",
      loses: true,
      reason,
    }),
    reason,
  };
};

export default {
  id: "fearmonger",
  action: {
    players: 1,
    reminderIndex: 0,
    uniqueReminder: true,
  },
  reminders: {
    0: {
      lifecycle: "continuous",
      effect: "fearmongerTarget",
      sourceBound: true,
    },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    roleStates = {},
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const source = players[sourceIndex];
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    if (!source || !target) return {};

    const sourceKey = getPlayerKey(source, sourceIndex);
    const targetKey = getPlayerKey(target, targetIndex);
    const role = roles?.get?.("fearmonger");
    const reminderName = role?.reminders?.[0] || "恐惧蔓延";
    const changed = isFearmongerTargetChanged(roleStates[sourceKey], targetKey);

    return {
      suppressGenericReminder: true,
      clearRoleReminders: [{ role: "fearmonger", name: reminderName }],
      roleStateUpdates: [
        {
          playerKey: sourceKey,
          patch: {
            lastTargetKey: targetKey,
            lastTargetNight: night,
            lastTargetChanged: changed,
          },
        },
      ],
      reminders: [
        {
          playerIndex: targetIndex,
          reminder: {
            role: "fearmonger",
            imageAlt: "fearmonger",
            name: reminderName,
            lifecycle: "continuous",
            effect: "fearmongerTarget",
            sourceBound: true,
            storytellerNight: night,
            storytellerKey: `fearmonger-target-${sourceKey}`,
          },
        },
      ],
      eventText: changed
        ? `恐惧之灵选择 ${formatPlayerLabel(
            target,
            targetIndex,
          )}（目标已变更，请公开宣布恐惧之灵选择了新的目标）`
        : `恐惧之灵继续选择 ${formatPlayerLabel(
            target,
            targetIndex,
          )}（目标未变更，无需宣布）`,
    };
  },
};
