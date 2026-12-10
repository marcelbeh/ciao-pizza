// Read-only capture of the published P6 UI. All demo writes are in a disposable local browser profile.
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const out = path.join(__dirname, "../docs/p7-visual");
  for (const theme of ["light", "dark"]) {
    const c = await b.newContext({
        viewport: { width: 393, height: 852 },
        timezoneId: "Europe/Berlin",
        locale: "de-DE",
        isMobile: true,
        hasTouch: true,
        colorScheme: theme,
      }),
      p = await c.newPage();
    p.setDefaultTimeout(12000);
    await p.clock.install({ time: new Date("2027-04-01T16:00:00Z") });
    await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
    await p.goto("https://marcelbeh.github.io/ciao-pizza/#/teig", { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "Teigrechner", exact: true }).waitFor();
    await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const r = indexedDB.open("ciao-pizza", 1);
          r.onsuccess = () => {
            const d = r.result,
              t = d.transaction("key-value", "readwrite"),
              s = t.objectStore("key-value"),
              formula = {
                count: 6,
                ballGrams: 280,
                hydration: 66,
                salt: 3,
                yeastPercent: 0.1,
                flourProfile: "Caputo Pizzeria 00",
              },
              schedule = {
                version: 2,
                method: "cold-staged",
                bakeAt: "2027-04-04T16:00:00.000Z",
                coldBulkHours: 24,
                coldBallHours: 20,
                acclimationHours: 4,
                mixMinutes: 20,
                preheatMinutes: 30,
                roomC: 22,
                fridgeC: 4,
              },
              stamp = "2027-04-01T16:00:00.000Z";
            s.put({ version: 1, formula }, "forno:calculator:v1");
            s.put(schedule, "forno:schedule:v1");
            s.put(
              {
                version: 1,
                modelVersion: 1,
                activeId: "before",
                autolyseMinutes: 30,
                plans: [
                  {
                    id: "before",
                    createdAt: stamp,
                    updatedAt: stamp,
                    modelVersion: 1,
                    formula,
                    schedule,
                    yeastKind: "instant",
                    yeastGrams: (1680 / 1.691) * 0.001,
                    conditions: { doughC: null, doughAt: null, roomC: null, fridgeC: null },
                    temperatures: [],
                    checks: [],
                  },
                ],
              },
              "forno:maturity:v1",
            );
            t.oncomplete = () => {
              d.close();
              resolve();
            };
            t.onerror = () => reject(t.error);
          };
        }),
    );
    await p.goto("https://marcelbeh.github.io/ciao-pizza/#/", { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    await p.screenshot({ path: path.join(out, `before-dashboard-${theme}-393.png`), animations: "disabled" });
    await p.goto("https://marcelbeh.github.io/ciao-pizza/#/teig", { waitUntil: "networkidle" });
    await p.getByText("TM5-Rezeptansicht (optional)", { exact: true }).click();
    await p.getByRole("button", { name: "Kochmodus starten", exact: true }).click();
    await p.getByRole("button", { name: "Weiter", exact: true }).click();
    await p.getByRole("heading", { name: "Mehl und Wasser mischen", exact: true }).waitFor();
    await p.screenshot({ path: path.join(out, `before-cook-${theme}-393.png`), animations: "disabled" });
    await c.close();
    console.log("P6 before screenshot", theme);
  }
  fs.writeFileSync(
    path.join(out, "before-source.json"),
    JSON.stringify(
      {
        source: "https://marcelbeh.github.io/ciao-pizza/",
        main: "9ec92d4cc48b34479add6349a5894d92f26cb994",
        viewport: "393×852",
        notes: "P6 vor P7-Veröffentlichung. Eigene isolierte Beispieldaten, keine Nutzerdaten.",
      },
      null,
      2,
    ) + "\n",
  );
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
