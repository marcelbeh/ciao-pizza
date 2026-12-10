// External Playwright, isolated test records, no real user profile.
const { chromium, webkit } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/",
  out = path.join(__dirname, "../docs/dough-first");
fs.mkdirSync(out, { recursive: true });
async function data(p, values) {
  return p.evaluate(
    (values) =>
      new Promise((resolve, reject) => {
        const q = indexedDB.open("ciao-pizza", 1);
        q.onsuccess = () => {
          const db = q.result,
            t = db.transaction("key-value", values ? "readwrite" : "readonly"),
            s = t.objectStore("key-value"),
            all = {};
          if (values) for (const [k, v] of Object.entries(values)) s.put(v, k);
          const c = s.openCursor();
          c.onsuccess = () => {
            const row = c.result;
            if (row) {
              all[row.key] = row.value;
              row.continue();
            }
          };
          t.oncomplete = () => {
            db.close();
            resolve(all);
          };
          t.onerror = () => reject(t.error);
        };
      }),
    values,
  );
}
(async () => {
  const { rolldown } = await import("rolldown"),
    bundle = await rolldown({ input: path.join(__dirname, "../src/test/fermentationFixtures.ts"), platform: "node" });
  await bundle.write({ file: "/tmp/dough-fixtures.cjs", format: "cjs" });
  await bundle.close();
  const { fermentationFixture } = require("/tmp/dough-fixtures.cjs"),
    b = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    }),
    report = {
      source: base,
      layouts: [],
      errors: [],
      physicalIphone: false,
      webkit: fs.existsSync(webkit.executablePath()) ? "available" : "Nicht installiert",
    };
  for (const width of process.env.FORNO_BEFORE ? [393] : [320, 375, 393, 430, 1280])
    for (const theme of ["light", "dark"]) {
      const url = process.env.FORNO_BEFORE ? "https://marcelbeh.github.io/ciao-pizza/" : base,
        c = await b.newContext({
          viewport: { width, height: 852 },
          colorScheme: theme,
          locale: "de-DE",
          timezoneId: "Europe/Berlin",
        }),
        p = await c.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => report.errors.push(e.message));
      await p.clock.install({ time: new Date("2026-11-29T13:45:00Z") });
      await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
      await p.goto(url, { waitUntil: "networkidle" });
      const session = fermentationFixture("cold", Date.parse("2026-11-29T13:45:00Z"));
      await data(p, {
        "forno:sessions:v1": {
          version: 1,
          defaultDevice: "tm7",
          activeId: session.id,
          sessions: [session],
          legacyAdopted: false,
        },
        "personal:unknown": { keep: true },
        "forno:pizza-night:v1": {
          version: 1,
          recipes: [
            {
              id: "personal",
              name: "Meine Pizza",
              ingredients: ["Tomaten"],
              preparation: "",
              createdAt: "2026-01-01T12:00:00.000Z",
              updatedAt: "2026-01-01T12:00:00.000Z",
            },
          ],
          evening: null,
        },
      });
      await p.goto(url + (process.env.FORNO_BEFORE ? "#/reife-monitor" : "#/"), { waitUntil: "networkidle" });
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("region", { name: "Reifeeinschätzung", exact: true }).waitFor();
      if (process.env.FORNO_BEFORE) {
        await p.screenshot({ path: path.join(out, `before-${theme}.png`), animations: "disabled" });
        await c.close();
        continue;
      }
      const before = await data(p);
      assert.deepEqual(
        await p.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link").allTextContents(),
        ["Teig", "Zeitplan", "Zubereitung"],
      );
      assert(!(await p.getByText("Plan: 4 °C", { exact: true }).isVisible()));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 393 || width === 1280)
        await p.screenshot({ path: path.join(out, `after-${theme}-${width}.png`), animations: "disabled" });
      const hand = await p.locator(".fermentation-hand").boundingBox(),
        dock = await p.locator(".floating-dock").boundingBox();
      if (width === 393) assert(hand.y + hand.height < dock.y);
      await p.getByText("Details", { exact: true }).click();
      assert(await p.getByText("Plan: 4 °C", { exact: true }).isVisible());
      if (width === 393)
        await p.screenshot({ path: path.join(out, `details-${theme}.png`), fullPage: true, animations: "disabled" });
      await p.getByRole("button", { name: /Stockgare: aktuell bestätigt/ }).click();
      await p.getByRole("dialog").waitFor();
      await p.getByRole("button", { name: "Detailansicht schließen", exact: true }).click();
      await p.getByText("Details", { exact: true }).click();
      await p.getByRole("button", { name: "Messungen", exact: true }).click();
      await p.getByRole("dialog").waitFor();
      assert.equal(await p.locator(".chart-point").count(), 3);
      await p.getByRole("button", { name: "Detailansicht schließen", exact: true }).click();
      assert.deepEqual(await data(p), before);
      await p.getByRole("link", { name: "Einstellungen", exact: true }).click();
      await p.getByRole("link", { name: "Belagrezepte", exact: true }).click();
      await p.getByRole("button", { name: "Meine Pizza", exact: true }).click();
      await p.getByRole("heading", { name: "Meine Pizza", exact: true }).waitFor();
      assert.deepEqual(await data(p), before);
      await p
        .getByRole("navigation", { name: "Hauptnavigation" })
        .getByRole("link", { name: "Zeitplan", exact: true })
        .click();
      await p.getByRole("heading", { name: "Dein Zeitplan", exact: true }).waitFor();
      await p
        .getByRole("navigation", { name: "Hauptnavigation" })
        .getByRole("link", { name: "Zubereitung", exact: true })
        .click();
      await p.getByRole("heading", { name: "Stockgare gestartet", exact: true }).waitFor();
      assert.deepEqual(await data(p), before);
      await p.goto(base + "#/", { waitUntil: "networkidle" });
      await p.evaluate(() => navigator.serviceWorker.ready);
      await c.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Dein Teig", exact: true }).waitFor();
      assert.deepEqual(await data(p), before);
      assert(await p.locator(".fermentation-scene img").evaluate((i) => i.complete && i.naturalWidth > 0));
      report.layouts.push(
        `${width}×852 ${theme}: overview, opt-in details, phase sheet, real chart, three tabs, retained personal recipes via settings, no writes, offline restart`,
      );
      await c.close();
      console.log("PASS", width, theme);
    }
  assert.deepEqual(report.errors, []);
  if (!process.env.FORNO_BEFORE)
    fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
