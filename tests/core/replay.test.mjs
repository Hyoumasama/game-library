import test from "node:test";
import assert from "node:assert/strict";
import { summarize, insights } from "../../lib/replay.ts";

test("Dropped games keep their hours but cannot win The Regular", () => {
  const data = summarize([
    { game_id: 1, title: "Dropped game", hours: 10, month: 1 },
    { game_id: 1, title: "Dropped game", hours: 10, month: 2 },
    { game_id: 2, title: "Completed game", hours: 5, month: 1 },
  ]);
  const rows = [
    { id: 1, title: "Dropped game", status: " Dropped " },
    { id: 2, title: "Completed game", status: "Completed" },
  ];
  const report = insights(2026, data.games, rows);
  assert.equal(report.regular.id, 2);
  assert.equal(data.total, 25);
  assert.equal(report.mix.Hardware[0].hours, 25);
  assert.equal(insights(2026, data.games, rows.map(row => ({ ...row, status: "Dropped" }))).regular, undefined);
});

test("Replay ranks by annual time, aggregating all log entries by game and month", () => {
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
  assert.equal(result.games[0].monthlyHours[0], 5);
  assert.equal(result.games[0].monthlyHours[11], 2.5);
  assert.equal(result.games[1].monthlyHours[11], 0);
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

test("Replay separates annual purchases from time and deduplicates overlapping fetches", () => {
  const logs = summarize([
    { game_id: 1, title: "One", hours: 5, month: 1 },
    { game_id: 2, title: "Two", hours: 10, month: 2 },
  ]);
  const game = {
    id: 1,
    title: "One",
    hardware: "PC",
    platform: "Steam",
    genres: ["RPG", "Action"],
    date_of_purchase: "2025-04-01",
    price: "25,50 SAR",
    release: "2005-04-01",
  };
  const report = insights(2025, logs.games, [
    game,
    game,
    {
      ...game,
      id: 2,
      hardware: "pc",
      platform: "GOG",
      date_of_purchase: "2024-01-01",
      genres: ["RPG"],
      score: 90,
    },
    { ...game, id: 3, price: 100 },
    { ...game, id: 4, store: "Piracy" },
  ]);
  assert.equal(report.spend, 125.5);
  assert.equal(report.unused, 100);
  assert.equal(report.best.id, 1);
  assert.equal(report.mix.Hardware[0].hours, 15);
  assert.equal(report.mix.Platform[0].name, "GOG");
  assert.equal(report.genres[0].hours, 15);
  assert.equal(report.favorite.id, 2);
});
test("Missing library metadata keeps playtime but creates no purchases", () => {
  const logs = summarize([{ game_id: 1, title: "One", hours: 5, month: 1 }]);
  const report = insights(2025, logs.games, []);
  assert.equal(report.mix.Hardware[0].name, "Unspecified");
  assert.equal(report.paid.length, 0);
  assert.equal(report.best, undefined);
});
