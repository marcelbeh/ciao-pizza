import { describe, it, expect } from "vitest";
import { doughEvidence, learnYeast, roundYeast } from "./yeast";
import { createSession, type PizzaSession } from "../session/model";
import { createTeichnerSchedule } from "../schedule/plan";
import { defaults } from "../dough/forno";
import { guidelineDryYeastPercent } from "../dough/yeastCheck";
import type { Volume, Surface, Elasticity } from "../maturity/model";

const now = Date.parse("2027-06-01T00:00:00.000Z");
let n = 0;
function dough(
  check: { volume?: Volume; surface?: Surface; elasticity?: Elasticity } | null,
  opts: { day?: number; fridge?: number; yeast?: number } = {},
): PizzaSession {
  const bakeAt = new Date(Date.parse("2027-04-01T16:00:00.000Z") + (opts.day ?? n) * 86400000).toISOString();
  const s = createSession(defaults, createTeichnerSchedule(bakeAt, { mixMinutes: 20, roomC: 22, fridgeC: 4 }), "tm7");
  s.id = `dough-${n++}`;
  if (opts.yeast !== undefined) s.monitor.formula.yeastPercent = opts.yeast;
  if (check)
    s.monitor.checks.push({
      id: `c-${n}`,
      slot: "bake",
      at: bakeAt,
      skipped: false,
      volume: check.volume ?? null,
      surface: check.surface ?? null,
      elasticity: check.elasticity ?? null,
    });
  if (opts.fridge !== undefined)
    s.monitor.temperatures.push({ id: `t-${n}`, at: bakeAt, kind: "fridge", celsius: opts.fridge });
  return s;
}
const planned = () => {
  const s = dough(null, { day: 90 });
  s.id = "planned";
  return s;
};

describe("learning dough", () => {
  it("stays silent until three doughs have been evaluated", () => {
    const result = learnYeast(
      planned(),
      [dough({ volume: "clear" }), dough(null), dough({ volume: "double" })],
      [],
      [],
      now,
    );
    expect(result).toEqual({ kind: "learning", evaluated: 2, needed: 3 });
  });

  it("confirms the current share when the doughs were right", () => {
    const p = planned();
    const result = learnYeast(
      p,
      [1, 2, 3].map(() => dough({ volume: "clear", surface: "bubbles" })),
      [],
      [],
      now,
    );
    expect(result.kind).toBe("confirmed");
  });

  it("suggests less yeast after repeatedly over-fermented doughs, never changing the recipe", () => {
    const p = planned();
    const before = structuredClone(p);
    const over = [1, 2, 3].map(() => dough({ volume: "double", surface: "collapsed", elasticity: "soft" }));
    const result = learnYeast(p, over, [], [], now);
    expect(result.kind).toBe("suggestion");
    if (result.kind !== "suggestion") return;
    expect(result.suggestedPercent).toBeLessThan(p.monitor.formula.yeastPercent);
    expect(result.suggestedPercent).toBe(roundYeast(result.suggestedPercent));
    expect(result.confidence).toBe("vorsichtig");
    expect(p).toEqual(before);
  });

  it("suggests more yeast after under-fermented doughs", () => {
    const under = [1, 2, 3, 4].map(() => dough({ volume: "little", elasticity: "fast" }));
    const result = learnYeast(planned(), under, [], [], now);
    expect(result.kind === "suggestion" && result.suggestedPercent > defaults.yeastPercent).toBe(true);
  });

  it("blames a warm fridge on the temperature, not on the yeast", () => {
    const warm = dough({ volume: "double", surface: "collapsed" }, { fridge: 9 });
    const cold = dough({ volume: "double", surface: "collapsed" });
    const w = doughEvidence(warm)!,
      c = doughEvidence(cold)!;
    expect(w.measuredTemperatures).toBe(true);
    expect(w.ratio).toBeGreaterThan(c.ratio);
    expect(w.ideal).toBeGreaterThan(c.ideal);
  });

  it("ignores future doughs and the planned dough itself, and refuses contradictory evidence", () => {
    const future = dough({ volume: "little" }, { day: 200 });
    expect(learnYeast(planned(), [future, dough({ volume: "clear" })], [], [], now)).toMatchObject({ evaluated: 1 });
    const mixed = [
      dough({ volume: "clear" }, { yeast: 0.01 }),
      dough({ volume: "clear" }, { yeast: 0.5 }),
      dough({ volume: "clear" }, { yeast: 0.05 }),
    ];
    expect(learnYeast(planned(), mixed, [], [], now).kind).toBe("inconsistent");
  });

  it("uses bake-night shaping ratings as evidence", () => {
    const s = dough(null);
    const night = {
      sessionId: s.id,
      startedAt: s.monitor.schedule.bakeAt,
      updatedAt: s.monitor.schedule.bakeAt,
      queue: [],
      stones: [],
      baked: [
        {
          id: "a",
          name: "A",
          startedAt: s.monitor.schedule.bakeAt,
          seconds: 80,
          bottom: null,
          rim: null,
          shaping: "springs" as const,
        },
      ],
    };
    const e = doughEvidence(s, null, night)!;
    expect(e.score).toBe(-1);
    expect(e.sources[0]).toContain("Backabend");
    expect(e.ratio).toBeCloseTo(defaults.yeastPercent / guidelineDryYeastPercent(s.monitor.schedule));
  });
});
