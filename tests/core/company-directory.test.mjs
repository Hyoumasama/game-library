import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("company-directory migration backfills and resolves credits safely", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create table public.games (id bigint primary key, igdb_id bigint, developer text, publisher text);
      grant select, insert, update, delete on public.games to service_role;
      insert into games values (1, 3, 'DAEWON MEDIA CO., LTD., WAYCODER CO., LTD.', 'Koei Tecmo Games');
    `);

    const migrations = new URL("../../supabase/migrations/", import.meta.url);
    const migration = (await readdir(migrations)).find(name => name.endsWith("_game_company_directory.sql"));
    await db.exec(await readFile(new URL(migration, migrations), "utf8"));

    const read = async id => (await db.query(`
      select role, credited_name, company.slug, credit.igdb_company_id::int as source_id
      from game_company_credits credit left join game_companies company on company.id = credit.company_id
      where game_id = $1 order by role, position
    `, [id])).rows;
    assert.deepEqual((await read(1)).map(row => row.credited_name),
      ["DAEWON MEDIA CO., LTD.", "WAYCODER CO., LTD.", "Koei Tecmo Games"]);
    assert.equal((await read(1))[2].slug, "koei-tecmo");

    await db.exec(`
      set role service_role;
      insert into games(id, igdb_id, developer, developer_igdb_credits) values
        (2, 4, 'Studio, Inc.', '[{"name":"Studio, Inc.","id":42}]'),
        (3, 5, 'New Studio', '[{"name":"New Studio","id":42}]'),
        (4, 6, 'New Studio', '[{"name":"New Studio","id":43}]'),
        (5, null, 'New Studio', null),
        (7, 7, 'New Studio', '[{"name":"New Studio","id":42},{"name":"New Studio","id":43}]');
    `);
    assert.equal((await read(2))[0].slug, (await read(3))[0].slug);
    assert.notEqual((await read(3))[0].slug, (await read(4))[0].slug);
    assert.equal((await read(5))[0].slug, null);
    assert.deepEqual((await read(7)).map(credit => credit.source_id), [42, 43]);

    await db.exec(`
      update games set developer = 'Manual credit' where id = 3;
      update games set developer = 'New Studio' where id = 3;
      insert into games(id, developer) values (6, 'Studio Incorporated');
      select approve_game_company_alias('Studio Incorporated', id)
      from game_companies where igdb_company_id = 42;
    `);
    assert.equal((await read(3))[0].source_id, null);
    assert.equal((await read(3))[0].slug, null);
    assert.equal((await read(6))[0].slug, (await read(2))[0].slug);
    await db.exec("delete from games where id = 6");
    assert.equal((await read(6)).length, 0);

    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from game_companies"), /permission denied/);
    await assert.rejects(db.query("select approve_game_company_alias('Studio', 1)"), /permission denied/);
  } finally {
    await db.close();
  }
});
