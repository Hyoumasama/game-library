"use client";

import { useState } from "react";
import { canUseNextImage } from "@/components/SafeImage";
import type { Board, Game } from "./model";

const ranks = ["GOTY", "S", "A", "B", "C", "D", "F"] as const;
const colors = [
  "#fcd34d",
  "#fda4af",
  "#fdba74",
  "#fde047",
  "#bef264",
  "#7dd3fc",
  "#c4b5fd",
];

async function coverImage(src: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = canUseNextImage(src)
    ? `/_next/image?url=${encodeURIComponent(src)}&w=256&q=75`
    : src;
  let timer: number | undefined;
  try {
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => {
        timer = window.setTimeout(reject, 10000);
      }),
    ]);
    return image;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function download(board: Board, games: Map<number, Game>, year: number) {
  const rows = ranks.filter((t) => t !== "GOTY" || board.GOTY.length);
  const columns = Math.min(
    14,
    Math.max(7, ...rows.map((t) => board[t].length)),
  );
  const width = 216 + columns * 112;
  const rowHeight = (count: number) =>
    count ? 12 + Math.ceil(count / columns) * 162 : 72;
  const height = rows.reduce(
    (h, t) => h + rowHeight(board[t].length) + 10,
    148,
  );
  // Keep large boards within mobile canvas limits.
  const scale = Math.min(
    2,
    Math.sqrt(14000000 / (width * height)),
    8000 / height,
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#050506";
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    max = width,
  ) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.fillText(text, x, y, max);
  }
  label("Game Rankings", 36, 64, 48, "#fafafa");
  label(String(year), width - 146, 64, 48, "#67e8f9");

  const tasks: (() => Promise<void>)[] = [];
  let top = 120;
  for (const tier of rows) {
    const ids = board[tier];
    const h = rowHeight(ids.length);
    const color = colors[ranks.indexOf(tier)];
    ctx.beginPath();
    ctx.roundRect(32, top, width - 64, h, 16);
    ctx.fillStyle = tier === "GOTY" ? "#251e10" : "#121215";
    ctx.fill();
    ctx.strokeStyle = tier === "GOTY" ? "#745416" : "#29292e";
    ctx.stroke();
    ctx.textAlign = "center";
    label(tier, 103, top + h / 2, tier === "GOTY" ? 30 : 40, color);
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.fillRect(168, top + 16, 3, h - 32);
    ids.forEach((id, i) => {
      const game = games.get(id);
      if (!game) return;
      const x = 184 + (i % columns) * 112;
      const y = top + 12 + Math.floor(i / columns) * 162;
      if (tier === "GOTY")
        label(game.title, x + 128, y + 75, 38, "#fef3c7", width - x - 196);
      tasks.push(async () => {
        const img = game.cover ? await coverImage(game.cover) : null;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, 100, 150, 8);
        ctx.clip();
        ctx.fillStyle = "#28282e";
        ctx.fillRect(x, y, 100, 150);
        if (img) {
          const ratio = Math.max(
            100 / img.naturalWidth,
            150 / img.naturalHeight,
          );
          const w = img.naturalWidth * ratio,
            h = img.naturalHeight * ratio;
          ctx.drawImage(img, x + 50 - w / 2, y + 75 - h / 2, w, h);
        } else {
          ctx.textAlign = "center";
          const lines = game.title.match(/.{1,11}(?:\s|$)|.{1,11}/gu) ?? [];
          lines
            .slice(0, 8)
            .forEach((line, n) =>
              label(
                line.trim(),
                x + 50,
                y + 75 + (n - (Math.min(lines.length, 8) - 1) / 2) * 16,
                14,
                "white",
                90,
              ),
            );
        }
        ctx.restore();
      });
    });
    top += h + 10;
  }
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      let task;
      while ((task = tasks.pop())) await task();
    }),
  );
  const file = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!file) throw new Error("PNG encoding failed");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `game-rankings-${year}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export default function ExportRankings({
  board,
  games,
  year,
}: {
  board: Board;
  games: Map<number, Game>;
  year: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const empty = !ranks.some((t) => board[t].length);
  async function run() {
    setBusy(true);
    setError(false);
    try {
      await download(board, games, year);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ml-auto">
      <button
        type="button"
        disabled={busy || empty}
        onClick={run}
        title={
          empty ? "Rank a game to enable export" : "Download ranked games only"
        }
        className="rounded-2xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm font-bold text-cyan-300 hover:border-cyan-300 disabled:opacity-40"
      >
        {busy ? "Exporting…" : "Export PNG"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          Export failed. Please retry.
        </p>
      )}
    </div>
  );
}
