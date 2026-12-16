"use client";
import Image from "next/image";
import { getIcon } from "@/lib/gameIcons";
import { useState } from "react";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import styles from "./replay.module.css";

export function YearPicker({ years, year }: { years: number[]; year: number }) {
  const router = useRouter();
  return (
    <select
      aria-label="Replay year"
      value={year}
      onChange={(event) => router.push("/replay?year=" + event.target.value)}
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
    if (
      !root.current ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.IntersectionObserver
    )
      return;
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
    for (const section of root.current.querySelectorAll("section")) {
      section.classList.add(styles.pending);
      observer.observe(section);
    }
    return () => observer.disconnect();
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
export function Setup({ mix, total }: { mix: Mix; total: number }) {
  const [mode, setMode] = useState<keyof Mix>("Hardware");
  const [selected, setSelected] = useState(0);
  const rows = mix[mode];
  const active = rows[selected];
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
