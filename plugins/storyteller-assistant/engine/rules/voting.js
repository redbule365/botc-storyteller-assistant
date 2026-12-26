export const voteThreshold = (players, isExile = false) =>
  Math.ceil(players.filter((player) => isExile || !player.isDead).length / 2);

export const canVote = (player) =>
  Boolean(player && !(player.isDead && player.isVoteless));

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
