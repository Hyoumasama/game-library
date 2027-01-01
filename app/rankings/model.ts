export const tiers = [
  "GOTY",
  "S",
  "A",
  "B",
  "C",
  "D",
  "F",
  "Unranked",
  "Excluded",
] as const;
export type Tier = (typeof tiers)[number];
export type Board = Record<Tier, number[]>;
export type Game = { id: number; title: string; cover: string | null };

export function valid(b: Board) {
  if (
    !b ||
    typeof b !== "object" ||
    Object.keys(b).length !== tiers.length ||
    !tiers.every((t) => Array.isArray(b[t])) ||
    b.GOTY.length > 1
  )
    return false;
  const ids = tiers.flatMap((t) => b[t]);
  return (
    ids.every((id) => Number.isSafeInteger(id) && id > 0) &&
    new Set(ids).size === ids.length
  );
}

export function populate(
  saved: Board | null,
  available: Set<number>,
  played: number[],
) {
  const board = {} as Board;
  const used = new Set<number>();
  for (const t of tiers) {
    board[t] = (saved?.[t] ?? []).filter((id) => available.has(id));
    board[t].forEach((id) => used.add(id));
  }
  for (const id of new Set(played)) {
    if (available.has(id) && !used.has(id)) board.Unranked.push(id);
  }
  return board;
}

export function move(board: Board, id: number, target: Tier, before?: number) {
  if (id === before || (board[target][0] === id && target === "GOTY"))
    return board;
  const next = {} as Board;
  for (const t of tiers) next[t] = board[t].filter((x) => x !== id);
  if (target === "GOTY" && next.GOTY.length)
    next.S.unshift(...next.GOTY.splice(0));
  const index = before === undefined ? -1 : next[target].indexOf(before);
  next[target].splice(index < 0 ? next[target].length : index, 0, id);
  return next;
}
