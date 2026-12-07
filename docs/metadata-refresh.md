# Refresh Metadata

Admins can open **More → Refresh Metadata** in the Games navigation on desktop or mobile.

Choose one or more sources, a library scope, a release window, and an update mode. Preview reads the complete library in stable pages and freezes the matching game IDs for the run. Upcoming and unknown release dates can be included separately from the past release window. “Owned” means a nonempty status other than Wishlist.

- Game Metadata refreshes release date, summary, genres and IGDB slug using the saved IGDB ID. Unlinked games are reported as skipped; the job does not guess an IGDB match. Both update modes fill missing developer and publisher credits and preserve saved credits, cover art, hero images, screenshots, and Adult genre markers.
- HLTB uses the saved HLTB ID when available, otherwise the existing title/year matcher. Locked times are excluded and the lock is checked again when saving.
- Metacritic uses the existing title/year lookup with Steam fallback, storing its score in the library’s existing `score` field. Source links appear in results; there is no new URL column.

“Fill empty fields only” applies to individual fields. “Refresh all selected fields” can replace existing values. Neither mode clears stored data when a source returns an empty value. Missing-only writes also check that the fields have not changed during the lookup.

The browser processes one game per request, retaining progress and per-source results in the dialog. Keep the tab open. Stop finishes the current game, then stops sending requests. HLTB rate limits stop the run immediately. Successful writes invalidate the game caches and refresh the visible page. The API checks the admin session in addition to the existing proxy protection. No schema migration is needed.

## Publisher and developer credits

Add and Edit Game accept one credited company per line. Steam and IGDB selections retain all listed companies. Refresh fills empty roles only. The original spelling stays on the game page, and each resolved credit links to the shared company directory.

The directory matches an IGDB company ID first and an exact normalized alias second. Unfamiliar companies are flagged for review. If more than one company has the same alias, a name-only credit stays unresolved until reviewed. Existing comma-containing values were split only for credit lists confirmed against their source.

In Supabase, review `game_companies` rows with `review_required = true` and `game_company_credits` rows with a null `company_id`. After verifying a spelling and finding the correct directory ID, use `public.approve_game_company_alias(alias_text, company_id)` from the SQL editor. That links eligible legacy credits and keeps source-backed assignments intact.

Verification:

```powershell
npm.cmd run test:metadata
npm.cmd run typecheck
# With a local server on port 3000 and Microsoft Edge installed:
node tests/metadata/ui-check.mjs
```

The UI check intercepts all refresh requests with fixtures, so it does not update library data.
