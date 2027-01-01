import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { CACHE_TAGS } from "./cacheTags";
import { fetchAllRows } from "./fetchAllRows";

const fields =
  "id,title,hardware,platform,store,genres,price,date_of_purchase,release,score,cover_url,steam_vertical_cover,status,completion_last_played";

export const getReplayDetails = unstable_cache(
  async (year: number, ids: number[]) => {
    const queries = [
      fetchAllRows((from, to) =>
        supabase
          .from("games")
          .select(fields)
          .gte("date_of_purchase", year + "-01-01")
          .lt("date_of_purchase", year + 1 + "-01-01")
          .order("id")
          .range(from, to),
      ),
    ];
    // Keep the PostgREST query string bounded even for very large years.
    for (let start = 0; start < ids.length; start += 100) {
      const batch = ids.slice(start, start + 100);
      queries.push(
        fetchAllRows((from, to) =>
          supabase
            .from("games")
            .select(fields)
            .in("id", batch)
            .order("id")
            .range(from, to),
        ),
      );
    }
    const results = await Promise.all(queries);
    return results.flatMap(({ data, error }) => {
      if (error) throw new Error(error.message);
      return data;
    });
  },
  ["replay-details-v1"],
  { tags: [CACHE_TAGS.stats], revalidate: 300 },
);
