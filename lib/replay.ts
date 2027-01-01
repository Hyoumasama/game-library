type Entry = {
  game_id: number;
  title: string;
  month: number;
  hours: number;
  cover?: string | null;
};

export function summarize(entries: Entry[]) {
  const months = Array<number>(12).fill(0);
  const byGame = new Map<
    number,
    {
      id: number;
      title: string;
      cover?: string | null;
      hours: number;
      months: Set<number>;
      monthlyHours: number[];
    }
  >();
  for (const entry of entries) {
    const hours = Number(entry.hours);
    const month = Number(entry.month);
    if (
      !Number.isFinite(hours) ||
      hours <= 0 ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    )
      continue;
    months[month - 1] += hours;
    const game = byGame.get(entry.game_id) ?? {
      id: entry.game_id,
      title: entry.title,
      cover: entry.cover,
      hours: 0,
      months: new Set<number>(),
      monthlyHours: Array<number>(12).fill(0),
    };
    game.hours += hours;
    game.months.add(month);
    game.monthlyHours[month - 1] += hours;
    byGame.set(game.id, game);
  }
  const games = [...byGame.values()].sort(
    (a, b) => b.hours - a.hours || a.title.localeCompare(b.title),
  );
  const total = months.reduce((sum, h) => sum + h, 0);
  return { games, months, total };
}

type Detail = {
  id: number;
  title: string;
  hardware?: string | null;
  platform?: string | null;
  store?: string | null;
  genres?: string[] | null;
  price?: number | string | null;
  date_of_purchase?: string | null;
  release?: string | null;
  score?: number | string | null;
  cover_url?: string | null;
  steam_vertical_cover?: string | null;
  status?: string | null;
  completion_last_played?: string | null;
};
type Played = ReturnType<typeof summarize>["games"];
function price(value: Detail["price"]) {
  const raw = String(value ?? "")
    .trim()
    .replace(/[^0-9.,-]/g, "");
  const amount = Number(
    raw.includes(".") ? raw.replaceAll(",", "") : raw.replace(",", "."),
  );
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}
export function insights(year: number, games: Played, rows: Detail[]) {
  const details = new Map(rows.map((row) => [Number(row.id), row]));
  const played = games.map((game) => {
    const info = details.get(game.id);
    return {
      ...info,
      ...game,
      cover: game.cover || info?.steam_vertical_cover || info?.cover_url,
    };
  });
  function distribution(field: "hardware" | "platform" | "store" | "genres") {
    const map = new Map<
      string,
      { name: string; hours: number; count: number; favorite: string }
    >();
    for (const game of played) {
      const names =
        field === "genres"
          ? (game.genres ?? [])
          : [game[field] || "Unspecified"];
      const seen = new Set<string>();
      for (const label of names) {
        const name = label?.trim() || "Unspecified";
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const item = map.get(key) ?? {
          name,
          hours: 0,
          count: 0,
          favorite: game.title,
        };
        item.hours += game.hours;
        item.count++;
        map.set(key, item);
      }
    }
    return [...map.values()].sort((a, b) => b.hours - a.hours);
  }
  const hours = new Map(games.map((game) => [game.id, game.hours]));
  const paid = [...details.values()]
    .filter(
      (g) =>
        g.date_of_purchase?.slice(0, 4) === String(year) &&
        price(g.price) > 0 &&
        !g.store?.toLowerCase().includes("piracy"),
    )
    .map((g) => ({
      ...g,
      cost: price(g.price),
      time: hours.get(Number(g.id)) ?? 0,
    }))
    .sort((a, b) => b.cost - a.cost);
  const best = paid
    .filter((g) => g.time > 0)
    .sort((a, b) => a.cost / a.time - b.cost / b.time)[0];
  const completed = played.filter(
    (g) =>
      g.status?.toLowerCase() === "completed" &&
      g.completion_last_played?.slice(0, 4) === String(year),
  );
  const oldest = played
    .filter(
      (g) =>
        /^\d{4}/.test(g.release ?? "") && Number(g.release?.slice(0, 4)) < year,
    )
    .sort((a, b) => String(a.release).localeCompare(String(b.release)))[0];
  const favorite = played
    .filter((g) => Number(g.score) > 0)
    .sort((a, b) => Number(b.score) - Number(a.score))[0];
  const regular = played
    .filter((game) => game.status?.trim().toLowerCase() !== "dropped")
    .sort((a, b) => b.months.size - a.months.size)[0];
  return {
    mix: {
      Hardware: distribution("hardware"),
      Platform: distribution("platform"),
      Store: distribution("store"),
    },
    genres: distribution("genres"),
    paid,
    best,
    completed,
    oldest,
    favorite,
    regular,
    spend: paid.reduce((sum, g) => sum + g.cost, 0),
    unused: paid.filter((g) => !g.time).reduce((sum, g) => sum + g.cost, 0),
  };
}
