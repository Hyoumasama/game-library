create table public.game_companies (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null check (btrim(name) <> ''),
  igdb_company_id bigint unique check (igdb_company_id > 0),
  review_required boolean not null default true
);

create table public.game_company_aliases (
  alias_key text not null,
  alias text not null,
  company_id bigint not null references public.game_companies(id) on delete cascade,
  primary key (alias_key, company_id)
);
create index game_company_aliases_company_idx on public.game_company_aliases(company_id);

create table public.game_company_credits (
  game_id bigint not null references public.games(id) on delete cascade,
  role text not null check (role in ('developer', 'publisher')),
  position integer not null,
  credited_name text not null,
  company_id bigint references public.game_companies(id),
  igdb_company_id bigint,
  primary key (game_id, role, position)
);
create index game_company_credits_company_role_idx on public.game_company_credits(company_id, role, game_id);

alter table public.game_companies enable row level security;
alter table public.game_company_aliases enable row level security;
alter table public.game_company_credits enable row level security;
revoke all on public.game_companies, public.game_company_aliases, public.game_company_credits from public, anon, authenticated;
grant select, insert, update, delete on public.game_companies, public.game_company_aliases, public.game_company_credits to service_role;
grant usage, select on sequence public.game_companies_id_seq to service_role;

alter table public.games
  add column developer_igdb_credits jsonb check (jsonb_typeof(developer_igdb_credits) = 'array'),
  add column publisher_igdb_credits jsonb check (jsonb_typeof(publisher_igdb_credits) = 'array');

create function public.game_company_key(input text) returns text
language sql immutable strict set search_path = ''
as $$ select lower(btrim(regexp_replace(normalize(input, NFKC), '[[:space:]]+', ' ', 'g'))) $$;

create function public.game_company_slug(input text) returns text
language sql immutable strict set search_path = ''
as $$ select trim(both '-' from regexp_replace(lower(input), '[^a-z0-9]+', '-', 'g')) $$;

alter table public.game_company_aliases add column alias_slug text
  generated always as (public.game_company_slug(alias)) stored;
create index game_company_aliases_slug_idx on public.game_company_aliases(alias_slug);

create function public.game_company_names(input text) returns text[]
language sql immutable set search_path = ''
as $$
  select case btrim(input)
    when 'DAEWON MEDIA CO., LTD., WAYCODER CO., LTD.' then array['DAEWON MEDIA CO., LTD.', 'WAYCODER CO., LTD.']
    when 'KOEI TECMO GAMES CO., LTD., CE-Asia(Asia)' then array['KOEI TECMO GAMES CO., LTD.', 'CE-Asia(Asia)']
    when 'wiltOS Technologies, Arkane Studios, Kuju Entertainment' then array['wiltOS Technologies', 'Arkane Studios', 'Kuju Entertainment']
    when 'Schmoovin Studios, Dink' then array['Schmoovin Studios', 'Dink']
    when 'Serafini Productions, Soft Source' then array['Serafini Productions', 'Soft Source']
    else string_to_array(replace(input, chr(13), ''), chr(10))
  end
$$;

with seeds(slug, name, aliases) as (
  values
    ('koei-tecmo', 'Koei Tecmo', array['Koei Tecmo Games', 'KOEI TECMO GAMES CO., LTD.']),
    ('ubisoft-entertainment', 'Ubisoft Entertainment', array['Ubi Soft Entertainment']),
    ('sega', 'Sega', array['Sega Corporation', 'Sega Games']),
    ('nis-america', 'NIS America', array['NIS America, Inc.']),
    ('grabthegames', 'GrabTheGames', array['Grab The Games']),
    ('nexon', 'Nexon', array['Nexon Co. Ltd.']),
    ('d3-publisher', 'D3 Publisher', array['D3Publisher']),
    ('nanairo-enterprise', 'Nanairo Enterprise', array[]::text[]),
    ('playful', 'Playful', array['Playful Corporation']),
    ('tigames', 'TiGames', array['Ti Games']),
    ('ce-asia', 'CE-Asia', array['CE-Asia(Asia)']),
    ('bandai-namco-entertainment', 'Bandai Namco Entertainment', array['Bandai Namco Games', 'Namco Bandai Games'])
), inserted as (
  insert into public.game_companies(slug, name, review_required)
  select slug, name, false from seeds returning id, slug
)
insert into public.game_company_aliases(alias_key, alias, company_id)
select public.game_company_key(alias), alias, inserted.id
from seeds join inserted using (slug)
cross join lateral unnest(array_prepend(seeds.name, seeds.aliases)) as names(alias);

