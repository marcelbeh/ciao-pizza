// Isolated Chromium verification; external Playwright, no user profile.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/",
  out = process.env.FORNO_OUTPUT || path.join(__dirname, "../docs/compact-batches");
fs.mkdirSync(out, { recursive: true });
async function records(p, seed) {
  return p.evaluate(
    (seed) =>
      new Promise((r) => {
        const q = indexedDB.open("ciao-pizza", 1);
        q.onsuccess = () => {
          const db = q.result,
            t = db.transaction("key-value", seed ? "readwrite" : "readonly"),
            s = t.objectStore("key-value"),
            all = {};
          if (seed) for (const [k, v] of Object.entries(seed)) s.put(v, k);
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
            r(all);
          };
        };
      }),
    seed,
  );
}
(async () => {
  const { rolldown } = await import("rolldown"),
    bundle = await rolldown({ input: path.join(__dirname, "../src/test/fermentationFixtures.ts"), platform: "node" });
  await bundle.write({ file: "/tmp/compact-batch-fixture.cjs", format: "cjs" });
  await bundle.close();
  const { fermentationFixture } = require("/tmp/compact-batch-fixture.cjs"),
    b = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    }),
    report = { source: base, layouts: [], errors: [], physicalIphone: false };
  for (const width of JSON.parse(process.env.FORNO_WIDTHS || "[320,393,1280]"))
    for (const theme of ["light", "dark"]) {
      const c = await b.newContext({
          viewport: { width, height: 852 },
          colorScheme: theme,
          locale: "de-DE",
          timezoneId: "Europe/Berlin",
        }),
        p = await c.newPage();
      p.on("pageerror", (e) => report.errors.push(e.message));
      await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
      await p.goto(base, { waitUntil: "networkidle" });
      const s = fermentationFixture("cold");
      await records(p, {
        "personal:unknown": { preserve: true },
        "forno:sessions:v1": { version: 1, defaultDevice: "tm7", activeId: s.id, sessions: [s], legacyAdopted: false },
      });
      await p.goto(base + "#/zeitplan", { waitUntil: "networkidle" });
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Dein Zeitplan", exact: true }).waitFor();
      const before = await records(p);
      assert.equal(await p.locator(".session-timeline>li").count(), 6);
      assert(!(await p.getByRole("list", { name: "Einzelne Chargenschritte" }).isVisible()));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 393)
        await p.screenshot({ path: path.join(out, `timeline-${theme}.png`), fullPage: true, animations: "disabled" });
      await p.getByText("Chargendetails anzeigen", { exact: true }).click();
      await p.getByRole("list", { name: "Einzelne Chargenschritte" }).waitFor();
      assert.equal(await p.locator(".batch-plan-details ol>li").count(), 9);
      assert(await p.getByText("Charge 3 · Autolyse", { exact: true }).isVisible());
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 393)
        await p.screenshot({ path: path.join(out, `expanded-${theme}.png`), fullPage: true, animations: "disabled" });
      assert.deepEqual(await records(p), before);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await c.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Dein Zeitplan", exact: true }).waitFor();
      assert.equal(await p.locator(".session-timeline>li").count(), 6);
      assert(!(await p.getByRole("list", { name: "Einzelne Chargenschritte" }).isVisible()));
      assert.deepEqual(await records(p), before);
      report.layouts.push(
        `${width} ${theme}: 6 main rows, 9 optional batch steps, preserved records and offline restart`,
      );
      await c.close();
      console.log("PASS", width, theme);
    }
  assert.deepEqual(report.errors, []);
  fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
