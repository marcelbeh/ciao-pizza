import { QualityCue } from "./QualityCue";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SharedTemperatures } from "./MaturityPage";
import { amount, errorText, sessionDate } from "./SessionPages";
import type { SessionAccess } from "./sessionAccess";
import { sessionMonitor } from "./sessionAccess";
import { deviceProfiles } from "../core/session/devices";
import { sessionBatches, type PizzaSession, type StepId } from "../core/session/model";
import { MixingBowl } from "../components/MixingBowl";
import { batchDisplay, confirmedSteps } from "../core/session/batches";
import { sessionIngredients } from "../core/session/model";
import { advanceCooking, guidedSteps, remainingTimer, startCooking, stepTitles } from "../core/session/workflow";
function instructions(s: PizzaSession, step: StepId) {
  const q = sessionBatches(s),
    manual = s.device === "manual",
    profile = deviceProfiles[s.device];
  const values: Record<
    StepId,
    {
      text: string;
      value: string;
      unit: string;
      kind: "scale" | "time" | "temperature" | "speed" | "knead" | "bowl" | "add";
    }
  > = {
    prepare: {
      text: manual
        ? "Saubere Schüssel, Zutaten und Feinwaage bereitlegen."
        : "Gerät standsicher auf eine ebene Fläche stellen. Mixtopf, Deckel und Waage nach Geräteanleitung vorbereiten.",
      value: String(q.count),
      unit: "Chargen · ein gemeinsamer Teig",
      kind: "bowl",
    },
    water: {
      text: "Öffne die Waagenfunktion am Gerät und tariere. Wiege das gesamte Wasser dieser Charge direkt in den Mixtopf ein.",
      value: amount(q.water, 2),
      unit: "g Wasser",
      kind: "scale",
    },
    flour: {
      text: "Waage tarieren und das Mehl dieser Charge zum Wasser geben.",
      value: amount(q.flour, 2),
      unit: "g Mehl",
      kind: "scale",
    },
    mix: {
      text: manual
        ? "Mehl und Wasser kurz verbinden, bis keine trockenen Stellen bleiben."
        : "Mehl und Wasser verbinden, bis keine trockenen Stellen bleiben. Zeit und Drehzahl nach einem geprüften Geräterezept einstellen.",
      value: "Verbinden",
      unit: "Keine Heiztemperatur vorgegeben",
      kind: "speed",
    },
    autolyse: {
      text: "Mehl und Wasser abgedeckt ruhen lassen. Der optionale Timer läuft auch bei geschlossener App anhand der gespeicherten Endzeit weiter.",
      value: amount(s.preparation.autolyseMinutes),
      unit: "Minuten Ruhezeit",
      kind: "time",
    },
    yeast: {
      text: `${s.monitor.yeastKind === "instant" ? "Trockenhefe" : "Frischhefe"} mit einer geeigneten Feinwaage abwiegen und von Hand gleichmäßig in diese Charge einarbeiten. Kein Wasser standardmäßig zurückhalten.`,
      value: amount(q.yeast, 2),
      unit: s.monitor.yeastKind === "instant" ? "g Trockenhefe" : "g Frischhefe",
      kind: "add",
    },
    salt: {
      text: "Salz abwiegen und von Hand gleichmäßig einarbeiten.",
      value: amount(q.salt, 2),
      unit: "g Salz",
      kind: "add",
    },
    knead: {
      text: manual
        ? "Von Hand kontrolliert fertigkneten; Zustand und Erwärmung des Teigs beachten."
        : `${profile.mode}. Kontrolliert nach geprüftem Geräterezept fertigkneten. Teigzustand und Erwärmung beachten.`,
      value: manual ? "Von Hand" : "Teigmodus",
      unit: "Keine pauschale Knetzeit",
      kind: "knead",
    },
    unload: {
      text: "Charge entnehmen. Alle Chargen von Hand zu einem gleichmäßigen Teig zusammenführen. Erst nach der letzten Charge gemeinsame Teigtemperatur messen und Stockgare starten.",
      value: amount(q.flour + q.water + q.salt + q.yeast),
      unit: "g Teig in dieser Charge",
      kind: "bowl",
    },
    temperature: {
      text: "Die tatsächliche Temperatur des zusammengeführten Teigs mit einem Thermometer messen. Einmal hier erfassen – der Reifemonitor verwendet denselben Wert.",
      value: s.monitor.conditions.doughC === null ? "Messen" : amount(s.monitor.conditions.doughC),
      unit: s.monitor.conditions.doughC === null ? "Mit eigenem Thermometer" : "°C tatsächlich gemessen",
      kind: "temperature",
    },
    bulk: {
      text: `Teig abgedeckt in die vorgesehene Stockgare geben. Mit „Alle Chargen fertig – Stockgare starten“ wird die tatsächliche Startzeit gespeichert. Der geplante Backtermin bleibt unverändert.`,
      value: amount(
        s.monitor.schedule.method === "cold-staged" ? s.monitor.schedule.fridgeC : s.monitor.schedule.roomC,
      ),
      unit: "°C laut Plan",
      kind: "bowl",
    },
  };
  return values[step];
}
export function SessionCook({ access }: { access: SessionAccess }) {
  const s = access.session!,
    [error, setError] = useState(""),
    [overview, setOverview] = useState(false),
    [tick, setTick] = useState(Date.now),
    [temperatureEditing, setTemperatureEditing] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    const refresh = () => setTick(Date.now());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const steps = guidedSteps(s),
    index = steps.indexOf(s.cooking.step),
    q = sessionBatches(s),
    profile = deviceProfiles[s.device],
    instruction = instructions(s, s.cooking.step),
    time = remainingTimer(s, tick),
    minutes = Math.floor(Math.ceil(time / 1000) / 60),
    seconds = Math.ceil(time / 1000) % 60;
  const done = confirmedSteps(s),
    allocation = batchDisplay(s),
    totals = sessionIngredients(s),
    ingredient = ({ water: "water", flour: "flour", salt: "salt", yeast: "yeast" } as const)[
      s.cooking.step as "water" | "flour" | "salt" | "yeast"
    ];
  const portion = ingredient ? allocation[ingredient] : null;
  const disabled = access.busy || temperatureEditing;
  const monitoring = sessionMonitor(access);
  async function change(fn: (s: PizzaSession) => void) {
    setError("");
    try {
      await access.run(() => access.repository.mutate(s.id, s.revision, fn));
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function move(step: StepId) {
    await change((current) => {
      current.cooking.step = step;
      current.cooking.timer = { endAt: null, remainingMs: current.preparation.autolyseMinutes * 60000 };
    });
  }
  if (s.scheduleRemoved || s.completed || s.actual.bulk)
    return (
      <section className="card session-success">
        <Icon name="dough" />
        <h1>
          {s.completed ? "Session abgeschlossen" : s.scheduleRemoved ? "Backtermin fehlt" : "Stockgare gestartet"}
        </h1>
        <p>
          {s.actual.bulk
            ? `Ist-Start: ${sessionDate(s.actual.bulk)}. Beobachtungen und Planzeit bleiben getrennt.`
            : "Kochfortschritt bleibt gespeichert."}
        </p>
        <Link to={s.actual.bulk && !s.completed ? "/reife-monitor" : "/session"} className="button primary">
          {s.actual.bulk && !s.completed ? "Zum Reifemonitor" : "Session öffnen"}
          <Icon name="arrow" />
        </Link>
      </section>
    );
  return (
    <div className="guided-cooking experience-cook">
      <div className="experience-topbar">
        <Link to="/session" aria-label="Kochmodus verlassen">
          <Icon name="chevron" />
        </Link>
        <strong>{s.device === "manual" ? "Geführte Zubereitung" : `${s.device.toUpperCase()} Guided Cooking`}</strong>
        <button
          disabled={disabled}
          onClick={() => setOverview(!overview)}
          aria-expanded={overview}
          aria-label="Schrittübersicht"
        >
          <Icon name="journal" />
        </button>
      </div>
      <div className="step-segments" role="group" aria-label="Arbeitsschritte direkt auswählen">
        {steps.map((step, i) => (
          <button
            key={step}
            disabled={disabled}
            aria-label={`Schritt ${i + 1}: ${stepTitles[step]}${done.has(step) ? " · bestätigt" : ""}`}
            aria-current={step === s.cooking.step ? "step" : undefined}
            data-done={done.has(step)}
            onClick={() => void move(step)}
          >
            <span />
          </button>
        ))}
      </div>
      <p className="batch-strip">
        {q.count} {q.count === 1 ? "Charge" : "Chargen"} · Mengen je Charge
      </p>
      {overview && (
        <section className="card cook-overview">
          <h2>Schrittübersicht</h2>
          <p className="field-hint">Auswählen bestätigt keine Ausführung. Ein Schrittwechsel beendet den Timer.</p>
          <div className="cook-step-grid">
            {steps.map((step, i) => (
              <button
                key={step}
                disabled={disabled}
                onClick={() => {
                  void move(step);
                  setOverview(false);
                }}
                aria-current={step === s.cooking.step ? "step" : undefined}
              >
                <small>{done.has(step) ? "✓" : i + 1}</small>
                {stepTitles[step]}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="experience-cook-step" aria-label="Aktueller Arbeitsschritt">
        <p className="section-kicker">
          Schritt {index + 1} von {steps.length}
        </p>
        <h1 key={s.cooking.step}>{stepTitles[s.cooking.step]}</h1>
        {s.cooking.step === "prepare" && (
          <p className="batch-intro">
            Dein Teig wird in {q.count} {q.count === 1 ? "Charge" : "Chargen"} zubereitet. Die folgenden Mengen beziehen
            sich jeweils auf eine Charge.{" "}
            {q.count > 1 ? "Wiederhole die Zubereitung entsprechend." : "Bereite den Teig nach dieser Anleitung zu."}{" "}
            Eine gemeinsame Stockgare startet erst nach deiner Abschlussbestätigung.
          </p>
        )}
        <MixingBowl
          kind={
            (({ autolyse: "rest" } as Record<string, string>)[s.cooking.step] as "rest") || (s.cooking.step as "water")
          }
        />
        <div className="cook-target">
          <Icon name={ingredient ? "weight" : s.cooking.step === "temperature" ? "trend" : "clock"} />
          <span>{ingredient ? "Sollmenge je Charge" : instruction.unit}</span>
          <strong>
            {portion
              ? portion.regular === 0 && ingredient && totals[ingredient] > 0
                ? "< 0,01"
                : amount(portion.regular, 2)
              : instruction.value}
            {portion && " g"}
          </strong>
          {ingredient && <span>{instruction.unit.replace("g ", "")} pro Charge</span>}
          {ingredient && <small>Gesamtmenge: {amount(totals[ingredient], 2)} g</small>}
        </div>
        {portion && portion.extra > 0 && (
          <p className="rounding-note">
            Rundungsausgleich: {portion.regularCount} × {amount(portion.regular, 2)} g und {portion.extra} ×{" "}
            {amount(portion.adjusted, 2)} g. Summe: {amount(portion.total, 2)} g. Rezeptur unverändert.
          </p>
        )}
        <p className="cook-instruction">{instruction.text}</p>
        {["mix", "knead"].includes(s.cooking.step) && (
          <div className="device-settings" aria-label="Geräteeinstellungen">
            <div>
              <Icon name="clock" />
              <strong>Prüfen</strong>
              <span>Dauer nicht verifiziert</span>
            </div>
            <div>
              <Icon name="sun" />
              <strong>Ohne</strong>
              <span>Keine Heizvorgabe</span>
            </div>
            <div>
              <Icon name="dough" />
              <strong>{s.cooking.step === "knead" ? "Teigmodus" : "Prüfen"}</strong>
              <span>{s.cooking.step === "knead" ? "Am Gerät auswählen" : "Drehzahl nach geprüftem Rezept"}</span>
            </div>
          </div>
        )}
        {s.cooking.step === "autolyse" && (
          <div className="session-timer">
            <output aria-label="Autolyse verbleibend">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </output>
            <div>
              <button
                disabled={disabled || time === 0}
                onClick={() =>
                  void change((current) => {
                    startCooking(current);
                    const remaining = remainingTimer(current, Date.now());
                    current.cooking.timer = {
                      remainingMs: remaining,
                      endAt: current.cooking.timer.endAt === null ? Date.now() + remaining : null,
                    };
                  })
                }
              >
                {s.cooking.timer.endAt === null ? "Timer starten / fortsetzen" : "Timer pausieren"}
              </button>
              <button
                disabled={disabled}
                onClick={() =>
                  void change((current) => {
                    current.cooking.timer = { endAt: null, remainingMs: current.preparation.autolyseMinutes * 60000 };
                  })
                }
              >
                Zurücksetzen
              </button>
            </div>
            {time === 0 && <p role="status">Ruhezeit abgelaufen. Keine automatische Bestätigung.</p>}
          </div>
        )}
      </section>
      {["water", "knead", "temperature", "bulk"].includes(s.cooking.step) && (
        <QualityCue access={access} kind={s.cooking.step as "water" | "knead" | "temperature" | "bulk"} />
      )}
      {s.cooking.step === "temperature" && (
        <section className="card">
          <SharedTemperatures access={monitoring} onEditingChange={setTemperatureEditing} />
        </section>
      )}
      <details className="device-info card">
        <summary>
          <span className="device-mini" aria-hidden="true">
            {s.device.toUpperCase()}
          </span>
          <span>
            {profile.name}
            <small>
              Gerätefunktion · {ingredient ? "Waage" : s.cooking.step === "knead" ? "Teigmodus" : "Zubereitung"}
            </small>
          </span>
          <Icon name="chevron" />
        </summary>
        <p>{profile.scale}</p>
        <p>
          {profile.mode}. Individuelle Zeit-/Drehzahlvorgaben sind nicht verifiziert. Kühlschrankkaltes Wasser kann die
          Erwärmung beim Kneten begrenzen; die optionale Qualitätskontrolle schätzt mit deinem empirischen
          Reibungsfaktor, nicht mit einem vorgegebenen Gerätewert.{" "}
          {s.device !== "manual" &&
            `Maximal ${profile.bowlLitres} Liter. 400 g Mehl pro Charge bleiben dein persönliches Limit; keine erfundene Hersteller-Mehlgrenze.`}
        </p>
        <p>
          {s.device === "tm6" ? "Zusätzlich gilt die verifizierte Grenze von 1 kg Gesamtteig." : ""} FORNO. steuert kein
          Gerät und empfängt keine Messwerte.
        </p>
        {profile.source && (
          <a href={profile.source} target="_blank" rel="noreferrer" className="text-link">
            Offizielle Quelle (online)
          </a>
        )}
      </details>
      <div className="cook-navigation">
        <button
          aria-label="Vorheriger Schritt"
          disabled={disabled || index === 0}
          onClick={() => void move(steps[index - 1])}
        >
          <Icon name="arrow" />
        </button>
        <button className="primary" disabled={disabled} onClick={() => void change(advanceCooking)}>
          {s.cooking.step === "bulk" ? "Alle Chargen fertig – Stockgare starten" : "Weiter"}
          <Icon name="arrow" />
        </button>
      </div>
      <p className="session-caption">Lokal gespeichert · Sollwerte, keine Geräteverbindung</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
