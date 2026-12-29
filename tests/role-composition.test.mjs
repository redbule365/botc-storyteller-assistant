import test from "node:test";
import assert from "node:assert/strict";
import {
  adjustCompositionForRoles,
  getLegalRoleOffsets,
  isOffSeatRole,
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

test("atheist removes all evil roles and shifts those slots to townsfolk", () => {
  assert.deepEqual(adjustCompositionForRoles(BASE_7, { atheist: 1 }), {
    townsfolk: 7,
    outsider: 0,
    minion: 0,
    demon: 0,
  });
  assert.deepEqual(adjustCompositionForRoles(BASE_8, { atheist: 1 }), {
    townsfolk: 7,
    outsider: 1,
    minion: 0,
    demon: 0,
  });
  assert.deepEqual(
    adjustCompositionForRoles(BASE_8, { atheist: 1, huntsman: 1 }),
    {
      townsfolk: 6,
      outsider: 2,
      minion: 0,
      demon: 0,
    },
  );
});

test("sentinel supports -1, 0, +1 offsets with 0 default and clamps negative outsiders", () => {
  assert.deepEqual(getLegalRoleOffsets("sentinel", BASE_7, { sentinel: 1 }), [
    0,
    1,
  ]);
  assert.deepEqual(adjustCompositionForRoles(BASE_7, { sentinel: 1 }), {
    townsfolk: 5,
    outsider: 0,
    minion: 1,
    demon: 1,
  });
  assert.deepEqual(
    adjustCompositionForRoles(BASE_7, { sentinel: 1 }, { sentinel: 1 }),
    {
      townsfolk: 4,
      outsider: 1,
      minion: 1,
      demon: 1,
    },
  );

  assert.deepEqual(getLegalRoleOffsets("sentinel", BASE_8, { sentinel: 1 }), [
    -1,
    0,
    1,
  ]);
  assert.deepEqual(
    adjustCompositionForRoles(BASE_8, { sentinel: 1 }, { sentinel: -1 }),
    {
      townsfolk: 6,
      outsider: 0,
      minion: 1,
      demon: 1,
    },
  );
  assert.deepEqual(
    adjustCompositionForRoles(
      BASE_8,
      { sentinel: 1, godfather: 1 },
      { sentinel: -1, godfather: -1 },
    ),
    {
      townsfolk: 5,
      outsider: 1,
      minion: 1,
      demon: 1,
    },
  );
});

test("lilmonsta is off-seat, reduces demon target to 0, and keeps N seated roles", () => {
  const BASE_12 = { townsfolk: 7, outsider: 2, minion: 2, demon: 1 };
  assert.equal(isOffSeatRole("lilmonsta"), true);
  assert.equal(isOffSeatRole("imp"), false);

  const comp12 = adjustCompositionForRoles(BASE_12, { lilmonsta: 1 });
  assert.deepEqual(comp12, {
    townsfolk: 7,
    outsider: 2,
    minion: 3,
    demon: 0,
  });
  assert.equal(
    comp12.townsfolk + comp12.outsider + comp12.minion + comp12.demon,
    12,
  );

  // Lord of Typhon stays on a seat (total remains 12)
  const typhon12 = adjustCompositionForRoles(BASE_12, { lordoftyphon: 1 });
  assert.deepEqual(typhon12, {
    townsfolk: 6,
    outsider: 2,
    minion: 3,
    demon: 1,
  });

  // 7p with Lil' Monsta: 5T + 0O + 2M + 0D = 7 seated
  assert.deepEqual(adjustCompositionForRoles(BASE_7, { lilmonsta: 1 }), {
    townsfolk: 5,
    outsider: 0,
    minion: 2,
    demon: 0,
  });
});
