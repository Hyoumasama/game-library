export type CompanyRole = "developer" | "publisher";

const companyGroups = [{
  slug: "rockstar-group",
  name: "Rockstar group",
  companies: ["rockstar-games", "rockstar-london", "rockstar-new-england", "rockstar-north", "rockstar-toronto"],
}];

export function getCompanyGroup(slug: string) {
  return companyGroups.find(group => group.slug === slug);
}

export function getCompanyGroups(companySlug: string) {
  return companyGroups.filter(group => group.companies.includes(companySlug));
}

export function formatCompanyCredits(names: (string | null | undefined)[]) {
  return [...new Set(names.map(name => name?.trim()).filter(Boolean))].join("\n");
}

export type IgdbCompanyCredit = { id: number; name: string };
export type IgdbInvolvedCompany = {
  developer?: boolean;
  publisher?: boolean;
  company?: { id?: number; name?: string };
};

export function readIgdbCompanyCredits(companies: IgdbInvolvedCompany[], role: CompanyRole) {
  return companies.filter(credit => credit[role]).flatMap(({ company }) =>
    company?.id && company.name ? [{ id: company.id, name: company.name.trim() }] : []
  );
}

// The form may have been edited after the search result was selected.
export function validateIgdbCompanyCredits(input: unknown, text: unknown) {
  if (!Array.isArray(input) || typeof text !== "string") return [];
  const names = new Set(text.split(/\r?\n/).map(name => name.trim()));
  return input.filter((item): item is IgdbCompanyCredit =>
    item && Number.isSafeInteger(item.id) && item.id > 0 &&
    typeof item.name === "string" && names.has(item.name)
  ).map(({ id, name }) => ({ id, name }));
}
