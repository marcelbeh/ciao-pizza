import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PageHeading } from "../components/PageHeading";
import {
  addPizza,
  addStone,
  bottomLabels,
  inOven,
  initialQueue,
  moveUp,
  nightFor,
  nightSummary,
  putInOven,
  rate,
  rimLabels,
  shapingLabels,
  startNight,
  takeOut,
  turnDue,
  type BakedPizza,
  type BakeNightState,
} from "../core/bakeNight/model";
import type { PizzaEvening } from "../core/pizzaNight/model";
import type { PizzaSession } from "../core/session/model";
import { sessionTimeline } from "../core/session/workflow";
import type { BakeNightRepository } from "../infrastructure/storage/bakeNightRepository";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const time = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function Choices<T extends string>({
  label,
  value,
  options,
  disabled,
  set,
}: {
  label: string;
  value: T | null;
  options: Record<T, string>;
  disabled: boolean;
  set: (v: T | null) => void;
}) {
  return (
    <fieldset className="quality-choices">
      <legend>{label}</legend>
      {Object.entries<string>(options).map(([id, text]) => (
        <button
          type="button"
          key={id}
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => set(value === id ? null : (id as T))}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}

/** Keeps the phone screen on while the bake night is open, where the browser allows it. */
function useWakeLock(active: boolean) {
  const [status, setStatus] = useState<"on" | "off" | "unsupported">("off");
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLockSentinel> } })
      .wakeLock;
    if (!active) return;
    if (!wakeLock) {
      setStatus("unsupported");
      return;
    }
    let sentinel: WakeLockSentinel | null = null,
      alive = true;
    const request = () =>
      wakeLock
        .request("screen")
        .then((s) => {
          if (!alive) return void s.release();
          sentinel = s;
          setStatus("on");
          s.addEventListener("release", () => alive && setStatus("off"));
        })
        .catch(() => setStatus("off"));
    const visible = () => {
      if (document.visibilityState === "visible" && (!sentinel || sentinel.released)) void request();
    };
    void request();
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", visible);
      void sentinel?.release();
    };
  }, [active]);
  return status;
}

