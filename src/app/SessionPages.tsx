import { QualityCue } from "./QualityCue";
import { flours } from "../core/quality/flours";
import { improvements } from "../core/quality/model";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { PageHeading } from "../components/PageHeading";
import { Icon } from "../components/Icon";
import { batchDisplay } from "../core/session/batches";
import { PhaseDial } from "../components/PhaseDial";
import { deviceProfiles, type DeviceId } from "../core/session/devices";
import {
  assertSession,
  createSession,
  sessionBatches,
  sessionIngredients,
  updateSessionPlan,
  type ActualPhase,
  type PizzaSession,
} from "../core/session/model";
import {
  nextSessionAction,
  preparationStart,
  recordActual,
  sessionTimeline,
  sessionWarning,
} from "../core/session/workflow";
import {
  createTeichnerSchedule,
  fermentationHours,
  parseBakeInput,
  scheduleNumberKeys,
  type SchedulePlan,
} from "../core/schedule/plan";
import { toLocalInput } from "../core/dough/calculations";
import { yeastHint } from "../core/dough/yeastCheck";
import { calendarEvents, sessionCalendar } from "../core/calendar/ics";
import { shoppingText } from "../core/shopping/list";
import { learnYeast, type YeastLearning } from "../core/learning/yeast";
import type { BakeNight } from "../core/bakeNight/model";
import type { PizzaEvening } from "../core/pizzaNight/model";
import { formulaIssues, type Formula, type NumericField } from "../core/dough/forno";
import { useDraftProtection } from "./useDraftProtection";
import type { SessionAccess } from "./sessionAccess";
export const amount = (n: number, digits = 1) =>
  n > 0 && n < 0.01 && digits === 2
    ? "< 0,01"
    : new Intl.NumberFormat("de-DE", { maximumFractionDigits: digits }).format(n);
export const sessionDate = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
export const errorText = (e: unknown) =>
  `Nicht gespeichert. ${e instanceof Error ? e.message : "Bitte erneut versuchen."}`;
