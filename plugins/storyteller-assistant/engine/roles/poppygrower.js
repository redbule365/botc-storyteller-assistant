import { isPlayerAbilityActive } from "../rules";

export const isPoppyGrowerBlockingRecognition = (players = [], roles = null) =>
  players.some(
    (player) =>
      player.role?.id === "poppygrower" &&
      !player.isDead &&
      isPlayerAbilityActive(player, roles),
  );

export const findDeadPoppyGrowerNeedingRecognition = (
  players = [],
  roleStates = {},
  roles = null,
) => {
  const poppyRole = roles?.get?.("poppygrower");
  const wakeReminderName = poppyRole?.reminders?.[0] || "邪恶角色互认";
  for (let i = 0; i < players.length; i += 1) {
    const player = players[i];
    if (player.role?.id !== "poppygrower" || !player.isDead) continue;
    const playerKey = player.storytellerId || player.id || String(i);
    const runtime = roleStates[playerKey] || roleStates[i] || {};
    if (runtime.evilRecognized) continue;
    const hasAlreadyWokenReminder = (player.reminders || []).some(
      (r) => r.role === "poppygrower" && r.name === wakeReminderName,
    );
    if (hasAlreadyWokenReminder && runtime.evilRecognizedNight) continue;
    return { index: i, player, playerKey };
  }
  return null;
};

export default {
  id: "poppygrower",
  worksWhenDead: true,
  reminders: {
    0: {
      lifecycle: "event",
      effect: "evilRecognized",
    },
  },
  shouldWake({ phase, player, runtime }) {
    if (phase === "firstNight") return false;
    if (phase === "otherNight") {
      return Boolean(player?.isDead && !runtime?.evilRecognized);
    }
    return false;
  },
  onUse({ step, night, players = [], roles }) {
    const actorIndex = step?.sourcePlayerIndex ?? step?.playerIndex ?? -1;
    const actor = players[actorIndex];
    const playerKey = actor
      ? actor.storytellerId || actor.id || String(actorIndex)
      : "";
    const poppyRole = roles?.get?.("poppygrower");
    const reminderName = poppyRole?.reminders?.[0] || "邪恶角色互认";
    return {
      reminders:
        actorIndex >= 0
          ? [
              {
                playerIndex: actorIndex,
                reminder: {
                  role: "poppygrower",
                  imageAlt: "poppygrower",
                  name: reminderName,
                  lifecycle: "event",
                  effect: "evilRecognized",
                  storytellerKey: `poppygrower-evil-wakes-${playerKey}`,
                  storytellerNight: night,
                },
              },
            ]
          : [],
      roleStateUpdates: playerKey
        ? [
            {
              playerKey,
              patch: {
                evilRecognized: true,
                evilRecognizedNight: night,
              },
              applyWhenInactive: true,
            },
          ]
        : [],
      eventText: "罂粟种植者已死亡，今晚安排恶魔与爪牙互相认识",
    };
  },
};
