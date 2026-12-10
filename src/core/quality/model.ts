import { flours, type FlourId, flourName } from "./flours";
import { assertSession, sessionBatches, type PizzaSession } from "../session/model";
import { iso, type CheckSlot } from "../maturity/model";
import { calculateSchedule } from "../schedule/plan";
export const QUALITY_MODEL = 1;
export type WindowTest = "membrane" | "tears" | "immediate" | "sticky";
export const windowLabels: Record<WindowTest, string> = {
  membrane: "Dünne, durchscheinende Membran",
  tears: "Dehnbar, reißt relativ schnell",
  immediate: "Reißt unmittelbar",
  sticky: "Sehr klebrig und instabil",
};
export const feelLabels = {
  smooth: "Glatt und elastisch",
  slightlySticky: "Leicht klebrig",
  sticky: "Stark klebrig",
  tight: "Sehr straff",
  unstable: "Sehr weich und instabil",
  little: "Auffällig geringe Volumenzunahme",
  much: "Auffällig starke Volumenzunahme",
};
export type Feel = keyof typeof feelLabels;
export interface QualityCheck {
  id: string;
  at: string;
  stage: CheckSlot;
  skipped: boolean;
  feel: Feel | null;
  volume: "little" | "slight" | "clear" | "double" | null;
  surface: "tense" | "bubbles" | "collapsed" | null;
  elasticity: "fast" | "slow" | "soft" | null;
  bubbles: boolean | null;
  stable: boolean | null;
  notes: string;
}
export interface QualityRecord {
  sessionId: string;
  updatedAt: string;
  flourId: FlourId | null;
  customFlour: string;
  yeast: { openedAt: string | null; storage: "" | "room" | "fridge" | "freezer"; airtight: boolean | null };
  target: { min: number; max: number; stoneMin: number; stoneMax: number };
  inputs: { room: number | null; flour: number | null; water: number | null; friction: number | null };
  calibration: {
    flourName: string;
    room: number;
    flour: number;
    water: number;
    final: number;
    device: string;
    hydration: number;
    batchFlour: number;
    autolyse: number;
    kneadMinutes: number;
  } | null;
  kneadMinutes: number | null;
  manualMinutes: number | null;
  window: { at: string; result: WindowTest } | null;
  folds: { at: string; done: boolean } | null;
  rest: { startedAt: string | null; minutes: number };
  batches: { batch: number; celsius: number | null; notes: string }[];
  checks: QualityCheck[];
  stones: { id: string; at: string; celsius: number; ready: boolean | null }[];
  preBake: { at: string; ready: boolean | null; notes: string } | null;
  photos: { id: string; at: string; stage: "bulk" | "piece"; data: string; caption: string }[];
  symptoms: Symptom[];
  rating: number | null;
  notes: string;
  improvements: Improvement[];
  mode: "controlled" | "process";
  archive: PizzaSession | null;
}
export interface QualityState {
  version: 1;
  modelVersion: 1;
  revision: number;
  records: QualityRecord[];
  next: { from: string; items: Improvement[]; mode: "controlled" | "process" } | null;
}
export const emptyQuality = (): QualityState => ({ version: 1, modelVersion: 1, revision: 0, records: [], next: null });
export function newQuality(id: string): QualityRecord {
  return {
    sessionId: id,
    updatedAt: new Date().toISOString(),
    flourId: null,
    customFlour: "",
    yeast: { openedAt: null, storage: "", airtight: null },
    target: { min: 23, max: 24, stoneMin: 420, stoneMax: 430 },
    inputs: { room: null, flour: null, water: null, friction: null },
    calibration: null,
    kneadMinutes: null,
    manualMinutes: null,
    window: null,
    folds: null,
    rest: { startedAt: null, minutes: 30 },
    batches: [],
    checks: [],
    stones: [],
    preBake: null,
    photos: [],
    symptoms: [],
    rating: null,
    notes: "",
    improvements: [],
    mode: "controlled",
    archive: null,
  };
}
export const symptoms = {
  spring: "Zu geringer Ofentrieb",
  rim: "Flacher Pizzarand",
  bread: "Brotartige Krume",
  dry: "Trockener Rand",
  sticky: "Zu klebriger Teig",
  uneven: "Ungleichmäßige Teigdicke",
  tearing: "Teig reißt beim Öffnen",
  retract: "Teig zieht sich zusammen",
  soft: "Teig ist extrem weich",
  peel: "Schlecht auf die Schaufel zu ziehen",
  burnt: "Verbrannter Boden",
  pale: "Blasser Boden",
} as const;
export type Symptom = keyof typeof symptoms;
export const improvements = {
  temperature: "Teigendtemperatur messen und Knetwärme begrenzen",
  gluten: "Fenstertest und Ruhe/Falten vor längerem Kneten prüfen",
  flour: "Mehlwechsel und Wasseraufnahme kontrolliert vergleichen",
  fermentation: "Phasen, Ist-Zeiten und Teigbeobachtungen gemeinsam prüfen",
  opening: "Schonend öffnen und den Rand erhalten",
  stone: "Stein an mehreren Stellen und zwischen Pizzen messen",
  handling: "Belegte Pizza zeitnah und mit trockener Schaufel einschießen",
  yeast: "Hefelagerung und tatsächliche Dosierung kontrollieren",
} as const;
export type Improvement = keyof typeof improvements;
function bad(): never {
  throw Error("Ungültige oder unbekannte Qualitätsdaten. Bitte vollständige Sicherung erstellen.");
}
function shape(v: unknown, keys: string[]) {
  if (!v || typeof v !== "object" || Array.isArray(v) || keys.some((k) => !Object.hasOwn(v, k))) bad();
}
function text(v: unknown, max: number) {
  if (typeof v !== "string" || v.length > max || v !== v.trim()) bad();
}
function number(v: unknown, min: number, max: number, nullable = false) {
  if (nullable && v === null) return;
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) bad();
}
function id(v: unknown) {
  if (typeof v !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(v)) bad();
}
function enumeration(v: unknown, values: readonly unknown[], nullable = false) {
  if (!(nullable && v === null) && !values.includes(v)) bad();
}
function date(v: unknown, nullable = false) {
  if (nullable && v === null) return;
  iso(v);
}
function array(v: unknown, max: number): asserts v is unknown[] {
  if (!Array.isArray(v) || v.length > max) bad();
}
export function assertQualityRecord(v: unknown): asserts v is QualityRecord {
  shape(v, Object.keys(newQuality("schema")));
  const q = v as QualityRecord;
  id(q.sessionId);
  date(q.updatedAt);
  enumeration(
    q.flourId,
    flours.map((f) => f.id),
    true,
  );
  text(q.customFlour, 100);
  shape(q.yeast, ["openedAt", "storage", "airtight"]);
  if (
    q.yeast.openedAt !== null &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(q.yeast.openedAt) ||
      !Number.isFinite(Date.parse(q.yeast.openedAt)) ||
      new Date(q.yeast.openedAt).toISOString().slice(0, 10) !== q.yeast.openedAt)
  )
    bad();
  enumeration(q.yeast.storage, ["", "room", "fridge", "freezer"]);
  enumeration(q.yeast.airtight, [true, false], true);
  shape(q.target, ["min", "max", "stoneMin", "stoneMax"]);
  number(q.target.min, 10, 35);
  number(q.target.max, q.target.min, 40);
  number(q.target.stoneMin, 100, 500);
  number(q.target.stoneMax, q.target.stoneMin, 550);
  shape(q.inputs, ["room", "flour", "water", "friction"]);
  for (const [k, n] of Object.entries(q.inputs))
    number(n, k === "friction" ? -30 : 0, k === "friction" ? 60 : 50, true);
  if (q.calibration !== null) {
    shape(q.calibration, [
      "flourName",
      "room",
      "flour",
      "water",
      "final",
      "device",
      "hydration",
      "batchFlour",
      "autolyse",
      "kneadMinutes",
    ]);
    text(q.calibration.flourName, 100);
    for (const k of ["room", "flour", "water", "final"] as const) number(q.calibration[k], 0, 50);
    enumeration(q.calibration.device, ["tm7", "tm6", "tm5", "manual"]);
    number(q.calibration.hydration, 30, 100);
    number(q.calibration.batchFlour, 1, 100000);
    number(q.calibration.autolyse, 0, 240);
    number(q.calibration.kneadMinutes, 0, 120);
  }
  number(q.kneadMinutes, 0, 120, true);
  number(q.manualMinutes, 0, 120, true);
  if (q.window !== null) {
    shape(q.window, ["at", "result"]);
    date(q.window.at);
    enumeration(q.window.result, Object.keys(windowLabels));
  }
  if (q.folds !== null) {
    shape(q.folds, ["at", "done"]);
    date(q.folds.at);
    enumeration(q.folds.done, [true, false]);
  }
  shape(q.rest, ["startedAt", "minutes"]);
  date(q.rest.startedAt, true);
  number(q.rest.minutes, 0, 120);
  array(q.batches, 1000);
  const batchIds = new Set();
  for (const b of q.batches) {
    shape(b, ["batch", "celsius", "notes"]);
    number(b.batch, 0, 999);
    if (!Number.isInteger(b.batch) || batchIds.has(b.batch)) bad();
    batchIds.add(b.batch);
    number(b.celsius, -10, 60, true);
    text(b.notes, 1000);
  }
  array(q.checks, 200);
  const ids = new Set();
  for (const c of q.checks) {
    shape(c, ["id", "at", "stage", "skipped", "feel", "volume", "surface", "elasticity", "bubbles", "stable", "notes"]);
    id(c.id);
    if (ids.has(c.id)) bad();
    ids.add(c.id);
    date(c.at);
    enumeration(c.stage, ["bulk", "piece", "bake"]);
    enumeration(c.skipped, [true, false]);
    enumeration(c.feel, Object.keys(feelLabels), true);
    enumeration(c.volume, ["little", "slight", "clear", "double"], true);
    enumeration(c.surface, ["tense", "bubbles", "collapsed"], true);
    enumeration(c.elasticity, ["fast", "slow", "soft"], true);
    enumeration(c.bubbles, [true, false], true);
    enumeration(c.stable, [true, false], true);
    text(c.notes, 1000);
    if (c.skipped && [c.feel, c.volume, c.surface, c.elasticity, c.bubbles, c.stable].some((x) => x !== null)) bad();
  }
  array(q.stones, 200);
  const stoneIds = new Set();
  for (const t of q.stones) {
    shape(t, ["id", "at", "celsius", "ready"]);
    id(t.id);
    if (stoneIds.has(t.id)) bad();
    stoneIds.add(t.id);
    date(t.at);
    number(t.celsius, 0, 600);
    enumeration(t.ready, [true, false], true);
  }
  if (q.preBake !== null) {
    shape(q.preBake, ["at", "ready", "notes"]);
    date(q.preBake.at);
    enumeration(q.preBake.ready, [true, false], true);
    text(q.preBake.notes, 1000);
  }
  array(q.photos, 6);
  const photoIds = new Set();
  for (const p of q.photos) {
    shape(p, ["id", "at", "stage", "data", "caption"]);
    id(p.id);
    if (photoIds.has(p.id)) bad();
    photoIds.add(p.id);
    date(p.at);
    enumeration(p.stage, ["bulk", "piece"]);
    if (
      typeof p.data !== "string" ||
      p.data.length > 400000 ||
      !/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(p.data)
    )
      bad();
    text(p.caption, 150);
  }
  array(q.symptoms, 12);
  for (const s of q.symptoms) enumeration(s, Object.keys(symptoms));
  if (new Set(q.symptoms).size !== q.symptoms.length) bad();
  number(q.rating, 1, 5, true);
  if (q.rating !== null && !Number.isInteger(q.rating)) bad();
  text(q.notes, 4000);
  array(q.improvements, 8);
  for (const i of q.improvements) enumeration(i, Object.keys(improvements));
  if (new Set(q.improvements).size !== q.improvements.length) bad();
  enumeration(q.mode, ["controlled", "process"]);
  if (q.archive !== null) {
    assertSession(q.archive);
    if (q.archive.id !== q.sessionId) bad();
  }
}
export function assertQualityState(v: unknown): asserts v is QualityState {
  shape(v, ["version", "modelVersion", "revision", "records", "next"]);
  const s = v as QualityState;
  if (s.version !== 1 || s.modelVersion !== 1) bad();
  number(s.revision, 0, 1e9);
  if (!Number.isInteger(s.revision)) bad();
  array(s.records, 100);
  const ids = new Set();
  for (const q of s.records) {
    assertQualityRecord(q);
    if (ids.has(q.sessionId)) bad();
    ids.add(q.sessionId);
  }
  if (s.next !== null) {
    shape(s.next, ["from", "items", "mode"]);
    id(s.next.from);
    array(s.next.items, 8);
    for (const i of s.next.items) enumeration(i, Object.keys(improvements));
    enumeration(s.next.mode, ["controlled", "process"]);
    if (!s.records.some((q) => q.sessionId === s.next!.from)) bad();
  }
}
export function temperatureAssessment(value: number | null, target: QualityRecord["target"]) {
  if (!Number.isFinite(target.min) || !Number.isFinite(target.max) || target.min > target.max)
    return { label: "Zielbereich prüfen", advice: "Einen gültigen Temperaturbereich eingeben.", tone: "neutral" };
  if (value === null)
    return { label: "Noch nicht gemessen", advice: "Nach dem Kneten mit eigenem Thermometer messen.", tone: "neutral" };
  if (value < target.min - 3)
    return {
      label: "Deutlich unter Zieltemperatur",
      advice: "Temperatur und Entwicklung beobachten; keine pauschale Verlängerung der Gare.",
      tone: "cool",
    };
  if (value < target.min)
    return {
      label: "Unter Zieltemperatur",
      advice: "Abgedeckt ruhen lassen und Entwicklung beobachten. Nicht nur für Wärme unnötig weiterkneten.",
      tone: "cool",
    };
  if (value <= target.max)
    return { label: "Zielbereich", advice: "Teigentwicklung prüfen und geplanten Ablauf fortsetzen.", tone: "good" };
  return {
    label: value > target.max + 2 ? "Deutlich über Zieltemperatur" : "Über Zieltemperatur",
    advice:
      "Weiteres Erwärmen vermeiden. Kneten unterbrechen, abgedeckt kühler stellen und erneut prüfen. Keine automatische Zeitkorrektur.",
    tone: "warm",
  };
}
/** Classical three-factor bakery estimate. Friction is empirical, NOT a claimed TM7 specification. */
export function waterEstimate(q: QualityRecord, friction: number | null = q.inputs.friction) {
  const { room, flour } = q.inputs;
  if (
    room === null ||
    flour === null ||
    friction === null ||
    ![room, flour, friction, q.target.min, q.target.max].every(Number.isFinite) ||
    q.target.min > q.target.max
  )
    return null;
  const raw = 3 * ((q.target.min + q.target.max) / 2) - room - flour - friction;
  return { celsius: Math.round(raw * 10) / 10, practical: raw >= 0 && raw <= 40, friction };
}
export const frictionFactor = (room: number, flour: number, water: number, final: number) =>
  3 * final - room - flour - water;
