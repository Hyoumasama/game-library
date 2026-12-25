export const awardShows: Record<string, string> = {
  tga: "The Game Awards",
  dice: "D.I.C.E.",
  gdca: "Game Developers Choice",
  bafta: "BAFTA",
  joystick: "Golden Joystick",
  pcgamer: "PC Gamer",
  steam: "Steam Awards",
};

export const firstAwardSeason: Record<string, number> = {
  tga: 2014, dice: 1997, gdca: 2000, bafta: 2003, joystick: 1983, steam: 2016,
};

const equivalents: Record<string, Record<string, string>> = {
  dice: {
    "outstanding-achievement-for-an-independent-game": "best-independent-game",
    "outstanding-achievement-in-game-design": "game-design",
    "outstanding-achievement-in-animation": "animation",
    "outstanding-achievement-in-original-music-composition": "best-score-and-music",
    "outstanding-technical-achievement": "technical-achievement",
    "immersive-reality-game-of-the-year": "best-vr-ar-game",
    "outstanding-achievement-in-game-direction": "best-game-direction",
    "outstanding-achievement-in-story": "best-narrative",
    "outstanding-achievement-in-art-direction": "best-art-direction",
    "outstanding-achievement-in-audio-design": "best-audio-design",
    "mobile-game-of-the-year": "best-mobile-game",
    "action-game-of-the-year": "best-action-game",
    "fighting-game-of-the-year": "best-fighting-game",
    "role-playing-game-of-the-year": "best-rpg",
    "family-game-of-the-year": "best-family-game",
    "strategy-simulation-game-of-the-year": "best-sim-strategy-game",
  },
  gdca: { "best-visual-art": "best-art-direction", "best-audio": "best-audio-design", "best-design": "game-design", "best-technology": "technical-achievement", "social-impact": "games-for-impact", "best-debut": "best-debut-indie-game" },
  bafta: {
    "best-game": "game-of-the-year", narrative: "best-narrative", "artistic-achievement": "best-art-direction",
    "debut-game": "best-debut-indie-game", music: "best-score-and-music", "evolving-game": "best-ongoing-game",
    "game-beyond-entertainment": "games-for-impact",
    "audio-achievement": "best-audio-design", family: "best-family-game", multiplayer: "best-multiplayer-game",
  },
  pcgamer: {
    "best-rpg": "best-rpg", "best-multiplayer": "best-multiplayer-game",
    "best-ongoing-game": "best-ongoing-game", "ongoing-game-award": "best-ongoing-game",
    "best-expansion": "best-game-expansion", "best-story": "best-narrative", "best-writing": "best-narrative",
    "best-action": "best-action-game", "best-fighting-game": "best-fighting-game", "best-vr-game": "best-vr-ar-game",
    "best-strategy": "best-sim-strategy-game", "best-strategy-game": "best-sim-strategy-game",
  },
  steam: {
    "vr-game-of-the-year": "best-vr-ar-game", "labor-of-love": "best-ongoing-game",
    "outstanding-visual-style": "best-art-direction", "best-soundtrack": "best-score-and-music",
    "outstanding-story-rich-game": "best-narrative", "outstanding-story-rich": "best-narrative", "better-with-friends": "best-multiplayer-game",
  },
  joystick: {
    "ultimate-game-of-the-year": "game-of-the-year", "best-storytelling": "best-narrative",
    "best-visual-design": "best-art-direction", "most-wanted-game": "most-anticipated-game",
    "best-soundtrack": "best-score-and-music", "still-playing-award-console-pc": "best-ongoing-game",
    "still-playing-award-pc-console": "best-ongoing-game",
    "best-lead-performer": "performer-in-a-leading-role", "best-supporting-performer": "performer-in-a-supporting-role",
    "best-indie-game": "best-independent-game", "best-game-adaptation": "best-adaptation",
    "best-game-expansion": "best-game-expansion",
  },
};

