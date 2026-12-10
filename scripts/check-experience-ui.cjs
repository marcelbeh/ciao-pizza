// External Playwright only. Fresh disposable browser contexts; no real user profiles.
const { chromium, webkit } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/",
  out = process.env.FORNO_VISUAL_OUTPUT || path.join(__dirname, "../docs/p7-experience");
fs.mkdirSync(out, { recursive: true });
async function store(p, values) {
  return p.evaluate(
    (values) =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("ciao-pizza", 1);
        r.onsuccess = () => {
          const db = r.result,
            t = db.transaction("key-value", values ? "readwrite" : "readonly"),
            s = t.objectStore("key-value"),
            data = {};
          if (values) for (const [k, v] of Object.entries(values)) s.put(v, k);
          const q = s.openCursor();
          q.onsuccess = () => {
            const c = q.result;
            if (c) {
              data[c.key] = c.value;
              c.continue();
            }
          };
          t.oncomplete = () => {
            db.close();
            resolve(data);
          };
          t.onerror = () => reject(t.error);
        };
      }),
    values,
  );
}
const seed = () => {
  const formula = {
      count: 6,
      ballGrams: 250,
      hydration: 64,
      salt: 3,
      yeastPercent: 0.1,
      flourProfile: "Caputo Pizzeria 00",
    },
    schedule = {
      version: 2,
      method: "cold-staged",
      bakeAt: "2026-12-01T18:00:00.000Z",
      coldBulkHours: 24,
      coldBallHours: 20,
      acclimationHours: 4,
      mixMinutes: 20,
      preheatMinutes: 30,
      roomC: 22,
      fridgeC: 4,
    },
    stamp = "2026-11-28T12:00:00.000Z",
    session = {
      version: 1,
      id: "visual-session",
      revision: 0,
      name: "Pizza con gli amici",
      createdAt: stamp,
      updatedAt: stamp,
      recipe: { id: "forno-autolyse", version: 1 },
      device: "tm7",
      timeZone: "Europe/Berlin",
      bakeUntil: null,
      monitor: {
        id: "visual-session",
        createdAt: stamp,
        updatedAt: stamp,
        modelVersion: 1,
        formula,
        schedule,
        yeastKind: "instant",
        yeastGrams: ((1500 / (1 + (64 + 3 + 0.1) / 100)) * 0.1) / 100,
        conditions: { doughC: null, doughAt: null, roomC: null, fridgeC: null },
        temperatures: [],
        checks: [],
      },
      preparation: { autolyseMinutes: 30, beforeRestMinutes: 10, afterRestMinutes: 10 },
      locked: false,
      completed: false,
      scheduleRemoved: false,
      actual: {},
      cooking: { step: "water", batch: 0, timer: { endAt: null, remainingMs: 1800000 }, done: [] },
      origin: "new",
    };
  return {
    "forno:sessions:v1": {
      version: 1,
      defaultDevice: "tm7",
      activeId: session.id,
      sessions: [session],
      legacyAdopted: false,
    },
  };
};
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const report = {
    source: base,
    browser: browser.version(),
    viewports: [],
    webkit: fs.existsSync(webkit.executablePath()) ? "available" : "Nicht installiert; kein Installationsversuch",
    physicalIphone: false,
    errors: [],
  };
  if (process.env.FORNO_CAPTURE_BEFORE === "1") {
    for (const theme of ["light", "dark"]) {
      const c = await browser.newContext({
          viewport: { width: 393, height: 852 },
          colorScheme: theme,
          locale: "de-DE",
          timezoneId: "Europe/Berlin",
        }),
        p = await c.newPage();
      await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
      await p.goto("https://marcelbeh.github.io/ciao-pizza/", { waitUntil: "networkidle" });
      await store(p, seed());
      await p.reload({ waitUntil: "networkidle" });
      await p.screenshot({ path: path.join(out, `before-home-${theme}.png`), animations: "disabled" });
      await p.goto("https://marcelbeh.github.io/ciao-pizza/#/kochen", { waitUntil: "networkidle" });
      await p
        .getByRole("heading", { name: "Wasser einwiegen", exact: true })
        .waitFor()
        .catch(async (e) => {
          fs.writeFileSync("/tmp/experience-before-dom.txt", await p.locator("body").innerText());
          throw e;
        });
      await p.screenshot({ path: path.join(out, `before-cook-${theme}.png`), animations: "disabled" });
      await c.close();
    }
    await browser.close();
    return;
  }
  if (process.env.FORNO_HOME_REFRESH === "1") {
    for (const width of [393, 1280])
      for (const theme of ["light", "dark"]) {
        const c = await browser.newContext({
            viewport: { width, height: 852 },
            colorScheme: theme,
            locale: "de-DE",
            timezoneId: "Europe/Berlin",
          }),
          p = await c.newPage();
        await p.clock.install({ time: new Date("2026-11-28T18:00:00Z") });
        await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
        await p.goto(base, { waitUntil: "networkidle" });
        const example = seed();
        example["forno:sessions:v1"].sessions[0].preparation.workBudget = "per-batch";
        await store(p, example);
        await p.reload({ waitUntil: "networkidle" });
        await p.locator(".experience-dashboard").waitFor();
        await p.screenshot({
          path: path.join(out, `home-${theme}-${width}.png`),
          fullPage: true,
          animations: "disabled",
        });
        await p.screenshot({ path: path.join(out, `home-viewport-${theme}-${width}.png`), animations: "disabled" });
        await p.goto(base + "#/kochen", { waitUntil: "networkidle" });
        await p.getByRole("heading", { name: "Wasser einwiegen", exact: true }).waitFor();
        await p.screenshot({ path: path.join(out, `cook-water-${theme}-${width}.png`), animations: "disabled" });
        const current = example["forno:sessions:v1"].sessions[0];
        current.locked = true;
        current.updatedAt = "2026-11-28T18:00:00.000Z";
        current.monitor.updatedAt = current.updatedAt;
        current.actual = { preparation: "2026-11-28T17:55:00.000Z", bulk: "2026-11-28T18:00:00.000Z" };
        current.monitor.conditions.doughC = 23;
        current.monitor.conditions.doughAt = "2026-11-28T18:00:00.000Z";
        current.cooking.step = "bulk";
        await store(p, example);
        await p.goto(base + "#/reife-monitor", { waitUntil: "networkidle" });
        await p.reload({ waitUntil: "networkidle" });
        await p.getByRole("region", { name: "Reifeeinschätzung", exact: true }).waitFor();
        await p.screenshot({
          path: path.join(out, `monitor-${theme}-${width}.png`),
          fullPage: true,
          animations: "disabled",
        });
        await p.goto(base + "#/einstellungen", { waitUntil: "networkidle" });
        await p.getByRole("heading", { name: "Einstellungen", exact: true }).waitFor();
        await p.screenshot({
          path: path.join(out, `settings-${theme}-${width}.png`),
          fullPage: true,
          animations: "disabled",
        });
        await c.close();
      }
    await browser.close();
    return;
  }
  for (const width of JSON.parse(process.env.FORNO_WIDTHS || "[320,375,393,430,1280]"))
    for (const theme of ["light", "dark"]) {
      const c = await browser.newContext({
          viewport: { width, height: 852 },
          colorScheme: theme,
          locale: "de-DE",
          timezoneId: "Europe/Berlin",
          isMobile: width < 800,
          hasTouch: width < 800,
        }),
        p = await c.newPage();
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.clock.install({ time: new Date("2026-11-28T18:00:00Z") });
      await p.addInitScript((t) => localStorage.setItem("forno:theme:v1", t), theme);
      await p.goto(base, { waitUntil: "networkidle" });
      await p.getByRole("link", { name: "Pizza-Session planen", exact: true }).waitFor();
      const original = {
        "personal:unknown": { preserve: true },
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
      await store(p, original);
      await p.reload({ waitUntil: "networkidle" });
      async function capture(name, full = false) {
        await p.evaluate(() => {
          document.activeElement?.blur();
          scrollTo({ top: 0, behavior: "instant" });
        });
        await p.waitForFunction(() => scrollY === 0);
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${width} ${theme} ${name}: horizontal overflow`,
        );
        if (width === 393 || width === 1280)
          await p.screenshot({
            path: path.join(out, `${name}-${theme}-${width}.png`),
            fullPage: full,
            animations: "disabled",
          });
      }
      await p.getByRole("link", { name: "Pizza-Session planen", exact: true }).click();
      await p.getByLabel("Backbeginn", { exact: true }).fill("2026-12-01T19:00");
      await p.getByRole("switch", { name: "Backzeitraum aktivieren", exact: true }).check();
      await p.getByLabel("Backen bis (optional)", { exact: true }).fill("2026-12-01T21:00");
      await capture("planner-1");
      for (let step = 2; step <= 5; step++) {
        await p.getByRole("button", { name: "Weiter", exact: true }).click();
        if (step === 2) {
          await p.getByLabel("Pizzen", { exact: true }).fill("6");
          await p.getByLabel("Pro Teigling (g)", { exact: true }).fill("250");
        }
        if (step === 3) await p.getByLabel("Hydration (%)", { exact: true }).fill("64");
        if (step === 5) await p.getByLabel("Name deiner Session").fill("Pizza con gli amici");
        await capture(`planner-${step}`, step >= 3);
      }
      await p.getByRole("button", { name: "Pizza-Session erstellen", exact: true }).click();
      await p.getByRole("heading", { name: "Deine Session ist bereit.", exact: true }).waitFor();
      await p.getByRole("link", { name: "Session öffnen", exact: true }).click();
      await p.getByRole("heading", { name: "Pizza con gli amici", exact: true }).waitFor();
      await p
        .getByRole("navigation", { name: "Hauptnavigation" })
        .getByRole("link", { name: "Start", exact: true })
        .click();
      await p.locator(".experience-dashboard").waitFor();
      await capture("home", true);
      const root = await store(p),
        s = root["forno:sessions:v1"].sessions[0];
      assert.equal(s.monitor.formula.count, 6);
      assert.equal(s.preparation.workBudget, "per-batch");
      assert.equal(s.monitor.formula.hydration, 64);
      assert.equal(s.device, "tm7");
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload({ waitUntil: "networkidle" });
      await c.setOffline(true);
      await p.getByRole("link", { name: "TM7-Kochmodus starten", exact: true }).click();
      await p.getByRole("heading", { name: "Zutaten vorbereiten", exact: true }).waitFor();
      assert(await p.getByText("3 Chargen · Mengen je Charge", { exact: true }).isVisible());
      await capture("cook-prepare", true);
      await p
        .getByRole("group", { name: "Arbeitsschritte direkt auswählen" })
        .getByRole("button", { name: /Wasser einwiegen/ })
        .click();
      await p.getByRole("heading", { name: "Wasser einwiegen", exact: true }).waitFor();
      assert.equal((await store(p))["forno:sessions:v1"].sessions[0].cooking.done.length, 0);
      await capture("cook-water");
      await p
        .getByRole("group", { name: "Arbeitsschritte direkt auswählen" })
        .getByRole("button", { name: /Zutaten vorbereiten/ })
        .click();
      let confirmed = 0;
      while (confirmed < 11) {
        const state = (await store(p))["forno:sessions:v1"].sessions[0],
          step = state.cooking.step;
        if (step === "autolyse") {
          await p.getByRole("button", { name: "Timer starten / fortsetzen", exact: true }).click();
          await p.getByRole("button", { name: "Timer pausieren", exact: true }).waitFor();
          const saved = await store(p);
          await p.reload({ waitUntil: "networkidle" });
          await p.getByRole("heading", { name: "Autolyse · Teig ruhen lassen", exact: true }).waitFor();
          assert.deepEqual(await store(p), saved, "Offline reload must not write");
          await capture("cook-rest");
        }
        if (step === "mix" || step === "knead") await capture(`cook-${step}`);
        if (step === "flour" || step === "yeast" || step === "salt" || step === "unload") await capture(`cook-${step}`);
        if (step === "temperature") {
          await p.getByRole("button", { name: "Temperaturen erfassen / korrigieren", exact: true }).click();
          await p.getByLabel("Teigtemperatur nach dem Kneten (°C)").fill("23");
          await p.getByRole("button", { name: "Temperaturen speichern", exact: true }).click();
          await p.getByText("Temperaturen im aktiven Reifemonitor gespeichert.", { exact: true }).waitFor();
          await capture("cook-temperature", true);
        }
        if (step === "bulk") {
          assert.equal(state.actual.bulk, undefined);
          await capture("cook-bulk");
          await p.getByRole("button", { name: "Alle Chargen fertig – Stockgare starten", exact: true }).click();
          await p.getByRole("heading", { name: "Stockgare gestartet", exact: true }).waitFor();
          confirmed++;
          break;
        }
        const previous = await p.locator(".experience-cook-step h1").textContent();
        await p.getByRole("button", { name: "Weiter", exact: true }).click();
        await p.waitForFunction(
          (previous) => document.querySelector(".experience-cook-step h1")?.textContent !== previous,
          previous,
        );
        confirmed++;
      }
      let after = await store(p),
        current = after["forno:sessions:v1"].sessions[0];
      assert.equal(confirmed, 11);
      assert.equal(current.cooking.batch, 0);
      assert(current.actual.bulk);
      assert.equal(after["forno:sessions:v1"].sessions.length, 1);
      assert.equal(current.monitor.conditions.doughC, 23);
      await p.getByRole("link", { name: "Zum Reifemonitor", exact: true }).click();
      await p.getByRole("region", { name: "Reifeeinschätzung", exact: true }).waitFor();
      await capture("monitor", true);
      for (const name of ["Sessions", "Rezepte", "Wissen"]) {
        await p.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link", { name, exact: true }).click();
        await p.waitForTimeout(100);
        await capture(name.toLowerCase(), true);
      }
      await p.getByRole("link", { name: "Gerät, Darstellung & Sicherung", exact: true }).click();
      await p.getByLabel("Zubereitungsgerät", { exact: true }).waitFor();
      const beforeTheme = await store(p);
      await p.getByRole("button", { name: theme === "light" ? "Dunkel" : "Hell", exact: true }).click();
      assert.equal(
        await p.evaluate(() => document.documentElement.dataset.theme),
        theme === "light" ? "dark" : "light",
      );
      await p.getByRole("button", { name: "System", exact: true }).click();
      await p.emulateMedia({ colorScheme: theme === "light" ? "dark" : "light" });
      await p.waitForFunction(
        (expected) => document.documentElement.dataset.theme === expected,
        theme === "light" ? "dark" : "light",
      );
      assert.equal(
        await p.evaluate(() => document.documentElement.dataset.theme),
        theme === "light" ? "dark" : "light",
      );
      await p.getByRole("button", { name: theme === "light" ? "Hell" : "Dunkel", exact: true }).click();
      await p.emulateMedia({ colorScheme: theme });
      assert.deepEqual(await store(p), beforeTheme, "Themes must not change Session/DB");
      await capture("settings", true);
      await p.goto(base + "#/zeitplan", { waitUntil: "networkidle" });
      await p.getByRole("button", { name: "Backtermin löschen", exact: true }).click();
      await p.getByRole("heading", { name: "Backtermin planen", exact: true }).waitFor();
      await p.goto(base + "#/reife-monitor", { waitUntil: "networkidle" });
      await p.getByRole("heading", { name: "Monitor pausiert", exact: true }).waitFor();
      after = await store(p);
      for (const [k, v] of Object.entries(original)) assert.deepEqual(after[k], v, `Preserve ${k}`);
      assert.deepEqual(errors, []);
      report.viewports.push(
        `${width}×852 ${theme}: all 5 planning steps, one cooking pass/11 confirmations for 3 batches, horizontal direct selection, cold offline first open, timer reload, common bulk start/temperature, one session, new navigation, deleted date/paused monitor, preserved legacy records, no overflow/runtime errors`,
      );
      await c.close();
      console.log("PASS", width, theme);
    }
  fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
