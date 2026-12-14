import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("Still Playing preserves the status at the Riyadh year boundary", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create table public.games (
        id bigint primary key, title text, status text, steam_vertical_cover text,
        cover_url text, store text, hardware text
      );
      grant select, insert, update on games to service_role;
      insert into games (id, title, status) values
        (1, 'Finished next year', 'Currently Playing'),
        (2, 'Keeps playing', 'Playing'),
        (3, 'Finished this year', 'Playing'),
        (4, 'Never started', 'Unplayed');
    `);
    await db.exec(readFileSync(new URL(
      "../../supabase/migrations/20261214164322_record_active_game_status_history.sql",
      import.meta.url,
    ), "utf8"));
    await db.exec(`
      set role service_role;
      update games set status = 'Completed' where id in (1, 3);
      update games set status = 'Continuous' where id = 2;
      insert into games (id, title, status) values (5, 'Started next year', 'Playing');
      reset role;
      update game_active_status_history set changed_at = '2026-12-30 12:00:00+00';
      update game_active_status_history set changed_at = '2026-12-31 21:00:00+00'
        where (game_id = 1 and active_status is null) or game_id = 5;
      set role service_role;
    `);

    const { rows } = await db.query("select id, status from get_still_playing_games(2026) order by id");
    assert.deepEqual(rows.map(({ id, status }) => [Number(id), status]), [
      [1, "Playing"],
      [2, "Continuous"],
    ]);
    assert.deepEqual((await db.query("select * from get_still_playing_games(2025)")).rows, []);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from get_still_playing_games(2026)"), { code: "42501" });
  } finally {
    await db.close();
  }
});
