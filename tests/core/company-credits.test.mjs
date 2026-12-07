import assert from "node:assert/strict";
import test from "node:test";
import { formatCompanyCredits, getCompanyGroup, readIgdbCompanyCredits, validateIgdbCompanyCredits } from "../../lib/companyCredits.ts";

test("IGDB company IDs follow the role and survive only if their credit still matches the form", () => {
  const companies = [
    { developer: true, company: { id: 42, name: "Studio, Inc." } },
    { developer: true, publisher: true, company: { id: 43, name: "Both Roles" } },
  ];
  assert.deepEqual(readIgdbCompanyCredits(companies, "publisher"), [{ id: 43, name: "Both Roles" }]);
  const developer = readIgdbCompanyCredits(companies, "developer");
  assert.deepEqual(validateIgdbCompanyCredits(developer, "Manual studio\nBoth Roles"), [{ id: 43, name: "Both Roles" }]);
});

test("credit lists retain legal punctuation and Rockstar studios have a separate group", () => {
  assert.equal(formatCompanyCredits(["Studio, Inc.", null, "Other Studio", "Studio, Inc."]), "Studio, Inc.\nOther Studio");
  assert.ok(getCompanyGroup("rockstar-group").companies.includes("rockstar-toronto"));
  assert.equal(getCompanyGroup("rockstar-toronto"), undefined);
});
