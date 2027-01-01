export function getYear(value: string | null | undefined) {
  if (!value) return null;
  const text = String(value).trim();
  const fourDigitYear = text.match(/\b(19|20)\d{2}\b/);
  if (fourDigitYear) return Number(fourDigitYear[0]);

  const excelDateYear = text.match(/\b\d{1,2}[-/][A-Za-z]{3,9}[-/](\d{2})\b/);
  if (excelDateYear) return 2000 + Number(excelDateYear[1]);

  const parsedDate = new Date(text);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate.getFullYear();
}

export function playedGameIds(
  year: number,
  games: {
    id: number | string;
    date_started: string | null;
    completion_last_played: string | null;
  }[],
  logsForYear: { game_id: number | string }[],
) {
  const ids = new Set(logsForYear.map((log) => Number(log.game_id)));
  for (const game of games) {
    if (
      getYear(game.date_started) === year ||
      getYear(game.completion_last_played) === year
    ) {
      ids.add(Number(game.id));
    }
  }
  return [...ids];
}
