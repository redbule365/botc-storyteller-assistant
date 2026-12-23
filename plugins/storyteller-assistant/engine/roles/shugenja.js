import { getPlayerAlignment } from "../rules/players";

export const SHUGENJA_DIRECTIONS = ["顺时针", "逆时针"];

export function directions(players, index, policy, roles) {
  const both = [...SHUGENJA_DIRECTIONS];
  if (policy === "arbitrary") return both;
  for (let d = 1; d <= players.length / 2; d++) {
    const [cw, ccw] = [d, -d].map(
      (offset) =>
        getPlayerAlignment(
          players[(index + offset + players.length) % players.length],
          roles,
        ) === "evil",
    );
    if (cw && ccw) return both;
    if (cw || ccw) {
      const clockwise = policy === "false" ? ccw : cw;
      return [clockwise ? "顺时针" : "逆时针"];
    }
  }
  return both;
}

export default { id: "shugenja", information: true, action: { players: 0 } };