export function BakeNightPage({
  repository,
  session,
  evening,
}: {
  repository?: BakeNightRepository;
  session: PizzaSession | null;
  evening: PizzaEvening | null;
}) {
  const [state, setState] = useState<BakeNightState | null>(null),
    [loadError, setLoadError] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [now, setNow] = useState(Date.now()),
    [stone, setStone] = useState(""),
    [extra, setExtra] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    let active = true;
    void repository?.load().then((r) => {
      if (!active) return;
      setState(r.state);
      setLoadError(r.error);
    });
    return () => {
      active = false;
    };
  }, [repository]);
  const night = nightFor(state, session?.id);
  const current = inOven(night);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), current ? 250 : 15000);
    return () => window.clearInterval(timer);
  }, [!!current]);
  const wakeLock = useWakeLock(!!night);

  if (!repository) return <p className="error">Backabend ist in diesem Speicher nicht verfügbar.</p>;
  if (!session)
    return (
      <section className="card">
        <h1>Backabend</h1>
        <p>Plane zuerst einen Teig. Der Backabend gehört immer zu einer Pizza-Session.</p>
        <Link className="button primary" to="/session/planen">
          Teig planen
        </Link>
      </section>
    );
  if (loadError)
    return (
      <p role="alert" className="error">
        {loadError}
      </p>
    );
  if (!state) return <p role="status">Backabend wird geladen …</p>;
  const id = session.id;

  async function change(fn: (s: BakeNightState, at: string) => void) {
    setError("");
    setBusy(true);
    const operation = queue.current
      .catch(() => {})
      .then(() => repository!.update((s) => fn(s, new Date().toISOString())));
    queue.current = operation;
    try {
      setState(await operation);
      setNow(Date.now());
    } catch (e) {
      setError(`Nicht gespeichert. ${e instanceof Error ? e.message : "Bitte erneut versuchen."}`);
    } finally {
      setBusy(false);
    }
  }

  const preheat = sessionTimeline(session).find((e) => e.id === "preheat");
  const preheatIn = preheat ? Math.round((Date.parse(preheat.at) - now) / 60000) : null;
  const ovenCard = (
    <section className="card bake-oven" aria-labelledby="oven-title">
      <h2 id="oven-title">
        <Icon name="thermometer" /> Ofen
      </h2>
      {preheat && (
        <p>
          Vorheizen ab {time(preheat.at)} Uhr
          {preheatIn !== null && preheatIn > 0 && preheatIn < 24 * 60 && (
            <strong>
              {" "}
              · in {preheatIn >= 60 ? `${Math.floor(preheatIn / 60)} h ${preheatIn % 60} min` : `${preheatIn} min`}
            </strong>
          )}
          {preheat.temperatureC ? ` · Ziel ${preheat.temperatureC} °C` : ""}
        </p>
      )}
      {night && (
        <form
          className="bake-stone"
          onSubmit={(e) => {
            e.preventDefault();
            const celsius = Number(stone.replace(",", "."));
            void change((s, at) => addStone(s, id, celsius, at)).then(() => setStone(""));
          }}
        >
          <label>
            Steintemperatur (°C)
            <input
              inputMode="numeric"
              value={stone}
              onChange={(e) => setStone(e.target.value)}
              placeholder="z. B. 380"
            />
          </label>
          <button type="submit" disabled={busy || !stone.trim()}>
            Messen
          </button>
        </form>
      )}
      {night?.stones.length ? (
        <p className="muted">
          Zuletzt {night.stones.at(-1)!.celsius} °C um {time(night.stones.at(-1)!.at)} Uhr
        </p>
      ) : null}
    </section>
  );

  if (!night) {
    const planned = initialQueue(
      session.monitor.formula.count,
      (evening?.items ?? []).map((i) => ({ name: i.recipeSnapshot.name, quantity: i.quantity })),
    );
    return (
      <>
        <PageHeading title="Backabend" description="Ofen, Reihenfolge und Backzeit – direkt am Ofen." />
        {ovenCard}
        <section className="card">
          <h2>Bereit zum Backen?</h2>
          <p>
            {planned.length} {planned.length === 1 ? "Pizza" : "Pizzen"} in dieser Reihenfolge
            {evening?.items.length ? " aus deinem Pizzaabend" : ""}:
          </p>
          <ol className="bake-preview">
            {planned.map((p) => (
              <li key={p.id}>{p.name}</li>
            ))}
          </ol>
          <p className="field-hint">
            Der Bildschirm bleibt während des Backabends an, sofern dein Browser das erlaubt. Alles wird nur auf diesem
            Gerät gespeichert.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => void change((s, at) => startNight(s, id, planned, at))}
          >
            Backabend starten
            <Icon name="play" />
          </button>
        </section>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </>
    );
  }

  const elapsed = current ? Math.max(0, Math.floor((now - Date.parse(current.startedAt)) / 1000)) : 0;
  const summary = nightSummary(night);
  const done = night.baked.filter((p): p is BakedPizza & { seconds: number } => p.seconds !== null).reverse();
  return (
    <>
      <PageHeading title="Backabend" description="Ofen, Reihenfolge und Backzeit – direkt am Ofen." />
      <p className="muted bake-wakelock" role="status">
        {wakeLock === "on"
          ? "Bildschirm bleibt an."
          : wakeLock === "unsupported"
            ? "Dein Browser kann den Bildschirm nicht wach halten."
            : "Bildschirm kann ausgehen – Backabend bleibt gespeichert."}
      </p>
      <section className={`card bake-current ${current && turnDue(elapsed) ? "turn-due" : ""}`} aria-live="polite">
        {current ? (
          <>
            <p className="section-kicker">Im Ofen</p>
            <h2>{current.name}</h2>
            <p className="bake-timer" aria-label={`Backzeit ${clock(elapsed)}`}>
              {clock(elapsed)}
            </p>
            <p className="bake-turn">{turnDue(elapsed) ? "Jetzt drehen" : "Alle 20 Sekunden drehen"}</p>
            <button className="primary" disabled={busy} onClick={() => void change((s, at) => takeOut(s, id, at))}>
              Fertig – raus
              <Icon name="check" />
            </button>
          </>
        ) : night.queue.length ? (
          <>
            <p className="section-kicker">Als Nächstes</p>
            <h2>{night.queue[0].name}</h2>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void change((s, at) => putInOven(s, id, night.queue[0].id, at))}
            >
              In den Ofen
              <Icon name="play" />
            </button>
          </>
        ) : (
          <>
            <h2>Alle Pizzen sind gebacken</h2>
            <p>Bewerte die Pizzen unten – das hilft beim nächsten Teig.</p>
          </>
        )}
      </section>
      {night.queue.length > (current ? 0 : 1) && (
        <section className="card" aria-labelledby="queue-title">
          <h2 id="queue-title">Reihenfolge</h2>
          <ol className="bake-queue">
            {night.queue.map((p, i) =>
              !current && i === 0 ? null : (
                <li key={p.id}>
                  <span>{p.name}</span>
                  {i > (current ? 0 : 1) && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${p.name} nach vorne`}
                      onClick={() => void change((s, at) => moveUp(s, id, p.id, at))}
                    >
                      ↑
                    </button>
                  )}
                  {!current && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void change((s, at) => putInOven(s, id, p.id, at))}
                    >
                      Jetzt backen
                    </button>
                  )}
                </li>
              ),
            )}
          </ol>
        </section>
      )}
      <form
        className="card bake-add"
        onSubmit={(e) => {
          e.preventDefault();
          void change((s, at) => addPizza(s, id, extra, at)).then(() => setExtra(""));
        }}
      >
        <label>
          Pizza hinzufügen
          <input
            value={extra}
            maxLength={100}
            onChange={(e) => setExtra(e.target.value)}
            placeholder="z. B. Marinara"
          />
        </label>
        <button type="submit" disabled={busy || !extra.trim()}>
          Hinzufügen
        </button>
      </form>
      {ovenCard}
      {done.length > 0 && (
        <section className="card" aria-labelledby="baked-title">
          <h2 id="baked-title">Gebacken</h2>
          <p className="muted">
            {summary.baked} gebacken · {summary.left} offen
            {summary.medianSeconds !== null && ` · typisch ${clock(summary.medianSeconds)} min`}
          </p>
          <ul className="bake-done">
            {done.map((p) => (
              <li key={p.id}>
                <p>
                  <strong>{p.name}</strong> · {clock(p.seconds)} min
                </p>
                <Choices
                  label="Boden"
                  value={p.bottom}
                  options={bottomLabels}
                  disabled={busy}
                  set={(v) => void change((s, at) => rate(s, id, p.id, { bottom: v }, at))}
                />
                <Choices
                  label="Rand"
                  value={p.rim}
                  options={rimLabels}
                  disabled={busy}
                  set={(v) => void change((s, at) => rate(s, id, p.id, { rim: v }, at))}
                />
                <Choices
                  label="Ausziehen"
                  value={p.shaping}
                  options={shapingLabels}
                  disabled={busy}
                  set={(v) => void change((s, at) => rate(s, id, p.id, { shaping: v }, at))}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
