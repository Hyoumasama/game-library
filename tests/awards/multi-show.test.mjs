import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { comparisonCategory } from "../../lib/awards.ts";

test("only equivalent awards share a comparison row", () => {
  assert.equal(comparisonCategory("bafta","best-game"), comparisonCategory("tga","game-of-the-year"));
  assert.equal(comparisonCategory("joystick","most-wanted-game"), comparisonCategory("tga","most-anticipated-game"));
  assert.notEqual(comparisonCategory("dice","racing-game-of-the-year"), comparisonCategory("tga","best-sports-racing-game"));
});

test("an earlier ceremony and confirmed editions work without conflating remasters", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create table public.games(id bigint primary key,title text,igdb_id bigint,status text,cover_url text,steam_vertical_cover text);
      create table public.canonical_games(id uuid primary key,title text,igdb_id bigint);
      create table public.game_identity_links(game_id bigint primary key references games(id),canonical_game_id uuid references canonical_games(id),confidence numeric);
    `);
    await db.exec(await readFile("supabase/migrations/20261008170017_game_awards.sql","utf8"));
    const migration = (await readdir("supabase/migrations")).find(name => name.endsWith("_multi_show_awards.sql"));
    await db.exec(await readFile(`supabase/migrations/${migration}`,"utf8"));
    await db.exec(`
      insert into games values
        (1,'Example',100,'Wishlist',null,null),
        (2,'Example: Complete Edition',101,'Playing',null,null),
        (3,'Example Remastered',102,'Playing',null,null),
        (4,'Example: Deluxe Edition',103,'Playing',null,null),
        (5,'Ghost of Yotei: Complete Edition',413275,'Playing',null,null);
      insert into canonical_games values
        ('00000000-0000-0000-0000-000000000001','Example',100),
        ('00000000-0000-0000-0000-000000000002','Ghost of Yotei',317627);
      insert into game_identity_links values
        (1,'00000000-0000-0000-0000-000000000001',1),
        (2,'00000000-0000-0000-0000-000000000001',1),
        (3,'00000000-0000-0000-0000-000000000001',1),
        (5,'00000000-0000-0000-0000-000000000002',1);
    `);
    await db.query("select import_award_event($1::jsonb)", [JSON.stringify({
      organization:"bafta", year:2009, ceremony_date:"2010-03-19", ceremony_name:"Test", status:"incomplete", source_url:"https://example.org",
      categories:[{ key:"best-game", name:"Best Game", display_order:0, entries:[
        { key:"example", nominee_name:"Example", nominee_type:"game", status:"winner" },
        { key:"ghost", nominee_name:"Ghost of Yōtei", nominee_type:"game", status:"nominee" },
      ] }],
    })]);
    const { rows } = await db.query("select nominee_name,game_id,owned,library_game_ids from award_details where year=2009 order by nominee_name");
    assert.equal(rows[0].game_id, 2);
    assert.equal(rows[0].owned, true);
    assert.deepEqual(rows[0].library_game_ids.sort(), [1,2]);
    assert.equal(rows[1].game_id, 5);

    const aliases = (await readdir("supabase/migrations")).find(name => name.endsWith("_award_release_aliases.sql"));
    await db.exec(await readFile(`supabase/migrations/${aliases}`, "utf8"));
    await db.exec(`
      insert into games values
        (8,'Silent Hill 2',481,'Unplayed',null,null),
        (9,'Silent Hill 2',222341,'Completed',null,null),
        (10,'Elden Ring',119133,'Completed',null,null),
        (11,'Elden Ring: Shadow of the Erdtree',240009,'Completed',null,null);
    `);
    for (const year of [2001, 2024]) {
      await db.query("select import_award_event($1::jsonb)", [JSON.stringify({
        organization:"tga", year, ceremony_name:"Test", status:"incomplete", source_url:"https://example.org",
        categories:[{key:"game-of-the-year",name:"Game of the Year",display_order:0,entries:[
          {key:"silent",nominee_name:"Silent Hill 2",nominee_type:"game",status:"winner"},
          {key:"expansion",nominee_name:"Elden Ring Shadow of the Erdtree",nominee_type:"game",status:"nominee"},
        ]}],
      })]);
    }
    const matches = (await db.query("select year,nominee_name,game_id from award_details where organization='tga' order by year,nominee_name")).rows;
    assert.deepEqual(matches.map(row => row.game_id), [null, null, 11, 9]);
  } finally { await db.close(); }
});
