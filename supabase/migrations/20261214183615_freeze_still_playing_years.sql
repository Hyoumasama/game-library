create table public.still_playing_year_snapshots (
  year integer primary key check (year >= 2026),
  games jsonb not null
);

alter table public.still_playing_year_snapshots enable row level security;
revoke all on public.still_playing_year_snapshots from public, anon, authenticated, service_role;
grant select, insert on public.still_playing_year_snapshots to service_role;

create function public.calculate_still_playing_year(p_year integer)
returns table (
  id bigint, title text, cover text, store text, hardware text,
  hours numeric, percent numeric, months integer[]
)
language sql
stable
set search_path = ''
as $$
  with active_games as (
    select * from public.get_still_playing_games(p_year)
  ),
  monthly as (
    select distinct on (l.game_id, l.month) l.game_id, l.month, coalesce(l.hours, 0)::numeric as hours
    from public.monthly_play_logs l
    join active_games g on g.id = l.game_id
    where l.year = p_year
    order by l.game_id, l.month, l.hours desc, l.log_id
  ),
  game_hours as (
    select game_id, sum(monthly.hours) as hours, array_agg(month order by month)::integer[] as months
    from monthly
    group by game_id
  )
  select g.id, g.title, g.cover, g.store, g.hardware,
    coalesce(h.hours, 0),
    coalesce(h.hours * 100 / nullif(sum(h.hours) over (), 0), 0),
    coalesce(h.months, '{}')
  from active_games g
  left join game_hours h on h.game_id = g.id;
$$;

create function public.seal_still_playing_year(p_year integer)
returns void
language sql
set search_path = ''
as $$
  insert into public.still_playing_year_snapshots (year, games)
  select p_year, (
    select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb)
    from public.calculate_still_playing_year(p_year) g
  )
  where p_year between 2026 and extract(year from statement_timestamp() at time zone 'Asia/Riyadh') - 1
    and not exists (
      select 1 from public.still_playing_year_snapshots s where s.year = p_year
    )
  on conflict (year) do nothing;
$$;

-- Seal closed years before any write that could remove or change their inputs.
create function public.seal_still_playing_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.seal_still_playing_year(y)
  from generate_series(2026, extract(year from statement_timestamp() at time zone 'Asia/Riyadh')::integer - 1) y;
  return null;
end;
$$;

create trigger seal_still_playing_before_log_change
before insert or update or delete or truncate on public.monthly_play_logs
for each statement execute function public.seal_still_playing_before_write();

create trigger seal_still_playing_before_game_removal
before delete or truncate on public.games
for each statement execute function public.seal_still_playing_before_write();

create function public.get_still_playing_replay(p_year integer)
returns table (
  id bigint, title text, cover text, store text, hardware text,
  hours numeric, percent numeric, months integer[], total_hours numeric
)
language plpgsql
set search_path = ''
as $$
declare
  current_year integer := extract(year from statement_timestamp() at time zone 'Asia/Riyadh');
begin
  if p_year = current_year then
    return query
      select g.*, coalesce(live.hours_played::numeric, g.hours)
      from public.calculate_still_playing_year(p_year) g
      join public.games live on live.id = g.id;
  elsif p_year between 2026 and current_year - 1 then
    perform public.seal_still_playing_year(p_year);
    return query
      select g.*, coalesce(live.hours_played::numeric, g.hours)
      from public.still_playing_year_snapshots s
      cross join lateral jsonb_to_recordset(s.games) as g(
        id bigint, title text, cover text, store text, hardware text,
        hours numeric, percent numeric, months integer[]
      )
      left join public.games live on live.id = g.id
      where s.year = p_year;
  end if;
end;
$$;

revoke execute on function public.calculate_still_playing_year(integer),
  public.seal_still_playing_year(integer), public.seal_still_playing_before_write(),
  public.get_still_playing_replay(integer) from public, anon, authenticated;
grant execute on function public.calculate_still_playing_year(integer),
  public.seal_still_playing_year(integer), public.get_still_playing_replay(integer) to service_role;
