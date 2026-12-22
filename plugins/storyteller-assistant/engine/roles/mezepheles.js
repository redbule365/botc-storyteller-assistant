import {
  canConvertToEvil,
  formatPlayerLabel,
  getPlayerAlignment,
} from "../rules";

const reminders = {
  0: { lifecycle: "permanent", effect: "turnsEvil" },
  1: { lifecycle: "usage", effect: "abilityUsed" },
};

export default {
  id: "mezepheles",
  reminders,
  action: { optional: true, mezephelesMode: true },
  getStepConfig({ phase, players = [], runtime = {} }) {
    if (phase !== "otherNight") return {};
    const targetKey = runtime.mezephelesSpokenTargetKey || "";
    if (!targetKey) return {};
    const targetIndex = players.findIndex(
      (p, idx) => (p?.storytellerId || p?.id || String(idx)) === targetKey,
    );
    if (targetIndex < 0 || !players[targetIndex]) return {};
    const label = formatPlayerLabel(players[targetIndex], targetIndex);
    const wordText = runtime.secretWord
      ? `「${runtime.secretWord}」`
      : "秘密词";
    return {
      reminder: `白日已标记 ${label} 说出${wordText}，请选中该玩家确认其今夜转为邪恶阵营。`,
    };
  },
  onUse({
    players = [],
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    fabled = [],
    initialEvilCount = null,
    secretWord = "",
  }) {
    const sourceIndex = step?.playerIndex ?? step?.actorIndexes?.[0];
    const source = players[sourceIndex];
    if (!source) return {};
    const playerKey = source.storytellerId || source.id || String(sourceIndex);
    if (night === 1) {
      if (!secretWord) return {};
      return {
        roleStateUpdates: [{ playerKey, patch: { secretWord } }],
        eventText: `灵言师关键词为「${secretWord}」`,
      };
    }
    const targetIndex = selectedPlayerIndexes[0];
    const target = players[targetIndex];
    if (!(night > 1) || !target) return {};
    const { allowed, reason } = canConvertToEvil({
      players,
      fabled,
      initialEvilCount,
    });
    if (allowed && getPlayerAlignment(target) !== "good") return {};

    const role = roles?.get?.("mezepheles") || source.role;
    const makeReminder = (playerIndex, index, fallback) => ({
      playerIndex,
      reminder: {
        role: "mezepheles",
        imageAlt: "mezepheles",
        name: role?.reminders?.[index] || fallback,
        ...reminders[index],
        storytellerKey: `mezepheles-${playerKey}-${index}`,
        storytellerNight: night,
      },
    });
    const patch = {
      used: true,
      usedNight: night,
      mezephelesSpokenTargetKey: "",
      mezephelesSpokenTargetIndex: -1,
    };
    const used = makeReminder(sourceIndex, 1, "失去能力");
    if (!allowed) {
      return {
        reminders: [used],
        roleStateUpdates: [{ playerKey, patch }],
        eventText: `${reason}，灵言师失去能力`,
      };
    }
    return {
      alignmentChanges: [{ playerIndex: targetIndex, alignment: "evil" }],
      reminders: [makeReminder(targetIndex, 0, "邪恶"), used],
      roleStateUpdates: [
        { playerKey, patch: { ...patch, convertedPlayerIndex: targetIndex } },
      ],
      eventText: `灵言师使${formatPlayerLabel(
        target,
        targetIndex,
      )}变为邪恶阵营`,
    };
  },
};
