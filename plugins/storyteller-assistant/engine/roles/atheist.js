export const isAtheistInPlay = (players = []) =>
  players.some((player) => player.role?.id === "atheist");

export const isAtheistInEdition = (edition = null, roles = null) => {
  if (Array.isArray(edition?.roles) && edition.roles.includes("atheist")) {
    return true;
  }
  if (roles && typeof roles.has === "function" && roles.has("atheist")) {
    return true;
  }
  return false;
};

export const evaluateStorytellerExecution = (players = []) => {
  if (isAtheistInPlay(players)) {
    return {
      team: "good",
      roleId: "atheist",
      condition: "storytellerExecuted",
      reason: "无神论者在场，说书人被处决，善良阵营获胜",
    };
  }
  return {
    team: "evil",
    roleId: "atheist",
    condition: "storytellerExecutedWithoutAtheist",
    reason: "无神论者不在场，说书人被处决，邪恶阵营获胜",
  };
};

export default {
  id: "atheist",
};
