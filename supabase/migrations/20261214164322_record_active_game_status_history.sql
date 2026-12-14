create table public.game_active_status_history (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games(id) on delete cascade,
  changed_at timestamptz not null default statement_timestamp(),
  active_status text check (active_status in ('Playing', 'Continuous'))
);

create index game_active_status_history_lookup
  on public.game_active_status_history (game_id, changed_at desc, id desc);

alter table public.game_active_status_history enable row level security;
revoke all on public.game_active_status_history from public, anon, authenticated;
grant select, insert on public.game_active_status_history to service_role;

create function public.record_game_active_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  previous_status text;
  next_status text;
begin
  if tg_op = 'UPDATE' then
    previous_status := case old.status
      when 'Playing' then 'Playing'
      when 'Currently Playing' then 'Playing'
      when 'Continuous' then 'Continuous'
    end;
  end if;

  next_status := case new.status
    when 'Playing' then 'Playing'
    when 'Currently Playing' then 'Playing'
    when 'Continuous' then 'Continuous'
  end;

  if previous_status is distinct from next_status then
    insert into public.game_active_status_history (game_id, active_status)
    values (new.id, next_status);
  end if;
  return new;
end;
$$;

revoke execute on function public.record_game_active_status() from public, anon, authenticated;

create trigger record_game_active_status
after insert or update of status on public.games
for each row execute function public.record_game_active_status();

-- Seed the state known at installation. Earlier transitions are unavailable.
insert into public.game_active_status_history (game_id, active_status)
select id, case when status = 'Continuous' then 'Continuous' else 'Playing' end
from public.games
where status in ('Playing', 'Currently Playing', 'Continuous');

create function public.get_still_playing_games(p_year integer)
returns table (id bigint, title text, status text, cover text, store text, hardware text)
language sql
stable
security invoker
set search_path = ''
as $$
  with last_status as (
    select distinct on (h.game_id) h.game_id, h.active_status
    from public.game_active_status_history h
    where p_year between 2026 and extract(year from (statement_timestamp() at time zone 'Asia/Riyadh'))
      and h.changed_at < (make_date(p_year + 1, 1, 1)::timestamp at time zone 'Asia/Riyadh')
    order by h.game_id, h.changed_at desc, h.id desc
  )
  select g.id::bigint, g.title::text, s.active_status,
         coalesce(nullif(g.steam_vertical_cover, ''), g.cover_url)::text,
         g.store::text, g.hardware::text
  from last_status s
  join public.games g on g.id = s.game_id
  where s.active_status is not null;
$$;

revoke execute on function public.get_still_playing_games(integer) from public, anon, authenticated;
grant execute on function public.get_still_playing_games(integer) to service_role;
