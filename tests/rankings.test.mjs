import assert from "node:assert/strict";
import test from "node:test";
import { populate, valid, move } from "../app/rankings/model.ts";
import { getYear, playedGameIds } from "../lib/gameYear.ts";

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

test("rankings combine starts, completions and logs once per year", () => {
  const games = [
    { id: 1, date_started: "2025-11-01", completion_last_played: "2026-02-01" },
    { id: 2, date_started: "2025-01-01", completion_last_played: "2025-03-01" },
    { id: 3, date_started: null, completion_last_played: null },
    { id: 4, date_started: null, completion_last_played: "2025-09-01" },
  ];
  const logs = [{ game_id: "2" }, { game_id: 3 }, { game_id: 3 }];
  const ids = playedGameIds(2025, games, logs);
  assert.deepEqual(ids, [2, 3, 1, 4]);
  assert.deepEqual(playedGameIds(2026, games, []), [1]);
  assert.deepEqual(playedGameIds(2025, games, []), [1, 2, 4]);
  const saved = move(move(board, 1, "GOTY"), 3, "Excluded");
  const updated = populate(saved, library, ids);
  assert.deepEqual(updated.GOTY, [1]);
  assert.deepEqual(updated.Unranked, [2, 4]);
});
