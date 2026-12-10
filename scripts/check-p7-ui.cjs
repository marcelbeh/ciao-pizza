// Optional external Playwright; no production dependency. Isolated browser data only.
const { chromium, webkit } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/";
const out = process.env.FORNO_VISUAL_OUTPUT || path.join(__dirname, "../docs/p7-visual");
fs.mkdirSync(out, { recursive: true });
async function db(page, values) {
  return page.evaluate(
    (values) =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("ciao-pizza", 1);
        r.onsuccess = () => {
          const d = r.result,
            t = d.transaction("key-value", values ? "readwrite" : "readonly"),
            s = t.objectStore("key-value"),
            all = {};
          if (values) for (const [k, v] of Object.entries(values)) s.put(v, k);
          const c = s.openCursor();
          c.onsuccess = () => {
            const x = c.result;
            if (x) {
              all[x.key] = x.value;
              x.continue();
            }
          };
          t.oncomplete = () => {
            d.close();
            resolve(all);
          };
          t.onerror = () => reject(t.error);
        };
      }),
    values,
  );
}
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const report = {
    source: base,
    browser: browser.version(),
    device: "Simulierte Viewports, kein physischer iPhone-Test",
    checks: [],
    webkit: fs.existsSync(webkit.executablePath()) ? "available" : "Nicht installiert; keine Installationsversuche",
    errors: [],
  };
  for (const width of JSON.parse(process.env.FORNO_P7_WIDTHS || "[320,375,393,430,1280]"))
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
          viewport: { width, height: 852 },
          colorScheme: theme,
          isMobile: width < 800,
          hasTouch: width < 800,
          timezoneId: "Europe/Berlin",
        }),
        p = await context.newPage();
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.clock.install({ time: new Date("2027-04-01T16:00:00Z") });
      await p.addInitScript((theme) => localStorage.setItem("forno:theme:v1", theme), theme);
      await p.goto(base, { waitUntil: "networkidle" });
      await p.getByRole("link", { name: "Pizza-Session planen", exact: true }).waitFor();
      const original = {
        "personal:archive": { unchanged: true },
        "forno:calculator:v1": {
          version: 1,
          formula: {
            count: 8,
            ballGrams: 280,
            hydration: 66,
            salt: 3,
            yeastPercent: 0.1,
            flourProfile: "Caputo Pizzeria 00",
          },
        },
      };
      await db(p, original);
      await p.reload({ waitUntil: "networkidle" });
      const noOverflow = async (label) =>
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${width} ${theme} ${label} overflow`,
        );
      const capture = async (name, fullPage = false) => {
        await noOverflow(name);
        if (width === 393 || width === 1280)
          await p.screenshot({
            path: path.join(out, `${name}-${theme}-${width}.png`),
            fullPage,
            animations: "disabled",
          });
      };
      await p.getByRole("link", { name: "Pizza-Session planen", exact: true }).click();
      await p.getByLabel("Backbeginn", { exact: true }).fill("2027-04-04T18:00");
      await p.getByLabel("Backen bis (optional)").fill("2027-04-04T20:00");
      await capture("planner-date");
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByLabel("Pizzen", { exact: true }).fill("6");
      await p.getByLabel("Pro Teigling (g)").fill("280");
      await capture("planner-quantity");
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await capture("planner-recipe", true);
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await capture("planner-timeline", true);
      await p.getByRole("button", { name: "Weiter", exact: true }).click();
      await p.getByLabel("Name deiner Session").fill("Domenica con gli amici");
      await capture("planner-summary", true);
      await p.getByRole("button", { name: "Pizza-Session erstellen", exact: true }).click();
      await p.getByRole("link", { name: "Session öffnen", exact: true }).click();
      await p.getByRole("heading", { name: "Domenica con gli amici", exact: true }).first().waitFor();
      const nav = (name) =>
        p.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link", { name, exact: true }).click();
      await nav("Home");
      await p.locator(".session-greeting").waitFor();
      await p.evaluate(() => scrollTo(0, 0));
      await capture("dashboard");
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload({ waitUntil: "networkidle" });
      await context.setOffline(true);
      await p.getByRole("link", { name: "Teigzubereitung starten", exact: true }).click();
      await p.getByRole("heading", { name: "Zutaten vorbereiten", exact: true }).waitFor();
      await p.getByRole("button", { name: "Erledigt · Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Wasser einwiegen", exact: true }).waitFor();
      await capture("tm7-water");
      await p.getByRole("button", { name: "Erledigt · Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Mehl hinzugeben", exact: true }).waitFor();
      await p.getByRole("button", { name: "Erledigt · Weiter", exact: true }).click();
      await p.getByRole("heading", { name: "Mehl und Wasser verbinden", exact: true }).waitFor();
      await capture("tm7-mix");
      await p.getByRole("button", { name: "Erledigt · Weiter", exact: true }).click();
      await p.getByRole("button", { name: "Timer starten / fortsetzen", exact: true }).click();
      await p.getByRole("button", { name: "Timer pausieren", exact: true }).waitFor();
      await capture("tm7-timer");
      const saved = await db(p);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload({ waitUntil: "networkidle" });
      await context.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Autolyse · Teig ruhen lassen", exact: true }).waitFor();
      assert.deepEqual(await db(p), saved, "Offline resume must not write");
      await p.getByRole("button", { name: "Timer pausieren", exact: true }).click();
      await p.getByRole("button", { name: "Timer starten / fortsetzen", exact: true }).waitFor();
      await p.getByRole("button", { name: "Schrittübersicht", exact: true }).click();
      await p.getByLabel("Charge", { exact: true }).selectOption("2");
      await p.getByRole("heading", { name: "Zutaten vorbereiten", exact: true }).waitFor();
      await p.getByRole("button", { name: /Teigtemperatur messen/ }).click();
      await p.getByRole("heading", { name: "Teigtemperatur messen", exact: true }).waitFor();
      await p.getByRole("button", { name: "Temperaturen erfassen / korrigieren", exact: true }).click();
      await p.getByLabel("Teigtemperatur nach dem Kneten (°C)").fill("23");
      await p.getByRole("button", { name: "Temperaturen speichern", exact: true }).click();
      await p.getByText("Temperaturen im aktiven Reifemonitor gespeichert.", { exact: true }).waitFor();
      await p.getByRole("button", { name: "Erledigt · Weiter", exact: true }).click();
      await p.getByRole("button", { name: "Stockgare starten", exact: true }).click();
      await p.getByRole("link", { name: "Zum Reifemonitor", exact: true }).click();
      await p.getByRole("region", { name: "Reifeeinschätzung", exact: true }).waitFor();
      await p.evaluate(() => scrollTo(0, 0));
      if (width >= 375 && width <= 430) {
        assert(
          await p.evaluate(() => {
            const button = document.querySelector('[aria-label="Nächsten Teig-Check öffnen"]').getBoundingClientRect(),
              dock = document.querySelector(".floating-dock").getBoundingClientRect();
            return button.top >= 0 && button.bottom <= dock.top;
          }),
          "Monitor check remains above the dock",
        );
      }
      await capture("monitor", true);
      for (const [name, title] of [
        ["Teig", "Rezept & Zutaten"],
        ["Zeitplan", "Dein Zeitplan"],
        ["Pizzaabend", "Pizzaabend"],
        ["Rezepte", "Rezepte"],
      ]) {
        await nav(name);
        await p.getByRole("heading", { name: title, exact: true }).first().waitFor();
        await noOverflow(name);
      }
      await nav("Zeitplan");
      await p.getByRole("button", { name: "Backtermin löschen", exact: true }).click();
      await p.getByRole("heading", { name: "Backtermin planen", exact: true }).waitFor();
      await nav("Home");
      await p.locator(".session-greeting").waitFor();
      await p.getByRole("link", { name: "Backtermin planen", exact: true }).waitFor();
      await capture("dashboard-paused");
      await p.getByRole("link", { name: "Teig prüfen", exact: true }).click();
      await p.getByRole("heading", { name: "Monitor pausiert", exact: true }).waitFor();
      await noOverflow("paused monitor");
      const after = await db(p);
      for (const [k, v] of Object.entries(original)) assert.deepEqual(after[k], v, `Preserve ${k}`);
      const root = after["forno:sessions:v1"],
        session = root.sessions.find((s) => s.id === root.activeId);
      assert.equal(session.monitor.conditions.doughC, 23);
      assert.equal(session.scheduleRemoved, true);
      assert.equal(session.device, "tm7");
      assert(session.actual.bulk);
      assert.deepEqual(errors, []);
      report.checks.push(
        `${width}×852 ${theme}: 5-step plan/create, derived quantities, guided water/flour/mix/rest, saved timer, offline reload/resume, batch change, shared temperature, actual bulk start, monitor, navigation, date deletion/paused monitor, legacy data unchanged, no horizontal overflow or runtime errors`,
      );
      await context.close();
      console.log("PASS", width, theme);
    }
  fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
