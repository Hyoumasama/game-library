"use client";

import { useRouter } from "next/navigation";

export default function StatsYearSelect({
  years,
  selectedYear,
  path = "/stats",
  dirty = false,
}: {
  years: number[];
  selectedYear: number;
  path?: string;
  dirty?: boolean;
}) {
  const router = useRouter();

  return (
    <select
      value={selectedYear}
      aria-label="Year"
      onChange={(event) => {
        if (!dirty || confirm("Discard unsaved rankings?"))
          router.push(`${path}?year=${event.target.value}`);
      }}
      className="rounded-2xl border border-zinc-700 bg-zinc-950 px-5 py-3 text-sm font-black text-white outline-none hover:border-zinc-500"
    >
      {years.map((year) => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </select>
  );
}
