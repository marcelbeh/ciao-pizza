// Uses preinstalled external Playwright, isolated profiles, and deterministic local sample data.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/";
const output = process.env.FORNO_VISUAL_OUTPUT || path.join(__dirname, "../docs/premium-ui");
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
  const report = { browser: browser.version(), viewports: [], contrasts: {}, errors: [] };
  for (const width of [320, 390, 1280])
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
      const stored = await snapshot(p);
      const contrast = await p.evaluate(() => {
        const css = getComputedStyle(document.documentElement);
        const rgb = (name) => {
          let hex = css.getPropertyValue(name).trim().slice(1);
          if (hex.length === 3) hex = [...hex].map((v) => v + v).join("");
          return hex.match(/../g).map((v) => parseInt(v, 16) / 255);
        };
        const luminance = (v) =>
          v
            .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
            .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
        const pairs = [
          ["--text", "--surface"],
          ["--text-secondary", "--surface"],
          ["--accent", "--accent-soft"],
          ["--button-text", "--button-bg"],
          ["--control-border", "--field-bg"],
        ];
        return Object.fromEntries(
          pairs.map(([a, b]) => {
            const x = luminance(rgb(a)),
              y = luminance(rgb(b));
            return [a + " / " + b, Number(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2))];
          }),
        );
      });
      for (const [pair, ratio] of Object.entries(contrast))
        assert(ratio >= (pair.startsWith("--control-border") ? 3 : 4.5), `Contrast ${theme} ${pair}: ${ratio}`);
      report.contrasts[theme] = contrast;
      async function visit(route, name) {
        await p.goto(base + "#" + route, { waitUntil: "networkidle" });
        await p.getByRole("heading", { name, exact: true }).waitFor();
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${route} overflow ${width} ${theme}`,
        );
      }
      async function shot(name) {
        if (width === 320) return;
        await p.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        await p.screenshot({ path: path.join(output, `${name}-${theme}-${width}.png`), fullPage: true });
      }
      await visit("/", "Deine Pizzaplanung.");
      await shot("dashboard");
      await visit("/reife-monitor", "Reife-Monitor");
      await p.getByRole("progressbar", { name: "Zeitlicher Phasenfortschritt" }).waitFor();
      await shot("monitor");
      await p.getByRole("button", { name: "Check öffnen oder überspringen", exact: true }).click();
      await p.getByRole("radio", { name: "Oberfläche: Luftig mit sichtbaren Bläschen" }).check();
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot("check");
      p.once("dialog", (d) => d.accept());
      await p.getByRole("button", { name: "Abbrechen", exact: true }).click();
      await visit("/teig", "Teigrechner");
      await p.getByText("TM5-Rezeptansicht (optional)", { exact: true }).click();
      await shot("calculator");
      await visit("/zeitplan", "Zeitplan");
      await shot("schedule");
      await visit("/pizzaabend", "Pizzaabend");
      await shot("evening");
      await visit("/rezepte", "Rezepte");
      await p.getByRole("button", { name: "Margherita", exact: true }).click();
      await shot("recipes");
      await visit("/einstellungen", "Einstellungen");
      await shot("settings");
      await visit("/journal", "Mein Journal");
      assert.deepEqual(await snapshot(p), stored, "Visiting and cancelling must not modify any existing data");
      assert.deepEqual(errors, []);
      report.viewports.push(
        `${width}×844 ${theme}: all routes, radio check/cancel, time dial, no overflow, no page errors, no IndexedDB changes`,
      );
      await c.close();
      console.log(`PASS ${width} ${theme}`);
    }
  fs.writeFileSync(path.join(output, "visual-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
