import { useState } from "react";
import { temperaturePoints } from "../app/fermentationView";
import type { MonitorPlan, TemperatureEvent } from "../core/maturity/model";
const value = (n: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(n);
const date = (at: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(
    new Date(at),
  );
export function TemperatureChart({ plan, now }: { plan: MonitorPlan; now: number }) {
  const [kind, setKind] = useState<TemperatureEvent["kind"]>("dough"),
    [selected, setSelected] = useState("");
  const points = temperaturePoints(plan, kind, now);
  const names = { dough: "Teig", fridge: "Kühlschrank", room: "Raum" };
  const start = points.length ? Date.parse(points[0].at) : 0,
    end = points.length ? Date.parse(points.at(-1)!.at) : 0;
  let low = Math.min(...points.map((p) => p.value)),
    high = Math.max(...points.map((p) => p.value));
  if (low === high) {
    low -= 1;
    high += 1;
  }
  const drawn = points.map((p) => ({
    ...p,
    x: start === end ? 173 : 40 + ((Date.parse(p.at) - start) / (end - start)) * 266,
    y: 112 - ((p.value - low) / (high - low)) * 96,
  }));
  const chosen = drawn.find((p) => p.id === selected) ?? drawn.at(-1);
  return (
    <section className="temperature-chart" aria-label="Gespeicherter Temperaturverlauf">
      <div className="chart-kinds" role="group" aria-label="Temperaturreihe">
        {(["dough", "fridge", "room"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === kind}
            onClick={() => {
              setKind(k);
              setSelected("");
            }}
          >
            {names[k]}
          </button>
        ))}
      </div>
      {points.length >= 2 ? (
        <>
          <svg
            viewBox="0 0 320 146"
            role="img"
            aria-label={`${names[kind]}temperaturverlauf: ${points.length} tatsächliche Messpunkte`}
          >
            <text x="2" y="18">
              {value(high)} °C
            </text>
            <text x="2" y="114">
              {value(low)} °C
            </text>
            <path className="chart-grid" d="M40 16H306M40 64H306M40 112H306" />
            {start !== end && <polyline className="chart-line" points={drawn.map((p) => `${p.x},${p.y}`).join(" ")} />}
            {drawn.map((p) => (
              <g
                key={p.id}
                role="button"
                tabIndex={0}
                aria-label={`${value(p.value)} °C · ${date(p.at)}`}
                onClick={() => setSelected(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(p.id);
                  }
                }}
              >
                <circle cx={p.x} cy={p.y} r="13" fill="transparent" />
                <circle className="chart-point" cx={p.x} cy={p.y} r={chosen?.id === p.id ? 5 : 3} />
                <title>
                  {value(p.value)} °C · {date(p.at)}
                </title>
              </g>
            ))}
            <text x="40" y="140">
              {date(points[0].at)}
            </text>
            <text x="306" y="140" textAnchor="end">
              {date(points.at(-1)!.at)}
            </text>
          </svg>
          {chosen && (
            <p className="chart-reading">
              <strong>{value(chosen.value)} °C</strong>
              <time dateTime={chosen.at}>{date(chosen.at)}</time>
              <span>Tatsächlich erfasst</span>
            </p>
          )}
          <p className="cinema-caption">
            {start === end
              ? "Messpunkte am gleichen Zeitpunkt; kein Zeitverlauf ableitbar."
              : "Die Linie verbindet nur gespeicherte Messpunkte. Keine Simulation oder Temperaturprognose."}
          </p>
        </>
      ) : (
        <p className="cinema-caption">
          {points.length === 1
            ? `Eine ${names[kind]}messung: ${value(points[0].value)} °C · ${date(points[0].at)}. Ein Verlauf benötigt mindestens zwei Messpunkte.`
            : "Noch keine zeitlich erfassten Messungen für diese Reihe. Basiswerte ohne Zeitpunkt werden nicht als Verlauf gezeichnet."}
        </p>
      )}
    </section>
  );
}
