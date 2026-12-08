-- Edition-specific evidence for ambiguous names and official title variants.
set local lock_timeout = '5s';
set local statement_timeout = '120s';

create table public.award_release_aliases (
  award_year integer not null,
  award_title text not null,
  library_title text not null,
  igdb_id bigint not null check (igdb_id > 0),
  primary key (award_year, award_title)
);
alter table public.award_release_aliases enable row level security;
revoke all on public.award_release_aliases from public, anon, authenticated;
grant select on public.award_release_aliases to service_role;

insert into public.award_release_aliases values
  (2024, 'silent hill 2', 'silent hill 2', 222341),
  (2024, 'elden ring shadow of the erdtree', 'elden ring: shadow of the erdtree', 240009);

create or replace function public.match_award_entries() returns void
language sql security invoker set search_path='' as $$
with candidate_titles as (
  select e.id,coalesce(e.external_game_id,alias.igdb_id) external_game_id,
    coalesce(alias.library_title, source.title) title
  from public.award_entries e
  join public.award_events event on event.id=e.award_event_id
  cross join lateral (
    select public.award_normalize_title(coalesce(e.game_title,
      case when e.nominee_type='game' then e.nominee_name end)) title
  ) source
  left join public.award_release_aliases alias on alias.award_year=event.year
    and alias.award_title=source.title
    and (e.external_game_id is null or e.external_game_id=alias.igdb_id)
  where e.nominee_type in ('game','person')
    and coalesce(e.match_method,'') not in ('manual','blocked')
), editions as materialized (
  select g.id,g.status,g.title,g.igdb_id,c.id canonical_id,c.title base_title,c.igdb_id base_id
  from public.games g join public.game_identity_links l on l.game_id=g.id and l.confidence=1
  join public.canonical_games c on c.id=l.canonical_game_id
  where g.igdb_id<>c.igdb_id and public.award_is_library_edition(g.title,c.title)
), candidates as (
  select e.id entry_id,g.id,g.status,
    case when l.confidence=1 and g.igdb_id=c.igdb_id
      and public.award_normalize_title(g.title)=public.award_normalize_title(c.title) then c.id end canonical_id,
    'exact' kind
  from candidate_titles e join public.games g on public.award_normalize_title(g.title)=e.title
    and (e.external_game_id is null or g.igdb_id=e.external_game_id)
  left join public.game_identity_links l on l.game_id=g.id
  left join public.canonical_games c on c.id=l.canonical_game_id
  union all
  select e.id,g.id,g.status,g.canonical_id,'edition'
  from candidate_titles e join editions g on
    (e.external_game_id is not null and e.external_game_id=g.base_id)
    or (e.external_game_id is null and (public.award_normalize_title(g.base_title)=e.title
      or (g.base_id=317627 and e.title='ghost of yōtei')))
  where public.award_normalize_title(g.title)<>e.title or
    (e.external_game_id is not null and e.external_game_id<>g.igdb_id)
), resolved as (
  select entry_id,
    case when count(*)=1 or (count(canonical_id)=count(*) and count(distinct canonical_id)=1) then
      (array_agg(id order by (status is not distinct from 'Wishlist'),kind<>'exact',id))[1] end game_id,
    case when count(canonical_id)=count(*) and count(distinct canonical_id)=1 then (array_agg(canonical_id))[1] end canonical_id,
    bool_or(kind='edition') has_editions,count(*) candidates
  from candidates group by entry_id
), changes as (
  select e.id,r.game_id,r.canonical_id,
    case when r.game_id is null then null when r.has_editions then 'canonical'
      when t.external_game_id is not null then 'identifier' when r.candidates>1 then 'canonical' else 'exact' end match_method
  from public.award_entries e join candidate_titles t on t.id=e.id left join resolved r on r.entry_id=e.id
  where e.nominee_type in ('game','person') and coalesce(e.match_method,'') not in ('manual','blocked')
)
update public.award_entries e set game_id=c.game_id,canonical_game_id=c.canonical_id,
  match_method=c.match_method,updated_at=now()
from changes c where e.id=c.id and (e.game_id,e.canonical_game_id,e.match_method)
  is distinct from (c.game_id,c.canonical_id,c.match_method);
$$;

select public.match_award_entries();
