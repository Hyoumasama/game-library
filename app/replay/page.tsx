import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import AppNav from "@/components/AppNav";
import {
  getMonthlyLogYears,
  getMonthlyLogsForYear,
  getSteamVerticalCover,
} from "@/lib/server/monthlyLogs";
import { getReplayDetails } from "@/lib/server/replay";
import { insights, summarize } from "@/lib/replay";
import { MonthlyTimeline, Setup, Story, YearPicker } from "./Story";
import s from "./replay.module.css";

export const metadata = { title: "Replay | Game Library" };
const money = (amount: number) =>
  amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " SAR";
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
  const report = insights(
    year,
    games,
    total
      ? await getReplayDetails(
          year,
          games.map((g) => g.id),
        )
      : [],
  );
  const awards = [
    {
      game: report.regular,
      label: "The regular",
      value:
        report.regular?.months.size +
        (report.regular?.months.size === 1
          ? " active month"
          : " active months"),
    },
    {
      game: report.favorite,
      label: "Highest score",
      value: report.favorite?.score + " / 100",
    },
    {
      game: report.oldest,
      label: "Time machine",
      value: "Released " + report.oldest?.release?.slice(0, 4),
    },
  ];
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
                      <SafeImage
                        src={g.cover}
                        alt=""
                        fill
                        sizes="(max-width: 680px) 32vw, 220px"
                      />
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
            <nav className={s.chapters} aria-label="Replay chapters">
              <a href="#most-played">Most played ↗</a>
              <a href="#setup">Your setup ↗</a>
              <a href="#spending">Spending ↗</a>
              <a href="#timeline">Monthly timeline ↗</a>
            </nav>
            <section id="most-played">
              <small>01 / Most played</small>
              <h2>
                {games[1]?.hours === games[0].hours
                  ? "A tie for first place."
                  : `${games[0].title} led the year.`}
              </h2>
              {games.slice(0, 5).map((g, i) => {
                const share = (g.hours / total) * 100;
                return (
                  <Link className={s.row} key={g.id} href={"/game/" + g.id}>
                    <b>0{i + 1}</b>
                    {g.cover ? (
                      <SafeImage src={g.cover} width={64} height={96} alt="" />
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
            <section id="setup" className={s.console}>
              <small>02 / Where you played</small>
              <h2>Your setup in rotation.</h2>
              <Setup mix={report.mix} total={total} />
              <p className={s.note}>
                Hours follow each game’s current library tags.
              </p>
            </section>
            {report.genres.length > 0 && (
              <section>
                <small>03 / Genre mix</small>
                <h2>{report.genres[0].name} on repeat.</h2>
                <div className={s.equalizer}>
                  {report.genres.slice(0, 6).map((genre, i) => (
                    <div key={genre.name}>
                      <b>{genre.name}</b>
                      <div>
                        <i
                          style={{
                            width:
                              (genre.hours / report.genres[0].hours) * 100 +
                              "%",
                            transitionDelay: i * 90 + "ms",
                          }}
                        />
                      </div>
                      <span>{fmt(genre.hours)} h</span>
                    </div>
                  ))}
                </div>
                <p className={s.note}>
                  Each genre gets the full playtime of games tagged with it.
                </p>
              </section>
            )}
            <section id="spending" className={s.shopping}>
              <div>
                <small>04 / The price of play</small>
                <h2>
                  {report.paid.length
                    ? "The damage."
                    : "No paid purchases recorded."}
                </h2>
                {report.best && (
                  <Link href={"/game/" + report.best.id} className={s.bargain}>
                    Best value among {year} purchases
                    <strong>
                      {money(report.best.cost / report.best.time)}
                    </strong>
                    per hour in {year}
                    <h3>{report.best.title} ↗</h3>
                    {money(report.best.cost)} · {fmt(report.best.time)} hours
                  </Link>
                )}
                {report.unused > 0 && (
                  <p>
                    {money(report.unused)} went to games with no logged hours in{" "}
                    {year}.
                  </p>
                )}
              </div>
              {report.paid.length > 0 && (
                <div className={s.printer}>
                  <div className={s.receipt}>
                    <h3>GAME LIBRARY</h3>
                    <div style={{ textAlign: "center" }}>
                      {year} / {report.paid.length} PAID PURCHASES
                    </div>
                    <hr />
                    {report.paid.slice(0, 5).map((game) => (
                      <Link key={game.id} href={"/game/" + game.id}>
                        <span>{game.title}</span>
                        <b>{game.cost.toFixed(2)}</b>
                      </Link>
                    ))}
                    {report.paid.length > 5 && (
                      <p>
                        + {report.paid.length - 5} more{" "}
                        <b>
                          {report.paid
                            .slice(5)
                            .reduce((sum, g) => sum + g.cost, 0)
                            .toFixed(2)}
                        </b>
                      </p>
                    )}
                    <hr />
                    <p>
                      TOTAL <b>{money(report.spend)}</b>
                    </p>
                    <p>
                      AVG <b>{money(report.spend / report.paid.length)}</b>
                    </p>
                    <div aria-hidden="true" />
                  </div>
                </div>
              )}
            </section>
            <section>
              <small>05 / Library awards</small>
              <h2>Roll the credits.</h2>
              <div className={s.awards}>
                {awards.map(
                  ({ game, label, value }, i) =>
                    game && (
                      <Link
                        key={label}
                        href={"/game/" + game.id}
                        style={{ transitionDelay: i * 120 + "ms" }}
                      >
                        <span>{label}</span>
                        {game.cover ? (
                          <SafeImage
                            src={game.cover}
                            width={132}
                            height={198}
                            alt=""
                          />
                        ) : (
                          <strong>★</strong>
                        )}
                        <b>{game.title}</b>
                        {value}
                      </Link>
                    ),
                )}
              </div>
              {report.completed.length > 0 && (
                <details className={s.finishes}>
                  <summary>
                    {report.completed.length} completed in {year} among logged
                    games
                  </summary>
                  {report.completed.map((game) => (
                    <Link key={game.id} href={"/game/" + game.id}>
                      {game.title} ↗
                    </Link>
                  ))}
                </details>
              )}
            </section>
            <section id="timeline">
              <small>06 / Monthly playtime</small>
              <h2>
                {months.filter((h) => h === peak).length > 1
                  ? "Monthly high"
                  : labels[months.indexOf(peak)] + " playtime"}{" "}
                · {fmt(peak)} hours
              </h2>
              <MonthlyTimeline
                months={months}
                games={games.map(({ id, title, monthlyHours }) => ({
                  id,
                  title,
                  monthlyHours,
                }))}
              />
              <Link className={s.more} href={"/monthly-log?year=" + year}>
                Explore the {year} monthly log →
              </Link>
            </section>
            <footer className={s.outro}>
              <small>That was your {year}.</small>
              <h2>{games.length} games. Your own story.</h2>
              <p>
                Based on your recorded monthly playtime. Every hour has a game
                behind it.
              </p>
              <Link className={s.more} href={"/rankings?year=" + year}>
                Rank your {year} games →
              </Link>
            </footer>
          </Story>
        )}
      </article>
    </main>
  );
}
