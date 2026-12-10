// Isolated Chromium profiles and example data only; no physical iPhone is claimed.
const { chromium, webkit } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4176/ciao-pizza/",
  out = process.env.FORNO_OUTPUT || path.join(__dirname, "../docs/quality");
fs.mkdirSync(out, { recursive: true });
async function records(page, values) {
  return page.evaluate(
    (values) =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("ciao-pizza", 1);
        r.onsuccess = () => {
          const db = r.result,
            t = db.transaction("key-value", values ? "readwrite" : "readonly"),
            store = t.objectStore("key-value"),
            all = {};
          if (values) for (const [k, v] of Object.entries(values)) store.put(v, k);
          const q = store.openCursor();
          q.onsuccess = () => {
            const c = q.result;
            if (c) {
              all[c.key] = c.value;
              c.continue();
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
    bundle = await rolldown({ input: path.join(__dirname, "../src/test/qualityFixtures.ts"), platform: "node" });
  await bundle.write({ file: "/tmp/forno-quality-fixture.cjs", format: "cjs" });
  await bundle.close();
  const { fermentationFixture } = require("/tmp/forno-quality-fixture.cjs");
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const report = {
    url: base,
    browser: browser.version(),
    cases: [],
    errors: [],
    physicalIphone: false,
    webkit: fs.existsSync(webkit.executablePath()) ? "Installed, not tested" : "Not installed",
  };
  async function shot(p, name, full = false) {
    await p.evaluate(() => {
      document.activeElement?.blur();
      scrollTo(0, 0);
    });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " horizontal overflow");
    await p.screenshot({ path: path.join(out, name + ".png"), fullPage: full, animations: "disabled" });
  }
  for (const width of JSON.parse(process.env.FORNO_WIDTHS || "[320,393,430,1280]"))
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width, height: 852 },
        colorScheme: theme,
        locale: "de-DE",
        timezoneId: "Europe/Berlin",
        isMobile: width < 800,
        hasTouch: width < 800,
      });
      const p = await context.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => report.errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.addInitScript((theme) => localStorage.setItem("forno:theme:v1", theme), theme);
      await p.goto(base, { waitUntil: "networkidle" });
      const s = fermentationFixture("cold");
      await records(p, {
        "forno:sessions:v1": { version: 1, defaultDevice: "tm7", activeId: s.id, sessions: [s], legacyAdopted: false },
        "forno:pizza-night:v1": { version: 1, recipes: [], evening: null, standardRecipesVersion: 2 },
        "personal:quality-test": { untouched: true },
      });
      await p.goto(base + "#/qualitaet", { waitUntil: "networkidle" });
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: /Guter Teig/ }).waitFor();
      const before = await records(p);
      assert(
        (await p.getByRole("link", { name: "Profil im Backplan prüfen", exact: true }).getAttribute("href")).includes(
          "new=1",
        ),
      );
      assert.equal(before["forno:quality:v1"], undefined);
      await p.getByLabel("Raum vor dem Kneten (°C)", { exact: true }).fill("22");
      await p.getByLabel("Mehltemperatur (°C)", { exact: true }).fill("22");
      await p.getByLabel("Empirischer Reibungsfaktor (°C)", { exact: true }).fill("15");
      await p.getByText("11,5 °C", { exact: true }).waitFor();
      await p.getByRole("button", { name: "Protokoll speichern", exact: true }).click();
      await p.getByText("Qualitätsprotokoll lokal gespeichert.", { exact: true }).waitFor();
      if (width === 393 || width === 1280) await shot(p, `prepare-${theme}-${width}`, true);
      await p.getByRole("button", { name: "Teig prüfen", exact: true }).click();
      await p.getByRole("button", { name: "Dünne, durchscheinende Membran", exact: true }).click();
      await p.getByRole("button", { name: "Protokoll speichern", exact: true }).click();
      await p.getByText("Qualitätsprotokoll lokal gespeichert.", { exact: true }).waitFor();
      await p.getByRole("button", { name: "Stark klebrig", exact: true }).click();
      await p.getByText("Weitere Merkmale und Notiz", { exact: true }).click();
      await p.getByRole("button", { name: "Deutlich aufgegangen", exact: true }).click();
      await p.getByRole("button", { name: "Luftig mit Bläschen", exact: true }).click();
      await p.getByRole("button", { name: "Check speichern", exact: true }).click();
      await p.getByText("Teig-Check gespeichert.", { exact: true }).waitFor();
      if (width === 393 || width === 1280) await shot(p, `checks-${theme}-${width}`, true);
      // Locally optimized image round trip, no external image requests.
      const photo = Buffer.from(await p.screenshot());
      await p
        .getByLabel("Foto nach Stockgare", { exact: true })
        .setInputFiles({ name: "teig.png", mimeType: "image/png", buffer: photo });
      await p.getByRole("img", { name: "Eigener Teig nach Stockgare", exact: true }).waitFor();
      await p.getByRole("button", { name: "Protokoll speichern", exact: true }).click();
      await p.getByText("Qualitätsprotokoll lokal gespeichert.", { exact: true }).waitFor();
      await p.getByRole("button", { name: "Backen", exact: true }).click();
      await p.getByLabel("Steintemperatur jetzt (°C)", { exact: true }).fill("380");
      await p.getByRole("button", { name: "Steinmessung speichern", exact: true }).click();
      await p.getByText("Qualitätsprotokoll lokal gespeichert.", { exact: true }).waitFor();
      assert(await p.getByText(/Stein unter Ziel/).isVisible());
      if (width === 393) await shot(p, `prebake-${theme}`, true);
      await p.getByRole("button", { name: "Dough Lab", exact: true }).click();
      await p.getByRole("button", { name: "Zu klebriger Teig", exact: true }).click();
      await p.getByRole("button", { name: "Zu geringer Ofentrieb", exact: true }).click();
      await p.getByRole("button", { name: "Teig ist extrem weich", exact: true }).click();
      await p.getByLabel("Als Verbesserung vormerken").first().check();
      await p.getByRole("button", { name: "Protokoll speichern", exact: true }).click();
      await p.getByText("Qualitätsprotokoll lokal gespeichert.", { exact: true }).waitFor();
      await p
        .getByRole("button", { name: "Gespeicherte Verbesserungen in nächsten Plan übernehmen", exact: true })
        .click();
      await p.getByText(/Verbesserungen für den nächsten Teigplan vorgemerkt/).waitFor();
      if (width === 393 || width === 1280) await shot(p, `lab-${theme}-${width}`, true);
      const saved = await records(p);
      assert.equal(saved["forno:quality:v1"].records[0].photos.length, 1);
      assert.equal(saved["forno:quality:v1"].records[0].stones.length, 1);
      assert.equal(saved["forno:quality:v1"].records[0].window.result, "membrane");
      assert(saved["forno:quality:v1"].next);
      const unchanged = { ...saved };
      delete unchanged["forno:quality:v1"];
      assert.deepEqual(unchanged, before);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await context.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("heading", { name: /Guter Teig/ }).waitFor();
      assert.deepEqual(await records(p), saved);
      await p.getByRole("link", { name: "Teig", exact: true }).click();
      await p.getByRole("heading", { name: "Dein Teig", exact: true }).waitFor();
      assert(await p.getByText(/Auf dem richtigen Weg/).count());
      if (width === 393) await shot(p, `monitor-${theme}`);
      await context.close();
      report.cases.push(
        `${width} ${theme}: amounts unchanged; water estimate, window test, joint observation, photo, stone, symptoms, improvement transfer, offline reload; only quality key changed`,
      );
      console.log("PASS", width, theme);
    }
  // Explicit reference-profile preview/save: no new defaults on loading; one grouped preparation window.
  if (!process.env.FORNO_SKIP_PROFILE) {
    const c = await browser.newContext({ viewport: { width: 393, height: 852 }, colorScheme: "dark", locale: "de-DE" }),
      p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on("dialog", (d) => d.accept());
    await p.goto(base, { waitUntil: "networkidle" });
    const s = fermentationFixture("planned");
    await records(p, {
      "forno:sessions:v1": { version: 1, defaultDevice: "tm7", activeId: s.id, sessions: [s], legacyAdopted: false },
      "forno:pizza-night:v1": { version: 1, recipes: [], evening: null, standardRecipesVersion: 2 },
    });
    await p.goto(base + "#/session/planen?new=1&reference=quality");
    await p.reload({ waitUntil: "networkidle" });
    await p.getByText("Optional: Qualitätsprofil & zusätzliche Ruhe", { exact: true }).click();
    await p.getByRole("button", { name: "Referenzprofil in Entwurf übernehmen", exact: true }).click();
    assert.equal((await records(p))["forno:sessions:v1"].sessions[0].preparation.qualityControl, undefined);
    await p.getByRole("button", { name: "Weiter", exact: true }).click();
    await shot(p, "reference-plan-dark", true);
    await p.getByRole("button", { name: "Weiter", exact: true }).click();
    await p.getByRole("button", { name: "Teigplan speichern", exact: true }).click();
    await p.getByRole("heading", { name: "Dein Teigplan ist bereit.", exact: true }).waitFor();
    await p.getByRole("link", { name: "Teig öffnen", exact: true }).click();
    await p.getByRole("heading", { name: s.name, exact: true }).waitFor();
    const sessionRoot = (await records(p))["forno:sessions:v1"];
    assert.equal(sessionRoot.sessions.length, 2);
    assert.deepEqual(
      sessionRoot.sessions.find((x) => x.id === s.id),
      s,
    );
    const stored = sessionRoot.sessions.find((x) => x.id === sessionRoot.activeId);
    assert.equal(stored.monitor.formula.hydration, 64);
    assert.deepEqual(stored.preparation.qualityControl, { restMinutes: 30, workMinutes: 10 });
    assert.equal(await p.getByRole("heading", { name: "Teigzubereitung", exact: true }).count(), 1);
    report.cases.push(
      "Reference profile: explicit preview/save, 40min shared extra preparation, one grouped timeline, no write before save, original active plan preserved",
    );
    await c.close();
  }
  assert.deepEqual(report.errors, []);
  fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
