import { useEffect, useState, type FormEvent } from "react";
import { PageHeading } from "../components/PageHeading";
import { ScheduleTimeline } from "./ScheduleTimeline";
export { formatScheduleTime } from "./ScheduleTimeline";
import { toLocalInput } from "../core/dough/calculations";
import {
  calculateSchedule,
  createSchedule,
  createTeichnerSchedule,
  fermentationHours,
  nextScheduleSteps,
  parseBakeInput,
  scheduleIssues,
  scheduleNumberKeys,
  scheduleRanges,
  scheduleWarning,
  type ScheduleNumber,
  type SchedulePlan,
} from "../core/schedule/plan";

const labels: Record<ScheduleNumber, string> = {
  bulkHours: "Stockgare im Raum",
  coldHours: "Kühlschrankphase",
  ballHours: "Stückgare im Raum",
  coldBulkHours: "Stockgare im Kühlschrank",
  coldBallHours: "Stückgare im Kühlschrank",
  acclimationHours: "Akklimatisierung im Raum",
  mixMinutes: "Mischen und Kneten",
  preheatMinutes: "Ofen vorheizen",
  roomC: "Raumtemperatur",
  fridgeC: "Kühlschranktemperatur",
};
type Props = {
  saved: SchedulePlan | null;
  loadError: string;
  save: (plan: SchedulePlan) => Promise<void>;
  remove: (expected: SchedulePlan) => Promise<void>;
  hasMonitor: boolean;
  busy: boolean;
  now: number;
  editingChanged: (editing: boolean) => void;
};
function phaseDraft(plan: SchedulePlan): Partial<Record<ScheduleNumber, string>> {
  return Object.fromEntries(
    scheduleNumberKeys(plan).map((key) => [key, String(Reflect.get(plan, key)).replace(".", ",")]),
  );
}
export function SchedulePage({ saved, loadError, save, remove, hasMonitor, busy, now, editingChanged }: Props) {
  const [original] = useState(() => {
    const initial = createSchedule(now);
    return saved ?? createTeichnerSchedule(initial.bakeAt, initial);
  });
  const [base, setBase] = useState(original);
  const [dateInput, setDateInput] = useState(() => toLocalInput(base.bakeAt));
  const [draft, setDraft] = useState(() => phaseDraft(base));
  const [cleared, setCleared] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");
  const numbers = Object.fromEntries(
    scheduleNumberKeys(base).map((key) => {
      const value = draft[key] ?? "";
      return [key, /^\d+(?:[.,]\d+)?$/.test(value.trim()) ? Number(value.trim().replace(",", ".")) : NaN];
    }),
  );
  const candidate: SchedulePlan = { ...base, ...numbers };
  let dateError = "";
  if (base.version === 2) {
    try {
      candidate.bakeAt = parseBakeInput(dateInput);
    } catch (error) {
      dateError = error instanceof Error ? error.message : "Gültigen Backtermin wählen.";
    }
  }
  const issues = scheduleIssues(candidate);
  if (dateError) issues.bakeAt = dateError;
  const valid = !Object.keys(issues).length;
  const dirty =
    !!dateError ||
    !saved ||
    (Object.keys(candidate) as (keyof SchedulePlan)[]).some((key) => candidate[key] !== saved[key]);
  useEffect(() => {
    editingChanged(!cleared && !loadError && dirty);
    return () => editingChanged(false);
  }, [cleared, dirty, loadError, editingChanged]);
  function changed() {
    setNotice("");
    setSaveError("");
  }
  function useTeichner() {
    changed();
    const next = createTeichnerSchedule(base.bakeAt, base);
    setBase(next);
    setDraft((previous) => ({
      ...phaseDraft(next),
      mixMinutes: previous.mixMinutes,
      roomC: previous.roomC,
      fridgeC: previous.fridgeC,
    }));
  }
  function reset() {
    const plan = saved ?? original;
    setBase(plan);
    setDraft(phaseDraft(plan));
    setDateInput(toLocalInput(plan.bakeAt));
    changed();
  }
  function field(key: ScheduleNumber, unit: string) {
    const [min, max] = scheduleRanges[key];
    return (
      <label className="number-field" htmlFor={`schedule-${key}`}>
        <span>{labels[key]}</span>
        <span className="input-line">
          <input
            id={`schedule-${key}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft[key] ?? ""}
            aria-invalid={!!issues[key]}
            aria-describedby={`schedule-${key}-hint${issues[key] ? ` schedule-${key}-error` : ""}`}
            onChange={(event) => {
              setDraft((previous) => ({ ...previous, [key]: event.target.value }));
              changed();
            }}
          />
          <span className="unit">{unit}</span>
        </span>
        <small className="field-hint" id={`schedule-${key}-hint`}>
          {min}–{max} {unit}
        </small>
        {issues[key] && (
          <small className="error" id={`schedule-${key}-error`}>
            {issues[key]}
          </small>
        )}
      </label>
    );
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || loadError || candidate.version !== 2) return;
    setSaveError("");
    setNotice("");
    try {
      await save(candidate);
      setNotice("Zeitplan auf diesem Gerät gespeichert.");
    } catch {
      setSaveError(
        "Der Zeitplan konnte nicht gespeichert werden. Deine bisherigen Daten bleiben erhalten. Bitte erneut versuchen.",
      );
    }
  }
  async function deleteSaved() {
    if (
      !saved ||
      busy ||
      !window.confirm(
        "Backtermin und zugehörige geplante Schritte wirklich löschen? Ungespeicherte Zeitplanänderungen werden verworfen. Rezeptur, Pizzaabend und Monitor-Messungen bleiben erhalten.",
      )
    )
      return;
    setSaveError("");
    setNotice("");
    try {
      await remove(saved);
      setCleared(true);
      setNotice("Backtermin gelöscht.");
    } catch (error) {
      setSaveError(
        `Nicht gelöscht. Dein Zeitplan und Entwurf bleiben erhalten. ${error instanceof Error ? error.message : "Bitte erneut versuchen."}`,
      );
    }
  }
  if (cleared)
    return (
      <>
        <PageHeading title="Zeitplan" description="Dein nächster Pizzaabend beginnt mit einem Backtermin." />
        <section className="card schedule-empty">
          <h2>Kein Backtermin gespeichert</h2>
          <p role="status">{notice}</p>
          {hasMonitor && <p>Dein Reifemonitor ist pausiert. Seine bisherige Planung und Messungen bleiben erhalten.</p>}
          <button
            className="primary"
            onClick={() => {
              const initial = createSchedule(now);
              const fresh = createTeichnerSchedule(initial.bakeAt, initial);
              setBase(fresh);
              setDateInput(toLocalInput(fresh.bakeAt));
              setDraft(phaseDraft(fresh));
              setCleared(false);
              changed();
            }}
          >
            Backtermin planen
          </button>
        </section>
      </>
    );
  const steps = valid ? calculateSchedule(candidate) : [];
  const next = valid ? nextScheduleSteps(candidate, now) : [];
  const warning = valid ? scheduleWarning(candidate, now) : null;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <>
      <PageHeading title="Zeitplan" description="Teichner · 48 Stunden. Vom Backtermin rückwärts planen." />
      {saved && !loadError && (
        <section className="card schedule-manage">
          <div>
            <h2>Gespeicherter Backtermin</h2>
            <p>Termin und geplante Schritte entfernen. Andere Daten bleiben erhalten.</p>
          </div>
          <button className="destructive" type="button" disabled={busy} onClick={() => void deleteSaved()}>
            Backtermin löschen
          </button>
          {hasMonitor && (
            <p className="field-hint">
              Der aktive Reifemonitor wird danach pausiert; seine Messungen werden nicht gelöscht.
            </p>
          )}
          {saveError.startsWith("Nicht gelöscht.") && (
            <p className="error" role="alert">
              {saveError}
            </p>
          )}
        </section>
      )}
      {loadError ? (
        <section className="card" role="alert">
          <h2>Zeitplan nicht verfügbar</h2>
          <p>{loadError}</p>
        </section>
      ) : (
        <>
          <div className="calculator-layout schedule-layout">
            <form className="card schedule-form" onSubmit={(event) => void submit(event)} noValidate>
              <fieldset className="schedule-controls" disabled={busy}>
                <div className="card-heading">
                  <h2>{base.version === 2 ? "Teichner · 48 Stunden" : "Bisheriger Zeitplan"}</h2>
                </div>
                {base.version === 1 && (
                  <>
                    <p>
                      Dein bisheriger Ablauf bleibt unverändert und ist weiterhin im Zeitstrahl lesbar. Für neue
                      Planungen verwenden wir ausschließlich Teichner.
                    </p>
                    <button type="button" disabled={busy} onClick={useTeichner}>
                      Teichner · 48 Stunden verwenden
                    </button>
                    <p className="field-hint">
                      Die Umstellung ist zunächst nur eine Vorschau. Dein bisheriger Plan wird erst mit Speichern
                      ersetzt.
                    </p>
                  </>
                )}
                <label className="schedule-date" htmlFor="schedule-bakeAt">
                  Backdatum und Uhrzeit
                  <input
                    id="schedule-bakeAt"
                    type="datetime-local"
                    disabled={base.version === 1 || busy}
                    value={dateInput}
                    aria-invalid={!!issues.bakeAt}
                    aria-describedby={`schedule-zone${issues.bakeAt ? " schedule-date-error" : ""}`}
                    onChange={(event) => {
                      setDateInput(event.target.value);
                      changed();
                    }}
                  />
                </label>
                <p id="schedule-zone" className="field-hint">
                  Alle Zeiten in deiner Gerätezeitzone: {zone}.
                </p>
                {issues.bakeAt && (
                  <p id="schedule-date-error" className="error">
                    {issues.bakeAt}
                  </p>
                )}
                {base.version === 2 && (
                  <>
                    <div className="schedule-fields">
                      {field("coldBulkHours", "Std.")}
                      {field("coldBallHours", "Std.")}
                      {field("acclimationHours", "Std.")}
                    </div>
                    <p className="field-hint">
                      {valid
                        ? `Gärphasen: ${new Intl.NumberFormat("de-DE").format(fermentationHours(candidate))} Stunden.`
                        : "Bitte die Phasendauern prüfen."}{" "}
                      Teichner setzt 24 + 20 + 4 = 48 Stunden; geänderte Dauern passen die Gesamtzeit an. Die gesamte
                      Vorbereitung liegt zusätzlich davor. Portionieren ist der Übergang zur kalten Stückgare ohne
                      zusätzliche Dauer.
                    </p>
                    <details className="pro">
                      <summary>Kneten, Vorheizen und Temperaturen</summary>
                      <p className="field-hint">
                        Vorbereitungszeit für alle Chargen, Handarbeit und Zusammenführen einplanen. Autolyse, Chargen
                        und Handarbeit gehören zur gesamten Vorbereitung; Geräteintervalle sind nicht als Rezeptvorgabe
                        bestätigt.
                      </p>
                      <div className="schedule-fields">
                        {field("mixMinutes", "Min.")}
                        {field("preheatMinutes", "Min.")}
                        {field("roomC", "°C")}
                        {field("fridgeC", "°C")}
                      </div>
                    </details>
                  </>
                )}
                <p className="precision-note">
                  Die Zeiten sind deine Vorgaben, keine automatische Gärprognose. Mehl, Hefe und tatsächlicher
                  Teigzustand beeinflussen die Reife. Die Hefemenge im Rechner bleibt unverändert.
                </p>
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy || base.version === 1 || !valid || !dirty}
                >
                  {saved ? "Änderungen speichern" : "Zeitplan speichern"}
                </button>
                {saved && dirty && (
                  <button type="button" disabled={busy} onClick={reset}>
                    Gespeicherten Plan wiederherstellen
                  </button>
                )}
                <p className="field-hint">Änderungen werden erst mit Speichern übernommen.</p>
                {notice && (
                  <p role="status" className="save-status">
                    {notice}
                  </p>
                )}
                {saveError && !saveError.startsWith("Nicht gelöscht.") && (
                  <p role="alert" className="error">
                    {saveError}
                  </p>
                )}
              </fieldset>
            </form>
            <section className="card schedule-preview" aria-labelledby="schedule-preview-title">
              <div className="card-heading">
                <h2 id="schedule-preview-title">{dirty ? "Vorschau deiner Schritte" : "Deine geplanten Schritte"}</h2>
              </div>
              {valid ? (
                <>
                  {warning && (
                    <p className="schedule-warning" role="status">
                      {warning}
                    </p>
                  )}
                  <ScheduleTimeline steps={steps} next={next} />
                  <p className="field-hint">
                    Vorheizen kann sich mit der Gare überschneiden. Geplante Zeiten bestätigen keine tatsächlich
                    ausgeführten Arbeitsschritte.
                  </p>
                </>
              ) : (
                <p role="status" className="muted">
                  Bitte korrigiere die markierten Eingaben, um den Zeitplan zu sehen.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
