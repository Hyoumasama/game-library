"use client";
import Image from "next/image";
import Link from "next/link";
import { getIcon } from "@/lib/gameIcons";
import { useState, useTransition } from "react";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import styles from "./replay.module.css";

export function YearPicker({ years, year }: { years: number[]; year: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label="Replay year"
      aria-busy={pending}
      disabled={pending}
      value={year}
      onChange={(event) => {
        const next = event.target.value;
        startTransition(() => router.push("/replay?year=" + next));
      }}
    >
      {years.map((y) => (
        <option key={y}>{y}</option>
      ))}
    </select>
  );
}

export function Story({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !window.IntersectionObserver) return;
    const sections = [...root.current.querySelectorAll("section")];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const reveal = () =>
      sections.forEach((section) => section.classList.remove(styles.pending));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          entry.target.classList.remove(styles.pending);
        }
      },
      { threshold: 0.06 },
    );
    const update = () => {
      observer.disconnect();
      if (motion.matches) return reveal();
      for (const section of sections) {
        section.classList.add(styles.pending);
        observer.observe(section);
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Element)
        event.target.closest("section")?.classList.remove(styles.pending);
    };
    update();
    motion.addEventListener("change", update);
    const element = root.current;
    element.addEventListener("focusin", onFocus);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", update);
      element.removeEventListener("focusin", onFocus);
      reveal();
    };
  }, []);
  return <div ref={root}>{children}</div>;
}

type Mix = ReturnType<typeof import("@/lib/replay").insights>["mix"];
const colors = [
  "#daff54",
  "#ab98ff",
  "#ff986d",
  "#6ce8eb",
  "#ffa7de",
  "#9dabc0",
];
const monthNames = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const hoursLabel = (hours: number) =>
  hours.toLocaleString("en-US", { maximumFractionDigits: 1 });

export function MonthlyTimeline({
  months,
  games,
}: {
  months: number[];
  games: { id: number; title: string; monthlyHours: number[] }[];
}) {
  const peak = Math.max(...months) || 1;
  const [month, setMonth] = useState(months.indexOf(Math.max(...months)));
  const leaders = games
    .filter((game) => game.monthlyHours[month] > 0)
    .sort(
      (a, b) =>
        b.monthlyHours[month] - a.monthlyHours[month] ||
        a.title.localeCompare(b.title),
    );
  return (
    <>
      <p className={styles.note}>Choose a month to see what you played.</p>
      <div className={styles.chart} role="group" aria-label="Monthly playtime">
        {months.map((hours, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={month === index}
            aria-label={`${monthNames[index]}: ${hoursLabel(hours)} hours`}
            aria-controls="month-detail"
            onClick={() => setMonth(index)}
          >
            <span>{hoursLabel(hours)}</span>
            <i
              aria-hidden="true"
              style={{
                height: `${(70 * hours) / peak}%`,
                transitionDelay: `${index * 40}ms`,
              }}
            />
            {monthNames[index]}
          </button>
        ))}
      </div>
      <div
        id="month-detail"
        className={styles.monthDetail}
        aria-live="polite"
        aria-atomic="true"
      >
        <div>
          <small>{monthNames[month]} / In focus</small>
          <h3>
            {hoursLabel(months[month])} hours · {leaders.length}{" "}
            {leaders.length === 1 ? "game" : "games"}
          </h3>
        </div>
        {leaders.length ? (
          <ol>
            {leaders.slice(0, 3).map((game) => (
              <li key={game.id}>
                <Link href={`/game/${game.id}`}>{game.title} ↗</Link>
                <b>{hoursLabel(game.monthlyHours[month])} h</b>
              </li>
            ))}
          </ol>
        ) : (
          <p>No playtime recorded this month.</p>
        )}
      </div>
    </>
  );
}

export function Setup({ mix, total }: { mix: Mix; total: number }) {
  const [mode, setMode] = useState<keyof Mix>("Hardware");
  const [selected, setSelected] = useState(0);
  const rows = mix[mode];
  const active = rows[selected] ?? rows[0];
  if (!active || total <= 0) return <p>No playtime breakdown available.</p>;
  const icon = getIcon(active.name);
  return (
    <>
      <div className={styles.switcher}>
        {(Object.keys(mix) as (keyof Mix)[]).map((key) => (
          <button
            key={key}
            aria-pressed={key === mode}
            onClick={() => {
              setMode(key);
              setSelected(0);
            }}
          >
            {key}
          </button>
        ))}
      </div>
      <div className={styles.deck} key={mode}>
        <div className={styles.dial}>
          <svg viewBox="0 0 220 220" aria-hidden="true">
            {rows.map((item, i) => {
              const share = (item.hours / total) * 100;
              const start =
                (rows.slice(0, i).reduce((sum, row) => sum + row.hours, 0) *
                  100) /
                total;
              return (
                <circle
                  key={item.name}
                  cx="110"
                  cy="110"
                  r="96"
                  pathLength="100"
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth={i === selected ? 17 : 10}
                  opacity={i === selected ? 1 : 0.55}
                  strokeDasharray={share + " 100"}
                  strokeDashoffset={-start}
                />
              );
            })}
          </svg>
          <div key={active.name}>
            {icon && (
              <Image src={icon} alt="" width={56} height={40} unoptimized />
            )}
            <strong>{+((100 * active.hours) / total).toFixed(1)}%</strong>
            {active.name}
          </div>
        </div>
        <div>
          <div className={styles.options}>
            {rows.map((item, i) => (
              <button
                key={item.name}
                onClick={() => setSelected(i)}
                aria-pressed={selected === i}
              >
                <i style={{ background: colors[i % colors.length] }} />
                {item.name}
                <b>{+item.hours.toFixed(1)} h</b>
              </button>
            ))}
          </div>
          <p aria-live="polite">
            {active.count} {active.count === 1 ? "game" : "games"} on{" "}
            {active.name} · Most played <b>{active.favorite}</b>
          </p>
        </div>
      </div>
    </>
  );
}