create function public.sync_game_company_role(p_game_id bigint, p_role text, p_text text, p_source jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
  credit record;
  source_id bigint;
  matched_id bigint;
  candidate_count bigint;
  base_slug text;
  candidate_slug text;
  suffix integer;
begin
  delete from public.game_company_credits where game_id = p_game_id and role = p_role;
  for credit in
    select btrim(names.name) as name,
      row_number() over (order by names.position, ids.id)::int as position,
      public.game_company_key(names.name) as key,
      ids.id as source_id
    from unnest(public.game_company_names(p_text)) with ordinality as names(name, position)
    left join lateral (
      select distinct (item->>'id')::bigint as id
      from jsonb_array_elements(coalesce(p_source, '[]'::jsonb)) as source(item)
      where item->>'name' = btrim(names.name) and item->>'id' ~ '^[1-9][0-9]{0,15}$'
    ) ids on true
    where coalesce(public.game_company_key(names.name), '') <> ''
  loop
    source_id := credit.source_id;
    select id into matched_id from public.game_companies where igdb_company_id = source_id;
    if matched_id is null then
      select count(*), min(company.id) into candidate_count, matched_id
      from public.game_company_aliases alias
      join public.game_companies company on company.id = alias.company_id
      where alias.alias_key = credit.key
        and (source_id is null or company.igdb_company_id is null);
      if candidate_count <> 1 then matched_id := null; end if;

      if matched_id is not null and source_id is not null then
        update public.game_companies set igdb_company_id = source_id where id = matched_id;
      elsif matched_id is null and (candidate_count = 0 or source_id is not null) then
        base_slug := coalesce(nullif(public.game_company_slug(credit.name), ''), 'company-' || md5(credit.key));
        candidate_slug := base_slug;
        suffix := 1;
        loop
          insert into public.game_companies(slug, name, igdb_company_id)
          values (candidate_slug, credit.name, source_id)
          on conflict (slug) do nothing returning id into matched_id;
          exit when matched_id is not null;
          suffix := suffix + 1;
          candidate_slug := base_slug || '-' || suffix;
        end loop;
      end if;
    end if;

    if matched_id is not null then
      insert into public.game_company_aliases(alias_key, alias, company_id)
      values (credit.key, credit.name, matched_id) on conflict do nothing;
    end if;

    insert into public.game_company_credits(game_id, role, position, credited_name, company_id, igdb_company_id)
    values (p_game_id, p_role, credit.position, credit.name, matched_id, source_id);
  end loop;
end
$$;

create function public.prepare_game_company_sources() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.igdb_id is distinct from old.igdb_id then
    if new.developer_igdb_credits is not distinct from old.developer_igdb_credits then
      new.developer_igdb_credits := null;
    end if;
    if new.publisher_igdb_credits is not distinct from old.publisher_igdb_credits then
      new.publisher_igdb_credits := null;
    end if;
  end if;
  if new.developer is distinct from old.developer then
    select jsonb_agg(item) into new.developer_igdb_credits
    from jsonb_array_elements(new.developer_igdb_credits) item
    where item->>'name' in (select btrim(name) from unnest(public.game_company_names(new.developer)) names(name));
  end if;
  if new.publisher is distinct from old.publisher then
    select jsonb_agg(item) into new.publisher_igdb_credits
    from jsonb_array_elements(new.publisher_igdb_credits) item
    where item->>'name' in (select btrim(name) from unnest(public.game_company_names(new.publisher)) names(name));
  end if;
  return new;
end
$$;

create function public.sync_game_company_credits() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Serialize directory identity assignment; credit replacements remain in the game's transaction.
  perform pg_advisory_xact_lock(144611812, 1);
  if tg_op = 'INSERT' or new.developer is distinct from old.developer
    or new.developer_igdb_credits is distinct from old.developer_igdb_credits then
    perform public.sync_game_company_role(new.id, 'developer', new.developer, new.developer_igdb_credits);
  end if;
  if tg_op = 'INSERT' or new.publisher is distinct from old.publisher
    or new.publisher_igdb_credits is distinct from old.publisher_igdb_credits then
    perform public.sync_game_company_role(new.id, 'publisher', new.publisher, new.publisher_igdb_credits);
  end if;
  return null;
end
$$;

-- Approving a spelling can link unresolved legacy credits without overriding
-- source-backed assignments for companies with the same name.
create function public.approve_game_company_alias(p_alias text, p_company_id bigint)
returns void language plpgsql set search_path = ''
as $$
declare
  approved_key text := public.game_company_key(p_alias);
begin
  if coalesce(approved_key, '') = '' then
    raise exception 'An alias name is required';
  end if;

  perform pg_advisory_xact_lock(144611812, 1);
  insert into public.game_company_aliases(alias_key, alias, company_id)
  values (approved_key, btrim(p_alias), p_company_id) on conflict do nothing;

  update public.game_company_credits credit set company_id = p_company_id
  where public.game_company_key(credit.credited_name) = approved_key
    and credit.igdb_company_id is null
    and (credit.company_id is null or exists (
      select 1 from public.game_companies company
      where company.id = credit.company_id and company.igdb_company_id is null
    ));

  delete from public.game_company_aliases alias using public.game_companies company
  where alias.alias_key = approved_key and alias.company_id = company.id
    and company.id <> p_company_id and company.igdb_company_id is null;

  update public.game_companies set review_required = false where id = p_company_id;
end
$$;

revoke execute on function public.game_company_key(text), public.game_company_slug(text),
  public.game_company_names(text), public.sync_game_company_role(bigint, text, text, jsonb),
  public.sync_game_company_credits(), public.prepare_game_company_sources(), public.approve_game_company_alias(text, bigint) from public, anon, authenticated;
grant execute on function public.game_company_key(text), public.game_company_slug(text),
  public.game_company_names(text), public.sync_game_company_role(bigint, text, text, jsonb),
  public.sync_game_company_credits(), public.prepare_game_company_sources(), public.approve_game_company_alias(text, bigint) to service_role;

do $$
declare game record;
begin
  for game in select id, developer, publisher from public.games order by id loop
    if game.developer is not null then
      perform public.sync_game_company_role(game.id, 'developer', game.developer, null);
    end if;
    if game.publisher is not null then
      perform public.sync_game_company_role(game.id, 'publisher', game.publisher, null);
    end if;
  end loop;
end
$$;

create trigger prepare_game_company_sources
before update of developer, publisher, igdb_id, developer_igdb_credits, publisher_igdb_credits on public.games
for each row execute function public.prepare_game_company_sources();

create trigger sync_game_company_credits
after insert or update of developer, publisher, igdb_id, developer_igdb_credits, publisher_igdb_credits on public.games
for each row execute function public.sync_game_company_credits();
