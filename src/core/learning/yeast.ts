import type { PizzaSession } from "../session/model";
import type { QualityRecord } from "../quality/model";
import type { BakeNight } from "../bakeNight/model";
import type { DoughCheck } from "../maturity/model";
import { guidelineDryYeastPercent } from "../dough/yeastCheck";

/**
 * "Lernender Teig": a personal yeast factor learned from the user's own finished doughs.
 *
 * Each evaluated dough says two things: how much yeast was used relative to the general guideline
 * for its fermentation (with measured room and fridge temperatures replacing the planned ones, so a
 * warm fridge is not blamed on the yeast), and whether the dough ended up under- or over-fermented.
 * From that we estimate which share would have been right for that dough, and average those
 * estimates on a log scale. The result is only ever a suggestion with its evidence; the recipe is
 * never changed automatically, and nothing is suggested before MIN_DOUGHS evaluated doughs.
 */
export const MIN_DOUGHS = 3;
/** Doughs considered, newest first. Older habits (flour, fridge) may no longer apply. */
export const MAX_DOUGHS = 8;
/** One full step of under/over fermentation is read as roughly this factor of yeast too little/much. */
const STEP = 1.5;
/** Below this deviation from the current share, the current share is confirmed instead of changed. */
const CONFIRM = 1.15;
/** Above this spread (geometric standard deviation) the observations disagree too much to suggest. */
const MAX_SPREAD = 2;

export interface DoughEvidence {
  sessionId: string;
  name: string;
  bakeAt: string;
  /** -1 clearly under-fermented … 0 right … +1 clearly over-fermented. */
  score: number;
  /** Used dry-yeast share divided by the guideline for the conditions that were actually measured. */
  ratio: number;
  /** Ratio that would presumably have been right for this dough. */
  ideal: number;
  sources: string[];
  measuredTemperatures: boolean;
}

export type YeastLearning =
  | { kind: "learning"; evaluated: number; needed: number }
  | { kind: "inconsistent"; evidence: DoughEvidence[] }
  | {
      kind: "confirmed" | "suggestion";
      evidence: DoughEvidence[];
      /** Suggested share in the yeast kind of the dough being planned, percent of flour. */
      suggestedPercent: number;
      currentPercent: number;
      factor: number;
      spread: number;
      confidence: "vorsichtig" | "solide";
    };

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
const toDry = (percent: number, kind: "instant" | "fresh") => (kind === "fresh" ? percent / 3 : percent);

/** Two significant digits, as precise as yeast scales and this model allow. */
export const roundYeast = (n: number) => Number(n.toPrecision(2));

function checkScore(c: Pick<DoughCheck, "volume" | "surface" | "elasticity">): number | null {
  const parts: number[] = [];
  if (c.volume) parts.push({ little: -1, slight: -0.5, clear: 0, double: 0 }[c.volume]);
  if (c.elasticity) parts.push({ fast: -0.5, slow: 0, soft: 0.5 }[c.elasticity]);
  if (c.surface) parts.push({ tense: -0.5, bubbles: 0, collapsed: 1 }[c.surface]);
  return parts.length ? clamp(mean(parts)) : null;
}

/** Latest usable observation right before baking: the bake check, else the dough-ball check. */
function latestCheck<T extends { at: string; skipped: boolean }>(checks: T[], slotOf: (c: T) => string): T | null {
  for (const slot of ["bake", "piece"]) {
    const found = checks
      .filter((c) => slotOf(c) === slot && !c.skipped)
      .sort((a, b) => a.at.localeCompare(b.at))
      .at(-1);
    if (found) return found;
  }
  return null;
}

function average(values: number[]) {
  return values.length ? mean(values) : null;
}

