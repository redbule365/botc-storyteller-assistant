import { getPlayerSourceRoleId } from "../../engine/grimoire";

export const PHILOSOPHER_INSTANT_EVENT_MAP = {
  artist: { eventKey: "artist", tone: "is-artist" },
  savant: { eventKey: "savant", tone: "is-artist" },
  fisherman: { eventKey: "fisherman", tone: "is-artist" },
  juggler: { eventKey: "juggler", tone: "is-artist" },
  amnesiac: { eventKey: "amnesiac", tone: "is-artist" },
  alsaahir: { eventKey: "alsaahir", tone: "is-artist" },
  slayer: { eventKey: "slayer", tone: "is-slayer" },
  gossip: { eventKey: "gossip", tone: "is-artist" },
  sweetheart: { eventKey: "sweetheart", tone: "is-sweetheart", attention: true },
  klutz: { eventKey: "klutz", tone: "is-sweetheart", attention: true },
  mutant: { eventKey: "madness", tone: "is-madness" },
  damsel: { eventKey: "damsel", tone: "is-sweetheart" },
  tinker: { eventKey: "tinker", tone: "is-sweetheart" },
  moonchild: { eventKey: "moonchild", tone: "is-sweetheart", attention: true },
};

export const isPhilosopherSeat = (player, roles) =>
  Boolean(player && getPlayerSourceRoleId(player, roles) === "philosopher");

export const isGainedAbilitySeat = (player, roleId) =>
  Boolean(player && player.role?.id !== roleId && player.gainedRole?.id === roleId);

export const findPhilosopherInstantEntry = (players = [], roles = null) => {
  for (let index = 0; index < players.length; index += 1) {
    const player = players[index];
    if (!isPhilosopherSeat(player, roles)) continue;
    const gainedRoleId = player.gainedRole?.id || "";
    const meta = PHILOSOPHER_INSTANT_EVENT_MAP[gainedRoleId];
    if (meta) {
      return {
        player,
        playerIndex: index,
        gainedRoleId,
        ...meta,
      };
    }
  }
  return null;
};

export const getActiveWindowInfo = (state, getters, eventKey, getterName) => {
  if (
    state?.philosopherInstantMode &&
    getters?.philosopherInstantWindowInfo?.active &&
    getters.philosopherInstantWindowInfo.eventKey === eventKey &&
    getters.philosopherInstantWindowInfo.windowInfo
  ) {
    return getters.philosopherInstantWindowInfo.windowInfo;
  }
  return getters?.[getterName];
};
