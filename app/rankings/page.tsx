import AppNav from "@/components/AppNav";
import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/server/fetchAllRows";
import { getYear } from "@/lib/gameYear";
import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionValue } from "@/lib/adminAuth";
import { populate } from "./model";
import Rankings from "./Rankings";

export const metadata = { title: "Rankings · Game Library" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const current = new Date().getFullYear();
  const requested = Number((await searchParams).year);
  const year =
    Number.isInteger(requested) && requested >= 1900 && requested <= current
      ? requested
      : current;
  const admin = await verifyAdminSessionValue(
    (await cookies()).get(ADMIN_SESSION_COOKIE)?.value,
  );
  const [library, logs, saved] = await Promise.all([
    fetchAllRows((a, b) =>
      supabase
        .from("games")
        .select(
          "id,title,cover_url,steam_vertical_cover,completion_last_played",
        )
        .order("id")
        .range(a, b),
    ),
    fetchAllRows((a, b) =>
      supabase
        .from("monthly_play_logs")
        .select("game_id")
        .eq("year", year)
        .order("game_id")
        .range(a, b),
    ),
    supabase
      .from("year_rankings")
      .select("revision,board")
      .eq("year", year)
      .maybeSingle(),
  ]);
  if (library.error || logs.error || saved.error)
    throw new Error("Could not load rankings");
  const played = logs.data.length
    ? logs.data.map((l) => Number(l.game_id))
    : library.data
        .filter((g) => getYear(g.completion_last_played) === year)
        .map((g) => Number(g.id));
  const board = populate(
    saved.data?.board,
    new Set(library.data.map((g) => Number(g.id))),
    played,
  );
  const visible = new Set(Object.values(board).flat());
  const games = library.data
    .filter(
      (g) =>
        admin ||
        (visible.has(Number(g.id)) && !board.Excluded.includes(Number(g.id))),
    )
    .map((g) => ({
      id: Number(g.id),
      title: g.title || "Untitled",
      cover: g.steam_vertical_cover || g.cover_url || null,
    }));
  if (!admin) board.Excluded = [];
  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
        <AppNav />
        <Rankings
          key={year}
          year={year}
          years={Array.from({ length: current - 1899 }, (_, i) => current - i)}
          games={games}
          initial={board}
          revision={saved.data?.revision ?? 0}
          admin={admin}
        />
      </div>
    </main>
  );
}
