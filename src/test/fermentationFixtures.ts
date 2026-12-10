import { createSession, type PizzaSession } from "../core/session/model";
import { defaults } from "../core/dough/forno";
import { createTeichnerSchedule, calculateSchedule, type SchedulePlan } from "../core/schedule/plan";
import { preparationStart } from "../core/session/workflow";
export const fermentationCases = [
  "planned",
  "preparation",
  "cold",
  "warm",
  "piece",
  "bake",
  "baking",
  "late",
  "deviation",
  "missing",
  "checks",
  "completed",
  "paused",
] as const;
export type FermentationCase = (typeof fermentationCases)[number];
/** Isolated example data, never user data. All weights use the existing calculation core. */
export function fermentationFixture(kind: FermentationCase = "cold", now = Date.now()): PizzaSession {
  const hour = 3600000,
    iso = (at: number) => new Date(at).toISOString();
  let bake = now + (42 + 52 / 60) * hour;
  if (kind === "planned") bake = now + 72 * hour;
  if (kind === "preparation") bake = now + 50 * hour;
  if (kind === "piece") bake = now + 10 * hour;
  if (kind === "bake") bake = now + 10 * 60000;
  if (kind === "baking") bake = now - 10 * 60000;
  if (kind === "late" || kind === "completed") bake = now - hour;
  let schedule: SchedulePlan = createTeichnerSchedule(iso(bake), { mixMinutes: 20, roomC: 22, fridgeC: 4 });
  if (kind === "warm") {
    bake = now + (22 + 52 / 60) * hour;
    schedule = {
      version: 1,
      method: "direct",
      bakeAt: iso(bake),
      bulkHours: 24,
      coldHours: 24,
      ballHours: 4,
      mixMinutes: 20,
      preheatMinutes: 30,
      roomC: 22,
      fridgeC: 4,
    };
  }
  const s = createSession({ ...defaults, count: 6, ballGrams: 250, hydration: 64 }, schedule, "tm7", "Mein Pizzaabend"),
    steps = calculateSchedule(schedule);
  const bulk = steps.find((p) => p.id === "cold-bulk" || p.id === "bulk")!,
    balls = steps.find((p) => p.id === "cold-balls" || p.id === "balls")!;
  s.id = "p8-example";
  s.monitor.id = s.id;
  s.createdAt = iso(Math.min(Date.parse(preparationStart(s)!) - hour, now - hour));
  s.monitor.createdAt = s.createdAt;
  s.updatedAt = iso(now);
  s.monitor.updatedAt = s.updatedAt;
  if (kind === "planned") return s;
  s.locked = true;
  s.actual.preparation = kind === "preparation" ? iso(now - 20 * 60000) : preparationStart(s)!;
  if (kind !== "preparation") s.actual.bulk = bulk.at;
  if (["piece", "bake", "baking", "late", "completed"].includes(kind)) s.actual.balls = balls.at;
  if (["bake", "baking", "late", "completed"].includes(kind))
    s.actual.acclimate = steps.find((p) => p.id === "acclimate")?.at;
  if (kind === "baking") s.actual.bake = iso(now - 5 * 60000);
  if (kind === "completed") {
    s.actual.bake = iso(now - 45 * 60000);
    s.actual.complete = iso(now - 20 * 60000);
    s.completed = true;
  }
  if (kind === "deviation") {
    s.actual = { preparation: iso(now - 6 * hour) };
  }
  if (kind !== "missing") {
    const start = Date.parse(s.actual.bulk ?? s.actual.preparation!);
    s.monitor.conditions = {
      doughC: 22,
      doughAt: iso(Math.min(start + 60000, now - 15 * 60000)),
      roomC: 22,
      fridgeC: 4,
    };
    s.monitor.temperatures = [
      { id: "dough-1", kind: "dough", celsius: 18.5, at: iso(Math.min(start + hour, now - 10 * 60000)) },
      { id: "dough-2", kind: "dough", celsius: 10.8, at: iso(now - 5 * 60000) },
      { id: "fridge-1", kind: "fridge", celsius: 4, at: iso(now - 3 * 60000) },
    ];
  }
  if (kind === "checks")
    s.monitor.checks = [
      {
        id: "bulk-observation",
        slot: "bulk",
        at: iso(now - 30 * 60000),
        skipped: false,
        volume: "slight",
        surface: "bubbles",
        elasticity: "fast",
      },
      {
        id: "piece-skipped",
        slot: "piece",
        at: iso(now - 5 * 60000),
        skipped: true,
        volume: null,
        surface: null,
        elasticity: null,
      },
    ];
  if (kind === "paused") s.scheduleRemoved = true;
  return s;
}
