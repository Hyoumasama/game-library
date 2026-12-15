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
    };
    game.hours += hours;
    game.months.add(month);
    byGame.set(game.id, game);
  }
  const games = [...byGame.values()].sort(
    (a, b) => b.hours - a.hours || a.title.localeCompare(b.title),
  );
  const total = months.reduce((sum, h) => sum + h, 0);
  return { games, months, total };
}
