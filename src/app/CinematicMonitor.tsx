import type { QualityAccess } from "./qualityAccess";
import { qualityAssessment } from "../core/quality/model";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { MonitorSheet } from "../components/MonitorSheet";
import { TemperatureChart } from "../components/TemperatureChart";
import { CheckEditor, TemperatureEditor, SharedTemperatures, type MonitorAccess } from "./MaturityPage";
import {
  fermentationView,
  compactTime,
  measuredTemperature,
  phaseEvidence,
  phaseName,
  checkDescription,
  monitorAction,
  type FermentPhase,
  type FermentGroup,
} from "./fermentationView";
import { checkSuggestions } from "../core/maturity/forecast";
import type { CheckSlot, TemperatureEvent } from "../core/maturity/model";
import type { PizzaSession } from "../core/session/model";
const number = (n: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(n);
const clockTime = (at: string) =>
  new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(at));
const short = (at: string) =>
  new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at));
const icons = { preparation: "dough", stock: "layers", piece: "balls", bake: "pizza" } as const;
type Sheet = "measurements" | "forecast" | FermentGroup | null;
type Editor =
  | { kind: "temperature"; original: TemperatureEvent | null; defaultKind: TemperatureEvent["kind"] }
  | { kind: "check"; slot: CheckSlot }
  | null;
