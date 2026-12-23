import { canConvertToEvil } from "../rules/spiritOfIvory";
import { isPlayerAbilityActive, getPlayerAlignment } from "../rules/players";

export function nichenExecution(players, target, roles) {
  const actor = players.findIndex((p) => p.role.id === "nichen");
  const rival = players.findIndex((p) =>
    p.reminders.some((m) => m.role === "nichen"),
  );
  if (actor < 0 || rival < 0 || ![actor, rival].includes(target)) return null;
  const other = target === actor ? rival : actor;
  return {
    actor,
    other: isPlayerAbilityActive(players[actor], roles) ? other : -1,
  };
}
export default {
  id: "nichen",
  worksWhenDead: true,
  reminders: { 0: { lifecycle: "permanent", effect: "nemesis" } },
  shouldWake: ({ phase, runtime }) =>
    phase === "firstNight" || !!runtime.nemesisWake,
  getStepConfig: ({ phase }) => ({
    action:
      phase === "firstNight"
        ? { players: 1, excludeSelf: true, reminderIndex: 0 }
        : null,
  }),
  onUse({ step, players, roles, fabled, initialEvilCount }) {
    if (step.action) return {};
    const playerIndex = step.actorIndexes[0];
    const result = canConvertToEvil({ players, fabled, initialEvilCount });
    if (
      !result.allowed ||
      getPlayerAlignment(players[playerIndex], roles) === "evil"
    )
      return { eventText: result.reason || "阵营未改变" };
    return {
      alignmentChanges: [{ playerIndex, alignment: "evil" }],
      eventText: playerIndex + 1 + "号因逆臣转为邪恶",
    };
  },
};
