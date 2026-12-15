import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../../lib/replay.ts";

test("Replay ranks by annual time, counting each game and month once", () => {
  const entry = { title: "Game", game_id: 1, month: 1, hours: "2.5" };
  const result = summarize([
    entry,
    entry,
    { ...entry, month: 12 },
    { ...entry, game_id: 2, hours: 6 },
  ]);
  assert.equal(result.total, 13.5);
  assert.equal(result.games.length, 2);
  assert.equal(result.games[0].hours, 7.5);
  assert.equal(result.games[0].months.size, 2);
  assert.equal(result.months[0], 11);
  assert.equal(result.months[11], 2.5);
});

test("Replay ignores invalid months and missing time", () => {
  assert.deepEqual(
    summarize([
      { month: 13, hours: 5 },
      { month: 1, hours: null },
    ]),
    summarize([]),
  );
});
