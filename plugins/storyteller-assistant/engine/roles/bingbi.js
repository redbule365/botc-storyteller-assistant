export const diedByDay = (player, night) =>
  player.reminders?.some(
    (r) => r.effect === "bingbiDiedToday" && r.storytellerNight === night,
  );

export default {
  id: "bingbi",
  information: true,
  deathTrigger: "bingbiDeath",
  worksWhenDead: true,
  reminders: {
    0: {
      lifecycle: "duration",
      effect: "bingbiDiedToday",
      expires: "nextDawn",
    },
  },
  getStepConfig({ player, night }) {
    const day = diedByDay(player, night);
    return {
      action: { players: 1, learnAlignment: day ? "good" : "evil" },
      reminder: day ? "指向一名善良玩家。" : "指向一名邪恶玩家。",
    };
  },
};
