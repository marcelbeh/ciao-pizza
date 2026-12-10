import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "../components/Icon";
import { DoughTechnique } from "../components/DoughTechnique";
import { flours, type FlourId } from "../core/quality/flours";
import {
  newQuality,
  assertQualityRecord,
  windowLabels,
  feelLabels,
  temperatureAssessment,
  waterEstimate,
  frictionFactor,
  calibrationSamples,
  glutenAdvice,
  qualityAssessment,
  diagnose,
  compareBakes,
  recordFlour,
  lastDough,
  symptoms,
  improvements,
  type QualityRecord,
  type QualityCheck,
  type Symptom,
} from "../core/quality/model";
import { sessionBatches, type PizzaSession } from "../core/session/model";
import { useDraftProtection } from "./useDraftProtection";
import { SharedTemperatures } from "./MaturityPage";
import { sessionMonitor, type SessionAccess } from "./sessionAccess";
import { amount, sessionDate, errorText } from "./SessionPages";
export function qualityFor(s: PizzaSession): QualityRecord {
  const q = newQuality(s.id);
  q.flourId =
    flours.find((f) => s.monitor.formula.flourProfile.toLowerCase().includes(f.name.toLowerCase()))?.id ?? null;
  return q;
}
const sections = [
  ["prepare", "Vorbereiten"],
  ["checks", "Teig prüfen"],
  ["bake", "Backen"],
  ["lab", "Dough Lab"],
  ["history", "Vergleichen"],
] as const;
type Section = (typeof sections)[number][0];
const numeric = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
function Numeric({
  label,
  value,
  set,
  min = -10,
  max = 60,
}: {
  label: string;
  value: number | null;
  set: (n: number | null) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        inputMode="decimal"
        type="number"
        min={min}
        max={max}
        step="0.1"
        value={value !== null && Number.isFinite(value) ? value : ""}
        onChange={(e) => set(numeric(e.target.value))}
      />
    </label>
  );
}
function Choice<T extends string>({
  label,
  value,
  options,
  set,
}: {
  label: string;
  value: T | null;
  options: Record<T, string>;
  set: (v: T | null) => void;
}) {
  return (
    <fieldset className="quality-choices">
      <legend>{label}</legend>
      {Object.entries<string>(options).map(([id, text]) => (
        <button type="button" key={id} aria-pressed={value === id} onClick={() => set(value === id ? null : (id as T))}>
          {text}
        </button>
      ))}
    </fieldset>
  );
}
function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card quality-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export async function optimizedPhoto(file: File) {
  if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) throw Error("Bitte ein Bild bis 15 MB wählen.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 900 / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL("image/jpeg", 0.7);
    if (data.length > 400000) data = canvas.toDataURL("image/jpeg", 0.45);
    if (data.length > 400000) throw Error("Bild ist zu groß. Bitte kleineres Bild wählen.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function QualityPage({ access }: { access: SessionAccess }) {
  const s = access.session,
    qa = access.quality;
  if (!qa)
    return (
      <section className="card">
        <h1>Teigqualität</h1>
        <p>Qualitätsbereich nicht verfügbar.</p>
      </section>
    );
  if (qa.error)
    return (
      <section className="card">
        <h1>Qualitätsdaten geschützt</h1>
        <p role="alert">{qa.error}</p>
        <Link to="/einstellungen">Vollständige Sicherung herunterladen</Link>
        <Link to="/">Zurück zum Teig</Link>
      </section>
    );
  if (!qa.state) return <p role="status">Qualitätsdaten werden geladen …</p>;
  if (!s)
    return (
      <section className="card">
        <h1>Teigqualität</h1>
        <p>Plane zuerst deinen nächsten Teig. Bisherige Protokolle bleiben lokal erhalten.</p>
        <Link className="button primary" to="/session/planen">
          Teig planen
        </Link>
        <History access={access} />
      </section>
    );
  return <QualityEditor key={s.id} access={access} session={s} />;
}
function QualityEditor({ access, session: s }: { access: SessionAccess; session: PizzaSession }) {
  const qa = access.quality!,
    root = qa.state!,
    saved = root.records.find((q) => q.sessionId === s.id),
    [draft, setDraft] = useState(() => structuredClone(saved ?? qualityFor(s))),
    [baseline, setBaseline] = useState(() => JSON.stringify(saved ?? draft)),
    [section, setSection] = useState<Section>(() => {
      const v = new URLSearchParams(location.hash.split("?")[1]).get("tab");
      return sections.some((x) => x[0] === v) ? (v as Section) : "prepare";
    }),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [tempEditing, setTempEditing] = useState(false),
    [photoBusy, setPhotoBusy] = useState(false),
    [batch, setBatch] = useState(0);
  const loc = useLocation();
  useEffect(() => {
    const tab = new URLSearchParams(loc.search).get("tab");
    if (sections.some((x) => x[0] === tab)) setSection(tab as Section);
  }, [loc.search]);
  const dirty = JSON.stringify(draft) !== baseline,
    busy = qa.busy || photoBusy;
  useEffect(() => {
    if (saved && !dirty) {
      setDraft(structuredClone(saved));
      setBaseline(JSON.stringify(saved));
    }
  }, [saved]);
  function patch(fn: (q: QualityRecord) => void) {
    setDraft((old) => {
      const q = structuredClone(old);
      fn(q);
      return q;
    });
    setNotice("");
  }
  async function save(value: QualityRecord = draft) {
    setError("");
    setNotice("");
    try {
      const record = structuredClone(value);
      record.updatedAt = new Date().toISOString();
      record.customFlour = record.customFlour.trim();
      record.notes = record.notes.trim();
      record.batches.forEach((b) => {
        b.notes = b.notes.trim();
      });
      if (s.completed) record.archive = structuredClone(s);
      if (record.yeast.openedAt && record.yeast.openedAt > new Date().toISOString().slice(0, 10))
        throw Error("Öffnungsdatum darf nicht in der Zukunft liegen.");
      assertQualityRecord(record);
      await qa.run(() => qa.repository.save(record, root.revision));
      setDraft(record);
      setBaseline(JSON.stringify(record));
      setNotice("Qualitätsprotokoll lokal gespeichert.");
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function command(fn: () => Promise<void>) {
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    }
  }
  const inFermentation = !!(s.actual.bulk || s.actual.balls || s.actual.bake || s.completed);
  const temperature = lastDough(s, access.now),
    assessment = qualityAssessment(s, draft, access.now),
    a = inFermentation
      ? {
          label: temperature ? "Messung während der Gare" : "Noch nicht gemessen",
          advice:
            "Das Teigendtemperaturziel gilt am Knetende, nicht für kalten Teig. Während der Gare Phase und Beobachtungen gemeinsam beurteilen; 18–19 °C vor dem Backen bedeuten nicht automatisch unreif.",
          tone: "neutral",
        }
      : temperatureAssessment(temperature?.value ?? null, draft.target),
    estimate = waterEstimate(draft),
    flour = flours.find((f) => f.id === draft.flourId),
    samples = calibrationSamples(root, s, draft),
    past = access.state.sessions
      .filter((x) => x.completed && x.id !== s.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0],
    pastQ = root.records.find((x) => x.sessionId === past?.id),
    flourChanged =
      past &&
      (draft.flourId ? recordFlour(draft, s) : s.monitor.formula.flourProfile) !==
        (pastQ ? recordFlour(pastQ, past) : past.monitor.formula.flourProfile);
  const [stone, setStone] = useState<number | null>(null);
  const [tick, setTick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const due = draft.rest.startedAt
    ? Math.max(0, Date.parse(draft.rest.startedAt) + draft.rest.minutes * 60000 - tick)
    : null;
  const activeStage = s.actual.bake ? "bake" : s.actual.balls ? "piece" : "bulk";
  const [check, setCheck] = useState<QualityCheck>(() => ({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    stage: activeStage,
    skipped: false,
    feel: null,
    volume: null,
    surface: null,
    elasticity: null,
    bubbles: null,
    stable: null,
    notes: "",
  }));
  const checkDirty =
    check.feel !== null ||
    check.volume !== null ||
    check.surface !== null ||
    check.elasticity !== null ||
    check.bubbles !== null ||
    check.stable !== null ||
    !!check.notes;
  // Check fields are part of the protected local draft, even before adding them to history.

  useDraftProtection(dirty || checkDirty, busy, dirty || checkDirty || tempEditing, qa.editingChanged);
  const actualDirty = dirty || checkDirty; // Kept visible for explicit save, no automatic successful check.
  async function saveCheck(skip = false) {
    setError("");
    setNotice("");
    try {
      const c: QualityCheck = {
        ...check,
        at: new Date().toISOString(),
        skipped: skip,
        ...(skip
          ? { feel: null, volume: null, surface: null, elasticity: null, bubbles: null, stable: null, notes: "" }
          : { notes: check.notes.trim() }),
      };
      if (!skip && !checkDirty) throw Error("Mindestens ein Merkmal erfassen oder Check überspringen.");
      const record = { ...draft, updatedAt: new Date().toISOString(), checks: [...draft.checks, c] };
      assertQualityRecord(record);
      await qa.run(() => qa.repository.save(record, root.revision));
      setDraft(record);
      setBaseline(JSON.stringify(record));
      setCheck({
        ...check,
        id: crypto.randomUUID(),
        feel: null,
        volume: null,
        surface: null,
        elasticity: null,
        bubbles: null,
        stable: null,
        notes: "",
      });
      setNotice(skip ? "Check als übersprungen gespeichert." : "Teig-Check gespeichert.");
    } catch (e) {
      setError(errorText(e));
    }
  }
  const findings = diagnose(s, draft, access.now),
    selectedBatch = draft.batches.find((b) => b.batch === batch);
  function updateBatch(n: number | null, notes: string) {
    patch((q) => {
      q.batches = q.batches.filter((b) => b.batch !== batch);
      q.batches.push({ batch, celsius: n, notes: notes });
    });
  }
  return (
    <div className="quality-page">
      <header className="quality-heading">
        <Link to={s.actual.bulk ? "/reife-monitor" : "/kochen"} className="text-link">
          <Icon name="arrow" />
          Zurück zum Teig
        </Link>
        <p className="section-kicker">FORNO. Dough Control</p>
        <h1>
          Guter Teig.
          <br />
          Bewusst gemacht.
        </h1>
        <p>{s.name} · Alle Checks sind freiwillig.</p>
      </header>
      {root.next && root.next.from !== s.id && (
        <section className="card quality-pending">
          <h2>Für diesen Teig vorgemerkt</h2>
          <ul>
            {root.next.items.map((i) => (
              <li key={i}>{improvements[i]}</li>
            ))}
          </ul>
          <button
            disabled={busy || dirty || checkDirty}
            onClick={() =>
              void command(async () => {
                await qa.run(() => qa.repository.adopt(draft, root.revision));
                setNotice("Verbesserungen diesem Teigplan zugeordnet. Rezeptur unverändert.");
              })
            }
          >
            Hinweise diesem Teigplan zuordnen
          </button>
        </section>
      )}
      <nav className="quality-tabs" aria-label="Qualitätsbereiche">
        {sections.map(([id, title]) => (
          <button
            key={id}
            disabled={busy}
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
          >
            {title}
          </button>
        ))}
      </nav>
      <fieldset className="quality-workspace" disabled={busy}>
        {section === "prepare" && (
          <>
            <SectionCard title="Mehl & Hefe">
              <label>
                Mehl im Qualitätsprotokoll
                <select
                  value={draft.flourId ?? ""}
                  onChange={(e) =>
                    patch((q) => {
                      q.flourId = e.target.value ? (e.target.value as FlourId) : null;
                    })
                  }
                >
                  <option value="">Aus Rezept: {s.monitor.formula.flourProfile}</option>
                  {flours.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              {draft.flourId === "custom" && (
                <label>
                  Eigene Mehlbezeichnung
                  <input
                    maxLength={100}
                    value={draft.customFlour}
                    onChange={(e) =>
                      patch((q) => {
                        q.customFlour = e.target.value.trimStart();
                      })
                    }
                  />
                </label>
              )}
              {flour && (
                <div className="quality-facts">
                  <strong>
                    {flour.w ? `W ${flour.w}` : "W nicht belegt"} ·{" "}
                    {flour.protein ? `${amount(flour.protein)} % Protein` : "Protein nicht belegt"}
                  </strong>
                  <details>
                    <summary>Herstellerangaben & Grenzen</summary>
                    <p>{flour.note}</p>
                    <p className="field-hint">
                      Hydrationsbereich und weitere genaue Reifezeiten: keine verifizierte Herstellerangabe hinterlegt.
                      Packungsvariante beachten.
                    </p>
                    {flour.source && (
                      <a href={flour.source} target="_blank" rel="noreferrer">
                        Herstellerquelle (online)
                      </a>
                    )}
                  </details>
                </div>
              )}
              {flourChanged && (
                <p role="status" className="session-note">
                  Anderes Mehl als beim letzten Backvorgang: Wasseraufnahme, Stabilität und Reifeverhalten können sich
                  ändern. Zunächst einen Parameter kontrolliert vergleichen.
                </p>
              )}
              <p className="field-hint">
                Rezept und Mengen bleiben unverändert. Mehl, Hydration und Hefeart im{" "}
                <Link to="/session/planen">Teigplan anpassen</Link>.
              </p>
              <details>
                <summary>Hefe dokumentieren · {s.monitor.yeastKind === "fresh" ? "Frischhefe" : "Trockenhefe"}</summary>
                <p>{amount(s.monitor.yeastGrams, 2)} g laut Rezept. Dosierung wird nicht automatisch geändert.</p>
                <label>
                  Hefe geöffnet am
                  <input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={draft.yeast.openedAt ?? ""}
                    onChange={(e) =>
                      patch((q) => {
                        q.yeast.openedAt = e.target.value || null;
                      })
                    }
                  />
                </label>
                <label>
                  Lagerung
                  <select
                    value={draft.yeast.storage}
                    onChange={(e) =>
                      patch((q) => {
                        q.yeast.storage = e.target.value as typeof q.yeast.storage;
                      })
                    }
                  >
                    <option value="">Nicht erfasst</option>
                    <option value="room">Raumtemperatur</option>
                    <option value="fridge">Kühlschrank</option>
                    <option value="freezer">Gefrierschrank</option>
                  </select>
                </label>
                <label>
                  Luftdicht aufbewahrt
                  <select
                    value={draft.yeast.airtight === null ? "" : String(draft.yeast.airtight)}
                    onChange={(e) =>
                      patch((q) => {
                        q.yeast.airtight = e.target.value === "" ? null : e.target.value === "true";
                      })
                    }
                  >
                    <option value="">Nicht erfasst</option>
                    <option value="true">Ja</option>
                    <option value="false">Nein</option>
                  </select>
                </label>
                {draft.yeast.openedAt && (
                  <p className="field-hint">
                    Seit {Math.max(0, Math.floor((Date.now() - Date.parse(draft.yeast.openedAt)) / 86400000))} Tagen
                    geöffnet. Aktivitätsverlust ist je nach Produkt und Lagerung möglich. Packungsangaben und Zustand
                    prüfen; das Datum allein begründet keine höhere Dosierung.
                  </p>
                )}
              </details>
            </SectionCard>
            <SectionCard title="Wasser & Knetwärme">
              <p>
                Schüttwassertemperatur als Schätzung für einen direkten Teig. Autolyse, Chargen, Umgebung und Kneten
                beeinflussen die tatsächliche Erwärmung.
              </p>
              <div className="quality-grid">
                <Numeric
                  label="Raum vor dem Kneten (°C)"
                  value={draft.inputs.room}
                  set={(v) =>
                    patch((q) => {
                      q.inputs.room = v;
                    })
                  }
                  min={0}
                  max={50}
                />
                <Numeric
                  label="Mehltemperatur (°C)"
                  value={draft.inputs.flour}
                  set={(v) =>
                    patch((q) => {
                      q.inputs.flour = v;
                    })
                  }
                  min={0}
                  max={50}
                />
                <Numeric
                  label="Wasser tatsächlich (°C)"
                  value={draft.inputs.water}
                  set={(v) =>
                    patch((q) => {
                      q.inputs.water = v;
                    })
                  }
                  min={0}
                  max={50}
                />
                <Numeric
                  label="Empirischer Reibungsfaktor (°C)"
                  value={draft.inputs.friction}
                  set={(v) =>
                    patch((q) => {
                      q.inputs.friction = v;
                    })
                  }
                  min={-30}
                  max={60}
                />
              </div>
              <div className="quality-water">
                <span>Empfohlenes Wasser · Schätzwert</span>
                <strong>{estimate ? `${amount(estimate.celsius)} °C` : "Noch nicht bestimmbar"}</strong>
                <p>
                  {estimate?.practical === false
                    ? "Rechnerisch außerhalb 0–40 °C. Nicht ungeprüft übernehmen: Zutaten vorkühlen und Eingaben/Methode prüfen."
                    : estimate
                      ? "Am Thermometer prüfen, auch bei kühlschrankkaltem Wasser. Keine Gerätesteuerung."
                      : "Raum-, Mehltemperatur und einen gemessenen oder bewusst selbst gesetzten Reibungsfaktor eingeben. Kein erfundener TM7-Standardwert."}
                </p>
              </div>
              <details>
                <summary>Berechnung, Ziel und Kalibrierung</summary>
                <p>
                  Wasser ≈ 3 × Zieltemperatur − Raum − Mehl − Reibungsfaktor. Klassische Bäckerei-Näherung, keine genaue
                  thermische Simulation. Ziel ist die Mitte deines Bereichs.
                </p>
                <div className="quality-grid">
                  <Numeric
                    label="Teigziel von (°C)"
                    value={draft.target.min}
                    set={(v) =>
                      patch((q) => {
                        q.target.min = v ?? NaN;
                      })
                    }
                    min={10}
                    max={35}
                  />
                  <Numeric
                    label="Teigziel bis (°C)"
                    value={draft.target.max}
                    set={(v) =>
                      patch((q) => {
                        q.target.max = v ?? NaN;
                      })
                    }
                    min={10}
                    max={40}
                  />
                  <Numeric
                    label="Tatsächliche Maschinen-Knetzeit (Min.)"
                    value={draft.kneadMinutes}
                    set={(v) =>
                      patch((q) => {
                        q.kneadMinutes = v;
                      })
                    }
                    min={0}
                    max={120}
                  />
                  <Numeric
                    label="Manuelles Nachkneten (Min.)"
                    value={draft.manualMinutes}
                    set={(v) =>
                      patch((q) => {
                        q.manualMinutes = v;
                      })
                    }
                    min={0}
                    max={120}
                  />
                </div>
                <p className="field-hint">
                  Kalibrierung nur unmittelbar nach dem Kneten mit gemessenen Zutaten und Teigendtemperatur erfassen.
                  Keine spätere Kühlschrankmessung verwenden.
                </p>
                <button
                  disabled={
                    busy ||
                    !temperature ||
                    inFermentation ||
                    draft.inputs.room === null ||
                    draft.inputs.flour === null ||
                    draft.inputs.water === null ||
                    draft.kneadMinutes === null
                  }
                  onClick={() =>
                    patch((q) => {
                      q.calibration = {
                        flourName: recordFlour(q, s),
                        room: q.inputs.room!,
                        flour: q.inputs.flour!,
                        water: q.inputs.water!,
                        final: temperature!.value,
                        device: s.device,
                        hydration: s.monitor.formula.hydration,
                        batchFlour: sessionBatches(s).flour,
                        autolyse: s.preparation.autolyseMinutes,
                        kneadMinutes: q.kneadMinutes!,
                      };
                      q.inputs.friction = frictionFactor(
                        q.inputs.room!,
                        q.inputs.flour!,
                        q.inputs.water!,
                        temperature!.value,
                      );
                    })
                  }
                >
                  Letzte Teigmessung bewusst kalibrieren
                </button>
                {temperature && (
                  <p className="field-hint">
                    Messung: {amount(temperature.value)} °C · {sessionDate(temperature.at)}
                  </p>
                )}
                {samples.length > 0 && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      patch((q) => {
                        q.inputs.friction = [...samples.map((x) => x.factor)].sort((a, b) => a - b)[
                          Math.floor(samples.length / 2)
                        ];
                      })
                    }
                  >
                    {samples.length} vergleichbare Kalibrierung(en) als Schätzwert nutzen
                  </button>
                )}
                <p className="field-hint">
                  Vergleichbar: gleiches Gerät, Mehl, ähnliche Hydration/Chargengröße und gleiche Autolyse. Knetdauer
                  und Ablauf trotzdem selbst vergleichen.
                </p>
              </details>
            </SectionCard>
            <SectionCard title="Referenz für den nächsten Teig">
              <details>
                <summary>Optionales 48-Stunden-Profil</summary>
                <p>
                  Optional: Caputo Pizzeria · 64 % Wasser · 3 % Salz · 0,1 % Trockenhefe · 30 Min. Autolyse · 24/20/4 h
                  Gare · 4 °C Kühlschrank. Temperaturziel 23–24 °C, Stein 425 °C.
                </p>
                <p>
                  Keine feste Knetdauer. Fenstertest und Stretch & Fold, zusätzlich 30 Minuten anfängliche Ruhe plus 10
                  Minuten Qualitäts-Arbeitsbudget.
                </p>
              </details>
              <Link className="button" to="/session/planen?new=1&reference=quality">
                Profil im Backplan prüfen
              </Link>
            </SectionCard>
          </>
        )}
        {section === "checks" && (
          <>
            <SectionCard title="Teigtemperatur">
              <div className="quality-temperature" data-tone={a.tone}>
                <span>Letzte tatsächliche Messung</span>
                <strong>{temperature ? `${amount(temperature.value)} °C` : "Noch nicht gemessen"}</strong>
                <span>{a.label}</span>
                <p>{a.advice}</p>
              </div>
              <SharedTemperatures access={sessionMonitor(access)} onEditingChange={setTempEditing} />
            </SectionCard>
            <SectionCard title="Fenstertest">
              <DoughTechnique />
              <Choice
                label="Wie verhält sich der Teig?"
                value={draft.window?.result ?? null}
                options={windowLabels}
                set={(v) =>
                  patch((q) => {
                    q.window = v ? { result: v, at: new Date().toISOString() } : null;
                  })
                }
              />
              <p className="quality-advice">
                {inFermentation
                  ? "Der Fenstertest dokumentiert die Teigzubereitung. Nach begonnener Gare nicht allein für diesen Test weiterkneten; den aktuellen Zustand mit dem Phasen-Check beurteilen."
                  : glutenAdvice(draft.window?.result ?? null, temperature?.value ?? null, draft)}
              </p>
              <p className="field-hint">
                Autolyse: {s.preparation.autolyseMinutes} Min. · Hydration: {s.monitor.formula.hydration} %. Mehl und
                Verarbeitung mitbetrachten. Kein einzelner Test garantiert das Backergebnis.
              </p>
            </SectionCard>
            <SectionCard title="Dehnen, Falten & Ruhe">
              <DoughTechnique kind="fold" />
              <Choice
                label="Stretch & Fold"
                value={draft.folds === null ? null : draft.folds.done ? "done" : "skip"}
                options={{ done: "Durchgeführt", skip: "Übersprungen" }}
                set={(v) =>
                  patch((q) => {
                    q.folds = v ? { done: v === "done", at: new Date().toISOString() } : null;
                  })
                }
              />
              <Numeric
                label="Optionale anfängliche Ruhe (Min.)"
                min={0}
                max={120}
                value={draft.rest.minutes}
                set={(v) =>
                  patch((q) => {
                    q.rest.minutes = v ?? NaN;
                  })
                }
              />
              <p className="field-hint">
                Nur der ausdrücklich im Backplan gespeicherte Ruhewert verändert den Plan. Hier wird die tatsächliche
                Ruhe dokumentiert. Keine stille Verlängerung der 48 Stunden.
              </p>
              {draft.rest.startedAt ? (
                <>
                  <output className="quality-countdown">
                    {Math.floor((due ?? 0) / 60000)}:{String(Math.floor((due ?? 0) / 1000) % 60).padStart(2, "0")}
                  </output>
                  <p>
                    {due === 0
                      ? "Richtzeit erreicht. Teig prüfen; Stockgare selbst starten."
                      : "App-Timer anhand gespeicherter Startzeit. Kein Hintergrundalarm garantiert."}
                  </p>
                </>
              ) : (
                <button
                  disabled={busy || inFermentation}
                  onClick={() => void save({ ...draft, rest: { ...draft.rest, startedAt: new Date().toISOString() } })}
                >
                  Tatsächliche Ruhe starten und speichern
                </button>
              )}
              {inFermentation && !draft.rest.startedAt && (
                <p className="field-hint">
                  Die Gare hat bereits begonnen. Eine anfängliche Ruhe wird nicht nachträglich gestartet; fehlende
                  historische Angaben kannst du in den Backnotizen ergänzen.
                </p>
              )}
            </SectionCard>
            <SectionCard title="Freiwilliger Phasen-Check">
              <label>
                Zuordnung
                <select
                  value={check.stage}
                  onChange={(e) => setCheck({ ...check, stage: e.target.value as QualityCheck["stage"] })}
                >
                  <option value="bulk">Nach der Stockgare / vor Portionieren</option>
                  <option value="piece">Während der Stückgare</option>
                  <option value="bake">Vor dem Backen</option>
                </select>
              </label>
              <Choice
                label="Teigzustand"
                value={check.feel}
                options={feelLabels}
                set={(v) => setCheck({ ...check, feel: v })}
              />
              <details>
                <summary>Weitere Merkmale und Notiz</summary>
                <Choice
                  label="Volumen"
                  value={check.volume}
                  options={{
                    little: "Kaum verändert",
                    slight: "Leicht aufgegangen",
                    clear: "Deutlich aufgegangen",
                    double: "Ungefähr verdoppelt",
                  }}
                  set={(v) => setCheck({ ...check, volume: v })}
                />
                <Choice
                  label="Oberfläche"
                  value={check.surface}
                  options={{
                    tense: "Glatt und gespannt",
                    bubbles: "Luftig mit Bläschen",
                    collapsed: "Schlaff oder eingefallen",
                  }}
                  set={(v) => setCheck({ ...check, surface: v })}
                />
                <Choice
                  label="Elastizität"
                  value={check.elasticity}
                  options={{ fast: "Federt schnell", slow: "Federt langsam", soft: "Sehr weich" }}
                  set={(v) => setCheck({ ...check, elasticity: v })}
                />
                <Choice
                  label="Gärblasen sichtbar?"
                  value={check.bubbles === null ? null : check.bubbles ? "yes" : "no"}
                  options={{ yes: "Ja", no: "Nein" }}
                  set={(v) => setCheck({ ...check, bubbles: v === null ? null : v === "yes" })}
                />
                <Choice
                  label="Tragfähige Teigstabilität?"
                  value={check.stable === null ? null : check.stable ? "yes" : "no"}
                  options={{ yes: "Ja", no: "Nein" }}
                  set={(v) => setCheck({ ...check, stable: v === null ? null : v === "yes" })}
                />
                <label>
                  Check-Notiz
                  <textarea
                    maxLength={1000}
                    value={check.notes}
                    onChange={(e) => setCheck({ ...check, notes: e.target.value })}
                  />
                </label>
              </details>
              <div className="p3-actions">
                <button className="primary" disabled={busy} onClick={() => void saveCheck()}>
                  Check speichern
                </button>
                <button disabled={busy} onClick={() => void saveCheck(true)}>
                  Check überspringen
                </button>
              </div>
              <details>
                <summary>Bisherige Checks ({draft.checks.length})</summary>
                {draft.checks.map((c) => (
                  <p key={c.id}>
                    {sessionDate(c.at)} · {c.stage} ·{" "}
                    {c.skipped ? "Übersprungen" : c.feel ? feelLabels[c.feel] : "Merkmale erfasst"} {c.notes}
                  </p>
                ))}
              </details>
            </SectionCard>
            <SectionCard title="Rundwirken">
              <DoughTechnique kind="round" />
              <p>
                Mit wenig Mehl, sanften kurzen Bewegungen Oberflächenspannung aufbauen. Bei sehr straffem Teig kurz
                entspannen lassen; instabilen Teig schonend behandeln.
              </p>
            </SectionCard>
            <details className="card">
              <summary>Chargendetails · optional</summary>
              <p>Eine Anleitung und ein gemeinsamer Gärstart. Hier nur einzelne Auffälligkeiten dokumentieren.</p>
              <label>
                Charge
                <select value={batch} onChange={(e) => setBatch(Number(e.target.value))}>
                  {Array.from({ length: sessionBatches(s).count }, (_, i) => (
                    <option value={i} key={i}>
                      Charge {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <Numeric
                label="Chargentemperatur (°C)"
                value={selectedBatch?.celsius ?? null}
                set={(v) => updateBatch(v, selectedBatch?.notes ?? "")}
              />
              <label>
                Auffälligkeit dieser Charge
                <textarea
                  maxLength={1000}
                  value={selectedBatch?.notes ?? ""}
                  onChange={(e) => updateBatch(selectedBatch?.celsius ?? null, e.target.value)}
                />
              </label>
            </details>
          </>
        )}
        {section === "bake" && (
          <>
            <SectionCard title="Pre-Bake-Check">
              <div className="quality-status" data-tone={assessment.tone}>
                <span>Zustandsbasierte Einschätzung</span>
                <h3>{assessment.status}</h3>
                <p>Sicherheit: {assessment.certainty}</p>
                {assessment.actions.map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
              <p>
                21–23 °C Teigtemperatur sind Orientierung. 18–19 °C allein bedeuten nicht unreif. Stabilität, Oberfläche
                und mehrere Beobachtungen gemeinsam prüfen.
              </p>
              <Link className="button" to="/qualitaet?tab=checks">
                Teigreife, Temperatur & Oberfläche prüfen
              </Link>
              <Numeric label="Steintemperatur jetzt (°C)" value={stone} set={setStone} min={0} max={600} />
              <button
                disabled={busy || stone === null}
                onClick={() => {
                  if (stone !== null)
                    void save({
                      ...draft,
                      stones: [
                        ...draft.stones,
                        { id: crypto.randomUUID(), at: new Date().toISOString(), celsius: stone, ready: null },
                      ],
                    });
                }}
              >
                Steinmessung speichern
              </button>
              <p>
                Ziel Cozze 13 Zoll Classic: {draft.target.stoneMin}–{draft.target.stoneMax} °C, persönliche Vorgabe für
                neapolitanischen Stil.
              </p>
              {draft.stones.at(-1) && (
                <p className="quality-advice">
                  {draft.stones.at(-1)!.celsius < draft.target.stoneMin
                    ? "Stein unter Ziel: längere Backzeit und weniger ausgeprägte Krustenentwicklung sind möglich. Aufheizung und Teigzustand prüfen."
                    : draft.stones.at(-1)!.celsius > draft.target.stoneMax
                      ? "Stein über Ziel: Boden kann schneller verbrennen. Temperatur und Backführung bewusst prüfen."
                      : "Stein im persönlichen Zielbereich. Keine Garantie für Ofenbereitschaft an allen Stellen."}
                </p>
              )}
              <Choice
                label="Ofen bereit?"
                value={draft.preBake?.ready === null || !draft.preBake ? null : draft.preBake.ready ? "yes" : "no"}
                options={{ yes: "Geprüft und bereit", no: "Noch nicht bereit" }}
                set={(v) =>
                  patch((q) => {
                    q.preBake = {
                      at: new Date().toISOString(),
                      ready: v === null ? null : v === "yes",
                      notes: q.preBake?.notes ?? "",
                    };
                  })
                }
              />
              <details>
                <summary>Temperaturziel anpassen & Verlauf</summary>
                <Numeric
                  label="Steinziel von (°C)"
                  min={100}
                  max={500}
                  value={draft.target.stoneMin}
                  set={(v) =>
                    patch((q) => {
                      q.target.stoneMin = v ?? NaN;
                    })
                  }
                />
                <Numeric
                  label="Steinziel bis (°C)"
                  min={100}
                  max={550}
                  value={draft.target.stoneMax}
                  set={(v) =>
                    patch((q) => {
                      q.target.stoneMax = v ?? NaN;
                    })
                  }
                />
                <p>Zwischen Pizzen erneut messen und als neuen Messwert speichern.</p>
                {draft.stones.map((t) => (
                  <p key={t.id}>
                    {sessionDate(t.at)} · {t.celsius} °C
                  </p>
                ))}
              </details>
            </SectionCard>
            <SectionCard title="Schonend öffnen">
              <ol>
                <li>Luft vorsichtig von der Mitte zum Rand bewegen.</li>
                <li>Die äußeren 1,5–2 cm möglichst unberührt lassen.</li>
                <li>Gleichmäßige Dicke erhalten und nicht überdehnen.</li>
                <li>Belegte Pizza zeitnah einschießen.</li>
                <li>Zwischen Pizzen Stein an mehreren Stellen erneut prüfen.</li>
              </ol>
            </SectionCard>
          </>
        )}
        {(section === "checks" || section === "bake") && (
          <SectionCard title="Fotodokumentation">
            <p>Optional, lokal und ohne Bildanalyse. Bis zu sechs optimierte Bilder pro Teigplan.</p>
            <label>
              Foto nach Stockgare
              <input
                type="file"
                accept="image/*"
                disabled={busy || draft.photos.length >= 6}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setPhotoBusy(true);
                    void optimizedPhoto(file)
                      .then((data) =>
                        patch((q) => {
                          q.photos.push({
                            id: crypto.randomUUID(),
                            at: new Date().toISOString(),
                            stage: "bulk",
                            data,
                            caption: "",
                          });
                        }),
                      )
                      .catch((e) => setError(errorText(e)))
                      .finally(() => setPhotoBusy(false));
                  }
                }}
              />
            </label>
            <label>
              Foto nach Stückgare
              <input
                type="file"
                accept="image/*"
                disabled={busy || draft.photos.length >= 6}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setPhotoBusy(true);
                    void optimizedPhoto(file)
                      .then((data) =>
                        patch((q) => {
                          q.photos.push({
                            id: crypto.randomUUID(),
                            at: new Date().toISOString(),
                            stage: "piece",
                            data,
                            caption: "",
                          });
                        }),
                      )
                      .catch((e) => setError(errorText(e)))
                      .finally(() => setPhotoBusy(false));
                  }
                }}
              />
            </label>
            <div className="quality-photos">
              {draft.photos.map((p) => (
                <figure key={p.id}>
                  <img src={p.data} alt={`Eigener Teig nach ${p.stage === "bulk" ? "Stockgare" : "Stückgare"}`} />
                  <figcaption>{sessionDate(p.at)}</figcaption>
                  <button
                    onClick={() =>
                      patch((q) => {
                        q.photos = q.photos.filter((x) => x.id !== p.id);
                      })
                    }
                  >
                    Foto entfernen
                  </button>
                </figure>
              ))}
            </div>
          </SectionCard>
        )}
        {section === "lab" && (
          <>
            {past && (
              <SectionCard title="Vergleich mit dem letzten Backvorgang">
                <p>
                  {past.name} · {sessionDate(past.actual.complete ?? past.updatedAt)}
                </p>
                <ul>
                  {compareBakes(s, draft, past, pastQ ?? null).differences.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <p>
                  Erneut dokumentiert:{" "}
                  {compareBakes(s, draft, past, pastQ ?? null)
                    .shared.map((x) => symptoms[x])
                    .join(" · ") || "Keine gemeinsamen Symptome erfasst"}
                </p>
                <p className="field-hint">{compareBakes(s, draft, past, pastQ ?? null).note}</p>
              </SectionCard>
            )}
            <SectionCard title="FORNO Dough Lab">
              <p>Mögliche Zusammenhänge statt eindeutiger Diagnose. Mehrere Symptome werden gemeinsam betrachtet.</p>
              <div className="quality-symptoms">
                {Object.entries(symptoms).map(([id, label]) => (
                  <button
                    key={id}
                    aria-pressed={draft.symptoms.includes(id as Symptom)}
                    onClick={() =>
                      patch((q) => {
                        q.symptoms = q.symptoms.includes(id as Symptom)
                          ? q.symptoms.filter((x) => x !== id)
                          : [...q.symptoms, id as Symptom];
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              {findings.length ? (
                <ol className="quality-findings">
                  {findings.map((f) => (
                    <li key={f.id}>
                      <h3>{f.action}</h3>
                      <p>{f.why}</p>
                      {f.missing.length > 0 && <p className="field-hint">Fehlt: {f.missing.join(" · ")}</p>}
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.improvements.includes(f.id)}
                          onChange={(e) =>
                            patch((q) => {
                              q.improvements = e.target.checked
                                ? [...q.improvements, f.id]
                                : q.improvements.filter((x) => x !== f.id);
                            })
                          }
                        />
                        Als Verbesserung vormerken
                      </label>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>Wähle ein oder mehrere beobachtete Probleme. Ohne Symptome wird keine Diagnose erzeugt.</p>
              )}
              <p className="field-hint">
                Prioritäten sind eine nachvollziehbare Prüfreihenfolge, keine Ursachen-Wahrscheinlichkeiten. Klebrigkeit
                plus wenig Trieb wird nicht automatisch als Hefemangel bewertet.
              </p>
            </SectionCard>
            <SectionCard title="Nächster Versuch">
              <Choice
                label="Vergleichsmethode"
                value={draft.mode}
                options={{ controlled: "Eine kontrollierte Änderung", process: "Gesamten Prozess optimieren" }}
                set={(v) =>
                  patch((q) => {
                    q.mode = v ?? "controlled";
                  })
                }
              />
              <p>
                {draft.mode === "controlled"
                  ? "Möglichst einen Parameter ändern und die übrigen Bedingungen dokumentieren."
                  : "Mehrere Änderungen können helfen; die ursprüngliche Ursache lässt sich damit nicht eindeutig isolieren."}
              </p>
              <ul>
                {draft.improvements.map((i) => (
                  <li key={i}>{improvements[i]}</li>
                ))}
              </ul>
              <button
                disabled={busy || dirty || !draft.improvements.length || !saved}
                onClick={() =>
                  void command(async () => {
                    if (draft.mode === "controlled" && draft.improvements.length > 1)
                      throw Error(
                        "Für einen kontrollierten Versuch genau eine Verbesserung wählen oder die Prozessoptimierung auswählen.",
                      );
                    await qa.run(() =>
                      qa.repository.next({ from: s.id, items: draft.improvements, mode: draft.mode }, root.revision),
                    );
                    setNotice(
                      "Verbesserungen für den nächsten Teigplan vorgemerkt. Keine Rezeptur automatisch geändert.",
                    );
                  })
                }
              >
                Gespeicherte Verbesserungen in nächsten Plan übernehmen
              </button>
              <label>
                Persönliche Bewertung
                <select
                  value={draft.rating ?? ""}
                  onChange={(e) =>
                    patch((q) => {
                      q.rating = e.target.value ? Number(e.target.value) : null;
                    })
                  }
                >
                  <option value="">Nicht bewertet</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} Sterne
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Backnotizen
                <textarea
                  maxLength={4000}
                  value={draft.notes}
                  onChange={(e) =>
                    patch((q) => {
                      q.notes = e.target.value;
                    })
                  }
                />
              </label>
              {s.completed && (
                <button
                  disabled={busy}
                  onClick={() =>
                    patch((q) => {
                      q.archive = structuredClone(s);
                    })
                  }
                >
                  Abgeschlossenen Prozess im Protokoll archivieren
                </button>
              )}
            </SectionCard>
          </>
        )}
        {section === "history" && <History access={access} />}
        {section !== "history" && (
          <div className="quality-save">
            <button
              disabled={busy || tempEditing || !actualDirty}
              className="primary"
              onClick={() => void (checkDirty ? saveCheck() : save())}
            >
              Protokoll speichern
            </button>
            <button
              disabled={busy || !actualDirty}
              onClick={() => {
                const value = structuredClone(saved ?? qualityFor(s));
                setDraft(value);
                setBaseline(JSON.stringify(value));
                setCheck({
                  ...check,
                  feel: null,
                  volume: null,
                  surface: null,
                  elasticity: null,
                  bubbles: null,
                  stable: null,
                  notes: "",
                });
                setError("");
              }}
            >
              Änderungen verwerfen
            </button>
          </div>
        )}
        {checkDirty && <p className="field-hint">Der aktuelle Teig-Check wird beim Speichern mit übernommen.</p>}
      </fieldset>
      {error && (
        <p role="alert" className="error">
          {error} Dein Entwurf bleibt erhalten.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
function History({ access }: { access: SessionAccess }) {
  const root = access.quality?.state;
  if (!root) return null;
  const rows = root.records.map((q) => ({
    q,
    s: access.state.sessions.find((s) => s.id === q.sessionId) ?? q.archive,
  }));
  return (
    <section className="card quality-history">
      <h2>Backvorgänge vergleichen</h2>
      <p>Planwerte und tatsächliche Beobachtungen bleiben getrennt. Leere Felder sind nicht gemessen.</p>
      {rows.length ? (
        <div className="quality-comparison">
          {rows.map(({ q, s }) => (
            <article key={q.sessionId}>
              <h3>{s?.name ?? "Erhaltenes Qualitätsprotokoll"}</h3>
              <p>
                {sessionDate(q.updatedAt)} · {q.rating ? `${q.rating}/5 Sterne` : "Ohne Bewertung"}
              </p>
              {s && (
                <>
                  <dl>
                    <div>
                      <dt>Mehl / Hydration</dt>
                      <dd>
                        {recordFlour(q, s)} · {s.monitor.formula.hydration} %
                      </dd>
                    </div>
                    <div>
                      <dt>Hefe laut Rezept</dt>
                      <dd>
                        {amount(s.monitor.yeastGrams, 2)} g {s.monitor.yeastKind === "instant" ? "trocken" : "frisch"}
                      </dd>
                    </div>
                    <div>
                      <dt>Stockgare Ist</dt>
                      <dd>
                        {s.actual.bulk && s.actual.balls
                          ? `${amount((Date.parse(s.actual.balls) - Date.parse(s.actual.bulk)) / 3600000)} h`
                          : "Nicht vollständig erfasst"}
                      </dd>
                    </div>
                    <div>
                      <dt>Stückgare kalt Ist</dt>
                      <dd>
                        {s.actual.balls && s.actual.acclimate
                          ? `${amount((Date.parse(s.actual.acclimate) - Date.parse(s.actual.balls)) / 3600000)} h`
                          : "Nicht vollständig erfasst"}
                      </dd>
                    </div>
                    <div>
                      <dt>Akklimatisierung Ist</dt>
                      <dd>
                        {s.actual.acclimate && s.actual.bake
                          ? `${amount((Date.parse(s.actual.bake) - Date.parse(s.actual.acclimate)) / 3600000)} h`
                          : "Nicht vollständig erfasst"}
                      </dd>
                    </div>
                    <div>
                      <dt>Letzte Teigmessung</dt>
                      <dd>{lastDough(s) ? `${lastDough(s)!.value} °C` : "Nicht erfasst"}</dd>
                    </div>
                  </dl>
                  <details>
                    <summary>Messungen, Rezept & Zeiten</summary>
                    <p>
                      Plan: {sessionDate(s.monitor.schedule.bakeAt)} · {s.monitor.formula.count} ×{" "}
                      {s.monitor.formula.ballGrams} g · {s.monitor.formula.salt} % Salz ·{" "}
                      {s.monitor.formula.yeastPercent} % Hefe
                    </p>
                    {Object.entries(s.actual).map(([key, at]) => (
                      <p key={key}>
                        {key} · Ist {sessionDate(at!)}
                      </p>
                    ))}
                    {s.monitor.temperatures.map((t) => (
                      <p key={t.id}>
                        {t.kind} · {t.celsius} °C · {sessionDate(t.at)}
                      </p>
                    ))}
                  </details>
                </>
              )}
              <p>
                Fenstertest: {q.window ? windowLabels[q.window.result] : "Nicht erfasst"} · Maschine:{" "}
                {q.kneadMinutes ?? "–"} Min. · Hand: {q.manualMinutes ?? "–"} Min. · Falten:{" "}
                {q.folds ? (q.folds.done ? "Ja" : "Übersprungen") : "Nicht erfasst"}
              </p>
              <p>
                Hefe geöffnet: {q.yeast.openedAt ?? "Unbekannt"} · Lagerung {q.yeast.storage || "Unbekannt"} · Luftdicht{" "}
                {q.yeast.airtight === null ? "Unbekannt" : q.yeast.airtight ? "Ja" : "Nein"}
              </p>
              <p>Stein: {q.stones.at(-1)?.celsius ?? "–"} °C</p>
              <p>{q.symptoms.map((x) => symptoms[x]).join(" · ") || "Keine Probleme dokumentiert"}</p>
              <p>{q.notes}</p>
              <ul>
                {q.improvements.map((i) => (
                  <li key={i}>{improvements[i]}</li>
                ))}
              </ul>
              <div className="quality-photos">
                {q.photos.map((p) => (
                  <img key={p.id} src={p.data} alt={`Eigener Teig · ${p.stage}`} />
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p>Noch keine Qualitätsprotokolle gespeichert.</p>
      )}
    </section>
  );
}
