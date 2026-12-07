import { formatCompanyCredits } from "@/lib/companyCredits";
import { isSteamAdultContent, withAdultGenre } from "@/lib/adultContent";

function formatSteamDate(dateText: string) {
  const months: Record<string, string> = {
    Jan: "01",
    Feb: "02",
    Mar: "03",
    Apr: "04",
    May: "05",
    Jun: "06",
    Jul: "07",
    Aug: "08",
    Sep: "09",
    Oct: "10",
    Nov: "11",
    Dec: "12",
  };

  const match =
  dateText.match(/^([A-Za-z]{3}) (\d{1,2}), (\d{4})$/) ||
  dateText.match(/^(\d{1,2}) ([A-Za-z]{3}), (\d{4})$/);

  if (!match) return "";

  let day = "";
let month = "";
let year = "";

if (months[match[1]]) {
  month = months[match[1]];
  day = match[2].padStart(2, "0");
  year = match[3];
} else {
  day = match[1].padStart(2, "0");
  month = months[match[2]];
  year = match[3];
}

  if (!month) return "";

  return `${year}-${month}-${day}`;
}

function parsePositiveInteger(value: string) {
  if (!/^\d+$/.test(value)) return null;

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

async function fetchSteamAppDetails(appid: number) {
  const detailResponse = await fetch(
    `https://store.steampowered.com/api/appdetails?appids=${appid}&l=en&cc=US`,
    { cache: "no-store", signal: AbortSignal.timeout(8000) }
  );

  if (!detailResponse.ok) {
    throw new Error(`Steam app details failed (${detailResponse.status})`);
  }

  const detailData = (await detailResponse.json()) as Record<
    string,
    { success?: boolean; data?: SteamAppDetails }
  >;

  // Steam sometimes keys the response by an unrelated id (e.g. a DLC's)
  // instead of the requested appid, so fall back to matching steam_appid
  // or to the single entry returned.
  const entries = Object.values(detailData || {});
  const app =
    detailData?.[appid] ||
    entries.find((entry) => Number(entry?.data?.steam_appid) === appid) ||
    (entries.length === 1 ? entries[0] : undefined);

  return app?.success === false ? null : app?.data || null;
}

function mapSteamResult(
  appid: number,
  data: SteamAppDetails | null,
  fallback?: SteamSearchItem
) {
  const steamDate = data?.release_date?.date || "";
  const title = data?.name || fallback?.name;

  if (!title) return null;

  return {
    source: "steam" as const,
    steamAppId: appid,
    igdbId: null,
    title,
    year: steamDate ? Number(steamDate.split(", ").pop()) : null,
    releaseDate: formatSteamDate(steamDate),
    steamReleaseText: steamDate,
    coverUrl: data?.capsule_image || fallback?.tiny_image || null,
    heroUrl: data?.header_image || data?.capsule_image || null,
    summary: data?.short_description || "",
    genres: withAdultGenre(
      data?.genres
        ?.map((genre) => genre.description)
        .filter((genre): genre is string => !!genre) || [],
      isSteamAdultContent(data?.content_descriptors?.ids)
    ),
    developer: formatCompanyCredits(data?.developers ?? []),
    publisher: formatCompanyCredits(data?.publishers ?? []),
    screenshots:
      data?.screenshots
        ?.map((screenshot) => screenshot.path_full)
        .join(",") || "",
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim();

    if (!query) {
      return Response.json({ results: [] });
    }

    const steamAppId = parsePositiveInteger(query);

    if (steamAppId) {
      const data = await fetchSteamAppDetails(steamAppId);
      const result = mapSteamResult(steamAppId, data);

      return Response.json({ results: result ? [result] : [] });
    }

    const searchResponse = await fetch(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(
        query
      )}&l=en&cc=US`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) }
    );

    if (!searchResponse.ok) {
      throw new Error(`Steam store search failed (${searchResponse.status})`);
    }

    const searchData = (await searchResponse.json()) as {
      items?: SteamSearchItem[];
    };
    const items = searchData.items || [];

    const results = await Promise.all(
      items.slice(0, 10).map(async (item) => {
        const appid = item.id;
        let data: SteamAppDetails | null = null;
        try {
          data = await fetchSteamAppDetails(appid);
        } catch (error) {
          console.error(`Steam app details unavailable for ${appid}:`, error);
        }

        return mapSteamResult(appid, data, item);
      })
    );

    return Response.json({ results: results.filter((result) => result) });
  } catch (error) {
    console.error("Steam search error:", error);
    return Response.json(
      { results: [], error: "Steam search is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}
type SteamSearchItem = {
  id: number;
  name?: string;
  tiny_image?: string;
};
type SteamGenre = { description?: string };
type SteamScreenshot = { path_full?: string };
type SteamAppDetails = {
  name?: string;
  steam_appid?: number;
  release_date?: { date?: string };
  capsule_image?: string;
  header_image?: string;
  short_description?: string;
  genres?: SteamGenre[];
  developers?: string[];
  publishers?: string[];
  screenshots?: SteamScreenshot[];
  content_descriptors?: { ids?: number[] };
};
