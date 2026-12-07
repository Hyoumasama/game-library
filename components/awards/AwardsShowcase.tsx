"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { awardStats, awardShows, comparisonCategory, firstAwardSeason, type Award } from "@/lib/awards";
import type { AwardEvent } from "@/lib/server/awards";
import TrophyIcon from "./TrophyIcon";
import { useIsAdmin } from "@/lib/useAdminStatus";

function EntryCard({ entry, featured = false, published }: { entry: Award; featured?: boolean; published: boolean }) {
  const winner = entry.status === "winner";
  const body = <><div className={`relative overflow-hidden rounded-xl bg-zinc-900 ${featured ? "aspect-[16/11]" : "aspect-[4/3]"}`}>
    {entry.image_url ? <SafeImage src={entry.image_url} alt={entry.nominee_name} fill loading={featured ? "eager" : "lazy"} sizes={featured ? "(min-width: 768px) 45vw, 90vw" : "(min-width: 1024px) 15vw, 40vw"} className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"/> : <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,.12),transparent_70%)]"><TrophyIcon status={entry.status} className={`${featured ? "h-20 w-20" : "h-10 w-10"} text-amber-200/40`}/></div>}
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent p-3 pt-12"><span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest ${winner ? "text-amber-200" : "text-zinc-300"}`}><TrophyIcon status={entry.status} className="h-6 w-5"/>{winner ? published ? "Winner" : "Reported winner" : "Nominee"}</span></div>
  </div><div className="px-1 pb-1 pt-3"><h3 className={`${featured ? "text-2xl" : "text-sm"} font-bold leading-snug`}>{entry.nominee_name}</h3>{entry.nominee_type !== "game" && <p className="mt-1 text-xs text-zinc-500">{entry.game_title || entry.nominee_type}</p>}<p className={`mt-2 text-[10px] font-bold uppercase tracking-wider ${entry.owned ? "text-cyan-300" : "text-zinc-500"}`}>{entry.owned ? "In your library" : entry.game_id ? "On your wishlist" : entry.nominee_type === "game" ? "Outside your library" : ""}</p></div></>;
  const style = `group block min-w-0 overflow-hidden rounded-2xl border p-2 motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1 ${winner ? "border-amber-300/35 bg-amber-300/[.04] shadow-[0_0_25px_rgba(251,191,36,.06)]" : "border-zinc-800 bg-zinc-950/60"} ${entry.game_id ? "hover:border-cyan-300/60 focus-visible:outline-2 focus-visible:outline-cyan-300" : ""}`;
  return entry.game_id ? <Link href={`/game/${entry.game_id}`} className={style}>{body}</Link> : <article className={style}>{body}</article>;
}
export default function AwardsShowcase({ events, event, entries }: { events: AwardEvent[]; event: AwardEvent; entries: Award[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isAdmin = useIsAdmin();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [nomineeShows, setNomineeShows] = useState<Record<string, string>>({});
  const stats = awardStats(entries.filter(entry => entry.event_status === "published"));
  const editions = events.filter(edition => edition.year === event.year);
  const years = [...new Set(events.map(edition => edition.year))];
  const comparisonYears = years.filter(year => events.filter(edition => edition.year === year).length > 1);
  const categories = useMemo(() => {
    const groups = new Map<string, { key: string; name: string; order: number; entries: Award[] }>();
    for (const entry of [...entries].sort((a, b) =>
      Number(b.organization === "tga") - Number(a.organization === "tga") || a.display_order - b.display_order
    )) {
      const key = comparisonCategory(entry.organization, entry.category_key);
      const group = groups.get(key) ?? { key, name: entry.category_name, order: key === "game-of-the-year" ? -1 : entry.display_order, entries: [] };
      group.entries.push(entry);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.order - b.order);
  }, [entries]);
  const visibleCategories = categories.flatMap(category => {
    const matching = category.entries.filter(entry =>
      (filter !== "owned" || entry.owned) && (filter !== "winners" || entry.status === "winner") &&
      `${entry.nominee_name} ${entry.game_title || ""} ${entry.category_name} ${awardShows[entry.organization] || entry.organization}`.toLowerCase().includes(search.trim().toLowerCase())
    );
    if (!matching.length) return [];
    const columns = editions.flatMap(edition => {
      const showEntries = matching.filter(entry => entry.organization === edition.award_organization);
      if (!showEntries.length) return [];
      return [{ edition, winners: showEntries.filter(entry => entry.status === "winner"), nominees: showEntries.filter(entry => entry.status !== "winner") }];
    }).sort((a,b) => Object.keys(awardShows).indexOf(a.edition.award_organization) - Object.keys(awardShows).indexOf(b.edition.award_organization));
    return [{ ...category, columns }];
  });

  return <div aria-busy={pending} className={pending ? "opacity-60" : ""}>
    <header className="my-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-200/20 bg-zinc-900 px-6 py-7 md:px-9">
      <h1 className="text-4xl font-black tracking-tight md:text-5xl">GOTY <span className="text-amber-200">{event.year}</span></h1>
      <label className="text-sm text-zinc-300">Award year
        <select value={event.year} onChange={e => startTransition(() => router.push(`/goty?year=${e.target.value}`))}
          className="ml-2 rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-white">
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
    </header>
    <nav aria-label="Award editions" className="mb-5 flex gap-2 overflow-x-auto pb-2">
      {years.map(year => <Link key={year} href={`/goty?year=${year}`} aria-current={year === event.year ? "page" : undefined}
        className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${year === event.year ? "border-amber-200/40 bg-amber-200/10 text-amber-200" : "border-white/10 text-zinc-400"}`}>{year}</Link>)}
    </nav>
    {editions.length === 1 && comparisonYears.length > 0 && <Link href={`/goty?year=${comparisonYears[0]}`} className="mb-4 inline-block text-sm text-amber-200 hover:underline">
      Compare award shows in {comparisonYears[0]}
    </Link>}
    <p className="mb-5 text-sm text-zinc-400">{categories.length} categories · {stats.games} games in published results · {stats.libraryGames} in your library · {stats.wins} confirmed library wins</p>
    {(editions.length < Object.keys(awardShows).length || editions.some(edition => edition.status !== "published")) &&
      <details className="mb-5 text-sm text-zinc-400">
        <summary className="cursor-pointer">Edition coverage</summary>
        <ul className="mt-2 space-y-1">
          {Object.entries(awardShows).map(([key, name]) => {
            const edition = editions.find(item => item.award_organization === key);
            return <li key={key}>{name} · {edition ? edition.status === "published" ? "Published" : "Source review in progress" : event.year < firstAwardSeason[key] ? "Show had not started" : "Edition not in this archive"}{edition?.data_notes && ` · ${edition.data_notes}`}</li>;
          })}
        </ul>
      </details>}
    <div className="mb-7 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-zinc-950 p-3">
      <div className="flex gap-1">{[["all","All entries"],["owned","Owned games"],["winners","Winners"]].map(([value,label]) =>
        <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
          className={`rounded-lg px-3 py-2 text-xs font-bold ${filter === value ? "bg-amber-200 text-black" : "text-zinc-400 hover:text-white"}`}>{label}</button>)}</div>
      <input aria-label="Search nominees and categories" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search awards or games" className="min-w-40 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-sm"/>
      <select aria-label="Jump to category" defaultValue="" onChange={e => document.getElementById(e.target.value)?.scrollIntoView()} className="max-w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm">
        <option value="" disabled>Jump to category</option>{visibleCategories.map(category => <option key={category.key} value={category.key}>{category.name}</option>)}
      </select>
    </div>
    <div className="space-y-10">{visibleCategories.map(category => {
      const withNominees = category.columns.filter(column => column.nominees.length);
      const selected = withNominees.find(column => column.edition.award_organization === nomineeShows[category.key]) ?? withNominees[0];
      return <section key={category.key} id={category.key} className="scroll-mt-6 border-t border-white/10 pt-6" aria-label={category.name}>
        <h2 className="mb-5 border-l-4 border-amber-300 pl-3 text-2xl font-bold">{category.name}</h2>
        <div className="flex snap-x gap-4 overflow-x-auto pb-3 lg:grid lg:[grid-template-columns:repeat(var(--show-count),minmax(0,1fr))]"
          style={{ "--show-count": category.columns.length } as React.CSSProperties}>
          {category.columns.map(({ edition, winners, nominees }) => {
            const show = awardShows[edition.award_organization] ?? edition.ceremony_name;
            const published = edition.status === "published";
            const exactName = (winners[0] ?? nominees[0]).category_name;
            return <div key={edition.id} className={`w-[78%] max-w-xs shrink-0 snap-start sm:w-[42%] lg:w-auto ${category.columns.length === 1 ? "lg:max-w-md" : "lg:max-w-none"}`}>
              <div className="mb-2 md:min-h-20">
                <a className="text-sm font-bold hover:underline" href={edition.source_url}>{show}</a>
                <p className="text-xs text-zinc-400">{exactName}{edition.ceremony_date ? ` · ${edition.ceremony_date.slice(0, 4)} ceremony` : ""}</p>
              </div>
              <div className="space-y-2">{winners.map(entry => <EntryCard key={entry.id} entry={entry} featured published={published}/>)}</div>
              {nominees.length > 0 && <div className="mt-4 hidden lg:block">
                <h3 className="mb-2 text-sm font-semibold">Nominees</h3>
                <div className="grid grid-cols-2 gap-2">{nominees.map(entry => <EntryCard key={entry.id} entry={entry} published={published}/>)}</div>
              </div>}
              {filter === "all" && !search.trim() && !nominees.length && edition.award_organization === "joystick" &&
                <p className="mt-3 text-xs text-zinc-500">Nominee list pending</p>}
            </div>;
          })}
        </div>
        {selected && <div className="mt-4 lg:hidden">
          <label className="flex items-center justify-between gap-2 text-sm font-semibold">Nominees
            <select value={selected.edition.award_organization} onChange={e => setNomineeShows(previous => ({ ...previous, [category.key]: e.target.value }))}
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm">
              {withNominees.map(({ edition }) => <option key={edition.id} value={edition.award_organization}>{awardShows[edition.award_organization] ?? edition.ceremony_name}</option>)}
            </select>
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">{selected.nominees.map(entry => <EntryCard key={entry.id} entry={entry} published={selected.edition.status === "published"}/>)}</div>
        </div>}
      </section>;
    })}</div>
    {!visibleCategories.length && <p className="py-12 text-center text-zinc-400">No entries match these filters.</p>}
    {isAdmin && <footer className="mt-12 border-t border-zinc-800 py-5 text-sm"><Link href="/goty/review" className="text-amber-200 underline">Review library matches</Link></footer>}
  </div>;
}
