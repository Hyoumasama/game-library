"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { awardShows, comparisonCategory, type Award } from "@/lib/awards";
import type { AwardEvent } from "@/lib/server/awards";
import TrophyIcon from "./TrophyIcon";
import { useIsAdmin } from "@/lib/useAdminStatus";

function EntryCard({ entry, featured = false }: { entry: Award; featured?: boolean }) {
  const winner = entry.status === "winner";
  const trophy = <TrophyIcon organization={entry.organization} status={entry.status} className={featured ? "h-20 w-20" : "h-10 w-10"} />;
  const body = <>
    <div className={`relative overflow-hidden rounded-xl bg-zinc-900 ${featured ? "aspect-[16/11]" : "aspect-[4/3]"}`}>
      {entry.image_url ? <>
        <SafeImage src={entry.image_url} alt="" fill loading={featured ? "eager" : "lazy"}
          sizes={featured ? "(min-width: 1024px) 22vw, 78vw" : "(min-width: 1024px) 11vw, 45vw"}
          className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105" />
        {winner && <span className="absolute bottom-2 right-2 rounded-lg bg-black/65 p-1">
          <TrophyIcon organization={entry.organization} status="winner" className="h-7 w-7" />
        </span>}
      </> : <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,.12),transparent_70%)]">{trophy}</div>}
    </div>
    <div className="px-1 pb-1 pt-3">
      <h3 className={`${featured ? "text-xl" : "text-sm"} font-bold leading-snug`}>{entry.nominee_name}</h3>
      {entry.nominee_type !== "game" && entry.game_title && <p className="mt-1 text-xs text-zinc-500">{entry.game_title}</p>}
    </div>
  </>;
  const style = `group block min-w-0 overflow-hidden rounded-2xl border p-2 motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1 ${winner ? "border-amber-300/35 bg-amber-300/[.04] shadow-[0_0_25px_rgba(251,191,36,.06)]" : "border-zinc-800 bg-zinc-950/60"} ${entry.game_id ? "hover:border-cyan-300/60 focus-visible:outline-2 focus-visible:outline-cyan-300" : ""}`;
  return entry.game_id ? <Link href={`/game/${entry.game_id}`} className={style}>{body}</Link> : <article className={style}>{body}</article>;
}
export default function AwardsShowcase({ events, event, entries, show = "all" }: { events: AwardEvent[]; event: AwardEvent; entries: Award[]; show?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isAdmin = useIsAdmin();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [nomineeShows, setNomineeShows] = useState<Record<string, string>>({});
  const editions = events.filter(edition => edition.year === event.year && (show === "all" || edition.award_organization === show));
  const years = [...new Set(events.map(edition => edition.year))].sort((a, b) => b - a);
  const shows = Object.entries(awardShows);
  const shownEntries = useMemo(() => entries.filter(entry => show === "all" || entry.organization === show), [entries, show]);
  function navigate(year: number, organization: string) {
    const params = new URLSearchParams({ year: String(year) });
    if (organization !== "all") params.set("show", organization);
    startTransition(() => router.push(`/goty?${params}`));
  }
  const categories = useMemo(() => {
    const groups = new Map<string, { key: string; name: string; order: number; entries: Award[] }>();
    for (const entry of [...shownEntries].sort((a, b) =>
      Number(b.organization === "tga") - Number(a.organization === "tga") || a.display_order - b.display_order
    )) {
      const key = comparisonCategory(entry.organization, entry.category_key);
      const group = groups.get(key) ?? { key, name: entry.category_name, order: key === "game-of-the-year" ? -1 : entry.display_order, entries: [] };
      group.entries.push(entry);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.order - b.order);
  }, [shownEntries]);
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
      <h1 className="text-4xl font-black tracking-tight md:text-5xl">Awards <span className="text-amber-200">{event.year}</span></h1>
      <div className="flex flex-wrap gap-3">
      <label className="text-sm text-zinc-300">Year
        <select value={event.year} onChange={e => navigate(Number(e.target.value), show)}
          className="ml-2 rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-white">
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label className="text-sm text-zinc-300">Show
        <select value={show} onChange={e => navigate(event.year, e.target.value)}
          className="ml-2 max-w-full rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-white">
          <option value="all">All shows</option>
          {shows.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      </div>
    </header>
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
        <div className="flex snap-x gap-4 overflow-x-auto pb-3 xl:grid xl:[grid-template-columns:repeat(var(--show-count),minmax(0,1fr))]"
          style={{ "--show-count": category.columns.length } as React.CSSProperties}>
          {category.columns.map(({ edition, winners, nominees }) => {
            const show = awardShows[edition.award_organization] ?? edition.ceremony_name;
            const exactName = (winners[0] ?? nominees[0]).category_name;
            return <div key={edition.id} className={`w-[78%] max-w-xs shrink-0 snap-start sm:w-[42%] xl:w-auto ${category.columns.length === 1 ? "xl:max-w-md" : "xl:max-w-none"}`}>
              <div className="mb-2 md:min-h-20">
                <a className="text-sm font-bold hover:underline" href={edition.source_url}>{show}</a>
                <p className="text-xs text-zinc-400">{exactName}{edition.status !== "published" && !winners.length ? " \u00b7 Results pending" : ""}{edition.ceremony_date ? ` · ${edition.ceremony_date.slice(0, 4)} ceremony` : ""}</p>
              </div>
              <div className="space-y-2">{winners.map(entry => <EntryCard key={entry.id} entry={entry} featured/>)}</div>
              {nominees.length > 0 && <div className="mt-4 hidden xl:block">
                <h3 className="mb-2 text-sm font-semibold">Nominees</h3>
                <div className="grid grid-cols-2 gap-2">{nominees.map(entry => <EntryCard key={entry.id} entry={entry}/>)}</div>
              </div>}
            </div>;
          })}
        </div>
        {selected && <div className="mt-4 xl:hidden">
          <label className="flex items-center justify-between gap-2 text-sm font-semibold">Nominees
            <select value={selected.edition.award_organization} onChange={e => setNomineeShows(previous => ({ ...previous, [category.key]: e.target.value }))}
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm">
              {withNominees.map(({ edition }) => <option key={edition.id} value={edition.award_organization}>{awardShows[edition.award_organization] ?? edition.ceremony_name}</option>)}
            </select>
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">{selected.nominees.map(entry => <EntryCard key={entry.id} entry={entry}/>)}</div>
        </div>}
      </section>;
    })}</div>
    {!visibleCategories.length && <p className="py-12 text-center text-zinc-400">No entries match these filters.</p>}
    {isAdmin && <footer className="mt-12 border-t border-zinc-800 py-5 text-sm"><Link href="/goty/review" className="text-amber-200 underline">Review library matches</Link></footer>}
  </div>;
}
