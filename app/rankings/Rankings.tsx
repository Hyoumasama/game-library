"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import ExportRankings from "./ExportRankings";
import { useIsAdmin } from "@/lib/useAdminStatus";
import StatsYearSelect from "../stats/StatsYearSelect";
import { tiers, move, type Board, type Tier, type Game } from "./model";
import { saveBoard } from "./actions";

const colors = {
  GOTY: "text-amber-300",
  S: "text-rose-300",
  A: "text-orange-300",
  B: "text-yellow-200",
  C: "text-lime-300",
  D: "text-sky-300",
  F: "text-violet-300",
  Unranked: "text-zinc-400",
  Excluded: "",
};
const control =
  "rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-bold hover:border-cyan-300 disabled:opacity-40";

export default function Rankings({
  year,
  years,
  games,
  initial,
  revision,
  admin,
}: {
  year: number;
  years: number[];
  games: Game[];
  initial: Board;
  revision: number;
  admin: boolean;
}) {
  const editable = useIsAdmin() && admin;
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [version, setVersion] = useState(revision);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [selected, select] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dragging = useRef<number | null>(null);
  const [hover, setHover] = useState<Tier | null>(null);
  const board = editable ? draft : saved;
  const dirty = board !== saved;
  const byId = new Map(games.map((g) => [g.id, g]));
  const rows = tiers.filter((t) => t !== "Excluded");
  const placed = new Set(rows.flatMap((t) => board[t]));
  const current = rows.find(
    (t) => selected !== null && board[t].includes(selected),
  );
  const matches = games
    .filter(
      (g) =>
        !placed.has(g.id) &&
        g.title.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 40);

  function place(id: number, t: Tier, before?: number) {
    if (!editable || pending) return;
    setDraft(move(board, id, t, before));
    setMessage("");
    dialog.current?.close();
  }
  function open(id: number | null) {
    select(id);
    setQuery("");
    dialog.current?.showModal();
  }
  function save() {
    start(async () => {
      try {
        const error = await saveBoard(year, version, draft);
        if (error) return setMessage(error);
        setVersion(version + 1);
        setSaved(draft);
        setMessage("Saved");
      } catch {
        setMessage("Unable to confirm save. Check your connection.");
      }
    });
  }
  return (
    <>
      <header className="my-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          Rankings
        </h1>
        <ExportRankings board={board} games={byId} year={year} />
        <StatsYearSelect
          years={years}
          selectedYear={year}
          path="/rankings"
          dirty={dirty}
        />
      </header>
      {editable && (
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-800 bg-black/95 p-2">
          <button
            className={control}
            disabled={pending}
            onClick={() => open(null)}
          >
            + Add game
          </button>
          <span role="status" className="ml-auto text-xs text-zinc-300">
            {message || (dirty ? "Unsaved" : "")}
          </span>
          {dirty && (
            <button
              disabled={pending}
              className={control}
              onClick={() => {
                setDraft(saved);
                setMessage("");
              }}
            >
              Reset
            </button>
          )}
          <button
            className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-black text-black disabled:opacity-40"
            disabled={pending || !dirty}
            onClick={save}
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      )}
      {editable && (
        <p className="mb-3 text-sm text-zinc-400">
          Drag covers to rank them or tap one to move it. Replacing GOTY moves
          the previous winner to S.
        </p>
      )}
      <div className="space-y-2">
        {rows.map((t) => {
          const gold = t === "GOTY";
          return (
            <section
              key={t}
              aria-label={t}
              onDragOver={(e) => {
                if (dragging.current !== null) {
                  e.preventDefault();
                  setHover(t);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = dragging.current;
                const tile = (e.target as HTMLElement).closest<HTMLElement>(
                  "[data-game]",
                );
                if (id !== null)
                  place(id, t, tile ? Number(tile.dataset.game) : undefined);
                dragging.current = null;
                setHover(null);
              }}
              className={`flex overflow-hidden rounded-2xl border ${hover === t ? "border-cyan-300" : gold ? "border-amber-300/30" : "border-zinc-800"} ${gold ? "bg-gradient-to-r from-amber-400/10 to-zinc-950" : "bg-zinc-950"}`}
            >
              <h2
                className={`flex w-20 shrink-0 flex-col items-center justify-center gap-1 border-r border-white/10 bg-white/[.025] font-black sm:w-28 ${colors[t]} ${t === "Unranked" ? "text-xs" : gold ? "text-lg" : "text-3xl"}`}
              >
                {gold && <span aria-hidden>🏆</span>}
                {t}
              </h2>
              <div className="flex min-h-24 flex-1 flex-wrap items-center gap-2 p-2">
                {!board[t].length && (
                  <span className="px-3 text-sm text-zinc-500">
                    {gold
                      ? "No winner selected"
                      : t === "Unranked"
                        ? "No unranked games"
                        : "—"}
                  </span>
                )}
                {board[t].map((id) => {
                  const game = byId.get(id);
                  if (!game) return null;
                  const tile = `relative block aspect-[2/3] overflow-hidden rounded-lg bg-zinc-800 text-xs hover:ring-2 hover:ring-cyan-300 ${gold ? "w-24 sm:w-28" : "w-14 sm:w-20"}`;
                  const cover = game.cover ? (
                    <SafeImage
                      src={game.cover}
                      alt={game.title}
                      fill
                      sizes="112px"
                      className="pointer-events-none object-cover"
                    />
                  ) : (
                    game.title
                  );
                  return editable ? (
                    <button
                      key={id}
                      data-game={id}
                      className={tile + " cursor-grab"}
                      title={game.title}
                      aria-label={game.title}
                      disabled={pending}
                      draggable
                      onDragStart={(e) => {
                        dragging.current = id;
                        e.dataTransfer.setData("text/plain", String(id));
                      }}
                      onDragEnd={() => {
                        dragging.current = null;
                        setHover(null);
                      }}
                      onClick={() => open(id)}
                    >
                      {cover}
                    </button>
                  ) : (
                    <Link
                      key={id}
                      href={`/game/${id}`}
                      title={game.title}
                      className={tile}
                    >
                      {cover}
                    </Link>
                  );
                })}
                {gold && board.GOTY.length > 0 && (
                  <span className="min-w-0 flex-1 px-2 font-bold text-amber-100 sm:text-xl">
                    {byId.get(board.GOTY[0])?.title}
                  </span>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {editable && (
        <dialog
          ref={dialog}
          className="m-auto max-h-[80dvh] w-[min(92vw,28rem)] rounded-2xl border border-zinc-700 bg-zinc-950 p-5 text-white backdrop:bg-black/75"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-black">
              {selected === null
                ? "Add game to " + year
                : byId.get(selected)?.title}
            </h2>
            <button className={control} onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          {selected !== null && current ? (
            <>
              <div className="flex flex-wrap gap-2">
                {rows.map((t) => (
                  <button
                    key={t}
                    className={control + " " + colors[t]}
                    disabled={t === current}
                    onClick={() => place(selected, t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="my-4 flex gap-2">
                {[-1, 1].map((step) => {
                  const list = board[current];
                  const index = list.indexOf(selected) + step;
                  return (
                    <button
                      className={control}
                      key={step}
                      disabled={!list[index]}
                      onClick={() =>
                        place(
                          selected,
                          current,
                          list[index + (step > 0 ? 1 : 0)],
                        )
                      }
                    >
                      {step < 0 ? "← Earlier" : "Later →"}
                    </button>
                  );
                })}
              </div>
              <button
                className="text-sm text-rose-300"
                onClick={() => place(selected, "Excluded")}
              >
                Remove from {year} rankings
              </button>
            </>
          ) : (
            <>
              <input
                className="mb-3 w-full rounded-xl border border-zinc-700 bg-black p-3"
                placeholder="Search your library"
                aria-label="Search your library"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {matches.map((g) => (
                <button
                  className="block w-full border-t border-zinc-800 py-3 text-left hover:text-cyan-300"
                  key={g.id}
                  onClick={() => place(g.id, "Unranked")}
                >
                  {g.title}
                </button>
              ))}
              {!matches.length && <p>No matching games left to add.</p>}
            </>
          )}
        </dialog>
      )}
    </>
  );
}
