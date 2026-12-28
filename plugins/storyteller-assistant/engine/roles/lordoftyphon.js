import game from "@/game.json";

export function typhonSeats(players, reverse = false) {
  const seats = players.flatMap((p, i) =>
    p.role?.team === "traveler" ? [] : [i],
  );
  const center = seats.findIndex((i) => players[i].role?.id === "lordoftyphon");
  if (center < 0 || seats.length < 5) return [];
  const count = game[Math.min(15, seats.length) - 5].minion + 1;
  const left = reverse ? Math.ceil(count / 2) : Math.floor(count / 2);
  return Array.from(
    { length: count + 1 },
    (_, i) => seats[(center - left + i + seats.length) % seats.length],
  ).filter((i) => i !== seats[center]);
}

export default {
  id: "lordoftyphon",
  reminders: { 0: { lifecycle: "event", effect: "killedByDemon" } },
  getStepConfig: ({ phase }) => ({
    action:
      phase === "firstNight"
        ? { players: 0 }
        : { players: 1, reminderIndex: 0 },
  }),
};
