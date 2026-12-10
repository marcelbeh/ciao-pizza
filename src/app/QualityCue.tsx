import { useState } from "react";
import { Link } from "react-router-dom";
import type { SessionAccess } from "./sessionAccess";
import {
  waterEstimate,
  temperatureAssessment,
  newQuality,
  windowLabels,
  glutenAdvice,
  lastDough,
  type WindowTest,
} from "../core/quality/model";
import { DoughTechnique } from "../components/DoughTechnique";
import { errorText } from "./SessionPages";
export function QualityCue({
  access,
  kind,
}: {
  access: SessionAccess;
  kind: "water" | "knead" | "temperature" | "bulk" | "portion" | "bake";
}) {
  const s = access.session!,
    qa = access.quality,
    [error, setError] = useState("");
  if (!qa) return null;
  const q = qa.state?.records.find((q) => q.sessionId === s.id),
    latest = lastDough(s, access.now);
  const content = {
    water: [
      "Wassertemperatur prüfen",
      "Raum, Mehl und Knetwärme gemeinsam betrachten. Kein pauschaler TM7-Wärmewert.",
      "prepare",
    ],
    knead: [
      "Fenstertest · freiwillig",
      "Teigentwicklung statt starrer Knetzeit. Ein kleiner Test, keine Erfolgsgarantie.",
      "checks",
    ],
    temperature: [
      "Teigendtemperatur",
      "Persönliches Ziel 23–24 °C; im Qualitätsprotokoll anpassbar. Einmal hier messen, im Monitor weiterverwenden.",
      "checks",
    ],
    bulk: [
      "Falten & optionale Teigruhe",
      "Nach dem Zusammenführen einmal gemeinsam prüfen. Kein zusätzlicher Durchlauf je Charge.",
      "checks",
    ],
    portion: [
      "Vor dem Portionieren",
      "Optional Teigzustand prüfen und beim Rundwirken Oberflächenspannung aufbauen.",
      "checks",
    ],
    bake: [
      "Bereit zum Backen?",
      "Reife, Stabilität und Stein gemeinsam prüfen. 18–19 °C Teigtemperatur allein bedeuten nicht unreif.",
      "bake",
    ],
  }[kind];
  async function window(result: WindowTest) {
    if (!qa?.state) return;
    setError("");
    try {
      const record = structuredClone(q ?? newQuality(s.id));
      record.window = { at: new Date().toISOString(), result };
      record.updatedAt = new Date().toISOString();
      await qa.run(() => qa.repository.save(record, qa.state!.revision));
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <details className="card quality-context" open={kind === "knead"}>
      <summary>{content[0]}</summary>
      <p>
        {kind === "temperature" && q
          ? `Persönliches Ziel ${q.target.min}–${q.target.max} °C. Einmal hier messen, im Monitor weiterverwenden.`
          : content[1]}
      </p>
      {kind === "water" && q && waterEstimate(q) && (
        <p className="quality-advice">
          Wasser-Schätzung: {waterEstimate(q)!.celsius} °C ·{" "}
          {waterEstimate(q)!.practical
            ? "Am Thermometer prüfen; keine Garantie für die Endtemperatur."
            : "Außerhalb des praktikablen Bereichs. Eingaben und Vorkühlung prüfen."}
        </p>
      )}
      {kind === "temperature" && latest && (
        <p className="quality-advice">{temperatureAssessment(latest.value, (q ?? newQuality(s.id)).target).label}</p>
      )}
      {qa.error ? (
        <p role="alert">Qualitätsdaten nicht lesbar. Bestehende Daten bleiben erhalten; bitte sichern.</p>
      ) : (
        kind === "knead" && (
          <>
            <DoughTechnique />
            <div className="quality-choices" role="group" aria-label="Fenstertest auswählen">
              {Object.entries(windowLabels).map(([key, label]) => (
                <button
                  disabled={qa.busy || !qa.state || s.completed}
                  key={key}
                  aria-pressed={q?.window?.result === key}
                  onClick={() => void window(key as WindowTest)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="quality-advice">
              {glutenAdvice(q?.window?.result ?? null, latest?.value ?? null, q ?? newQuality(s.id))}
            </p>
          </>
        )
      )}
      {kind === "bulk" && s.preparation.qualityControl && (
        <p>
          Im Backplan: {s.preparation.qualityControl.restMinutes} Min. gemeinsame Ruhe plus{" "}
          {s.preparation.qualityControl.workMinutes} Min. Qualitätskontrolle vor der Stockgare.
        </p>
      )}
      <Link className="button" to={`/qualitaet?tab=${content[2]}`}>
        Qualitätskontrolle öffnen
      </Link>
      <p className="field-hint">Freiwillig. Du kannst den Kochablauf ohne diesen Check fortsetzen.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </details>
  );
}
