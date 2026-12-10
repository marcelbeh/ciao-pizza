import { calculateSchedule, fermentationHours } from "../core/schedule/plan";
import type { MonitorPlan, TemperatureEvent, DoughCheck } from "../core/maturity/model";
import type { ActualPhase, PizzaSession } from "../core/session/model";
import { preparationStart, sessionForecast, nextSessionAction } from "../core/session/workflow";
import { phasePresentation } from "../components/PhaseDial";
import { monitorPresentation } from "./monitorPresentation";
export type FermentGroup = "preparation" | "stock" | "piece" | "bake";
export interface FermentPhase {
  id: FermentGroup;
  label: string;
  plannedStart: string;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  state: "done" | "current" | "planned";
  steps: ReturnType<typeof calculateSchedule>;
}
const groupFor = (id: string): FermentGroup =>
  id === "mix"
    ? "preparation"
    : ["bulk", "cold-bulk"].includes(id)
      ? "stock"
      : ["balls", "cold-balls", "acclimate"].includes(id)
        ? "piece"
        : "bake";
export const phaseName = (id: string) =>
  (
    ({
      mix: "Teigzubereitung",
      bulk: "Stockgare · Raum",
      "cold-bulk": "Stockgare · kalt",
      balls: "Stückgare · Raum",
      "cold-balls": "Stückgare · kalt",
      acclimate: "Akklimatisierung",
      bake: "Backen",
      preheat: "Pizzaofen vorheizen",
    }) as Record<string, string>
  )[id] ?? id;
