// Uses preinstalled external Playwright, isolated profiles, and deterministic local sample data.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/";
const output = process.env.FORNO_VISUAL_OUTPUT || path.join(__dirname, "../docs/p6-visual");
fs.mkdirSync(output, { recursive: true });
async function snapshot(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("ciao-pizza", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("key-value", "readonly"),
            q = tx.objectStore("key-value").openCursor(),
            data = {};
          q.onsuccess = () => {
            const c = q.result;
            if (c) {
              data[c.key] = c.value;
              c.continue();
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve(data);
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const report = { browser: browser.version(), viewports: [], errors: [] };
  for (const width of JSON.parse(process.env.FORNO_P6_WIDTHS || "[320,375,390,430,1280]"))
    for (const theme of ["light", "dark"]) {
      const c = await browser.newContext({
        viewport: { width, height: 844 },
        colorScheme: theme,
        isMobile: width < 800,
        hasTouch: width < 800,
      });
      const p = await c.newPage();
      p.setDefaultTimeout(10000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.clock.install({ time: new Date("2026-11-19T18:00:00Z") });
      await p.addInitScript((theme) => localStorage.setItem("forno:theme:v1", theme), theme);
      await p.goto(base + "#/reife-monitor", { waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Reife-Monitor", exact: true }).waitFor();
      if (width === 390) {
        await p.getByRole("heading", { name: "Dein erster Teigplan", exact: true }).waitFor();
        await p.screenshot({ path: path.join(output, `monitor-empty-${theme}-${width}.png`) });
      }
      await p.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const r = indexedDB.open("ciao-pizza", 1);
            r.onsuccess = () => {
              const db = r.result,
                tx = db.transaction("key-value", "readwrite"),
                s = tx.objectStore("key-value"),
                formula = {
                  count: 8,
                  ballGrams: 280,
                  hydration: 66,
                  salt: 3,
                  yeastPercent: 0.1,
                  flourProfile: "Caputo Pizzeria 00",
                },
                schedule = {
                  version: 2,
                  method: "cold-staged",
                  bakeAt: "2026-11-19T20:00:00.000Z",
                  coldBulkHours: 24,
                  coldBallHours: 20,
                  acclimationHours: 4,
                  mixMinutes: 20,
                  preheatMinutes: 30,
                  roomC: 22,
                  fridgeC: 4,
                },
                stamp = "2026-11-17T20:00:00.000Z";
              s.put({ version: 1, formula }, "forno:calculator:v1");
              s.put(schedule, "forno:schedule:v1");
              s.put({ untouched: true }, "personal:archive");
              s.put(
                {
                  version: 1,
                  modelVersion: 1,
                  activeId: "premium-plan",
                  autolyseMinutes: 30,
                  plans: [
                    {
                      id: "premium-plan",
                      createdAt: stamp,
                      updatedAt: stamp,
                      modelVersion: 1,
                      formula,
                      schedule,
                      yeastKind: "instant",
                      yeastGrams: (2240 / 1.691) * 0.001,
                      conditions: { doughC: 22, doughAt: stamp, roomC: 22, fridgeC: 4 },
                      temperatures: [],
                      checks: [
                        {
                          id: "bulk-check",
                          slot: "bulk",
                          at: "2026-11-18T19:30:00.000Z",
                          skipped: true,
                          volume: null,
                          surface: null,
                          elasticity: null,
                        },
                        {
                          id: "piece-check",
                          slot: "piece",
                          at: "2026-11-19T17:00:00.000Z",
                          skipped: false,
                          volume: "clear",
                          surface: "bubbles",
                          elasticity: "slow",
                        },
                      ],
                    },
                  ],
                },
                "forno:maturity:v1",
              );
              const recipes = s.get("forno:pizza-night:v1");
              recipes.onsuccess = () => {
                const data = recipes.result;
                if (data?.recipes?.length) {
                  data.evening = {
                    id: "preview-evening",
                    name: "Pizza con gli amici",
                    notes: "Ein Abend, guter Teig und unsere Lieblingspizzen.",
                    createdAt: stamp,
                    updatedAt: stamp,
                    items: data.recipes.slice(0, 2).map((r, i) => ({
                      id: `pizza-${i}`,
                      sourceRecipeId: r.id,
                      recipeSnapshot: { name: r.name, ingredients: r.ingredients, preparation: r.preparation },
                      quantity: 4,
                    })),
                  };
                  s.put(data, "forno:pizza-night:v1");
                }
              };
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
          }),
      );

      await p.reload({ waitUntil: "networkidle" });
      const before = await snapshot(p);
      const nav = (name) =>
        p.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link", { name, exact: true }).click();
      const noOverflow = async () =>
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${width} ${theme} overflow`,
        );
      async function capture(name) {
        await noOverflow();
        if (width !== 390 && !(width === 1280 && name === "monitor")) return;
        await p.screenshot({
          path: path.join(output, `${name}-${theme}-${width}.png`),
          fullPage: name.startsWith("monitor"),
        });
      }
      await p.getByRole("region", { name: "Reifeeinschätzung" }).waitFor();
      if (width >= 375 && width <= 430) {
        const visible = await p.evaluate(() => {
          const button = document.querySelector('[aria-label="Nächsten Teig-Check öffnen"]').getBoundingClientRect(),
            dock = document.querySelector(".floating-dock").getBoundingClientRect();
          return button.top >= 0 && button.bottom <= dock.top;
        });
        assert(visible, "Primary monitor check must be visible above the dock");
      }
      await capture("monitor");
      await p.getByRole("button", { name: "Nächsten Teig-Check öffnen", exact: true }).click();
      await p.getByRole("form", { name: "Freiwilliger Teig-Check", exact: true }).waitFor();
      await p.getByRole("button", { name: "Abbrechen", exact: true }).click();
      assert.deepEqual(await snapshot(p), before, "Opening a check must not write");
      await p.evaluate(() => window.scrollTo(0, 0));
      if (width === 390) {
        for (const state of ["ready", "caution"]) {
          await p.evaluate(
            ({ originalP2, originalP4, state }) =>
              new Promise((resolve, reject) => {
                const r = indexedDB.open("ciao-pizza", 1);
                r.onsuccess = () => {
                  const db = r.result,
                    tx = db.transaction("key-value", "readwrite"),
                    s = tx.objectStore("key-value");
                  const p2 = structuredClone(originalP2),
                    p4 = structuredClone(originalP4),
                    plan = p4.plans[0];
                  if (state === "ready") {
                    p2.bakeAt = "2026-11-19T18:20:00.000Z";
                    plan.schedule = structuredClone(p2);
                  } else
                    plan.checks.push({
                      id: "risk-check",
                      slot: "bake",
                      at: "2026-11-19T17:59:00.000Z",
                      skipped: false,
                      volume: null,
                      surface: "collapsed",
                      elasticity: "soft",
                    });
                  s.put(p2, "forno:schedule:v1");
                  s.put(p4, "forno:maturity:v1");
                  tx.oncomplete = () => {
                    db.close();
                    resolve();
                  };
                  tx.onerror = () => reject(tx.error);
                };
              }),
            { originalP2: before["forno:schedule:v1"], originalP4: before["forno:maturity:v1"], state },
          );
          await p.reload({ waitUntil: "networkidle" });
          await p.locator(`[data-tone='${state}']`).waitFor();
          await capture("monitor-" + state);
        }
        await p.evaluate(
          ({ p2, p4 }) =>
            new Promise((resolve, reject) => {
              const r = indexedDB.open("ciao-pizza", 1);
              r.onsuccess = () => {
                const db = r.result,
                  tx = db.transaction("key-value", "readwrite"),
                  s = tx.objectStore("key-value");
                s.put(p2, "forno:schedule:v1");
                s.put(p4, "forno:maturity:v1");
                tx.oncomplete = () => {
                  db.close();
                  resolve();
                };
                tx.onerror = () => reject(tx.error);
              };
            }),
          { p2: before["forno:schedule:v1"], p4: before["forno:maturity:v1"] },
        );
        await p.reload({ waitUntil: "networkidle" });
        assert.deepEqual(await snapshot(p), before);
      }

      await nav("Teig");
      const tm5 = p.getByRole("region", { name: "Thermomix-Chargen" });
      await tm5.getByText("TM5-Rezeptansicht (optional)", { exact: true }).click();
      await p.getByRole("button", { name: "Kochmodus starten", exact: true }).click();
      await p.getByRole("heading", { name: "Vorbereitung und Wassertemperatur", exact: true }).waitFor();
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Mehl und Wasser mischen", exact: true }).waitFor();
      await capture("cook");
      await p.getByRole("button", { name: "Zurück", exact: true }).click();
      await p.getByRole("heading", { name: "Vorbereitung und Wassertemperatur", exact: true }).waitFor();
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Mehl und Wasser mischen", exact: true }).waitFor();
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Autolyse", exact: true }).waitFor();
      await p.getByRole("button", { name: "Timer starten", exact: true }).click();
      await p.getByRole("button", { name: "Timer pausieren", exact: true }).waitFor();
      const saved = await snapshot(p);
      await capture("timer");
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload({ waitUntil: "networkidle" });
      await c.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await tm5.getByText("TM5-Rezeptansicht (optional)", { exact: true }).click();
      await p.getByRole("button", { name: "Kochmodus fortsetzen", exact: true }).click();
      await p.getByRole("heading", { name: "Autolyse", exact: true }).waitFor();
      assert.deepEqual(await snapshot(p), saved, "Reload must not write or reset timer");
      await p.getByRole("button", { name: "Timer pausieren", exact: true }).click();
      await p.getByRole("button", { name: "Timer starten", exact: true }).waitFor();
      await p.getByRole("button", { name: "Timer zurücksetzen", exact: true }).click();
      await p.waitForFunction(() => document.querySelector("[role=timer]")?.textContent === "30:00");
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Trockenhefe einarbeiten", exact: true }).waitFor();
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Salz einarbeiten", exact: true }).waitFor();
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Kontrolliert fertigkneten", exact: true }).waitFor();
      await p.getByText("Automatischer Wechsel", { exact: true }).waitFor();
      await capture("cook-device");
      await p.getByLabel("Charge wechseln", { exact: true }).selectOption("1");
      await p.getByRole("heading", { name: "Vorbereitung und Wassertemperatur", exact: true }).waitFor();
      assert.equal((await snapshot(p))["forno:tm5-session:v1"].batch, 1);
      await noOverflow();
      await nav("Zeitplan");
      await p.getByRole("button", { name: "Backtermin löschen", exact: true }).waitFor();
      p.once("dialog", (d) => d.dismiss());
      await p.getByRole("button", { name: "Backtermin löschen", exact: true }).click();
      assert((await snapshot(p))["forno:schedule:v1"]);
      p.once("dialog", (d) => d.accept());
      await p.getByRole("button", { name: "Backtermin löschen", exact: true }).click();
      await p.getByRole("heading", { name: "Kein Backtermin gespeichert", exact: true }).waitFor();
      await capture("deleted");
      await nav("Home");
      await p.getByRole("link", { name: "Backtermin planen", exact: true }).waitFor();
      await p.locator(".maturity-summary").click();
      await p.getByRole("heading", { name: "Monitor pausiert", exact: true }).waitFor();
      assert.equal(await p.getByRole("progressbar").count(), 0);
      await p.evaluate(() => window.scrollTo(0, 0));
      await capture("paused");
      for (const [route, name] of [
        ["/rezepte", "Rezepte"],
        ["/pizzaabend", "Pizzaabend"],
        ["/einstellungen", "Einstellungen"],
        ["/journal", "Mein Journal"],
      ]) {
        await p.goto(base + "#" + route, { waitUntil: "networkidle" });
        await p.getByRole("heading", { name, exact: true }).waitFor();
        await noOverflow();
      }
      const after = await snapshot(p);
      assert.equal(after["forno:schedule:v1"], undefined);
      for (const [key, value] of Object.entries(before))
        if (key !== "forno:schedule:v1") assert.deepEqual(after[key], value, `Preserve ${key}`);
      assert(after["forno:tm5-session:v1"]);
      assert.deepEqual(errors, []);
      await noOverflow();
      report.viewports.push(
        `${width}×844 ${theme}: distinct plan/observation monitor with direct check CTA, cooking settings/steps/back/batch switch, optional timer, offline reload/resume without writes, confirmed deletion/cancel, paused monitor, unchanged P1/P3/P4/archive, no overflow or errors`,
      );
      await c.close();
      console.log(`PASS ${width} ${theme}`);
    }
  fs.writeFileSync(path.join(output, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
