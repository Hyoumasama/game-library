"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { hasAdultGenre, withAdultGenre } from "@/lib/adultContent";
import { formatGenres, parseGenreText } from "@/lib/genres";
import type { UiGame } from "@/lib/gameTypes";
import GameMetadataFields, { type GameMetadataValue } from "@/components/games/GameMetadataFields";
import MetacriticScoreField from "@/components/games/MetacriticScoreField";
import HltbField, {
  toHltbPayload,
  toHltbValue,
  type HltbValue,
} from "@/components/games/HltbField";

const PLAYSTATION_VALUES = ["PSN", "PS1", "PS2", "PS3", "PS4", "PS5"];

function isPlayStationGame(store: string, platform: string) {
  const value = `${store} ${platform}`.toUpperCase();

  return PLAYSTATION_VALUES.some((item) => value.includes(item));
}

function calculateRewardCompletion(earnedAwards: string, totalAwards: string) {
  const earned = Number(earnedAwards);
  const total = Number(totalAwards);

  if (!Number.isFinite(earned) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }

  return Math.min(100, Math.floor((earned / total) * 100));
}

type SearchResult = {
  developerIgdbCredits?: import("@/lib/companyCredits").IgdbCompanyCredit[];
  publisherIgdbCredits?: import("@/lib/companyCredits").IgdbCompanyCredit[];
  source?: "igdb" | "steam";
  igdbId: number | null;
  igdbSlug?: string | null;
  steamAppId?: number | null;
  title: string;
  year: number | null;
  releaseDate?: string;

  coverUrl: string | null;
  heroUrl?: string | null;
  wideCoverUrl?: string | null;

  summary: string;

  genres?: string[] | null;
  screenshots?: string | null;
  developer?: string | null;
  publisher?: string | null;
};

type OwnedGame = {
  id: number;
  title: string;
  slug: string;
  store: string | null;
  platform: string | null;
  hardware: string | null;
  status: string | null;
};

type EditableGame = UiGame & {
  coverUrl?: string | null;
  heroUrl?: string | null;
  wideCoverUrl?: string | null;
  steamVerticalCover?: string | null;
  dateStarted?: string | null;
  igdbId?: number | null;
  igdbSlug?: string | null;
  steamAppId?: number | null;
  steam_app_id?: number | null;
};

function toDateInput(value: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().split("T")[0];
}

export default function EditGameModal({
  game,
  onGameUpdated,
  openSignal,
  hideButton = false,
}: {
  game: EditableGame;
  onGameUpdated?: () => void;
  openSignal?: number;
  hideButton?: boolean;
}) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loadingGame, setLoadingGame] = useState(false);
  const [loadError, setLoadError] = useState("");
  const gameRequest = useRef<AbortController | null>(null);
  const editedFields = useRef(new Set<(value: never) => void>());
  const [query, setQuery] = useState("");
  const [searchSource, setSearchSource] = useState<"igdb" | "steam">("igdb");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [ownedGames, setOwnedGames] = useState<OwnedGame[]>([]);

  const [title, setTitle] = useState(game.Title || game.title || "");
  const [release, setRelease] = useState(
    toDateInput(game.Release || game.release || "")
  );
  const [status, setStatus] = useState(game.Status || game.status || "Unplayed");
  const [score, setScore] = useState(game.Score || game.score || "");
  const [hltb, setHltb] = useState<HltbValue>(() => toHltbValue(game));
  const [hoursPlayed, setHoursPlayed] = useState(
    game["Hours Played"] || game.hours_played || ""
  );
  const [price, setPrice] = useState(game.Price || game.price || "");
  const [store, setStore] = useState(game.Store || game.store || "");
  const [platform, setPlatform] = useState(game.Platform || game.platform || "");
  const [hardware, setHardware] = useState(
    game["Hardware (1)"] || game.hardware || ""
  );
  const [coverUrl, setCoverUrl] = useState(
    game.Cover || game.cover_url || game.coverUrl || ""
  );
  const [heroUrl, setHeroUrl] = useState(
    game.hero_url || game.heroUrl || ""
  );
  const [wideCoverUrl, setWideCoverUrl] = useState(
    game.wide_cover_url || game.wideCoverUrl || ""
  );
  const [steamVerticalCover, setSteamVerticalCover] = useState(
    game.steam_vertical_cover || game.steamVerticalCover || ""
  );
  const [wideCoverOptions, setWideCoverOptions] = useState<string[]>([]);
  const [steamVerticalCoverOptions, setSteamVerticalCoverOptions] = useState<string[]>([]);
  const [summary, setSummary] = useState(game.summary || "");
  const [genre, setGenre] = useState(formatGenres(game.genres));
  const [selectedCompanySource, setSelectedCompanySource] = useState<SearchResult | null>(null);
  const [developer, setDeveloper] = useState(game.developer || "");
  const [publisher, setPublisher] = useState(game.publisher || "");
  const [screenshots, setScreenshots] = useState(game.screenshots || "");
  const [igdbId, setIgdbId] = useState(game.igdb_id || game.igdbId || null);
  const [igdbSlug, setIgdbSlug] = useState(
    game.igdb_slug || game.igdbSlug || null
  );
  const [steamAppId, setSteamAppId] = useState(
    game.steam_appid || game.steam_app_id || game.steamAppId || null
  );
