import type { SchedulePlan } from "../schedule/plan";

/**
 * Plausibility check for the yeast share against the planned fermentation. This is a coarse guideline
 * for spotting obvious mismatches (e.g. 0.1 % dry yeast for a 4-hour dough), not a fermentation model:
 * it never changes the recipe and only warns outside a generous corridor.
 *
 * Model: fermentation phases are converted into equivalent hours at 22 °C, with activity halving
 * roughly every 7 °C. The expected dry-yeast share then follows a power law calibrated to FORNO.'s
 * reference dough (0.1 % dry yeast, 44 h at 4 °C plus 4 h at 22 °C) and agrees with common
 * pizza-yeast tables for direct doughs (about 0.15 % at 8 h and 0.04 % at 24 h, 22 °C).
 */
const REFERENCE_C = 22;
const HALVING_C = 7;
const K = 2.37;
const EXPONENT = 1.3;
/** Warn when the entered share is more than this factor above or below the guideline. */
export const YEAST_TOLERANCE = 2.5;

export function equivalentHours(schedule: SchedulePlan): number {
  const activity = (celsius: number) => Math.pow(2, (celsius - REFERENCE_C) / HALVING_C);
  const room = schedule.version === 1 ? schedule.bulkHours + schedule.ballHours : schedule.acclimationHours;
  const cold =
    schedule.version === 1
      ? schedule.method === "cold"
        ? schedule.coldHours
        : 0
      : schedule.coldBulkHours + schedule.coldBallHours;
  return room * activity(schedule.roomC) + cold * activity(schedule.fridgeC);
}

/** Guideline dry-yeast share in percent of flour for the given schedule. */
export function guidelineDryYeastPercent(schedule: SchedulePlan): number {
  const hours = Math.max(0.5, equivalentHours(schedule));
  return K / Math.pow(hours, EXPONENT);
}

export interface YeastCheck {
  level: "ok" | "high" | "low" | "none";
  /** Guideline in the user's yeast kind, percent of flour. */
  guidelinePercent: number;
  /** Entered share divided by the guideline. */
  ratio: number;
  equivalentHours: number;
}

export function checkYeast(yeastPercent: number, yeastKind: "instant" | "fresh", schedule: SchedulePlan): YeastCheck {
  const dry = guidelineDryYeastPercent(schedule);
  const guidelinePercent = yeastKind === "fresh" ? dry * 3 : dry;
  const ratio = guidelinePercent > 0 ? yeastPercent / guidelinePercent : Number.POSITIVE_INFINITY;
  const level = !(yeastPercent > 0)
    ? "none"
    : ratio > YEAST_TOLERANCE
      ? "high"
      : ratio < 1 / YEAST_TOLERANCE
        ? "low"
        : "ok";
  return { level, guidelinePercent, ratio, equivalentHours: equivalentHours(schedule) };
}

const percent = (n: number) => new Intl.NumberFormat("de-DE", { maximumSignificantDigits: 2 }).format(n);

/** User-facing German hint, or null when the share is within the corridor. */
export function yeastHint(yeastPercent: number, yeastKind: "instant" | "fresh", schedule: SchedulePlan): string | null {
  const result = checkYeast(yeastPercent, yeastKind, schedule);
  const kind = yeastKind === "fresh" ? "Frischhefe" : "Trockenhefe";
  const guide = `Richtwert für diesen Zeitplan: etwa ${percent(result.guidelinePercent)} % ${kind}.`;
  if (result.level === "high")
    return `Viel Hefe für diese Gärzeit: ${percent(yeastPercent)} % ${kind}. ${guide} Der Teig könnte übergaren. FORNO. ändert die Rezeptur nicht automatisch.`;
  if (result.level === "low")
    return `Wenig Hefe für diese Gärzeit: ${percent(yeastPercent)} % ${kind}. ${guide} Der Teig könnte bis zum Backtermin nicht reif sein. FORNO. ändert die Rezeptur nicht automatisch.`;
  if (result.level === "none") return "Ohne Hefe ist keine Hefegare zu erwarten. Sauerteig wird nicht berechnet.";
  return null;
}
