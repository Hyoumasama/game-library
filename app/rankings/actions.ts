"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionValue } from "@/lib/adminAuth";
import { supabase } from "@/lib/supabase";
import { valid, type Board } from "./model";

export async function saveBoard(year: number, revision: number, board: Board) {
  if (
    !(await verifyAdminSessionValue(
      (await cookies()).get(ADMIN_SESSION_COOKIE)?.value,
    ))
  )
    return "Sign in as admin to save.";
  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > new Date().getFullYear() ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !valid(board)
  )
    return "Invalid ranking.";
  const table = supabase.from("year_rankings");
  const query =
    revision === 0
      ? table.insert({ year, board })
      : table
          .update({ board, revision: revision + 1 })
          .eq("year", year)
          .eq("revision", revision);
  const { data, error } = await query.select("year").maybeSingle();
  if (error && error.code !== "23505") return "Save failed. Try again.";
  if (!data) return "This year changed elsewhere. Reload before editing again.";
  revalidatePath("/rankings");
  return null;
}