/** Evaluates one finished dough; null when there is nothing to learn from it. */
export function doughEvidence(
  s: PizzaSession,
  quality?: QualityRecord | null,
  night?: BakeNight | null,
): DoughEvidence | null {
  const scores: number[] = [],
    sources: string[] = [];
  const monitor = latestCheck(s.monitor.checks, (c) => c.slot);
  const monitorScore = monitor && checkScore(monitor);
  if (monitorScore !== null && monitorScore !== undefined) {
    scores.push(monitorScore);
    sources.push("Reife-Check");
  }
  const q = quality ? latestCheck(quality.checks, (c) => c.stage) : null;
  if (q) {
    const parts = [checkScore(q), q.feel === "little" ? -1 : q.feel === "much" ? 0.5 : null].filter(
      (n): n is number => n !== null,
    );
    if (parts.length) {
      scores.push(clamp(mean(parts)));
      sources.push("Teigqualität");
    }
  }
  if (quality?.symptoms.includes("retract")) {
    scores.push(-0.5);
    sources.push("Backprotokoll");
  }
  const shaping = (night?.baked ?? []).flatMap((p) =>
    p.shaping === "springs" ? [-1] : p.shaping === "tears" ? [0.5] : p.shaping === "good" ? [0] : [],
  );
  if (shaping.length) {
    scores.push(mean(shaping));
    sources.push(`Backabend (${shaping.length} ${shaping.length === 1 ? "Pizza" : "Pizzen"})`);
  }
  if (!scores.length) return null;

  const measured = (kind: "room" | "fridge") =>
    average(s.monitor.temperatures.filter((t) => t.kind === kind).map((t) => t.celsius));
  const room = measured("room") ?? s.monitor.conditions.roomC,
    fridge = measured("fridge") ?? s.monitor.conditions.fridgeC;
  const schedule = {
    ...s.monitor.schedule,
    ...(room !== null ? { roomC: room } : {}),
    ...(fridge !== null ? { fridgeC: fridge } : {}),
  } as typeof s.monitor.schedule;
  const guideline = guidelineDryYeastPercent(schedule);
  const dry = toDry(s.monitor.formula.yeastPercent, s.monitor.yeastKind);
  if (!(dry > 0) || !(guideline > 0)) return null;
  const score = clamp(mean(scores));
  const ratio = dry / guideline;
  return {
    sessionId: s.id,
    name: s.name,
    bakeAt: s.monitor.schedule.bakeAt,
    score,
    ratio,
    ideal: ratio / Math.pow(STEP, score),
    sources,
    measuredTemperatures: room !== null || fridge !== null,
  };
}

/**
 * Learned suggestion for the dough being planned. Only doughs whose bake time has passed count, and
 * never the dough being planned itself.
 */
export function learnYeast(
  planned: PizzaSession,
  sessions: PizzaSession[],
  quality: QualityRecord[] = [],
  nights: BakeNight[] = [],
  now = Date.now(),
): YeastLearning {
  const evidence = sessions
    .filter((s) => s.id !== planned.id && Date.parse(s.monitor.schedule.bakeAt) <= now)
    .sort((a, b) => b.monitor.schedule.bakeAt.localeCompare(a.monitor.schedule.bakeAt))
    .map((s) =>
      doughEvidence(
        s,
        quality.find((q) => q.sessionId === s.id),
        nights.find((n) => n.sessionId === s.id),
      ),
    )
    .filter((e): e is DoughEvidence => !!e)
    .slice(0, MAX_DOUGHS);
  if (evidence.length < MIN_DOUGHS) return { kind: "learning", evaluated: evidence.length, needed: MIN_DOUGHS };
  const logs = evidence.map((e) => Math.log(e.ideal));
  const center = mean(logs);
  const spread = Math.exp(Math.sqrt(mean(logs.map((l) => (l - center) ** 2))));
  if (spread > MAX_SPREAD) return { kind: "inconsistent", evidence };
  const factor = Math.exp(center);
  const kind = planned.monitor.yeastKind;
  const dry = guidelineDryYeastPercent(planned.monitor.schedule) * factor;
  const suggestedPercent = roundYeast(kind === "fresh" ? dry * 3 : dry);
  const currentPercent = planned.monitor.formula.yeastPercent;
  const deviation = currentPercent > 0 ? Math.abs(Math.log(currentPercent / suggestedPercent)) : Infinity;
  return {
    kind: deviation < Math.log(CONFIRM) ? "confirmed" : "suggestion",
    evidence,
    suggestedPercent,
    currentPercent,
    factor,
    spread,
    confidence: evidence.length >= 5 && spread < 1.5 ? "solide" : "vorsichtig",
  };
}
