import assert from "node:assert/strict";
import test from "node:test";
import { populate, valid, move } from "../app/rankings/model.ts";
import { getYear } from "../lib/gameYear.ts";

const library = new Set([1, 2, 3, 4]);
const board = populate(null, library, [1, 1, 2, 3]);

test("a new winner promotes the old winner to the front of S", () => {
  const old = move(move(board, 3, "S"), 1, "GOTY");
  const next = move(old, 2, "GOTY");
  assert.deepEqual(next.GOTY, [2]);
  assert.deepEqual(next.S, [1, 3]);
  assert.deepEqual(old.GOTY, [1]);
  assert.ok(valid(next));
  assert.ok(!valid({ ...next, GOTY: [2, 4] }));
  assert.ok(!valid({ ...next, F: [1] }));
});

test("manual additions, exclusions and order survive new logs", () => {
  const edited = move(move(board, 1, "Excluded"), 4, "Unranked", 2);
  const loaded = populate(edited, library, [1, 2, 2, 3, 99]);
  assert.deepEqual(loaded.Unranked, [4, 2, 3]);
  assert.deepEqual(move(loaded, 4, "Unranked", 3).Unranked, [2, 4, 3]);
  assert.deepEqual(board.Unranked, [1, 2, 3]);
});

test("archive dates accept both full and short years", () => {
  assert.equal(getYear("2019-01-31"), 2019);
  assert.equal(getYear("31-Jan-19"), 2019);
  assert.equal(getYear(null), null);
});
