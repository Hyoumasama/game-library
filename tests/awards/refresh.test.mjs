import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { comparisonCategory } from '../../lib/awards.ts';
const read = path => readFile(path, 'utf8');
const report = JSON.parse(await read('data/awards/refresh-2026-report.json'));

test('every refreshed show has valid, documented results and Steam stays pending', async () => {
  assert.equal(comparisonCategory('joystick','still-playing-award-pc-console'), 'best-ongoing-game');
  const proof = JSON.parse(await read('data/awards/verification/publication.json')).find(p => p.year === 2026);
  assert.equal(proof.sha256, report.editions.find(e => e.file === 'tga-2026.json').sha256);
  assert.equal(new Set(report.editions.map(e => e.file.split('-')[0])).size, 7);
  for (const edition of report.editions) {
    const event = JSON.parse(await read(`data/awards/${edition.file}`));
    assert.ok(event.categories.length);
    assert.equal(event.categories.length, edition.categories);
    assert.equal(new Set(event.categories.map(c => c.key)).size, event.categories.length);
    for (const category of event.categories) {
      assert.ok(Number.isInteger(category.display_order));
      assert.ok(category.entries.every(e => e.nominee_name && (e.nominee_type !== 'game' || e.game_title)));
      assert.equal(new Set(category.entries.map(e => e.key)).size, category.entries.length);
      assert.equal(category.entries.filter(e => e.status === 'winner').length, event.results_pending ? 0 : 1);
    }
    assert.ok(edition.sources.every(url => url.startsWith('https://')));
    assert.equal(edition.sha256, createHash('sha256').update(JSON.stringify(event)).digest('hex'));
  }
});

test('refresh migration imports twice, preserves matching, and rejects premature publication', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table games(id bigint primary key,title text,igdb_id bigint,status text,cover_url text,steam_vertical_cover text);
      create table canonical_games(id uuid primary key,title text,igdb_id bigint);
      create table game_identity_links(game_id bigint primary key references games(id),canonical_game_id uuid references canonical_games(id),confidence numeric);
      insert into games values(1,'Grand Theft Auto VI',null,'Playing',null,null),(2,'Big Walk',null,'Playing',null,null);`);
    await db.exec(await read('supabase/migrations/20261008170017_game_awards.sql'));
    await db.exec(await read('supabase/migrations/20261207162123_multi_show_awards.sql'));
    const sql = await read('supabase/migrations/20261225080011_refresh_awards_2026.sql');
    await db.exec(sql);
    const before = (await db.query('select count(*)::int n from award_entries')).rows[0].n;
    await db.exec(sql);
    assert.equal((await db.query('select count(*)::int n from award_entries')).rows[0].n, before);
    assert.equal((await db.query('select count(*)::int n from games')).rows[0].n, 2);
    assert.ok((await db.query("select count(*)::int n from award_details where year=2026 and game_id is not null")).rows[0].n > 0);
    assert.equal((await db.query("select count(*)::int n from award_details where year=2026 and organization='steam' and status='winner'")).rows[0].n, 0);
    const steam = JSON.parse(await read('data/awards/steam-2026.json'));
    for (const bad of [{ ...steam, status:'published', verified:true, verification_notes:'Attempted early publication' }, { ...steam, results_pending:false }]) {
      await assert.rejects(db.query('select import_award_event($1::jsonb)', [JSON.stringify(bad)]));
    }
    const twice = structuredClone(steam);
    twice.categories[0].entries[0].status='winner';twice.categories[0].entries[1].status='winner';
    await assert.rejects(db.query('select import_award_event($1::jsonb)', [JSON.stringify(twice)]));
    assert.equal((await db.query("select status from award_events where year=2026 and award_organization='steam'")).rows[0].status, 'incomplete');
  } finally { await db.close(); }
});
