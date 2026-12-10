// Genuine service-worker upgrade from the saved previous build to the new build on one isolated local origin.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const oldRoot = "/tmp/forno-p8-before-dist",
  newRoot = path.resolve(__dirname, "../dist");
let active = oldRoot;
async function data(p, seed) {
  return p.evaluate(
    (seed) =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("ciao-pizza", 1);
        r.onsuccess = () => {
          const d = r.result,
            t = d.transaction("key-value", seed ? "readwrite" : "readonly"),
            s = t.objectStore("key-value"),
            all = {};
          if (seed) for (const [k, v] of Object.entries(seed)) s.put(v, k);
          const q = s.openCursor();
          q.onsuccess = () => {
            const c = q.result;
            if (c) {
              all[c.key] = c.value;
              c.continue();
            }
          };
          t.oncomplete = () => {
            d.close();
            resolve(all);
          };
          t.onerror = () => reject(t.error);
        };
      }),
    seed,
  );
}
(async () => {
  assert(fs.existsSync(path.join(oldRoot, "sw.js")), "Previous build fixture required");
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname).replace(/^\/ciao-pizza\//, "");
    const f = path.resolve(active, pathname || "index.html");
    if (!f.startsWith(active + "/") || !fs.existsSync(f)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const type =
      {
        ".js": "text/javascript",
        ".html": "text/html",
        ".css": "text/css",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".webp": "image/webp",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".ttf": "font/ttf",
      }[path.extname(f)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(4181, "127.0.0.1", r));
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, timezoneId: "Europe/Berlin" }),
    p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.on("dialog", (d) => d.accept());
  p.on("console", (m) => console.log("BROWSER", m.type(), m.text()));
  p.on("requestfailed", (r) => console.log("REQUEST FAILED", r.url(), r.failure()));
  const base = "http://127.0.0.1:4181/ciao-pizza/";
  await p.goto(base, { waitUntil: "networkidle" });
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
      bakeAt: "2026-12-04T18:00:00.000Z",
      coldBulkHours: 24,
      coldBallHours: 20,
      acclimationHours: 4,
      mixMinutes: 20,
      preheatMinutes: 30,
      roomC: 22,
      fridgeC: 4,
    },
    stamp = new Date().toISOString();
  const session = {
    version: 1,
    id: "upgrade-session",
    revision: 2,
    name: "Erhaltener Pizzaabend",
    createdAt: stamp,
    updatedAt: stamp,
    recipe: { id: "forno-autolyse", version: 1 },
    device: "tm7",
    timeZone: "Europe/Berlin",
    bakeUntil: null,
    monitor: {
      id: "upgrade-session",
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
    locked: true,
    completed: false,
    scheduleRemoved: false,
    actual: { preparation: stamp },
    cooking: {
      step: "autolyse",
      batch: 2,
      timer: { endAt: Date.now() + 600000, remainingMs: 600000 },
      done: [
        { key: "0:water", at: stamp },
        { key: "1:water", at: stamp },
      ],
    },
    origin: "new",
  };
  await data(p, {
    "forno:sessions:v1": {
      version: 1,
      defaultDevice: "tm7",
      activeId: session.id,
      sessions: [session],
      legacyAdopted: false,
    },
    "personal:preserved": { opaque: true },
  });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload({ waitUntil: "networkidle" });
  await p.goto(base + "#/session/planen", { waitUntil: "networkidle" });
  const date = p.getByLabel("Backbeginn", { exact: true });
  await date.waitFor().catch(async (e) => {
    fs.writeFileSync("/tmp/experience-upgrade-dom.txt", await p.locator("body").innerText());
    throw e;
  });
  await date.fill("2026-12-05T20:00");
  const before = await data(p);
  active = newRoot;
  await p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    await r.update();
  });
  const update = p.getByRole("button", { name: "Jetzt aktualisieren", exact: true });
  await p.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  assert.equal(await date.inputValue(), "2026-12-05T20:00");
  const oldClientHint = await update.count();
  if (oldClientHint) assert(await update.isDisabled());
  await p.getByRole("button", { name: "Abbrechen", exact: true }).click();
  if (!oldClientHint) await p.reload({ waitUntil: "networkidle" });
  await update.waitFor();
  assert(await update.isEnabled());
  await update.click();
  await p.waitForLoadState("networkidle");
  await p.locator(".experience-wordmark").waitFor();
  await p.goto(base + "#/kochen", { waitUntil: "networkidle" });
  await p.getByRole("heading", { name: "Autolyse · Teig ruhen lassen", exact: true }).waitFor();
  assert(await p.getByText("3 Chargen · Mengen je Charge", { exact: true }).isVisible());
  await p.getByRole("button", { name: "Timer pausieren", exact: true }).waitFor();
  assert.deepEqual(
    await data(p),
    before,
    "SW upgrade must preserve every IndexedDB record and old cooking history/timer",
  );
  await p.goto(base + "#/reife-monitor", { waitUntil: "networkidle" });
  await p.locator(".cinematic-monitor").waitFor();
  assert.deepEqual(await data(p), before, "P8 monitor must preserve all old cooking and session records");
  await c.setOffline(true);
  await p.reload({ waitUntil: "networkidle" });
  await p.locator(".cinematic-monitor").waitFor();
  assert(await p.locator(".fermentation-scene img").evaluate((i) => i.complete && i.naturalWidth > 0));
  assert.deepEqual(await data(p), before, "Offline resume after upgrade must not write");
  const report = {
    result: "PASS",
    previous: "P7 Experience main 3db634cc (public precache mirror)",
    checks: [
      "Real service-worker upgrade from previous build",
      "Waiting worker does not activate during dirty draft; old release needs reload after explicit cancellation to surface prompt",
      "Draft retained until explicit cancellation",
      "Cinematic monitor active after update; local photo works offline",
      "Old batch=2, step, confirmed history, absolute timer, legacy budget and all records unchanged",
      "Offline restart after update",
    ],
    physicalIphone: false,
  };
  fs.writeFileSync(path.resolve(__dirname, "../docs/p8/update-report.json"), JSON.stringify(report, null, 2) + "\n");
  await b.close();
  await new Promise((r) => server.close(r));
  console.log(JSON.stringify(report));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
