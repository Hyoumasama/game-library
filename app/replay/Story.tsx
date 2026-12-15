"use client";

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
