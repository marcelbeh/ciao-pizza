import { describe, it, expect } from "vitest";
import {
  assertQualityRecord,
  assertQualityState,
  emptyQuality,
  newQuality,
  temperatureAssessment,
  waterEstimate,
  frictionFactor,
  glutenAdvice,
  qualityAssessment,
  diagnose,
  calibrationSamples,
  type QualityCheck,
} from "./model";
import { createSession, assertSession, sessionBatches } from "../session/model";
import { sessionTimeline, guidedSteps } from "../session/workflow";
import { createTeichnerSchedule, fermentationHours } from "../schedule/plan";
import { defaults } from "../dough/forno";
const s = () =>
  createSession(
    defaults,
    createTeichnerSchedule("2027-01-05T18:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    "tm7",
  );
const check = (stage: "bulk" | "piece" | "bake", at: string): QualityCheck => ({
  id: crypto.randomUUID(),
  stage,
  at,
  skipped: false,
  feel: "smooth",
  volume: "clear",
  surface: "bubbles",
  elasticity: "slow",
  stable: true,
  bubbles: true,
  notes: "",
});
describe("Dough Control · deterministic qualitative rules", () => {
  it("loads a fully optional empty record without invented measurements", () => {
    const q = newQuality("s");
    assertQualityRecord(q);
    assertQualityState(emptyQuality());
    expect(q.inputs.friction).toBeNull();
    expect(q.window).toBeNull();
    expect(q.stones).toEqual([]);
    expect(waterEstimate(q)).toBeNull();
  });
  it.each([
    [19, "Deutlich unter Zieltemperatur"],
    [20, "Unter Zieltemperatur"],
    [22.5, "Unter Zieltemperatur"],
    [23, "Zielbereich"],
    [24, "Zielbereich"],
    [24.5, "Über Zieltemperatur"],
    [26, "Über Zieltemperatur"],
    [27, "Deutlich über Zieltemperatur"],
  ])("evaluates %s °C against the recipe target", (c, label) =>
    expect(temperatureAssessment(c as number, newQuality("s").target).label).toBe(label),
  );
  it("allows recipe-specific temperature targets", () => {
    const q = newQuality("s");
    q.target.min = 20;
    q.target.max = 22;
    expect(temperatureAssessment(21, q.target).label).toBe("Zielbereich");
    expect(temperatureAssessment(null, q.target).label).toBe("Noch nicht gemessen");
  });
  it("uses the documented three-factor estimate only with explicit friction and does not clamp impossible water", () => {
    const q = newQuality("s");
    q.inputs = { room: 22, flour: 22, water: 5, friction: 15 };
    expect(waterEstimate(q)?.celsius).toBe(11.5);
    expect(frictionFactor(22, 22, 5, 23.5)).toBe(21.5);
    q.inputs.friction = 60;
    expect(waterEstimate(q)?.practical).toBe(false);
    expect(waterEstimate(q)?.celsius).toBeLessThan(0);
    q.target.min = NaN;
    expect(waterEstimate(q)).toBeNull();
    expect(temperatureAssessment(23, q.target).label).toBe("Zielbereich prüfen");
  });
  it("calibrates only compatible device, flour, hydration, batch mass, kneading and autolyse", () => {
    const session = s(),
      q = newQuality(session.id);
    q.flourId = "pizzeria";
    q.kneadMinutes = 2;
    q.calibration = {
      flourName: "Caputo Pizzeria",
      room: 22,
      flour: 22,
      water: 5,
      final: 23.5,
      device: "tm7",
      hydration: session.monitor.formula.hydration,
      batchFlour: sessionBatches(session).flour,
      autolyse: 30,
      kneadMinutes: 2,
    };
    const root = emptyQuality();
    root.records.push(q);
    expect(calibrationSamples(root, session, q)[0].factor).toBe(21.5);
    q.calibration.device = "tm5";
    expect(calibrationSamples(root, session, q)).toEqual([]);
    q.calibration.device = "tm7";
    q.calibration.flourName = "Other";
    expect(calibrationSamples(root, session, q)).toEqual([]);
  });
  it("never recommends more kneading when the measured dough is too warm", () => {
    const q = newQuality("s");
    for (const result of ["membrane", "tears", "immediate", "sticky"] as const)
      expect(glutenAdvice(result, 27, q)).toContain("Nicht unnötig weiterkneten");
    expect(glutenAdvice("membrane", 23, q)).toContain("keine Erfolgsgarantie");
  });
  it("does not infer readiness, underproofing or overproofing from temperature or a past countdown alone", () => {
    const session = s(),
      now = Date.parse(session.monitor.schedule.bakeAt) + 3600000;
    session.locked = true;
    session.actual.bulk = "2027-01-03T18:00:00.000Z";
    session.monitor.conditions = { doughC: 18, doughAt: "2027-01-05T17:00:00.000Z", roomC: null, fridgeC: null };
    expect(qualityAssessment(session, newQuality(session.id), now).status).toBe(
      "Nicht ausreichend Daten für eine Bewertung",
    );
  });
  it("combines several piece observations with confirmed actual phases, without changing the plan", () => {
    const session = s(),
      q = newQuality(session.id),
      at = "2027-01-05T17:50:00.000Z";
    session.locked = true;
    session.actual = {
      bulk: "2027-01-03T18:00:00.000Z",
      balls: "2027-01-04T18:00:00.000Z",
      acclimate: "2027-01-05T14:00:00.000Z",
    };
    q.checks = [check("piece", at)];
    const before = structuredClone(session);
    expect(qualityAssessment(session, q, Date.parse(at)).status).toBe("Wahrscheinlich backbereit");
    expect(session).toEqual(before);
    q.checks[0].surface = "collapsed";
    q.checks[0].elasticity = "soft";
    expect(qualityAssessment(session, q, Date.parse(at)).status).toBe("Auffällige Teiginstabilität");
    q.checks[0].volume = "double";
    expect(qualityAssessment(session, q, Date.parse(at)).status).toBe("Möglicherweise zu weit gereift");
  });
  it("distinguishes underdevelopment from a cold dough and ignores skipped, future and old-phase checks", () => {
    const session = s(),
      q = newQuality(session.id),
      at = "2027-01-05T17:00:00.000Z";
    session.locked = true;
    session.actual.bulk = "2027-01-03T18:00:00.000Z";
    q.checks = [check("bulk", at)];
    q.checks[0].volume = "little";
    q.checks[0].elasticity = "fast";
    expect(qualityAssessment(session, q, Date.parse(at)).status).toBe("Noch nicht ausreichend gereift");
    q.checks[0].skipped = true;
    expect(qualityAssessment(session, q, Date.parse(at)).status).toContain("Nicht ausreichend");
    q.checks[0].skipped = false;
    session.actual.balls = "2027-01-05T16:00:00.000Z";
    expect(qualityAssessment(session, q, Date.parse(at)).status).toContain("Nicht ausreichend");
  });
  it("keeps existing monitor observations usable and pauses when the bake date was removed", () => {
    const session = s(),
      at = "2027-01-05T17:00:00.000Z";
    session.locked = true;
    session.actual.bulk = "2027-01-03T18:00:00.000Z";
    session.monitor.checks = [
      { id: "old", slot: "bulk", at, skipped: false, volume: "clear", surface: "bubbles", elasticity: "slow" },
    ];
    expect(qualityAssessment(session, null, Date.parse(at)).status).toBe("Auf dem richtigen Weg");
    session.scheduleRemoved = true;
    expect(qualityAssessment(session, null, Date.parse(at)).status).toContain("Nicht ausreichend");
  });
  it("jointly diagnoses sticky unstable dough and weak spring without declaring yeast deficiency", () => {
    const session = s(),
      q = newQuality(session.id);
    q.symptoms = ["sticky", "soft", "spring", "pale"];
    const result = diagnose(session, q);
    expect(result[0].id).toBe("gluten");
    expect(result.map((r) => r.id)).toEqual(["gluten", "fermentation", "temperature", "flour", "yeast", "stone"]);
    expect(result.every((r) => r.missing.length || r.why.length)).toBe(true);
    expect(result.every((r) => !Object.hasOwn(r, "probability"))).toBe(true);
    expect(result.find((r) => r.id === "flour")?.why).toContain("64 % Hydration");
    expect(diagnose(session, newQuality(session.id))).toEqual([]);
  });
  it("adds one shared quality/rest budget before exactly 48h of fermentation, without adding guided batches", () => {
    const session = s(),
      before = structuredClone(session),
      timeline = sessionTimeline(session);
    session.preparation.qualityControl = { workMinutes: 10, restMinutes: 30 };
    assertSession(session);
    expect(Date.parse(timeline[0].at) - Date.parse(sessionTimeline(session)[0].at)).toBe(40 * 60000);
    expect(fermentationHours(session.monitor.schedule)).toBe(48);
    expect(sessionTimeline(session).find((x) => x.id === "quality-rest")?.endsAt).toBe(
      sessionTimeline(session).find((x) => x.actualKey === "bulk")?.at,
    );
    expect(guidedSteps(session)).toEqual(guidedSteps(before));
    expect(sessionBatches(session)).toEqual(sessionBatches(before));
    expect(before.preparation.qualityControl).toBeUndefined();
    assertSession(before);
  });
  it("rejects corrupted, unknown, out-of-range and unsafe photo data", () => {
    const q = newQuality("s");
    for (const value of [
      { ...q, target: { ...q.target, min: 30, max: 20 } },
      { ...q, rating: 6 },
      { ...q, inputs: { ...q.inputs, room: NaN } },
      {
        ...q,
        photos: [
          { id: "x", at: new Date().toISOString(), stage: "bulk", caption: "", data: "https://external/image.jpg" },
        ],
      },
    ])
      expect(() => assertQualityRecord(value)).toThrow();
    expect(() => assertQualityState({ ...emptyQuality(), version: 99 })).toThrow();
    expect(() => assertQualityState({ ...emptyQuality(), modelVersion: 99 })).toThrow();
  });
});
