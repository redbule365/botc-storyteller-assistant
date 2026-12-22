import { getPlayerHealthStatus } from "../../engine/rules";

const formatSeatShort = (index) =>
  Number.isInteger(index) && index >= 0 ? `${index + 1}号` : "";

const resolveRoleName = (roles, roleId) => {
  if (!roleId) return "";
  return roles?.get?.(roleId)?.name || roleId;
};

const formatSeatSummary = (step, players = []) => {
  if (!step) return "";
  const sourceIdx = Number.isInteger(step.sourcePlayerIndex)
    ? step.sourcePlayerIndex
    : step.actorIndexes?.length === 1
    ? step.actorIndexes[0]
    : -1;
  if (sourceIdx >= 0 && players[sourceIdx]) {
    return formatSeatShort(sourceIdx);
  }
  const indexes = (step.actorIndexes?.length
    ? step.actorIndexes
    : step.playerIndexes || []
  ).filter((idx) => Number.isInteger(idx) && players[idx]);
  if (indexes.length === 1) {
    return formatSeatShort(indexes[0]);
  }
  if (indexes.length > 1 && indexes.length <= 3) {
    return indexes.map(formatSeatShort).join("、");
  }
  return "";
};

const resolveStepHealthStatus = (step, players = [], roles) => {
  if (!step) return "healthy";
  const sourceIdx = Number.isInteger(step.sourcePlayerIndex)
    ? step.sourcePlayerIndex
    : step.actorIndexes?.length === 1
    ? step.actorIndexes[0]
    : -1;
  if (sourceIdx >= 0 && players[sourceIdx]) {
    return getPlayerHealthStatus(players[sourceIdx], roles);
  }
  return step.healthStatus || "healthy";
};

export const formatNightStepResultSummary = ({
  step,
  transaction,
  status,
  players = [],
  roles,
}) => {
  if (status === "skipped") {
    return "已跳过";
  }
  if (status !== "completed" || !transaction?.selection) {
    return "";
  }
  const sel = transaction.selection;
  if (sel.librarianZeroOutsiders) {
    return "0外来者";
  }

  const parts = [];
  const validIndexes = (sel.playerIndexes || []).filter(
    (idx) => Number.isInteger(idx) && idx >= 0 && idx < players.length,
  );
  if (validIndexes.length) {
    parts.push(validIndexes.map(formatSeatShort).join("、"));
  } else if (
    Number.isInteger(sel.damselTargetIndex) &&
    sel.damselTargetIndex >= 0 &&
    sel.damselTargetIndex < players.length
  ) {
    parts.push(formatSeatShort(sel.damselTargetIndex));
  }

  if (sel.characterId) {
    parts.push(resolveRoleName(roles, sel.characterId));
  } else if (sel.characterSlots && typeof sel.characterSlots === "object") {
    const slotNames = Object.values(sel.characterSlots)
      .filter(Boolean)
      .map((id) => resolveRoleName(roles, id));
    if (slotNames.length) {
      parts.push(slotNames.join("/"));
    }
  } else if (
    Array.isArray(sel.engineerCharacterIds) &&
    sel.engineerCharacterIds.length
  ) {
    parts.push(
      sel.engineerCharacterIds
        .map((id) => resolveRoleName(roles, id))
        .join("/"),
    );
  }

  if (sel.impDecision === "noDeath") {
    parts.push("无人死亡");
  } else if (
    sel.impDecision === "bounce" &&
    Number.isInteger(sel.impSecondaryIndex) &&
    sel.impSecondaryIndex >= 0
  ) {
    parts.push(`弹→${formatSeatShort(sel.impSecondaryIndex)}`);
  }

  if (!parts.length && step?.roleId && sel.demonKillDecision === "block") {
    // Only show block note if step actually had arbitrary demon kill selection
    if (sel.stepId === step.id && step.team === "demon" && step.action) {
      return "";
    }
  }

  if (!parts.length) return "";
  return `→ ${parts.join(" · ")}`;
};

export const buildNightOverviewSteps = ({
  state,
  nightSteps = [],
  remainingNightSteps = [],
  currentStep = null,
  players = [],
  roles,
}) => {
  if (!["firstNight", "otherNight"].includes(state.phase)) return [];

  const liveById = new Map();
  nightSteps.forEach((step) => {
    if (step?.id) liveById.set(step.id, step);
  });

  const items = [];
  const seenIds = new Set();

  (state.stepHistoryIds || []).forEach((stepId) => {
    const tx = state.stepTransactions?.[stepId] || null;
    const step = liveById.get(stepId) || tx?.step || null;
    if (!step) return;
    seenIds.add(stepId);
    const isSkipped =
      (state.skippedStepIds || []).includes(stepId) ||
      tx?.result === "skipped" ||
      tx?.result === "automatic-skipped";
    const status = isSkipped ? "skipped" : "completed";
    items.push({
      id: stepId,
      index: items.length + 1,
      roleId: step.roleId || "",
      roleName: step.roleName || step.roleId || "",
      team: step.team || "",
      seatLabel: formatSeatSummary(step, players),
      healthStatus: resolveStepHealthStatus(step, players, roles),
      status,
      resultSummary: formatNightStepResultSummary({
        step,
        transaction: tx,
        status,
        players,
        roles,
      }),
    });
  });

  const upcomingSteps = [];
  if (
    state.reviewStep?.id &&
    !seenIds.has(state.reviewStep.id) &&
    !remainingNightSteps.some((step) => step.id === state.reviewStep.id)
  ) {
    upcomingSteps.push(state.reviewStep);
  }
  remainingNightSteps.forEach((step) => {
    if (step?.id && !seenIds.has(step.id)) {
      upcomingSteps.push(step);
    }
  });

  upcomingSteps.forEach((step) => {
    seenIds.add(step.id);
    const isCurrent = Boolean(currentStep && currentStep.id === step.id);
    items.push({
      id: step.id,
      index: items.length + 1,
      roleId: step.roleId || "",
      roleName: step.roleName || step.roleId || "",
      team: step.team || "",
      seatLabel: formatSeatSummary(step, players),
      healthStatus: resolveStepHealthStatus(step, players, roles),
      status: isCurrent ? "current" : "upcoming",
      resultSummary: "",
    });
  });

  return items;
};
