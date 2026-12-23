import editionJSON from "./editions.json";

export const TEENSYVILLE_MAX_PLAYERS = 6;
export const DEFAULT_MIN_PLAYERS = 5;
export const DEFAULT_MAX_PLAYERS = 20;

const TEENSYVILLE_EDITION_IDS = new Set(
  editionJSON
    .filter(
      (edition) =>
        edition?.isTeensyville ||
        (Number(edition?.maxPlayers) > 0 &&
          Number(edition?.maxPlayers) <= TEENSYVILLE_MAX_PLAYERS),
    )
    .map((edition) => edition.id),
);

export const countNonTravelers = (players = []) =>
  (players || []).filter((player) => player?.role?.team !== "traveler").length;

export const isTeensyvilleEdition = (editionOrId) => {
  if (!editionOrId) return false;
  if (typeof editionOrId === "string") {
    return TEENSYVILLE_EDITION_IDS.has(editionOrId);
  }
  if (editionOrId.isTeensyville) return true;
  if (editionOrId.id && TEENSYVILLE_EDITION_IDS.has(editionOrId.id)) {
    return true;
  }
  const maxPlayers = Number(editionOrId.maxPlayers);
  if (
    Number.isFinite(maxPlayers) &&
    maxPlayers > 0 &&
    maxPlayers <= TEENSYVILLE_MAX_PLAYERS
  ) {
    return true;
  }
  if (/teensyville|汀西维尔/i.test(String(editionOrId.name || ""))) {
    return true;
  }
  return false;
};

export const getEditionMinPlayers = (edition) => {
  const minPlayers = Number(edition?.minPlayers);
  if (Number.isFinite(minPlayers) && minPlayers > 0) {
    return minPlayers;
  }
  return DEFAULT_MIN_PLAYERS;
};

export const getEditionMaxPlayers = (edition) => {
  const maxPlayers = Number(edition?.maxPlayers);
  if (Number.isFinite(maxPlayers) && maxPlayers > 0) {
    return maxPlayers;
  }
  if (isTeensyvilleEdition(edition)) {
    return TEENSYVILLE_MAX_PLAYERS;
  }
  return DEFAULT_MAX_PLAYERS;
};

export const isTeensyvilleGame = ({
  players = [],
  nonTravelers,
  edition = null,
} = {}) => {
  if (isTeensyvilleEdition(edition)) return true;
  const count =
    typeof nonTravelers === "number"
      ? nonTravelers
      : countNonTravelers(players);
  return count <= TEENSYVILLE_MAX_PLAYERS;
};

export const hasDemonBluffs = (context = {}) => !isTeensyvilleGame(context);

export const hasEvilRecognition = (context = {}) => !isTeensyvilleGame(context);
