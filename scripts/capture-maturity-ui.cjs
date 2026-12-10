const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const before = process.env.CAPTURE_BEFORE === "1";
  const output = process.env.FORNO_VISUAL_OUTPUT || path.join(__dirname, "../docs/maturity-ui");
  fs.mkdirSync(output, { recursive: true });
  for (const width of before ? [390] : [390, 1280])
    for (const theme of ["light", "dark"]) {
      const c = await browser.newContext({
        viewport: { width, height: 844 },
        colorScheme: theme,
        isMobile: width < 800,
        hasTouch: width < 800,
      });
      const p = await c.newPage();
      await p.clock.install({ time: new Date("2026-11-12T18:00:00Z") });
      await p.addInitScript((theme) => localStorage.setItem("forno:theme:v1", theme), theme);
      await p.goto((before ? "https://marcelbeh.github.io" : "http://127.0.0.1:4175") + "/ciao-pizza/#/reife-monitor", {
        waitUntil: "networkidle",
      });
      await p.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const request = indexedDB.open("ciao-pizza", 1);
            request.onsuccess = () => {
              const db = request.result,
                tx = db.transaction("key-value", "readwrite"),
                store = tx.objectStore("key-value");
              const formula = {
                count: 8,
                ballGrams: 280,
                hydration: 66,
                salt: 3,
                yeastPercent: 0.1,
                flourProfile: "Caputo Pizzeria 00",
              };
              const schedule = {
                version: 2,
                method: "cold-staged",
                bakeAt: "2026-11-12T20:00:00.000Z",
                coldBulkHours: 24,
                coldBallHours: 20,
                acclimationHours: 4,
                mixMinutes: 20,
                preheatMinutes: 30,
                roomC: 22,
                fridgeC: 4,
              };
              store.put({ version: 1, formula }, "forno:calculator:v1");
              store.put(schedule, "forno:schedule:v1");
              store.put({ version: 1, recipes: [], evening: null }, "forno:pizza-night:v1");
              store.put(
                {
                  version: 1,
                  modelVersion: 1,
                  activeId: "visual",
                  autolyseMinutes: 30,
                  plans: [
                    {
                      id: "visual",
                      createdAt: "2026-11-10T19:40:00.000Z",
                      updatedAt: "2026-11-10T20:00:00.000Z",
                      modelVersion: 1,
                      formula,
                      schedule,
                      yeastKind: "instant",
                      yeastGrams: (2240 / (1 + 0.66 + 0.03 + 0.001)) * 0.001,
                      conditions: { doughC: 23, doughAt: "2026-11-10T20:00:00.000Z", roomC: 22, fridgeC: 4 },
                      temperatures: [],
                      checks: [],
                    },
                  ],
                },
                "forno:maturity:v1",
              );
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
          }),
      );
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("region", { name: "Reifeeinschätzung" }).waitFor();
      await p.screenshot({
        path: path.join(output, `${before ? "before" : "after"}-${theme}-${width}.png`),
        fullPage: true,
      });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await c.close();
      console.log(`PASS ${before ? "before" : "after"} ${theme} ${width}`);
    }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