function FermentationRing({ session, now }: { session: PizzaSession; now: number }) {
  const v = fermentationView(session, now),
    id = useId().replaceAll(":", "");
  return (
    <div className="fermentation-ring">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--ferment-ring-start)" />
            <stop offset="1" stopColor="var(--ferment-ring-end)" />
          </linearGradient>
        </defs>
        <circle className="ferment-track" cx="100" cy="100" r="86" />
        <circle
          className="ferment-elapsed"
          cx="100"
          cy="100"
          r="86"
          pathLength="100"
          stroke={`url(#${id})`}
          strokeDasharray="100"
          strokeDashoffset={100 - v.clock.fraction * 100}
        />
      </svg>
      <div className="ferment-ring-center">
        <Icon name={v.clock.selected.id === "bake" ? "pizza" : "dough"} />
        <strong>{v.clock.selected.id === "bake" ? "Termin" : compactTime(v.clock.remaining)}</strong>
        <span>
          {v.clock.selected.id === "bake"
            ? "laut Plan erreicht"
            : v.clock.before
              ? "bis zum Planstart"
              : "bis Planphasenende"}
        </span>
      </div>
      <span
        className="sr-only"
        role="progressbar"
        aria-label="Zeitlicher Phasenfortschritt"
        aria-valuemin={0}
        aria-valuemax={Math.max(1, Math.ceil(v.clock.duration / 60000))}
        aria-valuenow={v.clock.duration ? Math.floor(v.clock.elapsed / 60000) : v.clock.fraction}
        aria-valuetext={`${v.plannedLabel}: ${compactTime(v.clock.remaining)} ${v.clock.before ? "bis Planstart" : "laut Plan verbleibend"}. Keine Messung der biologischen Teigreife.`}
      />
    </div>
  );
}
function PhaseDetails({
  phase,
  session,
  now,
  measure,
}: {
  phase: FermentPhase;
  session: PizzaSession;
  now: number;
  measure: (kind: TemperatureEvent["kind"]) => void;
}) {
  const evidence = phaseEvidence(session.monitor, phase, now),
    future = phase.steps.find((s) => s.id === "acclimate" && !session.actual.acclimate) ?? phase.steps[0];
  const action =
    phase.id === "preparation"
      ? "/kochen"
      : phase.id === "stock"
        ? `/session?event=${session.monitor.schedule.version === 2 ? "cold-balls" : "balls"}`
        : phase.id === "piece"
          ? `/session?event=${future.id === "acclimate" ? "acclimate" : "bake"}`
          : "/session?event=bake";
  return (
    <div className="phase-details">
      <p className="cinema-caption">
        {phase.state === "done"
          ? "Durch bestätigten Phasenwechsel abgeschlossen"
          : phase.state === "current"
            ? "Tatsächlich zuletzt bestätigte Phase"
            : "Geplante Phase · Ausführung nicht bestätigt"}
      </p>
      <dl className="phase-detail-times">
        {[
          ["Geplanter Beginn", phase.plannedStart],
          ["Tatsächlicher Beginn", phase.actualStart],
          ["Geplantes Ende", phase.plannedEnd],
          ["Tatsächliches Ende", phase.actualEnd],
        ].map(([label, at]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {at ? (
                <time dateTime={at}>{short(at)}</time>
              ) : String(label).startsWith("Tatsächlich") ? (
                "Nicht erfasst"
              ) : (
                "Nicht festgelegt"
              )}
            </dd>
          </div>
        ))}
      </dl>
      <h3>Planung dieser Phase</h3>
      {phase.steps.map((step) => (
        <div className="phase-substep" key={step.id}>
          <strong>{phaseName(step.id)}</strong>
          <p>
            Plan: {short(step.at)}
            {step.endsAt && ` – ${short(step.endsAt)}`}
          </p>
          {step.temperatureC !== undefined && <p>Geplant: {number(step.temperatureC)} °C · kein Messwert</p>}
          {step.id === "cold-bulk" && session.monitor.schedule.version === 1 && session.actual.cold && (
            <p>Wechsel in den Kühlschrank tatsächlich: {short(session.actual.cold)}</p>
          )}
          {step.id === "acclimate" && session.actual.acclimate && (
            <p>Tatsächlich herausgenommen: {short(session.actual.acclimate)}</p>
          )}
        </div>
      ))}
      <h3>Messungen</h3>
      <p className="cinema-caption">{evidence.source}</p>
      {evidence.measurements.length ? (
        <ul className="cinema-history">
          {evidence.measurements.map((e) => (
            <li key={e.id}>
              <strong>
                {e.kind === "dough" ? "Teig" : e.kind === "fridge" ? "Kühlschrank" : "Raum"} · {number(e.celsius)} °C
              </strong>
              <time dateTime={e.at}>{short(e.at)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cinema-caption">Keine zugeordneten Messungen.</p>
      )}
      <h3>Beobachtungen</h3>
      <p className="cinema-caption">Nach Check-Typ zugeordnet; Zeitpunkte bleiben sichtbar.</p>
      {evidence.checks.length ? (
        <ul className="cinema-history">
          {evidence.checks.map((c) => (
            <li key={c.id}>
              <strong>{checkDescription(c)}</strong>
              <time dateTime={c.at}>{short(c.at)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cinema-caption">Noch keine Beobachtung für diesen Check-Typ.</p>
      )}
      {!session.completed && (
        <div className="sheet-actions">
          <button
            onClick={() =>
              measure(phase.steps.some((s) => s.id === "cold-bulk" || s.id === "cold-balls") ? "fridge" : "dough")
            }
          >
            Temperatur messen
          </button>
          <Link className="button primary" to={action}>
            Zugehörige Aktion öffnen
            <Icon name="arrow" />
          </Link>
        </div>
      )}
    </div>
  );
}
export function CinematicMonitor({
  access,
  session,
  home = false,
  quality,
}: {
  access: MonitorAccess;
  session: PizzaSession | null;
  home?: boolean;
  quality?: QualityAccess;
}) {
  const [sheet, setSheet] = useState<Sheet>(null),
    [editor, setEditor] = useState<Editor>(null),
    [dirty, setDirty] = useState(false),
    [basisEditing, setBasisEditing] = useState(false),
    [notice, setNotice] = useState("");
  // A real second-by-second clock only changes display; it never writes or advances a phase.
  const [tick, setTick] = useState(access.now);
  useEffect(() => {
    const refresh = () => setTick(Date.now()),
      timer = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const now = Math.max(access.now, tick);
  const assessment =
    session && quality?.state
      ? qualityAssessment(session, quality.state.records.find((q) => q.sessionId === session.id) ?? null, now)
      : null;
  const view = session ? fermentationView(session, now) : null;
  function close() {
    if (access.busy) return;
    if (dirty && !window.confirm("Ungespeicherte Änderungen verwerfen?")) return;
    setSheet(null);
    setEditor(null);
    setDirty(false);
    setBasisEditing(false);
  }
  function measurements() {
    setNotice("");
    setEditor(null);
    setSheet("measurements");
  }
  function temperature(kind: TemperatureEvent["kind"] = "dough", original: TemperatureEvent | null = null) {
    setNotice("");
    setSheet("measurements");
    setEditor({ kind: "temperature", defaultKind: kind, original });
  }
  function check(slot: CheckSlot) {
    setNotice("");
    setSheet("measurements");
    setEditor({ kind: "check", slot });
  }
  const statusLabel = assessment
    ? ((
        {
          "Nicht ausreichend Daten für eine Bewertung": "Daten fehlen",
          "Noch nicht ausreichend gereift": "Noch Entwicklung nötig",
          "Auffällige Teiginstabilität": "Teig instabil",
          "Möglicherweise zu weit gereift": "Möglicherweise zu weit",
        } as Record<string, string>
      )[assessment.status] ?? assessment.status)
    : null;
  const paused = !!session && (session.scheduleRemoved || !!access.scheduleError);
  const env = view?.actualId === "cold-bulk" || view?.actualId === "cold-balls" ? "fridge" : "room";
  const environment = session ? measuredTemperature(session.monitor, env, now) : null,
    dough = session ? measuredTemperature(session.monitor, "dough", now) : null;
  const group = view?.actualGroup ?? "preparation";
  const scene =
    group === "bake"
      ? "baking-oven.webp"
      : group === "piece"
        ? "dough.webp"
        : view?.actualId === "cold-bulk"
          ? "fermentation-box.webp"
          : "fresh-dough.webp";
  const baseAction = session ? monitorAction(session, now) : null;
  const action =
    baseAction && assessment?.tone === "warm"
      ? { ...baseAction, route: "/qualitaet?tab=checks", text: assessment.actions[0], label: "Teigqualität prüfen" }
      : baseAction;
  const title =
    sheet === "measurements"
      ? "Messungen & Beobachtungen"
      : sheet === "forecast"
        ? "Warum diese Einschätzung?"
        : (view?.phases.find((p) => p.id === sheet)?.label ?? "Phase");
  const selected = view?.phases.find((p) => p.id === sheet);
  const blocked = access.busy || basisEditing || !!editor;
  const readonly = !!access.readOnly;
  const suggestion = session ? checkSuggestions(session.monitor) : [];
  const next = view && session ? (view.nextPlanned ?? { id: "bake", at: session.monitor.schedule.bakeAt }) : null;
  function hand() {
    if (!action?.editor) return;
    if (["dough", "room", "fridge"].includes(action.editor)) temperature(action.editor as TemperatureEvent["kind"]);
    else check(action.editor as CheckSlot);
  }
  return (
    <div className="cinematic-monitor dough-focused" data-scene={group}>
      <div className="fermentation-scene" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}food/${scene}`} alt="" width="1200" height="800" fetchPriority="high" />
      </div>
      <header className="fermentation-heading">
        <Link className="fermentation-session" to={session ? "/session" : "/sessions"}>
          <Icon name="arrow" />
          <span>
            {session ? "Dein Teig" : "Deine Teigpläne"}
            <strong>{session?.name ?? "Noch kein aktiver Teig"}</strong>
          </span>
        </Link>
        <h1>{home ? "Dein Teig" : "Reife-Monitor"}</h1>
        <p>
          {session
            ? `${session.monitor.formula.count} Teiglinge · ${number(session.monitor.formula.ballGrams)} g pro Teigling`
            : "Vom Kneten bis zum Backen."}
        </p>
      </header>
      {!session ? (
        <section className="fermentation-empty glass-card">
          <Icon name="dough" />
          <h2>Noch kein aktiver Teig</h2>
          <p>Plane deinen Teig, um Rezeptur, Backtermin und Reife gemeinsam zu begleiten.</p>
          <Link className="button primary" to="/session/planen">
            Teig planen
            <Icon name="arrow" />
          </Link>
          <Link className="text-link" to="/reife-monitor?legacy=1">
            Bisherigen Reifemonitor öffnen
          </Link>
        </section>
      ) : (
        view && (
          <>
            {paused ? (
              <section className="fermentation-empty glass-card">
                <span className="ferment-status">Planung pausiert</span>
                <h2>Monitor pausiert</h2>
                <p>
                  Der Backtermin fehlt oder ist nicht lesbar. Die Prognose pausiert; gespeicherte Planung, Messungen und
                  Beobachtungen bleiben erhalten.
                </p>
                <Link className="button primary" to="/session/planen">
                  Backtermin planen
                  <Icon name="arrow" />
                </Link>
                <button onClick={measurements}>Messungen ansehen</button>
              </section>
            ) : (
              <section
                className="fermentation-card glass-card"
                aria-label="Reifeeinschätzung"
                data-tone={view.presentation.tone}
              >
                <div className="fermentation-card-heading">
                  <h2>
                    <Icon name={icons[group]} />
                    <span>{view.activeLabel}</span>
                  </h2>
                  <button
                    className="ferment-status"
                    onClick={() => setSheet("forecast")}
                    aria-label={`Reifeeinschätzung erklären: ${assessment?.status ?? view.presentation.forecast.status}`}
                  >
                    <Icon name="sprout" />
                    <span>
                      {session.completed ? "Abgeschlossen" : (statusLabel ?? view.presentation.forecast.status)}
                    </span>
                  </button>
                </div>
                <div className="fermentation-body">
                  <div className="fermentation-clock">
                    <FermentationRing session={session} now={now} />
                  </div>
                  <div className="dough-next">
                    <span>Als Nächstes</span>
                    <strong>
                      {session.completed
                        ? "Teigplan abgeschlossen"
                        : next && Date.parse(next.at) <= now
                          ? "Backtermin erreicht"
                          : next?.id === "cold-balls" || next?.id === "balls"
                            ? "Teiglinge portionieren"
                            : next?.id === "acclimate"
                              ? "Teiglinge herausnehmen"
                              : next?.id === "preheat"
                                ? "Ofen vorheizen"
                                : next?.id === "bake"
                                  ? "Pizza backen"
                                  : next
                                    ? phaseName(next.id)
                                    : "Backtermin planen"}
                    </strong>
                    {next && !session.completed && <time dateTime={next.at}>{short(next.at)}</time>}
                    <small>Geplanter Ablauf</small>
                  </div>
                </div>
                <p className="dough-bake">
                  <Icon name="evening" />
                  Backen: {short(session.monitor.schedule.bakeAt)}
                </p>
                {view.actualGroup && view.actualGroup !== view.plannedGroup && !session.completed && (
                  <p className="dough-important">
                    Plan und bestätigte Phase unterscheiden sich. Prüfe die Zeiten unter Details.
                  </p>
                )}
              </section>
            )}

            {assessment && (
              <details className="quality-monitor-note">
                <summary>Begründung & Sicherheit · {assessment.certainty}</summary>
                <h3>{assessment.status}</h3>
                {assessment.reasons.map((r) => (
                  <p key={r}>{r}</p>
                ))}
                {assessment.actions.map((r) => (
                  <p key={r}>{r}</p>
                ))}
                <Link to="/qualitaet?tab=checks">Optionalen Qualitätscheck öffnen</Link>
              </details>
            )}
            {quality?.error && (
              <p className="field-hint">
                Qualitätsprotokoll nicht lesbar. Messungen bleiben im Monitor erreichbar; bitte Daten sichern.
              </p>
            )}
            {action && (
              <section className="fermentation-hand glass-card">
                <Icon name="bulb" />
                <div>
                  <h2>Dein nächster Handgriff</h2>
                  {action.route ? (
                    <Link to={action.route}>
                      <span>{action.text}</span>
                      <Icon name="chevron" />
                    </Link>
                  ) : (
                    <button disabled={access.busy || readonly} onClick={hand} aria-label={action.label}>
                      <span>{action.text}</span>
                      <Icon name="chevron" />
                    </button>
                  )}
                </div>
              </section>
            )}
            <div className="dough-tools">
              <Link className="measurement-link" to="/qualitaet?tab=checks">
                <Icon name="dough" />
                Teigqualität
              </Link>
              <button className="measurement-link" onClick={measurements}>
                <Icon name="thermometer" />
                Messungen
              </button>
              <Link className="measurement-link" to="/teig">
                <Icon name="wheat" />
                Rezept & Zutaten
              </Link>
            </div>
            <details className="dough-details">
              <summary>
                Details
                <Icon name="chevron" />
              </summary>
              <div className="dough-detail-content">
                <dl className="fermentation-readings" aria-label="Tatsächliche Temperaturen und getrennte Planwerte">
                  <div>
                    <Icon name="thermometer" />
                    <div>
                      <dt>{env === "fridge" ? "Kühlschrank" : "Raum"}</dt>
                      <dd data-empty={!environment}>
                        {environment ? `${number(environment.value)} °C` : "Noch nicht gemessen"}
                      </dd>
                      <small>
                        {environment
                          ? environment.at
                            ? `Gemessen · ${clockTime(environment.at)}`
                            : "Manuelle Basis · ohne Zeitpunkt"
                          : "Tatsächlicher Wert unbekannt"}
                      </small>
                      <span>
                        Plan: {env === "fridge" ? session.monitor.schedule.fridgeC : session.monitor.schedule.roomC} °C
                      </span>
                    </div>
                  </div>
                  <div>
                    <Icon name="dough" />
                    <div>
                      <dt>Letzte Teigtemperatur</dt>
                      <dd data-empty={!dough}>{dough ? `${number(dough.value)} °C` : "Noch nicht gemessen"}</dd>
                      <small>{dough?.at ? `Gemessen · ${clockTime(dough.at)}` : "Mit Thermometer erfassen"}</small>
                    </div>
                  </div>
                </dl>
                <dl className="fermentation-times">
                  <div>
                    <dt>
                      <Icon name="evening" />
                      Gestartet · Ist
                    </dt>
                    <dd>{view.currentStart ? short(view.currentStart) : "Nicht bestätigt"}</dd>
                  </div>
                  <div>
                    <dt>
                      <Icon name="hourglass" />
                      {next && Date.parse(next.at) <= now ? "Termin erreicht · Plan" : "Nächster Schritt · Plan"}
                    </dt>
                    <dd>{next ? short(next.at) : "Nicht geplant"}</dd>
                  </div>
                  <div>
                    <dt>
                      <Icon name="trend" />
                      Reifezeit · Plan
                    </dt>
                    <dd>{number(view.totalHours)} h</dd>
                  </div>
                </dl>
                <p className="fermentation-certainty">
                  Qualitativ · Sicherheit:{" "}
                  <button onClick={() => setSheet("forecast")}>{view.presentation.forecast.certainty}</button>
                  <span>Keine gemessene Teigreife</span>
                </p>
                {view.discrepancy && <p className="fermentation-discrepancy">{view.discrepancy}</p>}{" "}
                <section className="fermentation-process" aria-labelledby="fermentation-process-title">
                  <div className="fermentation-section-heading">
                    <h2 id="fermentation-process-title">Reifeverlauf</h2>
                  </div>
                  <ol className="fermentation-timeline" aria-label="Reifeverlauf mit bestätigten und geplanten Phasen">
                    {view.phases.map((phase) => (
                      <li key={phase.id} data-state={phase.state}>
                        <button
                          aria-label={`${phase.label}: ${phase.state === "done" ? "bestätigt abgeschlossen" : phase.state === "current" ? "aktuell bestätigt" : "geplant"} – Details öffnen`}
                          aria-current={phase.state === "current" ? "step" : undefined}
                          onClick={() => setSheet(phase.id)}
                        >
                          <span className="fermentation-node">
                            <Icon name={phase.state === "done" ? "check" : icons[phase.id]} />
                          </span>
                          <strong>{phase.label}</strong>
                          <time dateTime={phase.actualStart ?? phase.plannedStart}>
                            {phase.actualStart ? "Ist: " : "Plan: "}
                            {short(phase.actualStart ?? phase.plannedStart)}
                          </time>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </details>
            <p className="fermentation-photo-note">Stimmungsbild · zeigt nicht deinen tatsächlichen Teig</p>
            {sheet && (
              <MonitorSheet title={title} close={close} busy={access.busy}>
                {sheet === "forecast" && (
                  <div className="forecast-details">
                    <span className="ferment-status">{assessment?.status ?? view.presentation.forecast.status}</span>
                    <p>
                      <strong>Sicherheit: {assessment?.certainty ?? view.presentation.forecast.certainty}</strong>
                    </p>
                    <p>
                      {assessment
                        ? "Zustandsbasierte Prüfhilfe aus den dokumentierten Beobachtungen und tatsächlichen Phasen. Keine biologische Messung."
                        : view.presentation.description}
                    </p>
                    <p>
                      Der Zeitring zeigt ausschließlich die geplante Phase. Die tatsächliche Teigreife wird nicht
                      prozentual gemessen.
                    </p>
                    <h3>Nachvollziehbare Hinweise</h3>
                    <ul>
                      {(assessment?.reasons ?? view.presentation.forecast.reasons).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    <h3>Empfehlungen</h3>
                    <ul>
                      {(assessment?.actions ?? view.presentation.forecast.recommendations).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    {assessment && (
                      <details>
                        <summary>Ergänzende planbezogene Hinweise</summary>
                        <p>Diese ältere Planbetrachtung ersetzt keine aktuelle Zustandsbewertung.</p>
                        <ul>
                          {view.presentation.forecast.reasons.map((r) => (
                            <li key={r}>{r}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <Link className="button" to="/zeitplan">
                      Zeitplan bewusst anpassen
                    </Link>
                  </div>
                )}
                {selected && <PhaseDetails phase={selected} session={session} now={now} measure={temperature} />}
                {sheet === "measurements" && (
                  <div className="cinema-measurements">
                    {editor?.kind === "temperature" ? (
                      <TemperatureEditor
                        key={editor.original?.id ?? editor.defaultKind}
                        access={access}
                        plan={session.monitor}
                        original={editor.original}
                        defaultKind={editor.defaultKind}
                        blankValue
                        onDirtyChange={setDirty}
                        close={(saved) => {
                          setEditor(null);
                          setDirty(false);
                          setNotice(saved ? "Temperaturänderung lokal gespeichert." : "");
                        }}
                      />
                    ) : editor?.kind === "check" ? (
                      <CheckEditor
                        key={editor.slot}
                        access={access}
                        plan={session.monitor}
                        slot={editor.slot}
                        onDirtyChange={setDirty}
                        close={(saved) => {
                          setEditor(null);
                          setDirty(false);
                          setNotice(saved ? "Check lokal gespeichert." : "");
                        }}
                      />
                    ) : (
                      <>
                        <TemperatureChart plan={session.monitor} now={now} />
                        <div className="sheet-actions">
                          <button
                            className="primary"
                            disabled={blocked || readonly}
                            onClick={() => temperature("dough")}
                          >
                            Neue Temperaturmessung
                          </button>
                          <button
                            disabled={blocked || readonly}
                            onClick={() =>
                              check(
                                view.actualGroup === "stock" ? "bulk" : view.actualGroup === "piece" ? "piece" : "bake",
                              )
                            }
                          >
                            {session.monitor.checks.some(
                              (c) =>
                                c.slot ===
                                (view.actualGroup === "stock"
                                  ? "bulk"
                                  : view.actualGroup === "piece"
                                    ? "piece"
                                    : "bake"),
                            )
                              ? "Teigbeobachtung korrigieren"
                              : "Neue Teigbeobachtung"}
                          </button>
                        </div>
                        <section className="measurement-basis">
                          <h3>Temperaturbasis</h3>
                          <SharedTemperatures
                            access={access}
                            tiles
                            onEditingChange={setBasisEditing}
                            onDirtyChange={setDirty}
                          />
                        </section>
                        <h3>Frühere Temperaturmessungen</h3>
                        {session.monitor.temperatures.length ? (
                          <ul className="cinema-history">
                            {session.monitor.temperatures
                              .slice()
                              .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                              .map((e) => (
                                <li key={e.id}>
                                  <div>
                                    <strong>
                                      {e.kind === "dough" ? "Teig" : e.kind === "fridge" ? "Kühlschrank" : "Raum"} ·{" "}
                                      {number(e.celsius)} °C
                                    </strong>
                                    <time dateTime={e.at}>{short(e.at)}</time>
                                    {Date.parse(e.at) > now && (
                                      <small>Zukünftiger Zeitpunkt · nicht als aktuelle Messung gewertet</small>
                                    )}
                                  </div>
                                  <button disabled={blocked || readonly} onClick={() => temperature(e.kind, e)}>
                                    Korrigieren
                                  </button>
                                </li>
                              ))}
                          </ul>
                        ) : (
                          <p className="cinema-caption">
                            Noch keine zusätzlichen Messungen. Die Basiswerte stehen oben.
                          </p>
                        )}
                        <h3>Freiwillige Teig-Checks</h3>
                        <p className="cinema-caption">
                          Alle Checks bleiben freiwillig. Ein übersprungener Check ist keine Beobachtung.
                        </p>
                        <ul className="cinema-history check-history">
                          {suggestion.map((item) => {
                            const c = session.monitor.checks.find((c) => c.slot === item.slot);
                            return (
                              <li key={item.slot}>
                                <div>
                                  <strong>{item.label}</strong>
                                  <small>Plan: {short(item.at)}</small>
                                  <span>{c ? checkDescription(c) : "Noch nicht erfasst"}</span>
                                  {c && <time dateTime={c.at}>Erfasst: {short(c.at)}</time>}
                                </div>
                                <button disabled={blocked || readonly} onClick={() => check(item.slot)}>
                                  {c ? "Check korrigieren" : "Check öffnen"}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                    {notice && (
                      <p className="save-status" role="status">
                        {notice}
                      </p>
                    )}
                  </div>
                )}
              </MonitorSheet>
            )}
          </>
        )
      )}
    </div>
  );
}
