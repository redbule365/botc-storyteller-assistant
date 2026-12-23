import {
  getPlayerAlignment,
  getPlayerRealRoleId,
  getPlayerRealTeam,
  isPlayerSoberAndHealthy,
} from "../rules/players";
import { findAliveNeighbors } from "./tbInfo";
import { resolveNightDeaths } from "./bmrProtection";
import { COMMON_ROLE_ACTIONS } from "./actions";
import seamstress from "./seamstress";

export const yinyangshi = {
  id: "yinyangshi",
  information: true,
  action: {
    players: 0,
    characters: 4,
    characterSlots: COMMON_ROLE_ACTIONS.dreamer.characterSlots.flatMap((slot) =>
      [1, 2].map((i) => ({
        ...slot,
        key: slot.key + i,
        label: slot.label + i,
      })),
    ),
  },
};

export const validYinyangshi = (step, slots, players, roles) => {
  const ids = step.action.characterSlots.map((slot) => slots[slot.key]);
  if (
    new Set(ids).size !== 4 ||
    !step.action.characterSlots.every((slot, i) =>
      slot.teams.includes(roles.get(ids[i])?.team),
    )
  )
    return false;
  if (step.informationPolicy !== "true") return true;
  const present = new Set(players.map((p) => getPlayerRealRoleId(p, roles)));
  return ids.filter((id) => present.has(id)).length === 2;
};

export const nightwatchman = {
  ...seamstress,
  id: "nightwatchman",
  action: { players: 1, confirmBeforeUse: true },
};

export const daoshi = {
  id: "daoshi",
  action: { players: 1 },
  onUse(ctx) {
    const { players, roles, step, selectedPlayerIndexes, night } = ctx;
    if (getPlayerRealTeam(players[selectedPlayerIndexes[0]], roles) !== "demon")
      return {};
    const i = step.sourcePlayerIndex;
    const effects = resolveNightDeaths(ctx, [i]);
    effects.roleStateUpdates = [
      {
        playerKey: players[i].storytellerId || players[i].id || String(i),
        patch: { daoshiNight: night },
      },
    ];
    return effects;
  },
};

export const acrobat = {
  id: "acrobat",
  playerWoke: false,
  action: { players: 0 },
  onUse(ctx) {
    const goodSeats = ctx.players.map((p) =>
      getPlayerAlignment(p, ctx.roles) === "good" ? p : { isDead: true },
    );
    const i = ctx.step.sourcePlayerIndex;
    const triggered = findAliveNeighbors(goodSeats, i).some(
      (j) => !isPlayerSoberAndHealthy(ctx.players[j], ctx.roles),
    );
    return triggered ? resolveNightDeaths(ctx, [i]) : {};
  },
};

const nominated = (p) =>
  p.reminders?.some((r) => r.role === "yangguren" && r.effect === "nominated");
export const yangguren = {
  id: "yangguren",
  worksWhenDead: true,
  playerWoke: false,
  action: { players: 0 },
  reminders: { 0: { lifecycle: "event", effect: "nominated" } },
  shouldWake: ({ players }) => players.some(nominated),
  onUse(ctx) {
    const targets = ctx.players.flatMap((p, i) => (nominated(p) ? [i] : []));
    return {
      ...resolveNightDeaths(ctx, targets, 1),
      clearStorytellerKeyPrefix: "yangguren-nom-",
    };
  },
};

export const taowu = {
  id: "taowu",
  action: { players: 1 },
  reminders: { 0: { lifecycle: "event", effect: "killedByDemon" } },
  onUse(ctx) {
    const effects = resolveNightDeaths(ctx, ctx.selectedPlayerIndexes);
    const { players, roles, step, night } = ctx;
    if (
      !step.extraAttack &&
      effects.deaths.some(
        (i) => getPlayerRealTeam(players[i], roles) === "outsider",
      )
    ) {
      const i = step.sourcePlayerIndex;
      effects.roleStateUpdates = [
        {
          playerKey: players[i].storytellerId || players[i].id || String(i),
          patch: { taowuExtraNight: night },
        },
      ];
    }
    return effects;
  },
};
