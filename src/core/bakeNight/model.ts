/**
 * Bake night: what actually happened at the oven. Stored per dough session under its own key, so the
 * session's frozen recipe is never touched. The ratings feed the personal fermentation learning.
 */
export type Bottom = "pale" | "good" | "dark";
export type Rim = "flat" | "good" | "big";
export type Shaping = "tears" | "good" | "springs";
export const bottomLabels: Record<Bottom, string> = { pale: "zu hell", good: "gut", dark: "zu dunkel" };
export const rimLabels: Record<Rim, string> = { flat: "flach", good: "gut", big: "kräftig" };
export const shapingLabels: Record<Shaping, string> = { tears: "reißt", good: "gut", springs: "zieht zurück" };

export interface QueuedPizza {
  id: string;
  name: string;
}
export interface BakedPizza extends QueuedPizza {
  startedAt: string;
  /** Null while the pizza is in the oven. */
  seconds: number | null;
  bottom: Bottom | null;
  rim: Rim | null;
  shaping: Shaping | null;
}
export interface StoneReading {
  id: string;
  at: string;
  celsius: number;
}
export interface BakeNight {
  sessionId: string;
  startedAt: string;
  updatedAt: string;
  queue: QueuedPizza[];
  baked: BakedPizza[];
  stones: StoneReading[];
}
export interface BakeNightState {
  version: 1;
  nights: BakeNight[];
}
export const BAKE_LIMITS = { nights: 200, pizzas: 200, stones: 200, name: 100, seconds: 3600 } as const;
export const emptyBakeNights = (): BakeNightState => ({ version: 1, nights: [] });

function fail(): never {
  throw Error("Ungültige oder unbekannte Backabend-Daten.");
}
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function shape(v: unknown, keys: string[]): Record<string, unknown> {
  if (!isObject(v) || keys.some((k) => !Object.hasOwn(v, k))) fail();
  return v;
}
function id(v: unknown) {
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(v)) fail();
}
function iso(v: unknown) {
  if (typeof v !== "string" || !Number.isFinite(Date.parse(v)) || new Date(v).toISOString() !== v) fail();
}
function name(v: unknown) {
  if (typeof v !== "string" || !v.trim() || v.length > BAKE_LIMITS.name) fail();
}
function choice(v: unknown, options: readonly string[]) {
  if (v !== null && !options.includes(String(v))) fail();
}

export function assertBakeNight(value: unknown): asserts value is BakeNight {
  const n = shape(value, ["sessionId", "startedAt", "updatedAt", "queue", "baked", "stones"]);
  id(n.sessionId);
  iso(n.startedAt);
  iso(n.updatedAt);
  if (!Array.isArray(n.queue) || !Array.isArray(n.baked) || !Array.isArray(n.stones)) fail();
  if (
    n.queue.length > BAKE_LIMITS.pizzas ||
    n.baked.length > BAKE_LIMITS.pizzas ||
    n.stones.length > BAKE_LIMITS.stones
  )
    fail();
  const ids = new Set<string>();
  for (const p of [...n.queue, ...n.baked]) {
    const row = shape(p, ["id", "name"]);
    id(row.id);
    name(row.name);
    if (ids.has(row.id as string)) fail();
    ids.add(row.id as string);
  }
  let inOven = 0;
  for (const p of n.baked) {
    const row = shape(p, ["startedAt", "seconds", "bottom", "rim", "shaping"]);
    iso(row.startedAt);
    if (row.seconds === null) inOven++;
    else if (
      typeof row.seconds !== "number" ||
      !Number.isFinite(row.seconds) ||
      row.seconds < 0 ||
      row.seconds > BAKE_LIMITS.seconds
    )
      fail();
    choice(row.bottom, Object.keys(bottomLabels));
    choice(row.rim, Object.keys(rimLabels));
    choice(row.shaping, Object.keys(shapingLabels));
  }
  if (inOven > 1) fail();
  for (const s of n.stones) {
    const row = shape(s, ["id", "at", "celsius"]);
    id(row.id);
    iso(row.at);
    if (typeof row.celsius !== "number" || !Number.isFinite(row.celsius) || row.celsius < 0 || row.celsius > 600)
      fail();
  }
}
export function assertBakeNightState(value: unknown): asserts value is BakeNightState {
  const s = shape(value, ["version", "nights"]);
  if (s.version !== 1 || !Array.isArray(s.nights) || s.nights.length > BAKE_LIMITS.nights) fail();
  const sessions = new Set<string>();
  for (const n of s.nights) {
    assertBakeNight(n);
    if (sessions.has(n.sessionId)) fail();
    sessions.add(n.sessionId);
  }
}

export const nightFor = (state: BakeNightState | null, sessionId: string | null | undefined) =>
  (sessionId && state?.nights.find((n) => n.sessionId === sessionId)) || null;
export const inOven = (night: BakeNight | null) => night?.baked.find((p) => p.seconds === null) ?? null;

const newId = () => crypto.randomUUID();

