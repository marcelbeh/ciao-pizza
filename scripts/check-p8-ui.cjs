// Uses external Playwright; isolated example IndexedDB, never a user profile.
const { chromium, webkit } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.FORNO_PREVIEW_URL || "http://127.0.0.1:4175/ciao-pizza/",
  out = path.join(__dirname, "../docs/p8"),
  now = Date.parse("2026-11-29T23:08:00Z");
fs.mkdirSync(out, { recursive: true });
async function fixtures() {
  const { rolldown } = await import("rolldown");
  const b = await rolldown({ input: path.join(__dirname, "../src/test/fermentationFixtures.ts"), platform: "node" });
  await b.write({ file: "/tmp/forno-p8-fixtures.cjs", format: "cjs" });
  await b.close();
  return require("/tmp/forno-p8-fixtures.cjs");
}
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
(async () => {
  const { fermentationFixture, fermentationCases } = await fixtures(),
    browser = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    }),
    report = {
      source: base,
      browser: browser.version(),
      physicalIphone: false,
      webkit: fs.existsSync(webkit.executablePath()) ? "available" : "Nicht installiert; kein Installationsversuch",
      layouts: [],
      states: [],
      errors: [],
    };
  const values = (kind) => ({
    "personal:unknown": { keep: ["unaltered"] },
    "forno:schedule:v1": { unknownLegacy: true },
    "forno:sessions:v1": {
      version: 1,
      defaultDevice: "tm7",
      activeId: kind === "empty" ? null : "p8-example",
      sessions: kind === "empty" ? [] : [fermentationFixture(kind, now)],
      legacyAdopted: false,
    },
  });
  async function open(width, theme, kind, url = base) {
    const c = await browser.newContext({
        viewport: { width, height: 852 },
        colorScheme: theme,
        locale: "de-DE",
        timezoneId: "Europe/Berlin",
        isMobile: width < 800,
        hasTouch: width < 800,
      }),
      p = await c.newPage();
    p.setDefaultTimeout(10000);
    p.on("pageerror", (e) => report.errors.push(e.message));
    await p.clock.install({ time: new Date(now) });
    await p.addInitScript((t) => {
      if (!localStorage.getItem("forno:theme:v1")) localStorage.setItem("forno:theme:v1", t);
    }, theme);
    await p.goto(url, { waitUntil: "networkidle" });
    await store(p, values(kind));
    await p.goto(url + "#/reife-monitor", { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    return { c, p };
  }
  async function capture(p, name, full = false) {
    await p.evaluate(() => scrollTo(0, 0));
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " horizontal overflow");
    await p.screenshot({ path: path.join(out, name + ".png"), fullPage: full, animations: "disabled" });
  }
  if (process.env.FORNO_CAPTURE_BEFORE === "1") {
    for (const theme of ["light", "dark"]) {
      const { c, p } = await open(393, theme, "cold", "https://marcelbeh.github.io/ciao-pizza/");
      await capture(p, "before-" + theme);
      await c.close();
    }
    await browser.close();
    return;
  }
  if (process.env.FORNO_PHASE_REFRESH) {
    const kind = process.env.FORNO_PHASE_REFRESH;
    assert(fermentationCases.includes(kind));
    for (const theme of ["light", "dark"]) {
      const { c, p } = await open(393, theme, kind);
      await p.locator(".fermentation-card").waitFor();
      await capture(p, `state-${kind}-${theme}`);
      if (kind === "baking") {
        assert.equal(await p.locator(".fermentation-hand a").getAttribute("href"), "#/session");
        assert(!(await p.locator(".fermentation-hand").innerText()).includes("vorheizen"));
      }
      await c.close();
    }
    await browser.close();
    return;
  }
  if (process.env.FORNO_HERO_REFRESH === "1") {
    for (const width of [393, 1280])
      for (const theme of ["light", "dark"]) {
        const { c, p } = await open(width, theme, "cold");
        await p.locator(".fermentation-card").waitFor();
        await capture(p, `monitor-cold-${theme}-${width}`);
        if (width === 393) {
          const hand = await p.locator(".fermentation-hand").boundingBox(),
            dock = await p.locator(".floating-dock").boundingBox();
          assert(hand.y + hand.height <= dock.y, "Main action must fit above dock");
        }
        await c.close();
      }
    await browser.close();
    return;
  }
  for (const width of [320, 375, 393, 430, 1280])
    for (const theme of ["light", "dark"]) {
      const { c, p } = await open(width, theme, "cold");
      await p.locator(".cinematic-monitor").waitFor();
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 393 || width === 1280) await capture(p, `monitor-cold-${theme}-${width}`);
      const before = await store(p);
      await p.getByRole("button", { name: /Stockgare.*aktuell bestätigt/ }).click();
      await p.getByRole("dialog").waitFor();
      if (width === 393) await capture(p, `phase-${theme}`);
      await p.getByRole("button", { name: "Detailansicht schließen", exact: true }).click();
      assert.deepEqual(await store(p), before);
      report.layouts.push(`${width}×852 ${theme}: no overflow, phase sheet, no writes`);
      await c.close();
      console.log("PASS layout", width, theme);
    }
  for (const kind of ["empty", ...fermentationCases])
    for (const theme of ["light", "dark"]) {
      const { c, p } = await open(393, theme, kind);
      await p.locator(".cinematic-monitor").waitFor();
      await capture(p, `state-${kind}-${theme}`, kind === "deviation");
      const before = await store(p);
      await p.reload({ waitUntil: "networkidle" });
      assert.deepEqual(await store(p), before, "reload writes " + kind);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await c.setOffline(true);
      await p.reload({ waitUntil: "networkidle" });
      await p.locator(".cinematic-monitor").waitFor();
      assert.deepEqual(await store(p), before, "offline writes " + kind);
      const images = await p
        .locator(".fermentation-scene img")
        .evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
      assert(images, "offline photo " + kind);
      report.states.push(`${kind} ${theme}: reload/offline preserved all records, local photo`);
      await c.close();
      console.log("PASS state", kind, theme);
    }
  const { c, p } = await open(393, "dark", "checks");
  let baseline = await store(p);
  await p.getByRole("button", { name: "Messungen", exact: true }).click();
  await p.getByRole("dialog").waitFor();
  await capture(p, "measurements-dark");
  assert.equal(await p.locator(".chart-point").count(), 3);
  await p.getByRole("button", { name: "Neue Temperaturmessung", exact: true }).click();
  await capture(p, "measurement-editor-dark");
  await p.getByLabel("Neue Temperatur (°C)", { exact: true }).fill("11.2");
  await p.evaluate(() => window.fornoTheme.setChoice("system"));
  await p.emulateMedia({ colorScheme: "light" });
  await p.waitForFunction(() => document.documentElement.dataset.theme === "light");
  assert.equal(await p.getByLabel("Neue Temperatur (°C)", { exact: true }).inputValue(), "11.2");
  assert.deepEqual(await store(p), baseline, "System theme change must not change records or draft");
  await p.getByRole("button", { name: "Änderung speichern", exact: true }).click();
  await p.getByRole("button", { name: "Neue Temperaturmessung", exact: true }).waitFor();
  let changed = await store(p);
  assert.equal(changed["forno:sessions:v1"].sessions[0].monitor.temperatures.at(-1).celsius, 11.2);
  for (const k of ["personal:unknown", "forno:schedule:v1"]) assert.deepEqual(changed[k], baseline[k]);
  assert.deepEqual(
    changed["forno:sessions:v1"].sessions[0].monitor.formula,
    baseline["forno:sessions:v1"].sessions[0].monitor.formula,
  );
  assert.deepEqual(changed["forno:sessions:v1"].sessions[0].actual, baseline["forno:sessions:v1"].sessions[0].actual);
  await p.getByRole("button", { name: "Detailansicht schließen", exact: true }).click();
  await p.getByRole("button", { name: /Reifeeinschätzung erklären/ }).click();
  await capture(p, "forecast-light");
  await p.getByRole("button", { name: "Detailansicht schließen", exact: true }).click();
  await p.goto(base + "#/einstellungen", { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Hell", exact: true }).click();
  await p.reload({ waitUntil: "networkidle" });
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
  assert.equal(await p.evaluate(() => localStorage.getItem("forno:theme:v1")), "light");
  assert.deepEqual(await store(p), changed, "Theme selection and reload must preserve records");
  await c.close();
  report.interactions = [
    "Actual temperature saved; formula, plan, actual phases and unknown keys unchanged",
    "System theme change preserves open measurement draft",
    "Manual theme persists across reload without IndexedDB writes",
    "Native phase and forecast sheets; stored chart points only",
  ];
  assert.deepEqual(report.errors, []);
  fs.writeFileSync(path.join(out, "browser-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
