import { describe, it, expect, vi, afterEach } from "vitest";
import { defaults, calculateFormula } from "../dough/forno";
import { createTeichnerSchedule, createSchedule, calculateSchedule, fermentationHours } from "../schedule/plan";
import {
  assertSession,
  assertSessionState,
  createSession,
  sessionBatches,
  sessionIngredients,
  updateSessionPlan,
  activeSession,
} from "./model";
import {
  advanceCooking,
  guidedSteps,
  recordActual,
  remainingTimer,
  sessionForecast,
  sessionTimeline,
  sessionWarning,
  startCooking,
  nextSessionAction,
} from "./workflow";
import { legacySession } from "./migration";
import { createIndexedDbStore } from "../../infrastructure/storage/indexedDbStore";
import { createFornoRepository, FORNO_KEY } from "../../infrastructure/storage/fornoRepository";
import { SESSION_KEY } from "../../infrastructure/storage/sessionRepository";
import { newMonitor, emptyMaturity } from "../maturity/model";
import { createCookSession } from "../dough/cookSession";
const make = (device: "tm7" | "tm6" | "tm5" | "manual" = "tm7") =>
  createSession(
    defaults,
    createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    device,
  );
const setup = () => {
  const db = createIndexedDbStore(`p7-${crypto.randomUUID()}`);
  return { db, repo: createFornoRepository(db) };
};
afterEach(() => vi.useRealTimers());
describe("P7 canonical recipe, devices and backwards planning", () => {
  it.each(["tm7", "tm6", "tm5", "manual"] as const)(
    "derives every ingredient with existing calculations for %s",
    (device) => {
      const s = make(device),
        i = sessionIngredients(s);
      expect(i).toEqual(calculateFormula(defaults).ingredients);
      expect(i.flour + i.water + i.salt + i.yeast).toBeCloseTo(defaults.count * defaults.ballGrams, 8);
      const batches = sessionBatches(s);
      if (device !== "manual") expect(batches.flour).toBeLessThanOrEqual(400);
      else expect(batches.count).toBe(1);
    },
  );
  it("keeps fresh yeast in grams, without silently converting the user’s percentage", () => {
    const s = make();
    s.monitor.yeastKind = "fresh";
    s.monitor.formula.yeastPercent = 0.3;
    updateSessionPlan(s, s.monitor.formula, s.monitor.schedule, s.device);
    assertSession(s);
    expect(sessionIngredients(s).yeast).toBeCloseTo(sessionIngredients(s).flour * 0.003, 8);
    expect(s.monitor.yeastGrams).toBe(sessionIngredients(s).yeast);
  });
  it("applies both the personal flour limit and the verified TM6 total-dough limit", () => {
    const s = make("tm6");
    s.monitor.formula = { ...defaults, count: 20, hydration: 100, salt: 5, yeastPercent: 5 };
    updateSessionPlan(s, s.monitor.formula, s.monitor.schedule, s.device);
    const b = sessionBatches(s);
    expect(b.flour).toBeLessThanOrEqual(400);
    expect(b.flour + b.water + b.salt + b.yeast).toBeLessThanOrEqual(1000);
  });
  it("adds sequential autolyse/batch budgets before exactly 48h fermentation, with parallel preheat", () => {
    const s = make(),
      events = sessionTimeline(s),
      bulk = events.find((e) => e.id === "cold-bulk")!,
      bake = Date.parse(s.monitor.schedule.bakeAt);
    expect(bake - Date.parse(bulk.at)).toBe(48 * 3600000);
    expect(Date.parse(bulk.at) - Date.parse(events[0].at)).toBe((20 + 30) * sessionBatches(s).count * 60000);
    expect(events.find((e) => e.id === "preheat")?.at).toBe(new Date(bake - 30 * 60000).toISOString());
    expect(fermentationHours(s.monitor.schedule)).toBe(48);
  });
  it("recomputes quantities, batch count and prep start together before starting", () => {
    const s = make(),
      before = sessionTimeline(s)[0].at;
    updateSessionPlan(s, { ...defaults, count: 20 }, s.monitor.schedule, "tm7");
    expect(sessionIngredients(s).flour).toBeCloseTo(calculateFormula({ ...defaults, count: 20 }).ingredients.flour);
    expect(sessionBatches(s).count).toBeGreaterThan(4);
    expect(Date.parse(sessionTimeline(s)[0].at)).toBeLessThan(Date.parse(before));
    expect(s.monitor.schedule.bakeAt).toBe("2027-04-04T16:00:00.000Z");
  });
  it.each([createSchedule(), { ...createSchedule(), method: "direct" as const }])(
    "preserves legacy phase meaning when deriving a session",
    (schedule) => {
      const s = createSession(defaults, schedule, "tm5");
      const original = calculateSchedule(schedule).filter((p) => p.id !== "mix");
      const phases = sessionTimeline(s).filter(
        (p) => !p.id.includes("prepare") && !p.id.includes("autolyse") && !p.id.includes("knead"),
      );
      expect(phases.map((p) => [p.id, p.at, p.endsAt])).toEqual(original.map((p) => [p.id, p.at, p.endsAt]));
    },
  );
  it("uses elapsed hours correctly across the Europe/Berlin spring clock change", () => {
    const s = make();
    s.monitor.schedule.bakeAt = "2027-03-28T16:00:00.000Z";
    expect(
      Date.parse(s.monitor.schedule.bakeAt) - Date.parse(sessionTimeline(s).find((e) => e.id === "cold-bulk")!.at),
    ).toBe(48 * 3600000);
  });
  it("warns about impossible lead time without mutating a recipe or schedule", () => {
    const s = make(),
      copy = structuredClone(s);
    expect(sessionWarning(s, Date.parse("2027-04-04T12:00:00.000Z"))).toContain("Vergangenheit");
    expect(s).toEqual(copy);
  });
});
describe("P7 cooking, actual times and qualitative monitor", () => {
  it("offers distinct water/flour steps, one shared final temperature and the supported phases", () => {
    const s = make();
    expect(guidedSteps(s)).toEqual([
      "prepare",
      "water",
      "flour",
      "mix",
      "autolyse",
      "yeast",
      "salt",
      "knead",
      "unload",
      "temperature",
      "bulk",
    ]);
    s.cooking.batch = sessionBatches(s).count - 1;
    expect(guidedSteps(s).slice(-2)).toEqual(["temperature", "bulk"]);
  });
  it("skips absent ingredients and zero autolyse without invalid settings", () => {
    const s = make();
    s.preparation.autolyseMinutes = 0;
    s.monitor.formula.yeastPercent = 0;
    s.monitor.formula.salt = 0;
    updateSessionPlan(s, s.monitor.formula, s.monitor.schedule, s.device);
    expect(guidedSteps(s)).not.toContain("autolyse");
    expect(guidedSteps(s)).not.toContain("yeast");
    expect(guidedSteps(s)).not.toContain("salt");
  });
  it("records execution only on explicit advancement and locks recipe amounts", () => {
    const s = make();
    expect(s.actual).toEqual({});
    advanceCooking(s);
    expect(s.cooking.step).toBe("water");
    expect(s.cooking.done[0].key).toBe("0:prepare");
    expect(s.actual.preparation).toBeDefined();
    expect(s.locked).toBe(true);
    expect(() => updateSessionPlan(s, { ...defaults, count: 9 }, s.monitor.schedule, s.device)).toThrow("eingefroren");
  });
  it("completes one guide regardless of batch count and starts bulk only on the shared final confirmation", () => {
    const s = make();
    let safety = 0;
    while (!s.actual.bulk && safety++ < 100) advanceCooking(s);
    expect(safety).toBeLessThan(100);
    expect(s.cooking.batch).toBe(0);
    expect(safety).toBe(guidedSteps(s).length);
    expect(s.actual.bulk).toBeDefined();
    assertSession(s);
  });
  it("keeps a single temperature shared with the monitor", () => {
    const s = make();
    s.monitor.conditions = { doughC: 23, doughAt: new Date().toISOString(), roomC: 22, fridgeC: 4 };
    expect(sessionForecast(s, Date.now()).reasons.join(" ")).toBeTruthy();
    assertSession(s);
    expect(s.monitor.conditions.doughC).toBe(23);
  });
  it("resumes absolute timers without background interval accuracy assumptions", () => {
    const s = make(),
      now = Date.now();
    s.cooking.step = "autolyse";
    s.cooking.timer = { endAt: now + 30 * 60000, remainingMs: 30 * 60000 };
    expect(remainingTimer(s, now + 10 * 60000)).toBe(20 * 60000);
    expect(remainingTimer(s, now + 40 * 60000)).toBe(0);
    expect(remainingTimer(s, now - 60000)).toBe(30 * 60000);
  });
  it("does not claim biological readiness based only on an unstarted schedule", () => {
    const s = make();
    const f = sessionForecast(s, Date.parse(s.monitor.schedule.bakeAt));
    expect(f.status).toBe("Reife entwickelt sich");
    expect(f.certainty).toBe("Gering");
    expect(f.reasons[0]).toContain("nicht bestätigt");
  });
  it("reduces confidence on actual/plan deviation and never adjusts scheduled times", () => {
    const s = make();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(s.monitor.schedule.bakeAt));
    const before = structuredClone(s.monitor.schedule);
    recordActual(s, "bulk", new Date(Date.parse(s.monitor.schedule.bakeAt) - 47 * 3600000).toISOString());
    const f = sessionForecast(s, Date.now());
    expect(f.certainty).toBe("Gering");
    expect(f.reasons[0]).toContain("Ist-Zeiten");
    expect(s.monitor.schedule).toEqual(before);
  });
  it("validates order, future times, completion and preserves original snapshots on date deletion", () => {
    const s = make();
    expect(() => recordActual(s, "complete")).toThrow("Backbeginn");
    const clean = make();
    expect(() => recordActual(clean, "bulk", new Date(Date.now() + 60000).toISOString())).toThrow();
    recordActual(clean, "bake");
    recordActual(clean, "complete");
    expect(clean.completed).toBe(true);
    expect(nextSessionAction(clean, Date.now()).label).toBe("Session abgeschlossen");
    const another = make(),
      before = structuredClone(another.monitor);
    another.scheduleRemoved = true;
    expect(sessionTimeline(another)).toEqual([]);
    expect(another.monitor).toEqual(before);
    expect(nextSessionAction(another, Date.now()).label).toBe("Backtermin planen");
  });
  it("rejects unsupported versions, contradictory recipe quantities and invalid actual order", () => {
    for (const change of [
      (s: ReturnType<typeof make>) => {
        s.version = 99 as 1;
      },
      (s: ReturnType<typeof make>) => {
        s.monitor.yeastGrams = 99;
      },
      (s: ReturnType<typeof make>) => {
        s.locked = true;
        s.actual = { bulk: "2026-01-02T12:00:00.000Z", balls: "2026-01-01T12:00:00.000Z" };
      },
    ]) {
      const s = make();
      change(s);
      expect(() => assertSession(s)).toThrow();
    }
  });
});
describe("P7 atomic persistence and lossless legacy adoption", () => {
  it("defaults to TM7 without writing on load, then saves a device setting locally", async () => {
    const { db, repo } = setup();
    expect((await repo.sessions.load()).sessions?.defaultDevice).toBe("tm7");
    expect(await db.entries!()).toEqual({});
    await repo.sessions.device("manual");
    expect((await createFornoRepository(db).load()).sessions?.defaultDevice).toBe("manual");
  });
  it("persists a complete session and modifies only the new key", async () => {
    const { db, repo } = setup();
    await repo.load();
    await repo.save(defaults);
    await repo.saveSchedule(make().monitor.schedule);
    await db.set("personal:unknown", { original: true });
    await db.set("ciao-workspace:v2", { opaque: true });
    const before = await db.entries!(),
      s = make();
    await repo.sessions.create(s, null);
    await repo.sessions.mutate(s.id, 0, advanceCooking);
    const restored = activeSession((await repo.load()).sessions)!;
    expect(restored.cooking.step).toBe("water");
    expect(restored.locked).toBe(true);
    const after = await db.entries!();
    delete after[SESSION_KEY];
    expect(after).toEqual(before);
    expect((await repo.backup()).entries[SESSION_KEY]).toBeDefined();
    expect(await db.get(FORNO_KEY)).toEqual(before[FORNO_KEY]);
  });
  it("exports P7 through the known-key fallback as well", async () => {
    const { db, repo } = setup();
    await repo.sessions.create(make(), null);
    const fallback = createFornoRepository({ get: db.get, set: db.set, remove: db.remove });
    expect((await fallback.backup()).entries[SESSION_KEY]).toBeDefined();
  });
  it("blocks stale writes, storage failures and edits to begun recipes atomically", async () => {
    const { db, repo } = setup(),
      s = make();
    await repo.sessions.create(s, null);
    await repo.sessions.mutate(s.id, 0, startCooking);
    const before = await db.get(SESSION_KEY);
    await expect(repo.sessions.mutate(s.id, 0, () => {})).rejects.toThrow("inzwischen");
    await expect(
      repo.sessions.mutate(s.id, 1, (x) => {
        x.monitor.formula.count++;
      }),
    ).rejects.toThrow("eingefroren");
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    await expect(repo.sessions.mutate(s.id, 1, advanceCooking)).rejects.toThrow("Quota");
    expect(await db.get(SESSION_KEY)).toEqual(before);
  });
  it("changes defaults without changing the device of an active started session", async () => {
    const { repo } = setup(),
      s = make("tm5");
    await repo.sessions.create(s, null);
    await repo.sessions.mutate(s.id, 0, startCooking);
    await repo.sessions.device("tm7");
    const state = (await repo.sessions.load()).sessions!;
    expect(state.defaultDevice).toBe("tm7");
    expect(activeSession(state)?.device).toBe("tm5");
  });
  it.each([{ version: 99 }, { version: 1, sessions: "broken" }])(
    "preserves unknown or corrupt data and blocks every write",
    async (raw) => {
      const { db, repo } = setup();
      await db.set(SESSION_KEY, raw);
      expect((await repo.sessions.load()).sessionError).toContain("nicht lesbar");
      await expect(repo.sessions.device("tm5")).rejects.toThrow();
      await expect(repo.sessions.create(make(), null)).rejects.toThrow();
      expect(await db.get(SESSION_KEY)).toEqual(raw);
      expect((await repo.backup()).entries[SESSION_KEY]).toEqual(raw);
    },
  );
  it("deletes only the selected session, preserving recipes, legacy plans and other sessions", async () => {
    const { db, repo } = setup();
    const one = make(),
      two = make();
    await repo.sessions.create(one, null);
    await repo.sessions.create(two, one.id);
    await repo.save(defaults);
    const before = await db.entries!();
    await repo.sessions.remove(two.id, 0);
    const state = (await repo.sessions.load()).sessions!;
    expect(state.sessions.map((s) => s.id)).toEqual([one.id]);
    expect(state.activeId).toBeNull();
    expect(await db.get(FORNO_KEY)).toEqual(before[FORNO_KEY]);
    assertSessionState(state);
  });
  it("adopts only after explicit commit, preserving all original keys and legacy phases", async () => {
    const { db, repo } = setup(),
      schedule = createSchedule();
    await repo.load();
    await repo.save(defaults);
    await repo.saveSchedule(schedule);
    const before = await db.entries!();
    const migrated = legacySession(await repo.load(), "tm7");
    expect(await db.entries!()).toEqual(before);
    expect(migrated.session.origin).toBe("legacy");
    expect(migrated.session.monitor.schedule).toEqual(schedule);
    await repo.sessions.create(migrated.session, null, true);
    const after = await db.entries!();
    delete after[SESSION_KEY];
    expect(after).toEqual(before);
    expect((await repo.load()).sessions?.legacyAdopted).toBe(true);
  });
  it("uses compatible monitor snapshots and retains old TM5 progress without inventing actual times", () => {
    const s = make(),
      monitor = newMonitor(defaults, s.monitor.schedule),
      maturity = { ...emptyMaturity(), activeId: monitor.id, plans: [monitor] };
    const cook = createCookSession(defaults, 30);
    const migrated = legacySession(
      { formula: { ...defaults, count: 12 }, schedule: s.monitor.schedule, maturity, cookSession: cook },
      "tm7",
    );
    expect(migrated.session.monitor.formula).toEqual(defaults);
    expect(migrated.session.device).toBe("tm5");
    expect(migrated.session.locked).toBe(true);
    expect(migrated.session.actual).toEqual({});
    expect(migrated.warnings.join(" ")).toContain("Vorrang");
    assertSession(migrated.session);
  });
});
it("resets an unstarted viewed batch safely when changing to hand preparation", async () => {
  const { repo } = setup(),
    s = make();
  await repo.sessions.create(s, null);
  await repo.sessions.mutate(s.id, 0, (current) => {
    current.cooking.batch = 3;
    current.cooking.step = "knead";
  });
  await repo.sessions.device("manual");
  const restored = activeSession((await repo.sessions.load()).sessions)!;
  expect(restored.device).toBe("manual");
  expect(restored.cooking.batch).toBe(0);
  expect(restored.cooking.step).toBe("prepare");
  expect(restored.locked).toBe(false);
});
it("keeps completed sessions immutable and permits a separate next session without erasing history", async () => {
  const { repo } = setup(),
    s = make();
  recordActual(s, "bake");
  recordActual(s, "complete");
  await repo.sessions.create(s, null);
  await expect(
    repo.sessions.mutate(s.id, 0, (x) => {
      x.name = "Changed";
    }),
  ).rejects.toThrow("abgeschlossen");
  const next = make();
  await repo.sessions.create(next, s.id);
  expect((await repo.sessions.load()).sessions?.sessions).toHaveLength(2);
});

it("retains observation-based overmaturity warnings when a legacy plan has no confirmed actual start", () => {
  const s = make(),
    now = Date.parse(s.monitor.schedule.bakeAt) - 60000;
  s.monitor.checks.push({
    id: "observed-warning",
    slot: "bake",
    at: new Date(now).toISOString(),
    skipped: false,
    volume: null,
    surface: "collapsed",
    elasticity: "soft",
  });
  const before = structuredClone(s);
  const forecast = sessionForecast(s, now);
  expect(forecast.status).toBe("Möglicherweise überreif");
  expect(forecast.certainty).toBe("Gering");
  expect(forecast.reasons.join(" ")).toContain("Beobachtungen");
  expect(s).toEqual(before);
});
