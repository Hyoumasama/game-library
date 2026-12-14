import { supabase } from "@/lib/supabase";
import { revalidateGameCaches } from "@/lib/server/cacheTags";
import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionValue } from "@/lib/adminAuth";

const allowedStatuses = new Set([
  "Completed",
  "Playing",
  "Continuous",
  "Currently Playing",
  "Unplayed",
  "Skipped",
  "Dropped",
  "Wishlist",
]);

function nullableText(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  return text || null;
}

function nullableDate(value: unknown) {
  const text = nullableText(value);

  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

async function requireAdmin() {
  const cookieStore = await cookies();
  const isAdmin = await verifyAdminSessionValue(
    cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  );

  if (!isAdmin) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

export async function POST(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const body = await request.json();

  const gameId = Number(body.game_id);
  const title = String(body.title || "").trim();
  const hours = Number(body.hours);
  const status = String(body.status || "").trim();
  const dateStarted = nullableDate(body.dateStarted);
  const completionLastPlayed = nullableDate(body.completionLastPlayed);
  const month = Number(body.month);
  const year = Number(body.year);

  if (
    !Number.isInteger(gameId) ||
    gameId <= 0 ||
    !title ||
    !Number.isFinite(hours) ||
    hours <= 0 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(year) ||
    year < 2000
  ) {
    return Response.json({ error: "Missing fields" }, { status: 400 });
  }

  if (status && !allowedStatuses.has(status)) {
    return Response.json({ error: "Invalid status" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("insert_monthly_play_log", {
    p_game_id: gameId,
    p_title: title,
    p_hours: hours,
    p_month: month,
    p_year: year,
    p_status: status || null,
    p_date_started: dateStarted,
    p_completion_last_played: completionLastPlayed,
  });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  // A log feeds the /stats timeline and can also set the game's start and
  // completion dates (home, All Games, game page), so drop all game caches.
  revalidateGameCaches();

  return Response.json({ data: Array.isArray(data) ? data[0] : data });
}
export async function DELETE(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));

  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: "Missing log id" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("delete_monthly_play_log", {
    p_log_id: id,
  });

  if (error) {
    return Response.json(
      { error: "Failed to delete monthly log", details: error.message },
      { status: 500 }
    );
  }

  revalidateGameCaches();

  return Response.json({
    success: true,
    data: Array.isArray(data) ? data[0] : data,
  });
}

export async function PATCH(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const id = Number(body.log_id);
  const hours = Number(body.hours);
  const month = Number(body.month);
  const year = Number(body.year);
  const expectedHours = Number(body.expectedHours);
  const expectedMonth = Number(body.expectedMonth);
  const expectedYear = Number(body.expectedYear);
  if (
    !Number.isSafeInteger(id) || id <= 0 ||
    !Number.isFinite(hours) || hours <= 0 ||
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(year) || year < 2000 || year > 9999 ||
    body.expectedHours == null || !Number.isFinite(expectedHours) || expectedHours < 0 ||
    !Number.isInteger(expectedMonth) || expectedMonth < 1 || expectedMonth > 12 ||
    !Number.isInteger(expectedYear) || expectedYear < 2000 || expectedYear > 9999
  ) {
    return Response.json({ error: "Invalid hours, month, or year" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("update_monthly_play_log", {
    p_log_id: id,
    p_hours: hours,
    p_month: month,
    p_year: year,
    p_expected_hours: expectedHours,
    p_expected_month: expectedMonth,
    p_expected_year: expectedYear,
  });
  if (error) {
    const status = error.code === "PT409" ? 409 : error.code === "P0002" ? 404 : 500;
    const message = status === 409
      ? "This log changed elsewhere. Reload the page before editing it."
      : status === 404 ? "This log no longer exists. Reload the page." : "Failed to update monthly log";
    return Response.json({ error: message }, { status });
  }

  revalidateGameCaches();
  return Response.json({ data: Array.isArray(data) ? data[0] : data });
}