export function calibrationSamples(
  state: QualityState,
  s: PizzaSession,
  current: QualityRecord = state.records.find((q) => q.sessionId === s.id) ?? newQuality(s.id),
) {
  return state.records.flatMap((q) => {
    const c = q.calibration;
    if (
      !c ||
      c.device !== s.device ||
      c.flourName !== recordFlour(current, s) ||
      current.kneadMinutes === null ||
      c.kneadMinutes !== current.kneadMinutes ||
      Math.abs(c.hydration - s.monitor.formula.hydration) > 2 ||
      Math.abs(c.batchFlour - sessionBatches(s).flour) > sessionBatches(s).flour * 0.2 ||
      c.autolyse !== s.preparation.autolyseMinutes
    )
      return [];
    return [{ factor: frictionFactor(c.room, c.flour, c.water, c.final), record: q.sessionId }];
  });
}
export function glutenAdvice(result: WindowTest | null, temp: number | null, q: QualityRecord) {
  if (!result) return "Optional prüfen: ein kleines Teigstück kurz entspannen lassen und vorsichtig dünn ausziehen.";
  if (temp !== null && temp > q.target.max)
    return "Nicht unnötig weiterkneten: Teig ist über dem Temperaturziel. Abgedeckt ruhen lassen, Erwärmung begrenzen und danach erneut prüfen.";
  return {
    membrane: "Verarbeitung fortsetzen. Der Fenstertest ist ein qualitativer Hinweis, keine Erfolgsgarantie.",
    tears: "Kurz entspannen lassen und erneut prüfen; erst dann bei Bedarf kurz und kontrolliert weiterkneten.",
    immediate:
      "Abgedeckt ruhen lassen, dann vorsichtig dehnen und falten. Mehl, Hydration und bisherige Autolyse mitbetrachten.",
    sticky:
      "Nicht reflexartig mehr Mehl oder Hefe hinzufügen. Temperatur, Wasseraufnahme und Stabilität prüfen; schonend ruhen lassen und bei tragfähigem Teig falten.",
  }[result];
}
export function lastDough(s: PizzaSession, now = Date.now()) {
  const events = s.monitor.temperatures
    .filter((t) => t.kind === "dough" && Date.parse(t.at) <= now)
    .sort((a, b) => a.at.localeCompare(b.at));
  const last = events.at(-1),
    c = s.monitor.conditions;
  return last && (!c.doughAt || last.at >= c.doughAt)
    ? { value: last.celsius, at: last.at }
    : c.doughAt && Date.parse(c.doughAt) <= now
      ? { value: c.doughC!, at: c.doughAt }
      : null;
}
export function qualityAssessment(s: PizzaSession, q: QualityRecord | null, now = Date.now()) {
  const stage: CheckSlot = s.actual.bake ? "bake" : s.actual.balls ? "piece" : "bulk",
    start = s.actual.bake ?? s.actual.balls ?? s.actual.bulk;
  const latest = q?.checks
    .filter((c) => !c.skipped && c.stage === stage && Date.parse(c.at) <= now && (!start || c.at >= start))
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  const old = s.monitor.checks
    .filter(
      (c) =>
        !c.skipped &&
        (stage === "bulk" ? c.slot === "bulk" : c.slot !== "bulk") &&
        Date.parse(c.at) <= now &&
        (!start || c.at >= start),
    )
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  const observation = latest && (!old || latest.at >= old.at) ? latest : old;
  const volume = observation?.volume,
    surface = observation?.surface,
    elasticity = observation?.elasticity;
  const unstable =
    (surface === "collapsed" && (elasticity === "soft" || latest?.stable === false)) ||
    (latest?.feel === "unstable" && latest.stable === false);
  const over = unstable && (volume === "double" || latest?.feel === "much");
  const under = volume === "little" && elasticity === "fast";
  const signals =
    Number(volume != null) + Number(surface != null) + Number(elasticity != null) + Number(latest?.stable != null);
  const positives =
    Number(volume === "clear" || volume === "double") +
    Number(surface === "bubbles" || latest?.bubbles === true) +
    Number(elasticity === "slow");
  const temp = lastDough(s, now),
    planned = calculateSchedule(s.monitor.schedule),
    room = s.monitor.temperatures
      .filter((t) => t.kind === "room" && Date.parse(t.at) <= now)
      .sort((a, b) => a.at.localeCompare(b.at))
      .at(-1),
    fridge = s.monitor.temperatures
      .filter((t) => t.kind === "fridge" && Date.parse(t.at) <= now)
      .sort((a, b) => a.at.localeCompare(b.at))
      .at(-1);
  const reasons: string[] = [],
    actions: string[] = [];
  let status = "Nicht ausreichend Daten für eine Bewertung";
  if (s.scheduleRemoved) {
    reasons.push("Backtermin fehlt. Vorhandene Beobachtungen bleiben erhalten; die Planbewertung pausiert.");
    actions.push("Backtermin bewusst neu planen.");
    return { status, certainty: "Gering", reasons, actions, tone: "neutral", observedAt: observation?.at ?? null };
  }
  if (!start) reasons.push("Tatsächlicher Stockgare-Start fehlt. Eine Planzeit bestätigt keine Teigreife.");
  if (observation) {
    reasons.push(`Beobachtung vom ${new Date(observation.at).toLocaleString("de-DE")}; qualitative Kontrolle.`);
    if (unstable) {
      status = over ? "Möglicherweise zu weit gereift" : "Auffällige Teiginstabilität";
      actions.push(
        "Teig schonend behandeln. Temperatur, Mehl und Glutenentwicklung gemeinsam prüfen; nicht automatisch mehr Hefe zugeben.",
      );
    } else if (under) {
      status = "Noch nicht ausreichend gereift";
      actions.push("Erneut beobachten; zusätzliche Zeit nur bewusst einplanen.");
    } else if (start && signals >= 2) {
      status =
        positives >= 2 &&
        stage !== "bulk" &&
        !!s.actual.acclimate &&
        observation.at >= s.actual.acclimate &&
        s.monitor.yeastGrams > 0
          ? "Wahrscheinlich backbereit"
          : "Auf dem richtigen Weg";
      actions.push(
        status === "Wahrscheinlich backbereit"
          ? "Stabilität und Ofen prüfen; schonend öffnen."
          : "Nächsten freiwilligen Teig-Check nutzen.",
      );
    }
  }
  if (temp)
    reasons.push(
      `Letzte Teigtemperatur: ${temp.value} °C. 21–23 °C vor dem Backen sind nur Orientierung; 18–19 °C beweisen keine Unreife.`,
    );
  else reasons.push("Tatsächliche Teigtemperatur fehlt.");
  if (!room) reasons.push("Keine datierte Raumtemperaturmessung.");
  else if (room.celsius !== s.monitor.schedule.roomC)
    actions.push("Raumtemperatur weicht vom Plan ab. Entwicklung prüfen, nicht pauschal Minuten korrigieren.");
  if (!fridge) reasons.push("Keine datierte Kühlschrankmessung.");
  else if (fridge.celsius !== s.monitor.schedule.fridgeC)
    actions.push("Kühlschranktemperatur weicht ab; Teigkern kühlt zeitversetzt. Zustand prüfen.");
  if (s.actual.bulk) {
    const end = s.actual.balls ?? new Date(now).toISOString();
    reasons.push(
      `Stockgare bisher/tatsächlich: ${Math.max(0, (Date.parse(end) - Date.parse(s.actual.bulk)) / 3600000).toFixed(1)} h.`,
    );
  }
  if (s.actual.balls)
    reasons.push(
      `Stückgare bisher/tatsächlich: ${Math.max(0, ((s.actual.acclimate ? Date.parse(s.actual.acclimate) : now) - Date.parse(s.actual.balls)) / 3600000).toFixed(1)} h bis Akklimatisierung.`,
    );
  if (now > Date.parse(s.monitor.schedule.bakeAt))
    reasons.push("Plantermin überschritten; das ist kein Beweis für Übergare.");
  if (observation && signals < 2)
    reasons.push("Ein einzelnes Merkmal reicht nicht für eine belastbare Zustandsbewertung.");
  if (s.monitor.yeastGrams === 0) reasons.push("Kein Triebmittel erfasst. Rezept und tatsächliche Zutaten prüfen.");
  if (!observation || signals < 2)
    actions.push("Mehrere Teigmerkmale gemeinsam beobachten. Ein Countdown oder eine Temperatur allein reicht nicht.");
  if (planned.length && latest?.feel === "sticky")
    reasons.push("Klebrigkeit allein beweist weder Hefemangel noch Übergare.");
  return {
    status,
    certainty: observation && signals >= 2 && temp && room && fridge && start ? "Eingeschränkt gestützt" : "Gering",
    reasons: [...new Set(reasons)],
    actions: [...new Set(actions)],
    tone: unstable ? "warm" : positives >= 2 ? "good" : "neutral",
    observedAt: observation?.at ?? null,
  };
}
export function diagnose(s: PizzaSession, q: QualityRecord, now = Date.now()) {
  const candidates = new Map<Improvement, { id: Improvement; why: string; missing: string[] }>();
  const add = (id: Improvement, why: string, missing: string[] = []) => {
    if (!candidates.has(id)) candidates.set(id, { id, why, missing });
  };
  if (q.symptoms.some((x) => ["sticky", "soft", "spring", "rim", "bread", "tearing"].includes(x))) {
    if (q.symptoms.includes("sticky") || q.symptoms.includes("soft")) {
      add(
        "gluten",
        "Klebrigkeit, Instabilität und geringer Trieb können zusammen auch auf Strukturprobleme oder fortgeschrittene Reife hinweisen.",
        q.window ? [] : ["Fenstertest fehlt"],
      );
      add(
        "fermentation",
        "Volumen, Oberfläche, tatsächliche Phasen und Temperaturen zusammen beurteilen.",
        q.checks.length || s.monitor.checks.length ? [] : ["Teigbeobachtungen fehlen"],
      );
    } else
      add(
        "gluten",
        "Ein schwaches oder überbeanspruchtes Teiggerüst kann Gase schlecht halten.",
        q.window ? [] : ["Fenstertest fehlt"],
      );
    add(
      "temperature",
      "Zu warme Verarbeitung kann den Verlauf verändern; nicht aus dem Endergebnis eine exakte Ursache ableiten.",
      lastDough(s, now) ? [] : ["Teigtemperatur fehlt"],
    );
    add(
      "flour",
      "Mehl und Wasseraufnahme können Struktur und Handhabung beeinflussen.",
      q.flourId ? [] : ["Mehl nicht dokumentiert"],
    );
    add(
      "yeast",
      "Dosierung und Lagerung kontrollieren; kein automatischer Hefemangel-Befund.",
      q.yeast.openedAt ? [] : ["Öffnungsdatum fehlt"],
    );
  }
  if (q.symptoms.some((x) => ["rim", "uneven", "tearing", "retract", "dry", "bread"].includes(x)))
    add(
      "opening",
      "Entgasung, ungleichmäßiges Öffnen, Austrocknung oder zu viel Spannung können den Rand beeinflussen.",
    );
  if (q.symptoms.some((x) => ["pale", "burnt", "dry", "spring", "rim"].includes(x)))
    add(
      "stone",
      "Steinwärme und Backdauer beeinflussen Boden, Rand und Ofentrieb.",
      q.stones.length ? [] : ["Steintemperatur fehlt"],
    );
  if (q.symptoms.includes("peel"))
    add("handling", "Feuchte Auflage, lange Standzeit oder dünne Stellen erschweren das Einschießen.");
  const measured = lastDough(s, now);
  for (const candidate of candidates.values()) {
    if (candidate.id === "temperature" && measured)
      candidate.why += ` Dokumentiert: ${measured.value} °C am ${new Date(measured.at).toLocaleString("de-DE")}; Zeitpunkt zur Prozessphase prüfen.`;
    if (candidate.id === "gluten" && q.window)
      candidate.why += ` Fenstertest: ${windowLabels[q.window.result]}. ${q.window.result === "membrane" ? "Ein damals tragfähiges Gerüst schließt spätere Schwächung nicht aus." : "Ruhe, Falten und Temperatur vor weiterem Kneten prüfen."}`;
    if (candidate.id === "flour")
      candidate.why += ` Rezept: ${recordFlour(q, s)}, ${s.monitor.formula.hydration} % Hydration.`;
    if (candidate.id === "yeast")
      candidate.why += ` Erfasst: ${s.monitor.yeastGrams.toFixed(2)} g ${s.monitor.yeastKind === "fresh" ? "Frischhefe" : "Trockenhefe"}${q.yeast.openedAt ? `, geöffnet ${q.yeast.openedAt}` : ""}. Alter allein rechtfertigt keine Dosiserhöhung.`;
    if (candidate.id === "stone" && q.stones.length)
      candidate.why += ` Letzte Steinmessung: ${q.stones.at(-1)!.celsius} °C; persönliches Ziel ${q.target.stoneMin}–${q.target.stoneMax} °C.`;
    if (candidate.id === "fermentation")
      candidate.why += ` Zustandsbewertung: ${qualityAssessment(s, q, now).status}. ${s.actual.bulk && s.actual.balls ? `Dokumentierte Stockgare: ${((Date.parse(s.actual.balls) - Date.parse(s.actual.bulk)) / 3600000).toFixed(1)} h.` : "Tatsächliche Stockgare-Dauer nicht vollständig erfasst."}`;
  }
  return [...candidates.values()].map((x, i) => ({ ...x, priority: i + 1, action: improvements[x.id] }));
}
export function recordFlour(q: QualityRecord, s: PizzaSession) {
  return q.flourId ? flourName(q.flourId, q.customFlour) : s.monitor.formula.flourProfile;
}

