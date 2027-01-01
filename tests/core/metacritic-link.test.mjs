import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../../app/api/admin/metacritic-score/route.ts";
import { readMetacriticPage } from "../../lib/server/metacritic.ts";

const url = "https://www.metacritic.com/game/example-dlc/";
function html(ratingValue, name = "Metascore", canonical = url) {
  return `<script type="application/ld+json">${JSON.stringify({
    "@type": "VideoGame",
    name: "Example DLC",
    url: canonical,
    datePublished: "2026-02-03",
    aggregateRating: { name, bestRating: 100, ratingValue },
  })}</script>`;
}

const lookup = (link) =>
  GET(
    new Request(
      "https://example.org/?title=Base&steamAppId=42&link=" +
        encodeURIComponent(link),
    ),
  );

test("a pasted game link bypasses title and Steam even when unscored", async (t) => {
  let score = 81;
  const fetcher = t.mock.method(
    globalThis,
    "fetch",
    async (target, options) => {
      assert.equal(target, url);
      assert.equal(options.redirect, "error");
      return new Response(html(score));
    },
  );
  const response = await lookup(url + "critic-reviews/?platform=pc");
  assert.deepEqual((await response.json()).result, {
    matchedTitle: "Example DLC",
    year: 2026,
    score,
    matchType: "link",
    url,
  });
  score = "tbd";
  assert.equal((await (await lookup(url)).json()).result, null);
  assert.equal(fetcher.mock.callCount(), 2);
});

test("only Metacritic game pages are accepted", async (t) => {
  const fetcher = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(""),
  );
  for (const input of [
    "",
    "https://metacritic.com.evil.example/game/test/",
    url + "../other/",
    "https://metacritic.com/movie/test/",
  ]) {
    assert.equal((await lookup(input)).status, 400);
  }
  assert.equal(fetcher.mock.callCount(), 0);
});

test("rejects user scores and mismatched pages", () => {
  assert.equal(readMetacriticPage(html(8, "User Score"), url), null);
  assert.throws(() =>
    readMetacriticPage(html(90, "Metascore", url.replace("-dlc", "")), url),
  );
});