const actualMap: Record<Exclude<ActualPhase, "complete" | "preheat">, string> = {
  preparation: "mix",
  bulk: "bulk",
  cold: "cold-bulk",
  balls: "balls",
  acclimate: "acclimate",
  bake: "bake",
};
/** Only a display projection: planned arithmetic and qualitative prediction remain in their existing modules. */
export function fermentationView(s: PizzaSession, now: number) {
  const plan = s.monitor,
    allSteps = calculateSchedule(plan.schedule),
    steps = allSteps.filter((step) => step.id !== "preheat");
  steps[0] = { ...steps[0], at: preparationStart(s) ?? steps[0].at };
  const confirmed = (key: ActualPhase) => (s.actual[key] && Date.parse(s.actual[key]!) <= now ? s.actual[key]! : null);
  const order = ["preparation", "bulk", "cold", "balls", "acclimate", "bake"] as const;
  const last = order.filter((key) => confirmed(key)).at(-1);
  let actualId = last ? actualMap[last] : null;
  if (last === "bulk" && plan.schedule.version === 2) actualId = "cold-bulk";
  if (last === "balls" && plan.schedule.version === 2) actualId = "cold-balls";
  const actualGroup = actualId ? groupFor(actualId) : null;
  const clock = phasePresentation(plan.schedule, now, preparationStart(s));
  const plannedGroup = groupFor(clock.selected.id);
  const phases: FermentPhase[] = (["preparation", "stock", "piece", "bake"] as const).map((id) => {
    const items = steps.filter((p) => groupFor(p.id) === id);
    const starts = { preparation: "preparation", stock: "bulk", piece: "balls", bake: "bake" } as const,
      ends = { preparation: "bulk", stock: "balls", piece: "bake", bake: "complete" } as const;
    const actualStart = confirmed(starts[id]),
      actualEnd = confirmed(ends[id]);
    return {
      id,
      label: { preparation: "Teigzubereitung", stock: "Stockgare", piece: "Stückgare", bake: "Backen" }[id],
      plannedStart: items[0].at,
      plannedEnd: items.at(-1)!.endsAt ?? null,
      actualStart,
      actualEnd,
      state: actualEnd ? "done" : actualGroup === id && !s.completed ? "current" : "planned",
      steps: items,
    };
  });
  const presentation = monitorPresentation(plan, now, sessionForecast(s, now));
  const activeLabel = s.completed ? "Session abgeschlossen" : !actualId ? "Noch nicht gestartet" : phaseName(actualId);
  const different =
    !!actualId &&
    (actualGroup !== plannedGroup ||
      (actualId === "bulk" && clock.selected.id === "cold-bulk") ||
      (actualId === "cold-balls" && clock.selected.id === "acclimate"));
  const actualPhase = phases.find((p) => p.id === actualGroup) ?? null;
  const currentStart = last ? confirmed(last) : null;
  const expectedActualStart = actualId ? steps.find((p) => p.id === actualId)?.at : null;
  const timingDeviation =
    !!currentStart && !!expectedActualStart && Date.parse(currentStart) !== Date.parse(expectedActualStart);
  const discrepancy = s.scheduleRemoved
    ? "Backtermin gelöscht · Prognose pausiert"
    : different
      ? `Plan: ${phaseName(clock.selected.id)}. Ist: ${phaseName(actualId!)}. Der Ring zeigt weiterhin Planzeit.`
      : !actualId && Date.parse(steps[0].at) <= now
        ? "Planstart erreicht, tatsächlicher Start nicht bestätigt."
        : timingDeviation
          ? "Der tatsächliche Phasenstart weicht vom Plan ab. Der Zeitring folgt dem Plan."
          : null;
  const nextPlanned =
    allSteps.map((step) => (step.id === "mix" ? steps[0] : step)).find((step) => Date.parse(step.at) > now) ?? null;
  return {
    nextPlanned,
    phases,
    clock,
    plannedGroup,
    actualGroup,
    actualId,
    activeLabel,
    currentStart,
    actualPhase,
    presentation,
    discrepancy,
    totalHours: fermentationHours(plan.schedule),
    plannedLabel: phaseName(clock.selected.id),
  };
}
export function compactTime(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000)),
    h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
}
export function measuredTemperature(plan: MonitorPlan, kind: TemperatureEvent["kind"], now: number) {
  const event = plan.temperatures
    .filter((p) => p.kind === kind && Date.parse(p.at) <= now)
    .slice()
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  const basis =
    kind === "dough" ? plan.conditions.doughC : kind === "fridge" ? plan.conditions.fridgeC : plan.conditions.roomC;
  const basisAt = kind === "dough" ? plan.conditions.doughAt : null;
  if (kind === "dough" && basisAt && Date.parse(basisAt) > now)
    return event ? { value: event.celsius, at: event.at, source: "measurement" as const } : null;
  if (event && (!basisAt || Date.parse(event.at) >= Date.parse(basisAt)))
    return { value: event.celsius, at: event.at, source: "measurement" as const };
  return basis === null ? null : { value: basis, at: basisAt, source: "basis" as const };
}
export function temperaturePoints(plan: MonitorPlan, kind: TemperatureEvent["kind"], now: number) {
  const readings = plan.temperatures
    .filter((p) => p.kind === kind && Date.parse(p.at) <= now)
    .map((p) => ({ id: p.id, at: p.at, value: p.celsius }));
  if (
    kind === "dough" &&
    plan.conditions.doughC !== null &&
    plan.conditions.doughAt &&
    Date.parse(plan.conditions.doughAt) <= now
  )
    readings.push({ id: "dough-basis", at: plan.conditions.doughAt, value: plan.conditions.doughC });
  return readings.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
export function phaseEvidence(plan: MonitorPlan, phase: FermentPhase, now: number) {
  const actualWindow = !!phase.actualStart && (!!phase.actualEnd || phase.state === "current");
  const from = Date.parse(actualWindow ? phase.actualStart! : phase.plannedStart),
    until = actualWindow
      ? phase.actualEnd
        ? Date.parse(phase.actualEnd)
        : now
      : phase.plannedEnd
        ? Date.parse(phase.plannedEnd)
        : now;
  const slot = { preparation: null, stock: "bulk", piece: "piece", bake: "bake" }[phase.id];
  const measurements: TemperatureEvent[] = [...plan.temperatures];
  if (plan.conditions.doughC !== null && plan.conditions.doughAt)
    measurements.push({
      id: "dough-basis",
      kind: "dough",
      celsius: plan.conditions.doughC,
      at: plan.conditions.doughAt,
    });
  return {
    source: actualWindow ? "Tatsächlicher Zeitraum" : "Planzeitraum · tatsächliche Zuordnung nicht gesichert",
    measurements: measurements
      .filter((e) => Date.parse(e.at) >= from && Date.parse(e.at) <= until && Date.parse(e.at) <= now)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    checks: plan.checks.filter((e) => e.slot === slot),
  };
}
export const checkDescription = (c: DoughCheck) =>
  c.skipped
    ? "Übersprungen"
    : [
        c.volume &&
          {
            little: "Kaum verändert",
            slight: "Leicht aufgegangen",
            clear: "Deutlich aufgegangen",
            double: "Ungefähr verdoppelt",
          }[c.volume],
        c.surface &&
          {
            tense: "Glatt und gespannt",
            bubbles: "Luftig mit sichtbaren Bläschen",
            collapsed: "Schlaff oder eingefallen",
          }[c.surface],
        c.elasticity &&
          { fast: "Federt schnell zurück", slow: "Federt langsam zurück", soft: "Sehr weich oder klebrig" }[
            c.elasticity
          ],
      ]
        .filter(Boolean)
        .join(" · ");
export function monitorAction(s: PizzaSession, now: number) {
  const view = fermentationView(s, now),
    next = nextSessionAction(s, now);
  if (s.completed)
    return {
      label: "Session ansehen",
      text: "Deine Pizza-Session ist abgeschlossen. Messungen und Beobachtungen bleiben erhalten.",
      route: "/session",
      editor: null,
    };
  if (s.scheduleRemoved)
    return {
      label: "Backtermin planen",
      text: "Lege einen Backtermin fest, um die geplante Reife wieder im Blick zu haben.",
      route: "/session/planen",
      editor: null,
    };
  if (view.actualGroup === "bake")
    return {
      label: "Session abschließen",
      text: "Backen gestartet. Schließe deine Pizza-Session ab, wenn alle Pizzen fertig sind.",
      route: "/session",
      editor: null,
    };
  if (!s.actual.bulk)
    return {
      label: s.locked ? "Kochmodus fortsetzen" : "Teigzubereitung starten",
      text: "Bereite den Teig zu und bestätige anschließend den gemeinsamen Gärstart.",
      route: "/kochen",
      editor: null,
    };
  if (next.event && Date.parse(next.event.at) <= now && next.route === "/session")
    return {
      label: next.label,
      text: `${next.label}. Im Backplan bewusst bestätigen.`,
      route: `/session?event=${next.event.id}`,
      editor: null,
    };
  if (!measuredTemperature(s.monitor, "dough", now))
    return {
      label: "Teigtemperatur messen",
      text: "Miss die tatsächliche Teigtemperatur. Sie ergänzt die Einschätzung deines Teigs.",
      route: null,
      editor: "dough" as const,
    };
  const kind = view.actualId === "cold-bulk" || view.actualId === "cold-balls" ? "fridge" : "room";
  if (!measuredTemperature(s.monitor, kind, now))
    return {
      label: kind === "fridge" ? "Kühlschranktemperatur messen" : "Raumtemperatur messen",
      text: "Die tatsächliche Umgebung ist noch nicht gemessen. Der Planwert ist kein Messwert.",
      route: null,
      editor: kind,
    };
  const slot = view.actualGroup === "stock" ? "bulk" : view.actualGroup === "piece" ? "piece" : "bake";
  if (!s.monitor.checks.some((c) => c.slot === slot))
    return {
      label:
        slot === "bulk"
          ? "Stockgare überprüfen"
          : slot === "piece"
            ? "Stückgare überprüfen"
            : "Teig vor dem Backen prüfen",
      text:
        slot === "bulk"
          ? "Stockgare prüfen und eine freiwillige Beobachtung erfassen."
          : slot === "piece"
            ? "Teiglinge prüfen und eine freiwillige Beobachtung erfassen."
            : "Teig vor dem Backen prüfen und Beobachtung erfassen.",
      route: null,
      editor: slot,
    };
  return {
    label: "Zeitplan ansehen",
    text: "Zeitplan und Hinweise prüfen. Änderungen bleiben deine Entscheidung.",
    route: "/zeitplan",
    editor: null,
  };
}
