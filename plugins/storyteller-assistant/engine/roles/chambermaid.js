import { formatPlayerLabel, isPlayerTheDrunk } from "../rules";

export const calculateChambermaidInfo = ({
  players = [],
  targetIndexes = [],
  wokePlayerIndexes = [],
  roles = null,
}) => {
  const wokeSet = new Set(
    (Array.isArray(wokePlayerIndexes)
      ? wokePlayerIndexes
      : Array.from(wokePlayerIndexes || [])
    ).map((idx) => Number(idx)),
  );

  const targets = targetIndexes
    .filter((idx) => idx >= 0 && idx < players.length)
    .map((idx) => {
      const player = players[idx];
      const woke = wokeSet.has(idx);
      const isDrunk = isPlayerTheDrunk(player, roles);
      return {
        playerIndex: idx,
        label: formatPlayerLabel(player, idx),
        roleName: player?.role?.name || player?.role?.id || "未知角色",
        woke,
        isDrunk,
      };
    });

  const count = targets.filter((item) => item.woke).length;
  const notes = [];
  if (targets.some((item) => item.isDrunk)) {
    notes.push(
      "所选目标中包含酒鬼：若其今晚因以为的镇民能力被唤醒，按官方规则仍计入唤醒次数。",
    );
  }

  return {
    count,
    targets,
    notes,
  };
};

export default {
  id: "chambermaid",
  information: true,
  action: {
    players: 2,
    aliveOnly: true,
    excludeSelf: true,
  },
};
