create table public.year_rankings (
  year integer primary key check (year between 1900 and 9999),
  revision integer not null default 1,
  board jsonb not null check (jsonb_typeof(board) = 'object')
);
alter table public.year_rankings enable row level security;
revoke all on public.year_rankings from public, anon, authenticated;
grant select, insert, update on public.year_rankings to service_role;
