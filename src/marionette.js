// Role positions are compact, but adjacency follows physical seats including travelers.
export function seatMarionetteNextToDemon(
  shuffledRoleIds,
  targetPlayerIndexes,
  seatCount,
  roles,
  random = Math.random,
  { lilMonstaInPlay = false } = {},
) {
  const puppet = shuffledRoleIds.indexOf("marionette");
  const anchorTeam = lilMonstaInPlay ? "minion" : "demon";
  const anchor = shuffledRoleIds.findIndex(
    (id) => id !== "marionette" && roles.get(id)?.team === anchorTeam,
  );
  if (puppet >= 0 && anchor >= 0) {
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
    const adjacent = pairs.filter(([i]) => i === anchor);
    const options = adjacent.length ? adjacent : pairs;
    const pair = options[Math.floor(random() * options.length)];
    if (pair) {
      const [a, b] = pair;
      [shuffledRoleIds[a], shuffledRoleIds[anchor]] = [
        shuffledRoleIds[anchor],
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
