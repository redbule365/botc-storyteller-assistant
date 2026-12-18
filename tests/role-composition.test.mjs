import test from "node:test";
import assert from "node:assert/strict";
import {
  adjustCompositionForRoles,
  getLegalRoleOffsets,
  resolveRoleOffset,
  VARIABLE_OUTSIDER_ROLE_IDS,
} from "../src/roleComposition.js";

const BASE_7 = { townsfolk: 5, outsider: 0, minion: 1, demon: 1 };
const BASE_8 = { townsfolk: 5, outsider: 1, minion: 1, demon: 1 };

test("godfather defaults and explicit offsets in 7p and 8p games", () => {
  assert.deepEqual(getLegalRoleOffsets("godfather", BASE_7, { godfather: 1 }), [
    1,
  ]);
  assert.deepEqual(adjustCompositionForRoles(BASE_7, { godfather: 1 }), {
    townsfolk: 4,
    outsider: 1,
    minion: 1,
    demon: 1,
  });

  assert.deepEqual(getLegalRoleOffsets("godfather", BASE_8, { godfather: 1 }), [
    -1,
    1,
  ]);
  assert.deepEqual(adjustCompositionForRoles(BASE_8, { godfather: 1 }), {
    townsfolk: 6,
    outsider: 0,
    minion: 1,
    demon: 1,
  });
  assert.deepEqual(
    adjustCompositionForRoles(BASE_8, { godfather: 1 }, { godfather: 1 }),
    {
      townsfolk: 4,
      outsider: 2,
      minion: 1,
      demon: 1,
    },
  );
});

test("balloonist supports +0 and +1 offsets with +1 default", () => {
  assert.deepEqual(
    getLegalRoleOffsets("balloonist", BASE_8, { balloonist: 1 }),
    [0, 1],
  );
  assert.deepEqual(adjustCompositionForRoles(BASE_8, { balloonist: 1 }), {
    townsfolk: 4,
    outsider: 2,
    minion: 1,
    demon: 1,
  });
  assert.deepEqual(
    adjustCompositionForRoles(BASE_8, { balloonist: 1 }, { balloonist: 0 }),
    {
      townsfolk: 5,
      outsider: 1,
      minion: 1,
      demon: 1,
    },
  );
});

test("godfather and balloonist combine legally in 7p games", () => {
  const counts = { godfather: 1, balloonist: 1 };
  assert.deepEqual(
    getLegalRoleOffsets("godfather", BASE_7, counts, { balloonist: 1 }),
    [-1, 1],
  );
  assert.deepEqual(
    adjustCompositionForRoles(BASE_7, counts, {
      balloonist: 1,
      godfather: -1,
    }),
    {
      townsfolk: 5,
      outsider: 0,
      minion: 1,
      demon: 1,
    },
  );
  assert.equal(
    resolveRoleOffset("godfather", BASE_7, counts, {
      balloonist: 0,
      godfather: -1,
    }),
    1,
  );
  assert.deepEqual(
    adjustCompositionForRoles(BASE_7, counts, {
      balloonist: 0,
      godfather: -1,
    }),
    {
      townsfolk: 4,
      outsider: 1,
      minion: 1,
      demon: 1,
    },
  );
});

test("huntsman always adds 1 outsider without variable offset", () => {
  assert.equal(VARIABLE_OUTSIDER_ROLE_IDS.includes("huntsman"), false);
  assert.deepEqual(adjustCompositionForRoles(BASE_8, { huntsman: 1 }), {
    townsfolk: 4,
    outsider: 2,
    minion: 1,
    demon: 1,
  });
});
