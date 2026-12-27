export const voteThreshold = (players, isExile = false) =>
  Math.ceil(players.filter((player) => isExile || !player.isDead).length / 2);

export const canVote = (player) =>
  Boolean(player && !(player.isDead && player.isVoteless));

const defaultVotePlayerKey = (player, index) =>
  player?.storytellerId || player?.id || String(index);

export const computeVoteOrderMap = (
  players,
  voterKeys,
  nomineeIndex,
  getKey = defaultVotePlayerKey,
) => {
  const orderMap = {};
  if (
    !Array.isArray(players) ||
    !players.length ||
    !Array.isArray(voterKeys) ||
    !voterKeys.length
  ) {
    return orderMap;
  }
  const voterSet = new Set(voterKeys);
  const count = players.length;
  const hasValidNominee =
    Number.isInteger(nomineeIndex) && nomineeIndex >= 0 && nomineeIndex < count;
  let rank = 0;
  for (let step = 0; step < count; step += 1) {
    const seatIndex = hasValidNominee ? (nomineeIndex + 1 + step) % count : step;
    const key = getKey(players[seatIndex], seatIndex);
    if (voterSet.has(key)) {
      rank += 1;
      orderMap[key] = rank;
    }
  }
  return orderMap;
};

export const countVotes = (entry, players, voterKeys) => {
  const voters = players.filter(
    (player) => canVote(player) && voterKeys.includes(player.key),
  );
  return {
    threshold: voteThreshold(players, entry.isExile),
    voterKeys: voters.map((player) => player.key),
    voteCount: voters.length,
    spentGhostVoterKeys: voters.filter((p) => p.isDead).map((p) => p.key),
  };
};

export const executionStanding = (entries) => {
  let highest = -1;
  let markedPlayer = -1;
  let markedNominator = -1;
  let isTied = false;
  for (const entry of entries) {
    if (
      entry.isExile ||
      entry.voteStatus !== "locked" ||
      entry.voteCount < entry.threshold ||
      entry.voteCount < highest
    )
      continue;
    isTied = entry.voteCount === highest;
    highest = entry.voteCount;
    markedPlayer = isTied
      ? -1
      : entry.resolvedNomineeIndex ?? entry.nomineeIndex;
    markedNominator = isTied ? -1 : entry.nominatorIndex ?? -1;
  }
  return { highest, markedPlayer, markedNominator, isTied };
};
