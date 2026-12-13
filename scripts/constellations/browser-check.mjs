import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createAdminSessionValue } from "../../lib/adminAuth.ts";

const base = process.env.CONSTELLATIONS_PREVIEW_URL || "http://localhost:3101";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const fixture = "http://127.0.0.1:4402/fixture";
const executablePath = process.env.CONSTELLATIONS_BROWSER_PATH;
const browser = await chromium.launch(executablePath
  ? { executablePath, headless: true, args: ["--no-sandbox"] }
  : { channel: "msedge", headless: true });

try {
  const reset = await fetch(`${fixture}/reset`, { method: "POST" });
  assert.ok(reset.ok);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies([{ name: "admin_auth", value: await createAdminSessionValue(), url: base }]);
  const page = await context.newPage();
  const route = (name) => page.getByRole("region", { name, exact: true });
  const open = () => page.goto(`${base}/play-pipeline`);

  await open();
  await page.getByRole("button", { name: "Add Route" }).click();
  await page.getByLabel("Route Name").fill("Weekend");
  await page.getByRole("button", { name: "Save Route" }).click();
  await route("Weekend").waitFor();

  const options = name => route(name).getByRole("button", { name: `Options for ${name}` });
  await options("Weekend").click();
  await route("Weekend").getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Route Name").fill("Weekend RPGs");
  await page.getByRole("button", { name: "Save Route" }).click();
  await route("Weekend RPGs").waitFor();

  await page.route("**/api/pipeline/library?*", request => request.fulfill({
    json: { games: [{ id: 4, title: "Delta" }], hasMore: false },
  }));
  await options("Weekend RPGs").click();
  await route("Weekend RPGs").getByRole("button", { name: "Add Games", exact: true }).click();
  await page.getByRole("button", { name: /Delta/ }).click();
  await page.getByRole("button", { name: "Add 1 Games" }).click();
  await route("Weekend RPGs").getByRole("link", { name: "Delta" }).waitFor();

  const routes = await (await fetch(`${fixture}/routes`)).json();
  assert.deepEqual(routes.find(r => r.name === "Weekend RPGs").play_route_games.map(g => Number(g.game_id)), [4]);

  await options("Weekend RPGs").click();
  await page.keyboard.press("Escape");
  assert.equal(await options("Weekend RPGs").getAttribute("aria-expanded"), "false");

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await open();
    const alpha = route("Source").getByRole("link", { name: "Alpha" });
    assert.equal(await alpha.getAttribute("href"), "/game/1");
    assert.equal(await page.getByRole("searchbox").count(), 0);
    assert.equal(await page.getByRole("button", { name: /drag to arrange/i }).count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await alpha.click();
    await page.waitForURL(/\/game\/1$/);
  }

  await open();
  await options("Weekend RPGs").click();
  await route("Weekend RPGs").getByRole("button", { name: "Delete Route" }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete Route" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await route("Weekend RPGs").waitFor();
  await options("Weekend RPGs").click();
  await route("Weekend RPGs").getByRole("button", { name: "Delete Route" }).click();
  await confirmation.getByRole("button", { name: "Delete Route" }).click();
  await route("Weekend RPGs").waitFor({ state: "detached" });
  const remaining = await (await fetch(`${fixture}/routes`)).json();
  assert.equal(remaining.some(r => r.name === "Weekend RPGs"), false);

  const visitor = await browser.newPage();
  await visitor.goto(`${base}/play-pipeline`);
  await visitor.getByRole("link", { name: "Alpha" }).waitFor();
  assert.equal(await visitor.getByRole("button", { name: "Add Route" }).count(), 0);
  assert.equal(await visitor.getByRole("button", { name: "Options for Source" }).count(), 0);
  console.log("Route creation, edit, game addition, confirmed deletion, and desktop/mobile game links passed.");
} finally {
  await browser.close();
}
