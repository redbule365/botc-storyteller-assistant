// Role positions are compact, but adjacency follows physical seats including travelers.
export function seatMarionetteNextToDemon(
  shuffledRoleIds,
  targetPlayerIndexes,
  seatCount,
  roles,
  random = Math.random,
) {
  const puppet = shuffledRoleIds.indexOf("marionette");
  const demon = shuffledRoleIds.findIndex(
    (id) => roles.get(id)?.team === "demon",
  );
  if (puppet >= 0 && demon >= 0) {
    // Swap roles only, preserving every traveler seat.
    const pairs = targetPlayerIndexes.flatMap((seat, i) => {
      const j = targetPlayerIndexes.indexOf((seat + 1) % seatCount);
      return j < 0
        ? []
        : [
            [i, j],
            [j, i],
          ];
    });
    const adjacent = pairs.filter(([i]) => i === demon);
    const options = adjacent.length ? adjacent : pairs;
    const pair = options[Math.floor(random() * options.length)];
    if (pair) {
      const [a, b] = pair;
      [shuffledRoleIds[a], shuffledRoleIds[demon]] = [
        shuffledRoleIds[demon],
        shuffledRoleIds[a],
      ];
      const current = shuffledRoleIds.indexOf("marionette");
      [shuffledRoleIds[b], shuffledRoleIds[current]] = [
        shuffledRoleIds[current],
        shuffledRoleIds[b],
      ];
    }
  }
}
