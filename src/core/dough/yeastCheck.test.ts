import { describe, it, expect } from "vitest";
import { checkYeast, equivalentHours, guidelineDryYeastPercent, yeastHint } from "./yeastCheck";
import { createSchedule, createTeichnerSchedule, type LegacySchedulePlan } from "../schedule/plan";
import { defaults } from "./forno";

const teichner = createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 });
const direct = (hours: number, roomC = 22): LegacySchedulePlan => ({
  ...createSchedule(Date.parse("2027-01-01T00:00:00.000Z")),
  method: "direct",
  bulkHours: hours / 2,
  ballHours: hours / 2,
  roomC,
});

describe("yeast plausibility check", () => {
  it("accepts FORNO.’s standard recipe for the standard 48-hour schedule", () => {
    expect(guidelineDryYeastPercent(teichner)).toBeCloseTo(0.1, 2);
    expect(checkYeast(defaults.yeastPercent, "instant", teichner).level).toBe("ok");
    expect(yeastHint(defaults.yeastPercent, "instant", teichner)).toBeNull();
  });

  it("matches common direct-dough guidelines within a factor of about 1.5", () => {
    for (const [hours, expected] of [
      [4, 0.4],
      [8, 0.15],
      [24, 0.04],
    ] as const) {
      const value = guidelineDryYeastPercent(direct(hours));
      expect(value / expected).toBeGreaterThan(0.66);
      expect(value / expected).toBeLessThan(1.5);
    }
  });

  it("decreases with longer and warmer fermentation", () => {
    expect(guidelineDryYeastPercent(direct(12))).toBeLessThan(guidelineDryYeastPercent(direct(6)));
    expect(guidelineDryYeastPercent(direct(8, 26))).toBeLessThan(guidelineDryYeastPercent(direct(8, 20)));
    expect(equivalentHours({ ...teichner, fridgeC: 7 })).toBeGreaterThan(equivalentHours(teichner));
  });

  it("warns about too much yeast for a short dough and too little for a long one, in the chosen yeast kind", () => {
    expect(checkYeast(0.1, "instant", direct(3)).level).toBe("low");
    expect(yeastHint(0.1, "instant", direct(3))).toContain("Wenig Hefe");
    expect(checkYeast(1, "instant", teichner).level).toBe("high");
    const fresh = yeastHint(1, "fresh", teichner)!;
    expect(fresh).toContain("Viel Hefe");
    expect(fresh).toContain("Frischhefe");
    expect(fresh).toContain("0,3 %");
    expect(checkYeast(0.3, "fresh", teichner).level).toBe("ok");
    expect(yeastHint(0, "instant", teichner)).toContain("Ohne Hefe");
  });
});