export function compareBakes(a: PizzaSession, qa: QualityRecord, b: PizzaSession, qb: QualityRecord | null) {
  const differences: string[] = [];
  if (recordFlour(qa, a) !== (qb ? recordFlour(qb, b) : b.monitor.formula.flourProfile))
    differences.push("Mehl wurde gewechselt.");
  if (a.monitor.formula.hydration !== b.monitor.formula.hydration)
    differences.push(`Hydration: ${b.monitor.formula.hydration} → ${a.monitor.formula.hydration} %.`);
  if (a.monitor.yeastKind !== b.monitor.yeastKind || a.monitor.formula.yeastPercent !== b.monitor.formula.yeastPercent)
    differences.push("Hefeart oder Dosierung wurde verändert.");
  if (qb && qa.kneadMinutes !== null && qb.kneadMinutes !== null && qa.kneadMinutes !== qb.kneadMinutes)
    differences.push(`Maschinen-Knetdauer: ${qb.kneadMinutes} → ${qa.kneadMinutes} Min.`);
  const shared = qa.symptoms.filter((x) => qb?.symptoms.includes(x));
  return {
    differences,
    shared,
    missing: qb ? [] : ["Kein Qualitätsprotokoll des Vergleichs vorhanden."],
    note:
      differences.length > 1
        ? "Mehrere Parameter unterscheiden sich; eine einzelne Ursache lässt sich daraus nicht isolieren."
        : "Ein Vergleich zeigt Zusammenhänge, beweist aber keine Ursache.",
  };
}
