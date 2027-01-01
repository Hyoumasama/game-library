import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/server/fetchAllRows";
import { CACHE_TAGS } from "@/lib/server/cacheTags";
import { unstable_cache } from "next/cache";
type MonthlyLog = {
  log_id: number;
  game_id: number;
  title: string;
  hours: number;
  month: number;
  year: number;
  created_at: string;
  games:
    | {
        steam_vertical_cover: string | null;
        cover_url: string | null;
      }
    | {
        steam_vertical_cover: string | null;
        cover_url: string | null;
      }[]
    | null;
};
export function getSteamVerticalCover(log: MonthlyLog) {
  if (!log.games) return null;

  if (Array.isArray(log.games)) {
    return (
      log.games[0]?.steam_vertical_cover || log.games[0]?.cover_url || null
    );
  }

  return log.games.steam_vertical_cover || log.games.cover_url;
}
async function fetchMonthlyLogYears() {
  // Paged: monthly_play_logs grows every month and Supabase silently caps
  // an unpaginated select at 1000 rows, which would drop older years.
  const { data: yearsData, error: yearsError } = await fetchAllRows(
    (from, to) =>
      supabase
        .from("monthly_play_logs")
        .select("year")
        .order("year", { ascending: false })
        .order("log_id")
        .range(from, to),
  );

  if (yearsError) {
    throw yearsError;
  }

  return Array.from(
    new Set((yearsData || []).map((item) => Number(item.year))),
  ).sort((a, b) => b - a);
}

async function fetchMonthlyLogsForYear(year: number) {
  const { data: rawLogs, error } = await fetchAllRows((from, to) =>
    supabase
      .from("monthly_play_logs")
      .select(
        "log_id, game_id, title, hours, month, year, created_at, games(steam_vertical_cover,cover_url)",
      )
      .eq("year", year)
      .order("month", { ascending: false })
      .order("hours", { ascending: false })
      .order("log_id")
      .range(from, to),
  );

  if (error) {
    throw error;
  }

  return (rawLogs || []) as unknown as MonthlyLog[];
}

// The year list scanned every log row and the logs query ran again on every
// visit. Both are cached on the stats tag, which the monthly log routes and
// the admin game routes revalidate (game covers show here too).
export const getMonthlyLogYears = unstable_cache(
  fetchMonthlyLogYears,
  ["monthly-log-years", "v1"],
  {
    tags: [CACHE_TAGS.stats],
    revalidate: 300,
  },
);

export const getMonthlyLogsForYear = unstable_cache(
  fetchMonthlyLogsForYear,
  ["monthly-logs", "v1"],
  {
    tags: [CACHE_TAGS.stats],
    revalidate: 300,
  },
);