export function comparisonCategory(organization: string, key: string) {
  const mapped = equivalents[organization]?.[key];
  if (mapped) return mapped;
  if (organization === "tga" && key === "best-indie-game") return "best-independent-game";
  const shared = ["game-of-the-year", "best-narrative", "best-audio-design", "best-multiplayer-game", "game-design", "animation", "technical-achievement", "performer-in-a-leading-role", "performer-in-a-supporting-role"];
  return organization === "tga" || shared.includes(key) ? key : `${organization}:${key}`;
}
export type Award = {
  id: string; nominee_name: string; nominee_type: "game" | "person" | "team" | "adaptation" | "event" | "other";
  game_title: string | null; game_id: number | null; image_url: string | null;
  status: "winner" | "nominee"; category_key: string; category_name: string;
  display_order: number; year: number; organization: string; event_status?: string; owned: boolean;
  library_game_ids?: number[];
};
export type AwardSummary = { wins: number; nominations: number; goty: boolean; label: string; organization?: string };
// Deliberately retain edition, remake, DLC and collection words, numbers, and accents.
export function normalizeAwardTitle(title: string) {
  return title.normalize("NFC").toLowerCase().replace(/[™®]/g, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
}
export function matchAwardGame(entry: { nominee_type: string; game_title?: string | null; nominee_name: string; external_game_id?: number | null }, games: { id: number; title: string; igdb_id?: number | null; status?: string | null; canonical_game_id?: string | null; canonical_title?: string | null; canonical_igdb_id?: number | null; canonical_confidence?: number | null }[]) {
  const title = entry.game_title || (entry.nominee_type === "game" ? entry.nominee_name : null);
  if (!title) return null;
  const exact = games.filter(g => normalizeAwardTitle(g.title) === normalizeAwardTitle(title));
  // Even a supplied identifier must not silently cross an edition boundary.
  const candidates = entry.external_game_id ? exact.filter(g => g.igdb_id === entry.external_game_id) : exact;
  if (candidates.length === 1) return candidates[0].id;
  if (candidates.length > 1 && candidates.every(g => g.canonical_game_id && g.canonical_confidence === 1 && g.canonical_title && normalizeAwardTitle(g.canonical_title) === normalizeAwardTitle(title) && g.igdb_id != null && g.igdb_id === g.canonical_igdb_id) && new Set(candidates.map(g => g.canonical_game_id)).size === 1) {
    return [...candidates].sort((a,b) => Number(a.status === "Wishlist")-Number(b.status === "Wishlist") || a.id-b.id)[0].id;
  }
  return null;
}
export function awardStats(entries: Award[]) {
  const games = entries.filter(e => e.nominee_type === "game" || e.nominee_type === "person" && e.game_title);
  const owned = entries.filter(e => e.owned && e.game_id != null);
  const key = (e: Award) => normalizeAwardTitle(e.game_title || e.nominee_name);
  return {
    categories: new Set(entries.map(e => comparisonCategory(e.organization ?? "tga", e.category_key))).size,
    games: new Set(games.map(key)).size,
    libraryGames: new Set(owned.map(key)).size,
    winningGames: new Set(owned.filter(e => e.status === "winner").map(key)).size,
    nominations: owned.length, wins: owned.filter(e => e.status === "winner").length,
    goty: new Set(owned.filter(e => e.status === "winner" && comparisonCategory(e.organization ?? "tga", e.category_key) === "game-of-the-year").map(key)).size,
  };
}
export function summarizeAwards(entries: Award[]): AwardSummary | undefined {
  if (!entries.length) return;
  const sorted = [...entries].sort((a,b) => Number(b.status === "winner") - Number(a.status === "winner") || Number(comparisonCategory(b.organization ?? "tga", b.category_key) === "game-of-the-year") - Number(comparisonCategory(a.organization ?? "tga", a.category_key) === "game-of-the-year") || b.year-a.year);
  const best = sorted[0];
  return { organization: best.organization, wins: entries.filter(e => e.status === "winner").length, nominations: entries.length,
    goty: entries.some(e => e.status === "winner" && comparisonCategory(e.organization ?? "tga", e.category_key) === "game-of-the-year"),
    label: `${best.category_name} ${best.status === "winner" ? "Winner" : "Nominee"} — ${best.year}${entries.length > 1 ? ` · ${entries.length} nominations, ${entries.filter(e => e.status === "winner").length} wins` : ""}` };
}
