import Link from "next/link";
import Image from "next/image";
import AppNav from "@/components/AppNav";
import {
  getMonthlyLogYears,
  getMonthlyLogsForYear,
  getSteamVerticalCover,
} from "@/lib/server/monthlyLogs";
import { summarize } from "@/lib/replay";
import { Story, YearPicker } from "./Story";
import s from "./replay.module.css";

export const metadata = { title: "Replay | Game Library" };
const labels = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 1 });

async function load(year: number) {
  const logs = await getMonthlyLogsForYear(year);
  return summarize(
    logs.map((log) => ({ ...log, cover: getSteamVerticalCover(log) })),
  );
}

export default async function Replay({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const requested = Number((await searchParams).year);
  const years = await getMonthlyLogYears();
  const year = years.includes(requested) ? requested : years[0];
  const [data, previous] = await Promise.all([
    year ? load(year) : summarize([]),
    years.includes(year - 1) ? load(year - 1) : null,
  ]);
  const { total, games, months } = data;
  const peak = Math.max(...months);
  const delta = total - (previous?.total ?? 0);
  const top = games.slice(0, 3);
  return (
    <main className="min-h-screen bg-black p-4 text-white sm:p-6">
      <div className="mx-auto max-w-[1600px]">
        <AppNav />
      </div>
      <article className={s.replay}>
        <header>
          <span>◀◀ &nbsp; Game Library / Replay</span>
          {year && <YearPicker year={year} years={years} />}
        </header>
        {!total ? (
          <h1 className="py-24 text-3xl">
            No playtime logged {year && "in " + year} yet.
          </h1>
        ) : (
          <Story key={year}>
            <div className={s.hero}>
              <h1>
                Replay
                <br />
                <em>{year}</em>
              </h1>
              <div className={s.fan} aria-hidden="true">
                {top.map((g) => (
                  <div key={g.id}>
                    {g.cover ? (
                      <Image src={g.cover} alt="" fill unoptimized />
                    ) : (
                      g.title
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className={s.totals}>
              <div>
                <strong>{fmt(total)}</strong>Hours played
              </div>
              <div>
                <strong>{games.length}</strong>Games played
              </div>
              <div>
                <strong>{months.filter(Boolean).length}</strong>Active months
              </div>
            </div>
            {previous?.total ? (
              <p className={s.compare}>
                {Math.abs(delta) < 0.05
                  ? "Same playtime as"
                  : fmt(Math.abs(delta)) +
                    " hours " +
                    (delta > 0 ? "more" : "less") +
                    " than"}{" "}
                {year - 1}
              </p>
            ) : null}
            <section>
              <small>01 / Most played</small>
              <h2>{games[1]?.hours === games[0].hours ? "A tie for first place." : `${games[0].title} led the year.`}</h2>
              {games.slice(0, 5).map((g, i) => {
                const share = (g.hours / total) * 100;
                return (
                  <Link className={s.row} key={g.id} href={"/game/" + g.id}>
                    <b>0{i + 1}</b>
                    {g.cover ? (
                      <Image
                        src={g.cover}
                        width={64}
                        height={96}
                        alt=""
                        unoptimized
                      />
                    ) : (
                      <span />
                    )}
                    <div>
                      <h3>{g.title}</h3>
                      {fmt(g.hours)} h · {g.months.size}{" "}
                      {g.months.size === 1 ? "month" : "months"}
                      <div className={s.track}>
                        <i style={{ width: share + "%" }} />
                      </div>
                    </div>
                    <strong>{share < 0.1 ? "<0.1" : fmt(share)}%</strong>
                  </Link>
                );
              })}
            </section>
            <section>
              <small>02 / Monthly playtime</small>
              <h2>
                {months.filter(h => h === peak).length > 1 ? "Monthly high" : labels[months.indexOf(peak)] + " playtime"} · {fmt(peak)} hours
              </h2>
              <div className={s.chart}>
                {months.map((h, i) => (
                  <div key={i}>
                    <span>{fmt(h)}</span>
                    <i
                      style={{
                        height: (70 * h) / peak + "%",
                        transitionDelay: i * 40 + "ms",
                        background: h === peak ? "#d4ff47" : "#ab98ff",
                      }}
                    />
                    {labels[i]}
                  </div>
                ))}
              </div>
              <Link className={s.more} href={"/monthly-log?year=" + year}>
                Explore the {year} monthly log →
              </Link>
            </section>
          </Story>
        )}
      </article>
    </main>
  );
}