const [bronze, setBronze] = useState("");
const [silver, setSilver] = useState("");
const [gold, setGold] = useState("");
const [platinum, setPlatinum] = useState(false);
const [earnedAwards, setEarnedAwards] = useState("");
const [totalAwards, setTotalAwards] = useState("");
const [completionPercentage, setCompletionPercentage] = useState("");
  const [message, setMessage] = useState("");
  const [metadata, setMetadata] = useState<GameMetadataValue>({ franchise: null, relationships: [] });

    const playStationGame = isPlayStationGame(store, platform);
  const rewardCompletionPercentage = calculateRewardCompletion(
    earnedAwards,
    totalAwards
  );
const [dateStarted, setDateStarted] = useState(
  toDateInput(game.date_started || game.dateStarted || "")
);
  const [dateOfPurchase, setDateOfPurchase] = useState(
    toDateInput(game["Date of Purchase"] || game.date_of_purchase || "")
  );
  const [completionLastPlayed, setCompletionLastPlayed] = useState(
    toDateInput(
      game["Completion Last Played"] || game.completion_last_played || ""
    )
  );

  const [options, setOptions] = useState({
    stores: [] as string[],
    platforms: [] as string[],
    hardware: [] as string[],
  });
  // The saved values can arrive after the user starts editing.
  function editField<T>(setter: (value: T) => void, value: T) {
    editedFields.current.add(setter);
    setter(value);
  }

  const loadField = useCallback(<T,>(setter: (value: T) => void, value: T) => {
    if (!editedFields.current.has(setter)) setter(value);
  }, []);

  const applyGameFields = useCallback((savedGame: EditableGame) => {
    loadField(setTitle, savedGame.Title || savedGame.title || "");
    loadField(setRelease, toDateInput(savedGame.Release || savedGame.release || ""));
    loadField(setStatus, savedGame.Status || savedGame.status || "Unplayed");
    loadField(setScore, savedGame.Score || savedGame.score || "");
    loadField(setHltb, toHltbValue(savedGame));
    loadField(setHoursPlayed, savedGame["Hours Played"] || savedGame.hours_played || "");
    loadField(setPrice, savedGame.Price || savedGame.price || "");
    loadField(setStore, savedGame.Store || savedGame.store || "");
    loadField(setPlatform, savedGame.Platform || savedGame.platform || "");
    loadField(setHardware, savedGame["Hardware (1)"] || savedGame.hardware || "");

    loadField(setCoverUrl, savedGame.Cover || savedGame.cover_url || savedGame.coverUrl || "");
    loadField(setHeroUrl, savedGame.hero_url || savedGame.heroUrl || "");
    loadField(setWideCoverUrl, savedGame.wide_cover_url || savedGame.wideCoverUrl || "");
    loadField(setSteamVerticalCover, savedGame.steam_vertical_cover || savedGame.steamVerticalCover || "");

    loadField(setSummary, savedGame.summary || "");
    loadField(setGenre, formatGenres(savedGame.genres));
    loadField(setDeveloper, savedGame.developer || "");
    loadField(setPublisher, savedGame.publisher || "");
    loadField(setScreenshots, savedGame.screenshots || "");

    loadField(setIgdbId, savedGame.igdb_id || savedGame.igdbId || null);
    loadField(setIgdbSlug, savedGame.igdb_slug || savedGame.igdbSlug || null);
    loadField(setSteamAppId, savedGame.steam_appid || savedGame.steam_app_id || savedGame.steamAppId || null);
    loadField(setDateStarted, toDateInput(savedGame.date_started || savedGame.dateStarted || ""));
    loadField(setDateOfPurchase, toDateInput(savedGame["Date of Purchase"] || savedGame.date_of_purchase || ""));
    loadField(setCompletionLastPlayed, toDateInput(
      savedGame["Completion Last Played"] || savedGame.completion_last_played || ""
    ));
  }, [loadField]);

  function resetFormToSavedGame() {
    setQuery("");
    setResults([]);
    setOwnedGames([]);
    setMessage("");

    editedFields.current.clear();
    applyGameFields(game);
    setSelectedCompanySource(null);
    setWideCoverOptions([]);
    setSteamVerticalCoverOptions([]);
    setBronze("");
    setSilver("");
    setGold("");
    setPlatinum(false);
    setEarnedAwards("");
setTotalAwards("");
setCompletionPercentage("");
  }

  function handleClose() {
    gameRequest.current?.abort();
    resetFormToSavedGame();
    setOpen(false);
  }
  const handleOpen = useCallback(async () => {
    gameRequest.current?.abort();
    const request = new AbortController();
    gameRequest.current = request;
    setLoadError("");
    setLoadingGame(true);
    setOpen(true);

    try {
      const response = await fetch(`/api/admin/games/${game.id}`, {
        signal: request.signal,
      });
      const data = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok || !data.game) throw new Error(data.error || "Failed to load game");
      applyGameFields(data.game);
      const achievements = data.achievements || {};

      loadField(setBronze, String(achievements.bronze || ""));
      loadField(setSilver, String(achievements.silver || ""));
      loadField(setGold, String(achievements.gold || ""));
      loadField(setPlatinum, Number(achievements.platinum || 0) === 1);
      loadField(setEarnedAwards, String(achievements.earned_awards || ""));
      loadField(setTotalAwards, String(achievements.total_awards || ""));
      loadField(setCompletionPercentage, String(achievements.completion_percentage || ""));
    } catch (error) {
      if (!request.signal.aborted) {
        console.error("Failed to load game:", error);
        setLoadError("Couldn’t load the saved game.");
      }
    } finally {
      if (gameRequest.current === request) {
        gameRequest.current = null;
        setLoadingGame(false);
      }
    }
  }, [game.id, applyGameFields, loadField]);
    useEffect(() => {
    if (!openSignal) return;

    const timeout = window.setTimeout(() => {
      handleOpen();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [openSignal, handleOpen]);
  useEffect(() => {
    fetch("/api/admin/game-options")
      .then((res) => res.json())
      .then((data) => setOptions(data));
  }, []);

  const searchGames = useCallback(async (searchText = query) => {
  const cleanQuery = searchText.trim();

  if (cleanQuery.length < 3) {
    return;
  }

  setMessage("Searching...");

  const endpoint =
    searchSource === "steam"
      ? "/api/admin/steam-search"
      : "/api/admin/igdb-search";

  try {
    const response = await fetch(
      `${endpoint}?query=${encodeURIComponent(cleanQuery)}`
    );

    const data = await response.json();

    if (response.status === 401) {
      throw new Error("Admin session expired");
    }

    if (!response.ok) {
      throw new Error(data.error || "Search failed");
    }

    setResults(data.results || []);
    setMessage("");
  } catch (error) {
    console.error("Game search failed:", error);
    setResults([]);
    setMessage(
      error instanceof Error
        ? error.message
        : `${searchSource.toUpperCase()} search failed`
    );
  }
}, [query, searchSource]);

  useEffect(() => {
  if (!open) return;

  const cleanQuery = query.trim();

  if (cleanQuery.length < 3) {
    return;
  }

  const timeout = window.setTimeout(() => {
    searchGames(cleanQuery);
  }, 400);

  return () => window.clearTimeout(timeout);
}, [query, searchSource, open, searchGames]);

  async function selectGame(selected: SearchResult) {
    setSelectedCompanySource(selected);
    editField(setTitle, selected.title);
    editField(setRelease, selected.releaseDate || "");

    editField(setCoverUrl, selected.coverUrl || "");
    editField(setHeroUrl, selected.heroUrl || "");
    editField(setSummary, selected.summary || "");
    // Re-matching a game must not drop a manually set Adult genre.
    editField(setGenre, (current) =>
      formatGenres(
        withAdultGenre(
          selected.genres || [],
          hasAdultGenre(parseGenreText(current))
        )
      )
    );
    editField(setDeveloper, selected.developer || "");
    editField(setPublisher, selected.publisher || "");
    // Adult games take screenshots from Steam only. An IGDB match that
    // doesn't flag the game as adult would bring IGDB screenshots, so a
    // manually marked adult game keeps its current ones instead.
    const keepsAdultScreenshots =
      selected.source === "igdb" &&
      hasAdultGenre(parseGenreText(genre)) &&
      !hasAdultGenre(selected.genres);

    if (!keepsAdultScreenshots) {
      editField(setScreenshots, selected.screenshots || "");
    }
    editField(setIgdbId, selected.igdbId || null);
    editField(setIgdbSlug, selected.igdbSlug || null);
    editField(setSteamAppId, selected.steamAppId || null);
    setResults([]);

    try {
      const ownedParams = new URLSearchParams();

      if (selected.title) {
        ownedParams.set("title", selected.title);
      }

      if (selected.igdbId) {
        ownedParams.set("igdbId", String(selected.igdbId));
      }

      if (selected.steamAppId) {
        ownedParams.set("steamAppId", String(selected.steamAppId));
      }

      ownedParams.set("excludeId", String(game.id));

      const ownedResponse = await fetch(
        `/api/admin/owned-games?${ownedParams.toString()}`
      );

      const ownedData = await ownedResponse.json();

      setOwnedGames(ownedData.games || []);
    } catch (error) {
      console.error("Failed to check owned games:", error);
      setOwnedGames([]);
    }

    try {
      const params = new URLSearchParams();

      if (selected.title) {
        params.set("title", selected.title);
      }

      if (selected.steamAppId) {
        params.set("steamAppId", String(selected.steamAppId));
      }

      const steamGridResponse = await fetch(
        `/api/admin/steamgriddb-search?${params.toString()}`
      );

      const steamGridData = await steamGridResponse.json();

      editField(setWideCoverUrl, steamGridData.wideCoverUrl || "");
      editField(setSteamVerticalCover, steamGridData.steamVerticalCover || "");
      setWideCoverOptions(steamGridData.wideCoverOptions || []);
      setSteamVerticalCoverOptions(steamGridData.steamVerticalCoverOptions || []);
    } catch (error) {
      console.error("Failed to fetch SteamGridDB covers:", error);
      editField(setWideCoverUrl, "");
      editField(setSteamVerticalCover, "");
      setWideCoverOptions([]);
      setSteamVerticalCoverOptions([]);
    }
  }

  async function updateGame(event: React.FormEvent) {
    event.preventDefault();
    if (loadingGame || loadError) return;
    setMessage("Saving...");

    const response = await fetch(`/api/admin/games/${game.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        release,
        dateStarted,
        dateOfPurchase,
        completionLastPlayed,
        status,
        score,
        hoursPlayed,
        price,
        store,
        platform,
        hardware,

        igdbId,
        igdbSlug,
        steamAppId,
        ...toHltbPayload(hltb),

        coverUrl,
        heroUrl,
        wideCoverUrl,
        steamVerticalCover,
        summary,
        genres: parseGenreText(genre),
        developer,
        publisher,
        developerIgdbCredits: selectedCompanySource ? (selectedCompanySource.developerIgdbCredits ?? []) : undefined,
        publisherIgdbCredits: selectedCompanySource ? (selectedCompanySource.publisherIgdbCredits ?? []) : undefined,
        screenshots,
                bronze,
        silver,
        gold,
        platinum,
                earnedAwards,
        totalAwards,
        completionPercentage: playStationGame
          ? completionPercentage
          : rewardCompletionPercentage,
        franchise: metadata.franchise ?? { clear: true },
        relationships: metadata.relationships,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setMessage(data.error || "Failed to update game");
      return;
    }

    editedFields.current.clear();
    setMessage("");
setOpen(false);

onGameUpdated?.();
if (!onGameUpdated) {
  router.refresh();
}
  }

  return (
    <>
      {!hideButton && (
        <button
          onClick={handleOpen}
          className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-black"
        >
          Edit Game
        </button>
      )}

      {open && (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 sm:items-center sm:p-6"
    onClick={handleClose}
  >
    <div
      className="h-[95dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-950 p-5 sm:w-[calc(100vw-24px)] sm:rounded-3xl sm:p-8"
      onClick={(event) => event.stopPropagation()}
    >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-2xl font-bold">Edit Game</h2>

                            <button
                onClick={handleClose}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <select
                  value={searchSource}
                  onChange={(e) => setSearchSource(e.target.value as "igdb" | "steam")}
                  className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                >
                  <option value="igdb">IGDB</option>
                  <option value="steam">Steam</option>
                </select>

                <input
                  value={query}
                  onChange={(e) => {
                    const nextQuery = e.target.value;
                    setQuery(nextQuery);

                    if (nextQuery.trim().length < 3) {
                      setResults([]);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      searchGames();
                    }
                  }}
                  placeholder={`Search ${searchSource.toUpperCase()} by title or ID`}
                  className="w-full rounded-xl border border-zinc-700 bg-black px-4 py-3"
                />

                <button
                  onClick={() => searchGames()}
                  type="button"
                  className="rounded-xl bg-white px-2 py-3 font-bold text-black"
                >
                  Search
                </button>
              </div>

              {results.length > 0 && (
                <div className="mt-5 grid grid-cols-1 gap-3">
                  {results.map((game) => (
                    <button
                      key={`${game.source}-${game.igdbId || game.steamAppId || game.title}`}
                      onClick={() => selectGame(game)}
                      type="button"
                      className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-black p-3 text-left transition hover:border-zinc-500"
                    >
                      {game.coverUrl ? (
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="h-24 w-16 rounded-md object-cover"
                        />
                      ) : (
                        <div className="flex h-24 w-16 items-center justify-center rounded-md bg-zinc-800">
                          🎮
                        </div>
                      )}

                      <div>
                        <p className="font-bold">{game.title}</p>
                        <p className="text-sm text-zinc-400">
                          {game.year || "Unknown year"} ·{" "}
                          {game.source === "steam"
                            ? `Steam ID: ${game.steamAppId}`
                            : game.steamAppId
                            ? `IGDB ID: ${game.igdbId} / Steam ID: ${game.steamAppId}`
                            : `IGDB ID: ${game.igdbId}`}
                        </p>
                        <p className="mt-1 line-clamp-2 text-sm text-zinc-500">
                          {game.summary || "No summary"}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {ownedGames.length > 0 && (
              <div className="mt-5 rounded-2xl border border-yellow-500/40 bg-yellow-500/10 p-4">
                <p className="font-bold text-yellow-300">
                  Similar game owned:
                </p>

                <div className="mt-3 grid gap-2">
                  {ownedGames.map((owned) => (
                    <Link
                      key={owned.id}
                      href={`/game/${owned.id}`}
                      title={`Open ${owned.title}`}
                      className="cursor-pointer rounded-xl border border-yellow-500/20 bg-black/40 p-3 text-sm transition hover:border-yellow-400"
                    >
                      <span className="font-bold text-white">{owned.title}</span>

                      <span className="mt-1 block text-zinc-300">
                        {owned.store || "-"} / {owned.platform || "-"} / {owned.hardware || "-"} / {owned.status || "-"}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={updateGame} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="grid grid-cols-1 gap-3 md:col-span-2 md:grid-cols-2">
                <label className="flex min-w-0 flex-col text-sm font-bold text-zinc-300">
                  IGDB ID
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={igdbId ?? ""}
                    onChange={(e) => {
                      editField(setIgdbId, e.target.value === "" ? null : Number(e.target.value));
                      editField(setIgdbSlug, null);
                    }}
                    placeholder="Enter IGDB ID"
                    className="mt-2 w-full min-w-0 rounded-xl border border-zinc-700 bg-black px-4 py-3 font-normal text-white"
                  />
                </label>

                <label className="flex min-w-0 flex-col text-sm font-bold text-zinc-300">
                  Steam App ID
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={steamAppId ?? ""}
                    onChange={(e) =>
                      editField(setSteamAppId, e.target.value === "" ? null : Number(e.target.value))
                    }
                    placeholder="Enter Steam App ID"
                    className="mt-2 w-full min-w-0 rounded-xl border border-zinc-700 bg-black px-4 py-3 font-normal text-white"
                  />
                </label>
              </div>

              <input value={title} onChange={(e) => editField(setTitle, e.target.value)} placeholder="Title" required className="rounded-xl border border-zinc-700 bg-black px-4 py-3 md:col-span-2" />
              <input
                type="date"
                value={release}
                onChange={(e) => editField(setRelease, e.target.value)}
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />
              <input
  type="date"
  value={dateStarted}
  onChange={(e) => editField(setDateStarted, e.target.value)}
  className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
/>
              <input
                type="date"
                value={dateOfPurchase}
                onChange={(e) => editField(setDateOfPurchase, e.target.value)}
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />
              <input
                type="date"
                value={completionLastPlayed}
                onChange={(e) => editField(setCompletionLastPlayed, e.target.value)}
                placeholder=""
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />
              <select value={status}
onChange={(e) => {
  const newStatus = e.target.value;

  editField(setStatus, newStatus);

    if (
    ["Playing", "Continuous", "Unplayed"].includes(newStatus) &&
    status === "Wishlist" &&
    !dateOfPurchase
  ) {
    editField(setDateOfPurchase, new Date().toISOString().slice(0, 10));
  }

  if (
    (newStatus === "Playing" || newStatus === "Continuous") &&
    !dateStarted
  ) {
    editField(setDateStarted, new Date().toISOString().slice(0, 10));
  }
  if (
  (newStatus === "Completed" || newStatus === "Dropped") &&
  !completionLastPlayed
) {
  editField(setCompletionLastPlayed, new Date().toISOString().slice(0, 10));
}
}} className="rounded-xl border border-zinc-700 bg-black px-4 py-3">
                <option>Completed</option>
                <option>Playing</option>
                <option>Continuous</option>
                <option>Unplayed</option>
                <option>Skipped</option>
                <option>Dropped</option>
                <option>Wishlist</option>
              </select>

              <MetacriticScoreField
                value={score}
                onChange={(value) => editField(setScore, value)}
                title={title}
                release={release}
                steamAppId={steamAppId}
              />
              <input value={hoursPlayed} onChange={(e) => editField(setHoursPlayed, e.target.value)} placeholder="Hours Played" className="rounded-xl border border-zinc-700 bg-black px-4 py-3" />
              <input value={price} onChange={(e) => editField(setPrice, e.target.value)} placeholder="Price" className="rounded-xl border border-zinc-700 bg-black px-4 py-3" />
              <input
                value={store}
                onChange={(e) => editField(setStore, e.target.value)}
                list="game-stores"
                placeholder="Store"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />

              <datalist id="game-stores">
                {options.stores.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <input
                value={platform}
                onChange={(e) => editField(setPlatform, e.target.value)}
                list="game-platforms"
                placeholder="Platform"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />

              <datalist id="game-platforms">
                {options.platforms.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>

              <input
                value={hardware}
                onChange={(e) => editField(setHardware, e.target.value)}
                list="game-hardware"
                placeholder="Hardware"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />

              <datalist id="game-hardware">
                {options.hardware.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <input
  value={genre}
  onChange={(e) => editField(setGenre, e.target.value)}
  placeholder="Genre"
  className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
/>
              <HltbField
                value={hltb}
                onChange={(value) => editField(setHltb, value)}
                title={title}
                release={release}
              />

              <GameMetadataFields gameId={Number(game.id)} value={metadata} onChange={setMetadata} />
                                          <div className="md:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="mb-3 text-sm font-bold text-zinc-300">Achievements</p>

                {playStationGame ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                    <input
                      type="number"
                      min="0"
                      value={bronze}
                      onChange={(e) => editField(setBronze, e.target.value)}
                      placeholder="Bronze"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />

                    <input
                      type="number"
                      min="0"
                      value={silver}
                      onChange={(e) => editField(setSilver, e.target.value)}
                      placeholder="Silver"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />

                    <input
                      type="number"
                      min="0"
                      value={gold}
                      onChange={(e) => editField(setGold, e.target.value)}
                      placeholder="Gold"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />

                    <input
  type="number"
  min="0"
  max="1"
  value={platinum ? "1" : "0"}
  onChange={(e) => editField(setPlatinum, e.target.value === "1")}
  placeholder="Platinum"
  className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
/>

                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={completionPercentage}
                      onChange={(e) => editField(setCompletionPercentage, e.target.value)}
                      placeholder="0%"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <input
                      type="number"
                      min="0"
                      value={earnedAwards}
                      onChange={(e) => editField(setEarnedAwards, e.target.value)}
                      placeholder="Earned Rewards"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />

                    <input
                      type="number"
                      min="0"
                      value={totalAwards}
                      onChange={(e) => editField(setTotalAwards, e.target.value)}
                      placeholder="Total Rewards"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
                    />

                    <input
                      value={`${rewardCompletionPercentage}%`}
                      readOnly
                      placeholder="Completion %"
                      className="rounded-xl border border-zinc-700 bg-black px-4 py-3 text-zinc-400"
                    />
                  </div>
                )}
              </div>

              <textarea
                value={summary}
                onChange={(e) => editField(setSummary, e.target.value)}
                placeholder="Summary"
                rows={5}
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3 md:col-span-2"
              />

              <div className="md:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="mb-3 text-sm font-bold text-zinc-300">
                  Steam Vertical Cover Preview
                </p>

                {steamVerticalCover ? (
                  <img
                    src={steamVerticalCover}
                    alt="Steam vertical cover preview"
                    className="h-56 w-40 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-56 w-40 items-center justify-center rounded-xl bg-zinc-800 text-4xl">
                    🎮
                  </div>
                )}
                {steamVerticalCoverOptions.length > 0 && (
                  <div className="mt-4 grid grid-cols-5 gap-2">
                    {steamVerticalCoverOptions.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => editField(setSteamVerticalCover, url)}
                        className={`overflow-hidden rounded-lg border ${
                          steamVerticalCover === url ? "border-white" : "border-zinc-700"
                        }`}
                      >
                        <img
                          src={url}
                          alt="Vertical option"
                          className="aspect-[2/3] w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
                <input
                  value={steamVerticalCover}
                  onChange={(e) => editField(setSteamVerticalCover, e.target.value)}
                  placeholder="Steam Vertical Cover URL"
                  className="mt-4 w-full rounded-xl border border-zinc-700 bg-black px-4 py-3"
                />
              </div>

              <div className="md:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="mb-3 text-sm font-bold text-zinc-300">
                  Wide Cover Preview
                </p>

                {wideCoverUrl ? (
                  <img
                    src={wideCoverUrl}
                    alt="Wide cover preview"
                    className="aspect-[92/43] w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex aspect-[92/43] w-full items-center justify-center rounded-xl bg-zinc-800 text-4xl">
                    🎮
                  </div>
                )}
                {wideCoverOptions.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {wideCoverOptions.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => editField(setWideCoverUrl, url)}
                        className={`overflow-hidden rounded-lg border ${
                          wideCoverUrl === url ? "border-white" : "border-zinc-700"
                        }`}
                      >
                        <img
                          src={url}
                          alt="Wide option"
                          className="aspect-[92/43] w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
                <input
                  value={wideCoverUrl}
                  onChange={(e) => editField(setWideCoverUrl, e.target.value)}
                  placeholder="Wide Cover URL"
                  className="mt-4 w-full rounded-xl border border-zinc-700 bg-black px-4 py-3"
                />
              </div>

              <textarea
                aria-label="Developers (one per line)"
                value={developer}
                onChange={(e) => editField(setDeveloper, e.target.value)}
                placeholder="Developers (one per line)"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />

              <textarea
                aria-label="Publishers (one per line)"
                value={publisher}
                onChange={(e) => editField(setPublisher, e.target.value)}
                placeholder="Publishers (one per line)"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3"
              />

              <input
                value={screenshots}
                onChange={(e) => editField(setScreenshots, e.target.value)}
                placeholder="Screenshots URLs separated by comma"
                className="rounded-xl border border-zinc-700 bg-black px-4 py-3 md:col-span-2"
              />
              {loadError && (
                <p role="alert" className="text-red-300 md:col-span-2">
                  {loadError} <button type="button" onClick={handleOpen} className="underline">Retry</button>
                </p>
              )}
              <button type="submit" disabled={loadingGame || !!loadError} className="rounded-xl bg-white px-4 py-3 font-bold text-black disabled:opacity-50 md:col-span-2">
                Update Game
              </button>

              {message && <p className="text-zinc-400 md:col-span-2">{message}</p>}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