/** Pizza order for the night: the pizza-night list expanded by quantity, else numbered pizzas. */
export function initialQueue(count: number, items: { name: string; quantity: number }[] = []): QueuedPizza[] {
  const named = items.flatMap((item) =>
    Array.from({ length: Math.max(0, Math.min(BAKE_LIMITS.pizzas, Math.floor(item.quantity))) }, () =>
      item.name.trim().slice(0, BAKE_LIMITS.name),
    ),
  );
  const names = named.length ? named : Array.from({ length: count }, (_, i) => `Pizza ${i + 1}`);
  return names.slice(0, BAKE_LIMITS.pizzas).map((n) => ({ id: newId(), name: n || "Pizza" }));
}

export function startNight(state: BakeNightState, sessionId: string, queue: QueuedPizza[], now: string) {
  if (nightFor(state, sessionId)) throw Error("Der Backabend für diesen Teig läuft bereits.");
  state.nights.push({
    sessionId,
    startedAt: now,
    updatedAt: now,
    queue: queue.map((p) => ({ ...p })),
    baked: [],
    stones: [],
  });
  if (state.nights.length > BAKE_LIMITS.nights) state.nights.shift();
}
function night(state: BakeNightState, sessionId: string) {
  const n = nightFor(state, sessionId);
  if (!n) throw Error("Kein Backabend für diesen Teig gestartet.");
  return n;
}
export function addPizza(state: BakeNightState, sessionId: string, pizzaName: string, now: string) {
  const n = night(state, sessionId);
  const clean = pizzaName.trim().slice(0, BAKE_LIMITS.name);
  if (!clean) throw Error("Bitte einen Namen eingeben.");
  n.queue.push({ id: newId(), name: clean });
  n.updatedAt = now;
}
export function moveUp(state: BakeNightState, sessionId: string, pizzaId: string, now: string) {
  const n = night(state, sessionId);
  const i = n.queue.findIndex((p) => p.id === pizzaId);
  if (i > 0) [n.queue[i - 1], n.queue[i]] = [n.queue[i], n.queue[i - 1]];
  n.updatedAt = now;
}
export function putInOven(state: BakeNightState, sessionId: string, pizzaId: string, now: string) {
  const n = night(state, sessionId);
  if (inOven(n)) throw Error("Es ist bereits eine Pizza im Ofen.");
  const i = n.queue.findIndex((p) => p.id === pizzaId);
  if (i < 0) throw Error("Diese Pizza ist nicht mehr in der Reihenfolge.");
  const [pizza] = n.queue.splice(i, 1);
  n.baked.push({ ...pizza, startedAt: now, seconds: null, bottom: null, rim: null, shaping: null });
  n.updatedAt = now;
}
export function takeOut(state: BakeNightState, sessionId: string, now: string) {
  const n = night(state, sessionId);
  const pizza = inOven(n);
  if (!pizza) throw Error("Keine Pizza im Ofen.");
  pizza.seconds = Math.min(
    BAKE_LIMITS.seconds,
    Math.max(0, Math.round((Date.parse(now) - Date.parse(pizza.startedAt)) / 1000)),
  );
  n.updatedAt = now;
}
export function rate(
  state: BakeNightState,
  sessionId: string,
  pizzaId: string,
  rating: Partial<Pick<BakedPizza, "bottom" | "rim" | "shaping">>,
  now: string,
) {
  const n = night(state, sessionId);
  const pizza = n.baked.find((p) => p.id === pizzaId);
  if (!pizza) throw Error("Pizza nicht gefunden.");
  Object.assign(pizza, rating);
  n.updatedAt = now;
}
export function addStone(state: BakeNightState, sessionId: string, celsius: number, now: string) {
  if (!Number.isFinite(celsius) || celsius < 50 || celsius > 600)
    throw Error("Bitte eine Steintemperatur zwischen 50 und 600 °C eingeben.");
  const n = night(state, sessionId);
  n.stones.push({ id: newId(), at: now, celsius: Math.round(celsius) });
  if (n.stones.length > BAKE_LIMITS.stones) n.stones.shift();
  n.updatedAt = now;
}

/** Turn reminder for the running bake timer: every `interval` seconds, shown for 3 seconds. */
export const turnDue = (seconds: number, interval = 20) => seconds >= interval && seconds % interval < 3;

export function nightSummary(n: BakeNight) {
  const done = n.baked.filter((p) => p.seconds !== null);
  const times = done.map((p) => p.seconds!).sort((a, b) => a - b);
  const median = times.length ? times[Math.floor((times.length - 1) / 2)] : null;
  const count = <K extends "bottom" | "rim" | "shaping">(key: K, value: BakedPizza[K]) =>
    done.filter((p) => p[key] === value).length;
  return {
    baked: done.length,
    left: n.queue.length,
    medianSeconds: median,
    lastStone: n.stones.at(-1)?.celsius ?? null,
    bottom: { pale: count("bottom", "pale"), good: count("bottom", "good"), dark: count("bottom", "dark") },
    rim: { flat: count("rim", "flat"), good: count("rim", "good"), big: count("rim", "big") },
    shaping: { tears: count("shaping", "tears"), good: count("shaping", "good"), springs: count("shaping", "springs") },
  };
}
