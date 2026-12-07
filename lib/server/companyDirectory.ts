import "server-only";
import { supabase } from "@/lib/supabase";
import { type CompanyRole } from "@/lib/companyCredits";
import { fetchAllRows } from "@/lib/server/fetchAllRows";

export type DirectoryCompany = { id: number; slug: string; name: string };
export type DirectoryCredit = { creditedName: string; slug: string | null };
type CreditRow = {
  role: CompanyRole;
  credited_name: string;
  game_companies: DirectoryCompany | null;
};

export async function getGameCompanyCredits(gameId: number) {
  const { data, error } = await supabase.from("game_company_credits")
    .select("role,credited_name,game_companies(id,slug,name)")
    .eq("game_id", gameId)
    .order("position");
  if (error) throw new Error(error.message);

  const credits: Record<CompanyRole, DirectoryCredit[]> = { developer: [], publisher: [] };
  for (const row of (data ?? []) as unknown as CreditRow[]) {
    credits[row.role].push({ creditedName: row.credited_name, slug: row.game_companies?.slug ?? null });
  }
  return credits;
}

export async function getDirectoryCompany(slug: string): Promise<DirectoryCompany | null> {
  const { data, error } = await supabase.from("game_companies")
    .select("id,slug,name").eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data;

  const { data: aliases, error: aliasError } = await supabase.from("game_company_aliases")
    .select("game_companies(id,slug,name)").eq("alias_slug", slug);
  if (aliasError) throw new Error(aliasError.message);
  const matches = (aliases ?? []) as unknown as { game_companies: DirectoryCompany }[];
  const companies = new Map(matches.map(({ game_companies: company }) => [company.id, company]));
  return companies.size === 1 ? companies.values().next().value ?? null : null;
}

export async function getCompanyGameIds(role: CompanyRole, companyIds: number[]) {
  if (!companyIds.length) return [];
  const { data, error } = await fetchAllRows((from, to) => supabase.from("game_company_credits")
    .select("game_id")
    .eq("role", role)
    .in("company_id", companyIds)
    .order("game_id")
    .order("position")
    .range(from, to));
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map(row => row.game_id as number))];
}