export function DeviceSelect({
  value,
  change,
  disabled = false,
}: {
  value: DeviceId;
  change: (id: DeviceId) => void;
  disabled?: boolean;
}) {
  return (
    <label>
      Zubereitungsgerät
      <select
        aria-label="Zubereitungsgerät"
        value={value}
        disabled={disabled}
        onChange={(e) => change(e.target.value as DeviceId)}
      >
        {Object.entries(deviceProfiles).map(([id, profile]) => (
          <option key={id} value={id}>
            {profile.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function SessionIngredients({ session }: { session: PizzaSession }) {
  const i = sessionIngredients(session);
  return (
    <dl className="session-ingredients">
      {[
        ["Mehl", i.flour],
        ["Wasser", i.water],
        ["Salz", i.salt],
        [session.monitor.yeastKind === "instant" ? "Trockenhefe" : "Frischhefe", i.yeast],
      ].map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {Number(value) > 0 && Number(value) < 0.01 ? "< 0,01" : amount(Number(value), 2)} <small>g</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function SessionHero({ access }: { access: SessionAccess }) {
  const s = access.session!,
    f = s.monitor.formula;
  return (
    <section className="pizza-photo-hero" aria-label="Aktive Pizza-Session">
      <img src={`${import.meta.env.BASE_URL}food/fresh-dough.webp`} alt="Frisch zubereiteter Pizzateig" />
      <div>
        <p>
          Dein
          <br />
          Teig
        </p>
        <h1>
          {s.scheduleRemoved
            ? "Backtermin planen"
            : new Intl.DateTimeFormat("de-DE", { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(
                new Date(s.monitor.schedule.bakeAt),
              )}
        </h1>
        <span className="hero-chips">
          <span>
            <Icon name="pizza" />
            {f.count} Pizzen
          </span>
          <span>
            <Icon name="clock" />
            {amount(fermentationHours(s.monitor.schedule))} h Reife
          </span>
          <span>
            <Icon name="calculator" />
            {s.device === "manual" ? "Von Hand" : s.device.toUpperCase()}
          </span>
        </span>
      </div>
    </section>
  );
}
export function SessionDashboard({ access, legacy }: { access: SessionAccess; legacy: ReactNode }) {
  const s = access.session!,
    f = s.monitor.formula,
    next = nextSessionAction(s, access.now),
    events = sessionTimeline(s);
  const phase = s.completed
    ? "Abgeschlossen"
    : s.scheduleRemoved
      ? "Planung pausiert"
      : s.actual.bake
        ? "Pizza backen"
        : s.actual.acclimate
          ? "Akklimatisierung"
          : s.actual.balls
            ? "Stückgare"
            : s.actual.bulk
              ? "Stockgare"
              : "Teigzubereitung";
  const phaseKeys = ["preparation", "bulk", "balls", "acclimate", "bake"] as const;
  const phasePosition = Math.max(
    1,
    phaseKeys.reduce((position, key, i) => (s.actual[key] ? i + 1 : position), 1),
  );
  const completed = Object.keys(s.actual).filter((key) => key !== "preheat" && key !== "complete").length;
  return (
    <div className="experience-dashboard">
      <SessionHero access={access} />
      <section className="card current-phase">
        <div>
          <p className="section-kicker">Aktuelle Phase</p>
          <h2>{phase}</h2>
          <p className="muted">{next.event ? `Geplant: ${sessionDate(next.event.at)}` : next.label}</p>
        </div>
        {!s.scheduleRemoved && (
          <div className="phase-visual">
            <PhaseDial schedule={s.monitor.schedule} now={access.now} preparationStart={preparationStart(s)} compact />
            <span className="phase-number" aria-label={`Aktuelle Arbeitsphase ${phasePosition} von 5`}>
              {phasePosition}/5
            </span>
          </div>
        )}
        <Link className="button primary" to={next.route}>
          {!s.locked && !s.completed && !s.scheduleRemoved && <Icon name="play" />}
          {!s.locked && !s.completed && !s.scheduleRemoved && s.device !== "manual"
            ? `${s.device.toUpperCase()}-Kochmodus starten`
            : next.label}
          <Icon name="arrow" />
        </Link>
        <small className="phase-caption">Zeitbogen = Planzeit · {completed} Ausführung(en) bestätigt</small>
      </section>
      <dl className="session-metrics">
        <div>
          <dd>{amount(f.count * f.ballGrams)} g</dd>
          <dt>Gesamtteig</dt>
        </div>
        <div>
          <dd>{f.hydration} %</dd>
          <dt>Hydration</dt>
        </div>
        <div>
          <dd>{amount(f.ballGrams)} g</dd>
          <dt>Teigling</dt>
        </div>
      </dl>
      {sessionWarning(s, access.now) && <p className="session-note">{sessionWarning(s, access.now)}</p>}
      <section className="dashboard-backplan">
        <div className="card-heading">
          <h2>Dein Backplan</h2>
          <Link to="/session" aria-label="Teig öffnen">
            <Icon name="arrow" />
          </Link>
        </div>
        <SessionTimeline session={s} now={access.now} linked overview />
        <details className="prep-details">
          <summary>Vorbereitung & Chargenzeiten</summary>
          <SessionTimeline session={s} now={access.now} linked />
        </details>
        <p className="session-caption">
          {events.length ? "Plan und Ist bleiben getrennt." : "Noch kein Backtermin. Messungen bleiben erhalten."}
        </p>
      </section>
      <div className="experience-links">
        <Link to="/teig">
          <Icon name="wheat" />
          Rezept & Zutaten
          <Icon name="chevron" />
        </Link>
        <Link to="/reife-monitor">
          <Icon name="trend" />
          Teig prüfen
          <Icon name="chevron" />
        </Link>
        <Link to="/pizzaabend">
          <Icon name="pizza" />
          Pizzaabend
          <Icon name="chevron" />
        </Link>
      </div>
      {legacy}
    </div>
  );
}
export function BatchSummary({ session }: { session: PizzaSession }) {
  const b = batchDisplay(session);
  return (
    <div className="batch-summary">
      <strong>
        {b.count} {b.count === 1 ? "Charge" : "Chargen"} · Mengen je Charge
      </strong>
      <dl>
        {(["flour", "water", "salt", "yeast"] as const).map((key, i) => (
          <div key={key}>
            <dt>{["Mehl", "Wasser", "Salz", "Hefe"][i]}</dt>
            <dd>
              {amount(b[key].regular, 2)} g
              {b[key].extra > 0 && (
                <small>
                  {b[key].extra} Charge(n): {amount(b[key].adjusted, 2)} g
                </small>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="field-hint">
        Angezeigte 0,01-g-Schritte werden auf die Chargen verteilt; die Summe bleibt die auf 0,01 g gerundete
        Gesamtmenge. Für Hefe eine Feinwaage verwenden.
      </p>
    </div>
  );
}
const phaseLabel: Record<string, string> = {
  coldBulkHours: "Stockgare kalt (Std.)",
  coldBallHours: "Stückgare kalt (Std.)",
  acclimationHours: "Akklimatisierung (Std.)",
  bulkHours: "Stockgare im Raum (Std.)",
  coldHours: "Kühlschrankgare (Std.)",
  ballHours: "Stückgare im Raum (Std.)",
  mixMinutes: "Aktive Vorbereitung gesamt (Min.)",
  preheatMinutes: "Vorheizen (Min.)",
  roomC: "Raumtemperatur (°C)",
  fridgeC: "Kühlschranktemperatur (°C)",
};
export function SessionPlanner({
  access,
  initialFormula,
  initialSchedule,
}: {
  access: SessionAccess;
  initialFormula: Formula;
  initialSchedule: SchedulePlan | null;
}) {
  const navigate = useNavigate();
  const route = useLocation();
  const creating = new URLSearchParams(route.search).get("new") === "1";
  const [existing] = useState(() => (creating ? null : access.session));
  const [base] = useState(() =>
    existing
      ? structuredClone(existing)
      : createSession(
          initialFormula,
          initialSchedule ??
            createTeichnerSchedule(new Date(Math.ceil((Date.now() + 72 * 3600000) / 1800000) * 1800000).toISOString(), {
              mixMinutes: 20,
              roomC: 22,
              fridgeC: 4,
            }),
          access.state.defaultDevice,
        ),
  );
  const [draft, setDraft] = useState(() => structuredClone(base));
  const [step, setStep] = useState(() => (new URLSearchParams(route.search).get("reference") === "quality" ? 2 : 0));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [hasWindow, setHasWindow] = useState(!!base.bakeUntil);
  const [bake, setBake] = useState(toLocalInput(base.monitor.schedule.bakeAt));
  const [until, setUntil] = useState(base.bakeUntil ? toLocalInput(base.bakeUntil) : "");
  const dirty =
    !saved &&
    (JSON.stringify(base) !== JSON.stringify(draft) ||
      bake !== toLocalInput(base.monitor.schedule.bakeAt) ||
      until !== (base.bakeUntil ? toLocalInput(base.bakeUntil) : "") ||
      hasWindow !== !!base.bakeUntil);
  useDraftProtection(dirty, access.busy, dirty, access.editingChanged);
  const labels = ["Termin", "Menge", "Teig", "Plan", "Fertig"];
  const formula = draft.monitor.formula,
    schedule = draft.monitor.schedule;
  function patch(fn: (s: PizzaSession) => void) {
    setError("");
    setDraft((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }
  function numberField(label: string, key: NumericField) {
    return (
      <label key={key}>
        {label}
        <input
          type="number"
          step={key === "count" ? 1 : "any"}
          value={Number.isNaN(formula[key]) ? "" : formula[key]}
          onChange={(e) =>
            patch((s) => {
              s.monitor.formula[key] = e.target.value === "" ? NaN : Number(e.target.value);
            })
          }
        />
      </label>
    );
  }
  function validated() {
    const s = structuredClone(draft);
    s.name = s.name.trim();
    if (
      existing?.locked &&
      (JSON.stringify(s.monitor.formula) !== JSON.stringify(existing.monitor.formula) || s.device !== existing.device)
    )
      throw Error("Begonnene Rezeptur bleibt unverändert.");
    s.monitor.schedule.bakeAt = parseBakeInput(bake);
    s.bakeUntil = hasWindow && until ? parseBakeInput(until) : null;
    if (Object.keys(formulaIssues(s.monitor.formula)).length)
      throw Error("Bitte gültige Teigparameter eingeben (Menge, Gewicht, Hydration, Salz, Hefe und Mehl).");
    updateSessionPlan(s, s.monitor.formula, s.monitor.schedule, s.device);
    if (
      existing?.locked &&
      (s.monitor.yeastKind !== existing.monitor.yeastKind ||
        JSON.stringify(s.preparation) !== JSON.stringify(existing.preparation) ||
        s.recipe.id !== existing.recipe.id)
    )
      throw Error("Begonnene Rezeptur bleibt unverändert.");
    assertSession(s);
    return s;
  }
  let preview: PizzaSession | null = null;
  try {
    preview = validated();
  } catch {
    /* Validation appears on Next/Save, inputs remain editable. */
  }
  function next() {
    try {
      const s = validated();
      setDraft(s);
      setError("");
      setStep((n) => Math.min(4, n + 1));
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function save() {
    try {
      const s = validated();
      if (
        sessionWarning(s) &&
        !window.confirm(
          "Der Vorbereitungsbeginn liegt bereits in der Vergangenheit. Trotzdem mit diesem unveränderten Zeitplan speichern?",
        )
      )
        return;
      if (
        existing?.locked &&
        !window.confirm(
          "Den Plan dieser begonnenen Session ausdrücklich ändern? Ist-Zeiten und Beobachtungen bleiben erhalten.",
        )
      )
        return;
      await access.run(() =>
        existing
          ? access.repository.mutate(existing.id, base.revision, (current) => {
              const revision = current.revision;
              Object.assign(current, s, { revision });
            })
          : access.repository.create(s, access.state.activeId),
      );
      setSaved(true);
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  if (saved)
    return (
      <section className="card session-success" role="status">
        <Icon name="dough" />
        <h1>Dein Teigplan ist bereit.</h1>
        <p>Rezept, Zeitplan und Monitor sind gemeinsam auf diesem Gerät gespeichert.</p>
        <Link to="/session" className="button primary">
          Teig öffnen
          <Icon name="arrow" />
        </Link>
      </section>
    );
  return (
    <div className="session-planner">
      <div className="experience-topbar">
        <Link to={existing ? "/session" : "/"} aria-label="Planung verlassen">
          <Icon name="chevron" />
        </Link>
        <strong>{existing ? "Pizza-Session anpassen" : "Teig planen"}</strong>
        <span />
      </div>
      <ol className="planner-progress" aria-label="Planungsschritte">
        {labels.map((label, index) => (
          <li key={label} aria-current={step === index ? "step" : undefined} data-done={index < step}>
            <span>
              <Icon name={(["evening", "dough", "settings", "evening", "check"] as const)[index]} />
            </span>
            <small>{label}</small>
          </li>
        ))}
      </ol>
      <section className="card planner-body">
        <p className="section-kicker">Schritt {step + 1} von 5</p>
        <h1>
          {
            [
              "Wann möchtest du backen?",
              "Wie viel Pizza darf es sein?",
              "Dein Teig. Dein Geschmack.",
              "Dein Backplan steht.",
              "Alles bereit für deinen Abend.",
            ][step]
          }
        </h1>
        <fieldset disabled={access.busy} className="p3-fields">
          {step === 0 && (
            <>
              <div className="appointment-fields">
                <label className="appointment-picker">
                  <span className="appointment-row">
                    <Icon name="evening" />
                    <span>
                      <small>Backtermin</small>
                      <strong>
                        {Number.isFinite(Date.parse(bake))
                          ? new Intl.DateTimeFormat("de-DE", {
                              weekday: "long",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }).format(new Date(bake))
                          : "Backdatum wählen"}
                      </strong>
                    </span>
                    <Icon name="chevron" />
                  </span>
                  <span className="appointment-row">
                    <Icon name="clock" />
                    <span>
                      <small>Uhrzeit</small>
                      <strong>{bake.slice(11, 16) || "Uhrzeit wählen"}</strong>
                    </span>
                    <Icon name="chevron" />
                  </span>
                  <input
                    aria-label="Backbeginn"
                    type="datetime-local"
                    value={bake}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        /* Native focus remains available. */
                      }
                    }}
                    onChange={(e) => setBake(e.target.value)}
                  />
                </label>
              </div>
              <h2 className="optional-label">Optional</h2>
              <label className="window-toggle">
                <span>
                  Zeitraum für mehrere Pizzen<small>Mehrere Pizzen nacheinander backen</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Backzeitraum aktivieren"
                  checked={hasWindow}
                  onChange={(e) => {
                    setHasWindow(e.target.checked);
                    if (!e.target.checked) setUntil("");
                  }}
                />
              </label>
              {hasWindow && (
                <label>
                  Backen bis (optional)
                  <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
                </label>
              )}
              <details className="timezone-note">
                <summary>Ortszeit & Zeitumstellung</summary>
                <small className="field-hint">
                  Ortszeit: {Intl.DateTimeFormat().resolvedOptions().timeZone}.{" "}
                  {draft.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone &&
                    `Ursprüngliche Planungszone: ${draft.timeZone}. Termine werden hier in der aktuellen Ortszeit angezeigt.`}{" "}
                  Doppelte oder fehlende Uhrzeiten bei Zeitumstellung werden abgelehnt. Das Backfenster verlängert die
                  Gare nicht.
                </small>
              </details>
            </>
          )}
          {step === 1 && (
            <>
              <fieldset disabled={draft.locked} className="p3-fields">
                <div className="session-presets" aria-label="Pizzaanzahl voreinstellen">
                  {[2, 4, 6, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        patch((s) => {
                          s.monitor.formula.count = n;
                        })
                      }
                    >
                      {n} Pizzen
                    </button>
                  ))}
                </div>
                <div className="quantity-grid">
                  {numberField("Pizzen", "count")}
                  {numberField("Pro Teigling (g)", "ballGrams")}
                </div>
              </fieldset>
              <div className="session-total">
                <span>Gesamtteig</span>
                <strong>
                  {Number.isFinite(formula.count * formula.ballGrams) ? amount(formula.count * formula.ballGrams) : "—"}{" "}
                  g
                </strong>
              </div>
              {preview && <BatchSummary session={preview} />}
            </>
          )}
          {step === 2 && (
            <>
              <fieldset disabled={draft.locked} className="p3-fields">
                <label>
                  Rezept
                  <select
                    value={draft.recipe.id}
                    onChange={(e) =>
                      patch((s) => {
                        s.recipe.id = e.target.value as PizzaSession["recipe"]["id"];
                        if (s.recipe.id === "marcel-64") {
                          s.monitor.formula.hydration = 64;
                          s.monitor.formula.salt = 3;
                          s.monitor.formula.yeastPercent = 0.1;
                          s.monitor.yeastKind = "instant";
                        }
                      })
                    }
                  >
                    <option value="forno-autolyse">FORNO. · Autolyse</option>
                    <option value="marcel-64">Marcel · 64 % Hydration</option>
                  </select>
                </label>
                <label>
                  Mehlsorte
                  <input
                    list="quality-flours"
                    maxLength={80}
                    value={formula.flourProfile}
                    onChange={(e) =>
                      patch((s) => {
                        s.monitor.formula.flourProfile = e.target.value;
                      })
                    }
                  />
                </label>
                <div className="quantity-grid">
                  {numberField("Hydration (%)", "hydration")}
                  {numberField("Salz (% vom Mehl)", "salt")}
                </div>
                <details className="session-advanced">
                  <summary>Hefe & Autolyse anpassen</summary>
                  <label>
                    Hefeart
                    <select
                      value={draft.monitor.yeastKind}
                      onChange={(e) =>
                        patch((s) => {
                          s.monitor.yeastKind = e.target.value as "fresh" | "instant";
                        })
                      }
                    >
                      <option value="instant">Trockenhefe</option>
                      <option value="fresh">Frischhefe</option>
                    </select>
                  </label>
                  {numberField("Hefe (% vom Mehl)", "yeastPercent")}
                  <small>Hefeart wechseln ändert nicht automatisch den eingegebenen Anteil.</small>
                  <label>
                    Autolyse je Charge (Min.)
                    <input
                      type="number"
                      min="0"
                      max="240"
                      value={draft.preparation.autolyseMinutes}
                      onChange={(e) =>
                        patch((s) => {
                          s.preparation.autolyseMinutes = Number(e.target.value);
                        })
                      }
                    />
                  </label>
                </details>
                <YeastHint session={draft} />
                <LearnedYeast
                  access={access}
                  session={draft}
                  apply={(percent) =>
                    patch((s) => {
                      s.monitor.formula.yeastPercent = percent;
                    })
                  }
                />
                <DeviceSelect
                  value={draft.device}
                  change={(device) =>
                    patch((s) => {
                      s.device = device;
                    })
                  }
                />
              </fieldset>
              <label>
                Gärführung
                <select
                  value={schedule.method}
                  onChange={(e) =>
                    patch((s) => {
                      const settings = s.monitor.schedule;
                      s.monitor.schedule =
                        e.target.value === "cold-staged"
                          ? createTeichnerSchedule(settings.bakeAt, settings)
                          : {
                              version: 1,
                              method: e.target.value as "cold" | "direct",
                              bakeAt: settings.bakeAt,
                              bulkHours: 2,
                              coldHours: 24,
                              ballHours: 4,
                              mixMinutes: settings.mixMinutes,
                              preheatMinutes: 30,
                              roomC: settings.roomC,
                              fridgeC: settings.fridgeC,
                            };
                    })
                  }
                >
                  <option value="cold-staged">Teichner · 48 Stunden (anpassbar)</option>
                  <option value="direct">Direktführung · Raum</option>
                  <option value="cold">Bisherige Stockgare mit Kühlschrankphase</option>
                </select>
              </label>
              <details className="session-advanced">
                <summary>Gärphasen, Temperaturen & Planbudgets</summary>
                <label className="budget-choice">
                  <input
                    type="checkbox"
                    disabled={draft.locked}
                    checked={draft.preparation.workBudget === "per-batch"}
                    onChange={(e) =>
                      patch((s) => {
                        if (e.target.checked) s.preparation.workBudget = "per-batch";
                        else delete s.preparation.workBudget;
                      })
                    }
                  />
                  Aktive Arbeitszeit pro Charge planen
                </label>
                <p className="field-hint">
                  Bestandspläne behalten ihr bisheriges Gesamtbudget. Eine Umstellung wird erst ausdrücklich
                  gespeichert.
                </p>
                <div className="session-fields-grid">
                  {scheduleNumberKeys(schedule)
                    .filter((k) => !(schedule.method === "direct" && k === "coldHours"))
                    .map((key) => (
                      <label key={key}>
                        {key === "mixMinutes" && draft.preparation.workBudget === "per-batch"
                          ? "Aktive Arbeit pro Charge (Min.)"
                          : phaseLabel[key]}
                        <input
                          type="number"
                          step="any"
                          disabled={draft.locked && key === "mixMinutes"}
                          value={(schedule as unknown as Record<string, number>)[key]}
                          onChange={(e) =>
                            patch((s) => {
                              (s.monitor.schedule as unknown as Record<string, number>)[key] = Number(e.target.value);
                              if (key === "mixMinutes") {
                                s.preparation.beforeRestMinutes = Number(e.target.value) / 2;
                                s.preparation.afterRestMinutes = Number(e.target.value) / 2;
                              }
                            })
                          }
                        />
                      </label>
                    ))}
                </div>
              </details>
              <p className="field-hint">
                Reifezeit: {amount(fermentationHours(schedule))} Stunden. Aktive Vorbereitung ist ein Planbudget, keine
                vorgeschriebene Maschinen-Knetzeit. Autolyse und alle Chargen kommen zusätzlich vor die Gare.
              </p>
            </>
          )}
          <datalist id="quality-flours">
            {flours.map((f) => (
              <option key={f.id} value={f.name} />
            ))}
          </datalist>
          {step === 2 && (
            <details className="quality-plan-options">
              <summary>Optional: Qualitätsprofil & zusätzliche Ruhe</summary>
              <p>
                Referenz: Caputo Pizzeria, 64 % Wasser, 3 % Salz, 0,1 % Trockenhefe, 30 Min. Autolyse, 24/20/4 h bei 4
                °C Kühlschrank und 22 °C Raum. Zusätzlich 30 Min. gemeinsame Teigruhe und 10 Min.
                Qualitäts-Arbeitsbudget vor der Gare. Keine feste Knetzeit.
              </p>
              <button
                disabled={draft.locked || access.busy}
                onClick={() =>
                  patch((s) => {
                    s.monitor.formula = {
                      ...s.monitor.formula,
                      flourProfile: "Caputo Pizzeria",
                      hydration: 64,
                      salt: 3,
                      yeastPercent: 0.1,
                    };
                    s.monitor.yeastKind = "instant";
                    s.monitor.schedule = createTeichnerSchedule(s.monitor.schedule.bakeAt, {
                      mixMinutes: s.monitor.schedule.mixMinutes,
                      roomC: 22,
                      fridgeC: 4,
                    });
                    s.preparation.autolyseMinutes = 30;
                    s.preparation.qualityControl = { restMinutes: 30, workMinutes: 10 };
                    s.recipe = { id: "marcel-64", version: 1 };
                  })
                }
              >
                Referenzprofil in Entwurf übernehmen
              </button>
              <p>
                Bestehender Plan wird erst mit „Änderungen speichern“ ersetzt. Keine Aussage über die tatsächliche
                Frische deiner Hefe.
              </p>
              <label>
                Gemeinsame anfängliche Teigruhe (Min.)
                <input
                  type="number"
                  min="0"
                  max="120"
                  disabled={draft.locked}
                  value={draft.preparation.qualityControl?.restMinutes ?? 0}
                  onChange={(e) =>
                    patch((s) => {
                      s.preparation.qualityControl = {
                        workMinutes: s.preparation.qualityControl?.workMinutes ?? 10,
                        restMinutes: Number(e.target.value),
                      };
                    })
                  }
                />
              </label>
              <label>
                Gemeinsames Qualitäts-Arbeitsbudget (Min.)
                <input
                  type="number"
                  min="0"
                  max="120"
                  disabled={draft.locked}
                  value={draft.preparation.qualityControl?.workMinutes ?? 0}
                  onChange={(e) =>
                    patch((s) => {
                      s.preparation.qualityControl = {
                        restMinutes: s.preparation.qualityControl?.restMinutes ?? 0,
                        workMinutes: Number(e.target.value),
                      };
                    })
                  }
                />
              </label>
              <p className="field-hint">
                Beides liegt zusätzlich vor der Stockgare. Die Gärphasen bleiben unverändert 48 Stunden. Kein Budget
                wird ohne dein Speichern übernommen.
              </p>
            </details>
          )}
          {step === 3 && preview && (
            <>
              <p className="muted">Rückwärts geplant ab {sessionDate(preview.monitor.schedule.bakeAt)}.</p>
              {sessionWarning(preview, access.now) && (
                <p className="schedule-warning">{sessionWarning(preview, access.now)}</p>
              )}
              <YeastHint session={preview} />
              <SessionTimeline session={preview} now={access.now} />
            </>
          )}
          {step === 4 && preview && (
            <>
              {access.quality?.state?.next && (
                <aside className="session-note">
                  <strong>Für diesen Versuch vorgemerkt</strong>
                  <ul>
                    {access.quality.state.next.items.map((i) => (
                      <li key={i}>{improvements[i]}</li>
                    ))}
                  </ul>
                  <p>Im Qualitätsprotokoll nach dem Planen bewusst übernehmen; keine automatische Mengenänderung.</p>
                </aside>
              )}
              <label>
                Name deines Teigplans
                <input
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) =>
                    patch((s) => {
                      s.name = e.target.value;
                    })
                  }
                />
              </label>
              <div className="session-summary">
                <strong>{sessionDate(preview.monitor.schedule.bakeAt)}</strong>
                <p>
                  {formula.count} Pizzen à {amount(formula.ballGrams)} g · {amount(formula.count * formula.ballGrams)} g
                  Gesamtteig
                </p>
                <p>
                  {formula.flourProfile} · {formula.hydration} % Wasser · {amount(fermentationHours(schedule))} Std.
                  Gare
                </p>
                <p>
                  {deviceProfiles[draft.device].name} · {sessionBatches(preview).count} Charge(n)
                </p>
              </div>
              <SessionIngredients session={preview} />
              <BatchSummary session={preview} />
              <details>
                <summary>Zeitplan und nächster Schritt</summary>
                <SessionTimeline session={preview} now={access.now} />
              </details>
            </>
          )}
          {draft.locked && (
            <p className="session-note">
              Zubereitung begonnen. Rezeptur, Gerät und Autolyse sind eingefroren. Termine können bewusst neu geplant
              werden; Ist-Zeiten bleiben erhalten.
            </p>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error} Dein Entwurf bleibt erhalten.
          </p>
        )}
        <div className="planner-actions">
          <button
            disabled={access.busy}
            onClick={() => (step ? setStep((n) => n - 1) : navigate(existing ? "/session" : "/"))}
          >
            {step ? "Zurück" : "Abbrechen"}
          </button>
          {step < 4 ? (
            <button className="primary" disabled={access.busy} onClick={next}>
              Weiter
              <Icon name="arrow" />
            </button>
          ) : (
            <button className="primary" disabled={access.busy} onClick={() => void save()}>
              {existing ? "Änderungen speichern" : "Teigplan speichern"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
export function SessionTimeline({
  session: s,
  now,
  actions,
  linked = false,
  overview = false,
}: {
  session: PizzaSession;
  now: number;
  linked?: boolean;
  overview?: boolean;
  actions?: (key: ActualPhase) => void;
}) {
  const all = sessionTimeline(s),
    batches = all.filter((e) => e.batch !== undefined),
    first = batches[0],
    count = sessionBatches(s).count;
  // Reuse the existing overview projection: every batch shares one preparation window.
  const events = all
    .filter((e) => e.batch === undefined || e === first)
    .map((e) =>
      e === first
        ? {
            ...e,
            label: "Teigzubereitung",
            endsAt: all.find((e) => e.actualKey === "bulk")?.at ?? batches.at(-1)?.endsAt,
          }
        : e,
    );
  return (
    <ol className="session-timeline" aria-label="Session-Zeitplan">
      {events.map((event, index) => {
        const preparation = event.id === first?.id,
          at = event.actualKey ? s.actual[event.actualKey] : null;
        const done = preparation ? !!s.actual.bulk : !!at,
          current =
            (preparation && !!at && !s.actual.bulk) ||
            (Date.parse(event.at) <= now && (!event.endsAt || now < Date.parse(event.endsAt)));
        const label = overview
          ? ((
              {
                bulk: "Stockgare",
                "cold-bulk": "Stockgare · kalt",
                balls: "Teiglinge portionieren",
                "cold-balls": "Portionieren · Stückgare",
                acclimate: "Akklimatisierung",
                preheat: "Pizzaofen vorheizen",
                bake: "Pizza backen",
              } as Record<string, string>
            )[event.id] ?? event.label)
          : event.label;
        return (
          <li key={event.id} data-state={done ? "done" : current ? "current" : "future"}>
            <span className="session-time-node">{done ? "✓" : String(index + 1).padStart(2, "0")}</span>
            <div>
              <h3>
                {linked ? (
                  <Link to={`/session?event=${event.id}`}>
                    {label}
                    <Icon name="chevron" />
                  </Link>
                ) : (
                  label
                )}
              </h3>
              {preparation && (
                <p className="batch-plan-count">
                  {count} {count === 1 ? "Charge" : "Chargen"} · ein Zubereitungsblock
                </p>
              )}
              <time dateTime={event.at}>
                Plan · {sessionDate(event.at)}
                {event.endsAt && ` – ${sessionDate(event.endsAt)}`}
              </time>
              {event.temperatureC !== undefined && !overview && <small>{event.temperatureC} °C geplant</small>}
              {at && (
                <strong className="session-actual">
                  Ist · {sessionDate(at)}
                  {Date.parse(at) !== Date.parse(event.at) && " · Abweichung zum Plan"}
                </strong>
              )}
              {actions && event.actualKey && (event.actualKey !== "preparation" || !!at) && !s.completed && (
                <button className="quiet" onClick={() => actions(event.actualKey!)}>
                  {at ? "Ist-Zeit korrigieren" : "Ausführung bestätigen"}
                </button>
              )}
              {preparation && (
                <details className="batch-plan-details">
                  <summary>Chargendetails anzeigen</summary>
                  <p className="field-hint">
                    Ein Zubereitungsblock bis zur gemeinsamen Stockgare. Die folgenden Zeiten sind die unveränderten
                    Planbudgets je Charge.
                  </p>
                  <ol aria-label="Einzelne Chargenschritte">
                    {batches.map((batch) => (
                      <li key={batch.id}>
                        <strong>{batch.label}</strong>
                        <time dateTime={batch.at}>
                          {sessionDate(batch.at)}
                          {batch.endsAt && ` – ${sessionDate(batch.endsAt)}`}
                        </time>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
export function SessionDetail({
  access,
  view = "overview",
  evening,
}: {
  access: SessionAccess;
  view?: "overview" | "recipe" | "timeline";
  evening?: PizzaEvening | null;
}) {
  const s = access.session!,
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [actualKey, setActualKey] = useState<ActualPhase | null>(null),
    [actualAt, setActualAt] = useState(""),
    [actualOriginal, setActualOriginal] = useState("");
  const navigate = useNavigate();
  const selectedEvent = new URLSearchParams(useLocation().search).get("event");
  useDraftProtection(!!actualKey, access.busy, !!actualKey, access.editingChanged);
  function openActual(key: ActualPhase) {
    const iso = s.actual[key] ?? new Date().toISOString();
    setActualKey(key);
    setActualOriginal(iso);
    setActualAt(toLocalInput(iso));
  }
  useEffect(() => {
    if (selectedEvent) {
      const event = sessionTimeline(s).find((e) => e.id === selectedEvent);
      if (event?.actualKey) openActual(event.actualKey);
    }
  }, [selectedEvent, s.id]);
  async function act(fn: (current: PizzaSession) => void) {
    setError("");
    setNotice("");
    try {
      await access.run(() => access.repository.mutate(s.id, s.revision, fn));
      setNotice("Lokal gespeichert.");
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  }
  async function removeDate() {
    if (
      !window.confirm(
        "Backtermin löschen? Geplante Schritte werden ausgeblendet und der Monitor pausiert. Rezeptur, Kochfortschritt und Beobachtungen bleiben erhalten.",
      )
    )
      return;
    await act((current) => {
      current.scheduleRemoved = true;
      current.bakeUntil = null;
    });
  }
  async function removeSession() {
    if (
      !window.confirm(
        "Diese Pizza-Session endgültig löschen? Ihre Koch- und Monitordaten werden entfernt. Belagrezepte, Pizzaabend und Altbestand bleiben erhalten.",
      )
    )
      return;
    try {
      await access.run(() => access.repository.remove(s.id, s.revision));
      navigate("/");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <PageHeading
        title={view === "recipe" ? "Rezept & Zutaten" : view === "timeline" ? "Dein Zeitplan" : s.name}
        description="Deine Rezeptur und dein Ablauf."
      />
      {view === "overview" && <SessionHero access={access} />}
      {s.scheduleRemoved && (
        <section className="card">
          <h2>Backtermin planen</h2>
          <p>Der Monitor pausiert. Bisherige Planung und Beobachtungen bleiben erhalten.</p>
          <Link className="button primary" to="/session/planen">
            Backtermin planen
          </Link>
        </section>
      )}
      {view !== "timeline" && (
        <section className="card">
          <div className="card-heading">
            <h2>Deine Rezeptur</h2>
            {!s.completed && (
              <Link className="text-link" to="/session/planen">
                {s.locked ? "Plan bearbeiten" : "Anpassen"}
                <Icon name="edit" />
              </Link>
            )}
          </div>
          <p>
            {s.monitor.formula.count} Pizzen à {amount(s.monitor.formula.ballGrams)} g · {s.monitor.formula.hydration} %
            Wasser
          </p>
          <p className="muted">
            {s.monitor.formula.flourProfile} · {deviceProfiles[s.device].name} · {sessionBatches(s).count} Charge(n)
          </p>
          <SessionIngredients session={s} />
          {view === "recipe" && <ShoppingCard session={s} evening={evening ?? null} />}
          <Link className="button primary" to="/kochen">
            {s.locked ? "Kochmodus öffnen" : "Zubereitung starten"}
            <Icon name="arrow" />
          </Link>
        </section>
      )}
      {view !== "recipe" && !s.scheduleRemoved && (
        <section className="card">
          <div className="card-heading">
            <h2>Plan & tatsächlicher Verlauf</h2>
            {!s.completed && (
              <Link className="text-link" to="/session/planen">
                Anpassen
              </Link>
            )}
          </div>
          <p className="field-hint">
            Erledigt wird erst nach deiner Bestätigung gespeichert. Abweichungen verschieben den Plan nicht automatisch.
          </p>
          {selectedEvent && (
            <p className="session-note">
              Ausgewählt: {sessionTimeline(s).find((e) => e.id === selectedEvent)?.label ?? "Backplan"}. Bestätige oder
              korrigiere die Ausführung im Zeitplan.
            </p>
          )}
          <SessionTimeline session={s} now={access.now} actions={openActual} />
          <CalendarExport session={s} now={access.now} />
          {!s.completed && <button onClick={() => openActual("complete")}>Session abschließen</button>}
        </section>
      )}
      {actualKey && (
        <section className="card" aria-label="Tatsächliche Ausführung">
          <h2>{actualKey === "complete" ? "Session abschließen" : "Ausführung bestätigen / korrigieren"}</h2>
          <label>
            Ist-Zeit
            <input type="datetime-local" value={actualAt} onChange={(e) => setActualAt(e.target.value)} />
          </label>
          <div className="p3-actions">
            <button
              className="primary"
              disabled={access.busy}
              onClick={() =>
                void (async () => {
                  if (
                    await act((current) =>
                      recordActual(
                        current,
                        actualKey,
                        actualAt === toLocalInput(actualOriginal) ? actualOriginal : parseBakeInput(actualAt),
                      ),
                    )
                  )
                    setActualKey(null);
                })()
              }
            >
              Ist-Zeit speichern
            </button>
            <button disabled={access.busy} onClick={() => setActualKey(null)}>
              Abbrechen
            </button>
          </div>
        </section>
      )}
      {!s.scheduleRemoved && (s.actual.balls || s.locked) && (
        <Link className="button primary" to="/backabend">
          Backabend öffnen
          <Icon name="pizza" />
        </Link>
      )}
      <QualityCue access={access} kind={s.actual.balls ? "bake" : "portion"} />
      <Link className="button" to="/qualitaet?tab=lab">
        Backprotokoll & Dough Lab
      </Link>
      <div className="session-management">
        {s.completed && (
          <Link className="button primary" to="/session/planen?new=1">
            Neuen Teig planen
          </Link>
        )}
        <Link to="/reife-monitor" className="button">
          Reifemonitor
          <Icon name="trend" />
        </Link>
        {!s.scheduleRemoved && !s.completed && (
          <button disabled={access.busy || !!actualKey} onClick={() => void removeDate()}>
            Backtermin löschen
          </button>
        )}
        <button disabled={access.busy || !!actualKey} onClick={() => void removeSession()}>
          Teigplan löschen
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}

/** Plausibility of yeast share vs. planned fermentation; shown only outside the guideline corridor. */
function YeastHint({ session }: { session: PizzaSession }) {
  const { formula, schedule, yeastKind } = session.monitor;
  if (Object.keys(formulaIssues(formula)).length) return null;
  let hint: string | null = null;
  try {
    hint = yeastHint(formula.yeastPercent, yeastKind, schedule);
  } catch {
    return null;
  }
  return hint ? (
    <p className="schedule-warning yeast-hint" role="note">
      {hint}
    </p>
  ) : null;
}

/** Hands the remaining plan to the phone's calendar as an .ics file with alarms. */
export function CalendarExport({ session, now }: { session: PizzaSession; now: number }) {
  const count = calendarEvents(session, now).length;
  if (!count) return null;
  function download() {
    const blob = new Blob([sessionCalendar(session, Date.now())], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "forno-teigplan.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="calendar-export">
      <button type="button" onClick={download}>
        <Icon name="clock" />
        In Kalender übernehmen
      </button>
      <p className="field-hint">
        {count} {count === 1 ? "Termin" : "Termine"} mit Erinnerung für deinen Kalender. Nach Änderungen am Plan erneut
        übernehmen und die alten Termine im Kalender löschen.
      </p>
    </div>
  );
}

/** Shopping list from the frozen recipe plus the pizza-night toppings; shared as plain text. */
export function ShoppingCard({ session, evening }: { session: PizzaSession; evening: PizzaEvening | null }) {
  const [shown, setShown] = useState(false),
    [status, setStatus] = useState("");
  const text = shoppingText(session, evening);
  async function share() {
    setStatus("");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Einkaufsliste", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus("Einkaufsliste kopiert.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setShown(true);
      setStatus("Teilen nicht möglich – hier ist die Liste zum Abschreiben.");
    }
  }
  return (
    <div className="shopping-card">
      <div className="p3-actions">
        <button type="button" onClick={() => void share()}>
          <Icon name="download" />
          Einkaufsliste teilen
        </button>
        <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)}>
          {shown ? "Liste ausblenden" : "Liste anzeigen"}
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      {shown && <pre className="shopping-text">{text}</pre>}
    </div>
  );
}

const yeastPercent = (n: number) => new Intl.NumberFormat("de-DE", { maximumSignificantDigits: 2 }).format(n);

/**
 * Lernender Teig: suggestion from the user's own finished doughs. Shown with its evidence and applied
 * only when the user taps "Übernehmen"; saving the plan stays a separate, explicit step.
 */
export function LearnedYeast({
  access,
  session,
  apply,
}: {
  access: SessionAccess;
  session: PizzaSession;
  apply: (percent: number) => void;
}) {
  const [nights, setNights] = useState<BakeNight[] | null>(access.bakeNights ? null : []);
  useEffect(() => {
    let active = true;
    void access.bakeNights?.load().then((r) => active && setNights(r.state?.nights ?? []));
    return () => {
      active = false;
    };
  }, [access.bakeNights]);
  if (!nights || session.locked || Object.keys(formulaIssues(session.monitor.formula)).length) return null;
  let result: YeastLearning;
  try {
    result = learnYeast(session, access.state.sessions, access.quality?.state?.records ?? [], nights, access.now);
  } catch {
    return null;
  }
  const kind = session.monitor.yeastKind === "fresh" ? "Frischhefe" : "Trockenhefe";
  const evidence =
    result.kind === "learning" ? null : (
      <details className="learned-evidence">
        <summary>Worauf das beruht ({result.evidence.length} Teige)</summary>
        <ul>
          {result.evidence.map((e) => (
            <li key={e.sessionId}>
              <strong>{e.name}</strong> ·{" "}
              {e.score <= -0.25 ? "eher untergärig" : e.score >= 0.25 ? "eher übergärig" : "Gare passte"} ·{" "}
              {e.sources.join(", ")}
              {e.measuredTemperatures && " · gemessene Temperaturen berücksichtigt"}
            </li>
          ))}
        </ul>
      </details>
    );
  return (
    <section className="learned-yeast" aria-label="Lernender Teig">
      <p className="section-kicker">
        <Icon name="sprout" /> Lernender Teig
      </p>
      {result.kind === "learning" && (
        <p>
          Noch zu wenig Erfahrung: {result.evaluated} von {result.needed} bewerteten Teigen. Bewerte Reife-Checks,
          Teigqualität oder den Backabend – dann schlägt FORNO. dir einen persönlichen Hefeanteil vor.
        </p>
      )}
      {result.kind === "inconsistent" && (
        <p>
          Deine bisherigen Teige widersprechen sich zu stark für einen Vorschlag. Mehr Bewertungen unter ähnlichen
          Bedingungen machen das Bild klarer.
        </p>
      )}
      {result.kind === "confirmed" && (
        <p>
          Dein Hefeanteil passt zu deinen bisherigen Teigen (Erfahrungswert etwa {yeastPercent(result.suggestedPercent)}{" "}
          % {kind}).
        </p>
      )}
      {result.kind === "suggestion" && (
        <>
          <p>
            Aus deinen bisherigen Teigen: eher <strong>{yeastPercent(result.suggestedPercent)} %</strong> {kind} statt{" "}
            {yeastPercent(result.currentPercent)} % für diesen Zeitplan. Einschätzung: {result.confidence}, grob auf
            zwei Stellen gerundet.
          </p>
          <button type="button" onClick={() => apply(result.suggestedPercent)}>
            {yeastPercent(result.suggestedPercent)} % übernehmen
          </button>
          <p className="field-hint">Übernommen wird erst in diesen Entwurf; gespeichert erst mit deinem Speichern.</p>
        </>
      )}
      {evidence}
    </section>
  );
}
