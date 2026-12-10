import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PageHeading } from "../components/PageHeading";
import type { SessionAccess } from "./sessionAccess";
import { amount, errorText, sessionDate } from "./SessionPages";
export function EmptySessionHome() {
  return (
    <div className="dough-empty">
      <img src={`${import.meta.env.BASE_URL}food/fresh-dough.webp`} alt="" />
      <p className="section-kicker">FORNO. begleitet deinen Teig</p>
      <h1>
        Guter Teig.
        <br />
        Ein klarer Plan.
      </h1>
      <p>Plane deine Menge und deinen Backtermin. FORNO. begleitet dich vom Kneten bis zum Backen.</p>
      <Link className="button primary" to="/session/planen">
        Teig planen
        <Icon name="arrow" />
      </Link>
    </div>
  );
}
export function SessionIndex({ access }: { access: SessionAccess }) {
  const [error, setError] = useState("");
  return (
    <>
      <PageHeading title="Deine Teigpläne" description="Gespeicherte Planungen und bisherige Zubereitungen." />
      <Link className="button primary" to="/session/planen?new=1">
        Teig planen
        <Icon name="arrow" />
      </Link>
      <div className="session-list">
        {access.state.sessions.length ? (
          access.state.sessions
            .slice()
            .reverse()
            .map((s) => (
              <section className="card" key={s.id}>
                <span className="section-kicker">
                  {s.completed
                    ? "Abgeschlossen"
                    : s.id === access.state.activeId
                      ? "Aktive Session"
                      : "Gespeicherte Session"}
                </span>
                <h2>{s.name}</h2>
                <p>{s.scheduleRemoved ? "Ohne Backtermin" : sessionDate(s.monitor.schedule.bakeAt)}</p>
                <p className="muted">
                  {s.monitor.formula.count} Pizzen · {amount(s.monitor.formula.ballGrams)} g · {s.device.toUpperCase()}
                </p>
                {s.id === access.state.activeId ? (
                  <Link className="button" to="/session">
                    Teig öffnen
                    <Icon name="arrow" />
                  </Link>
                ) : (
                  <button
                    disabled={access.busy}
                    onClick={() => {
                      setError("");
                      void access
                        .run(() => access.repository.select(s.id, access.state.activeId))
                        .catch((e) => setError(errorText(e)));
                    }}
                  >
                    Diesen Teigplan auswählen
                  </button>
                )}
              </section>
            ))
        ) : (
          <section className="card">
            <h2>Noch kein Teigplan</h2>
            <p className="muted">
              Beginne mit deinem Backtermin. Bisherige Daten bleiben in Wissen & Werkzeuge erreichbar.
            </p>
          </section>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
export function KnowledgePage() {
  return (
    <>
      <PageHeading title="Wissen & Werkzeuge" description="Alles für deinen Pizzaabend. Lokal und ohne Konto." />
      <section className="card knowledge-card">
        <h2>Deine Pizza begleiten</h2>
        {[
          ["/pizzaabend", "Pizzaabend & Beläge", "pizza"],
          ["/teig", "Zutaten & Rezeptur", "wheat"],
          ["/zeitplan", "Backplan & Termin löschen", "clock"],
          ["/reife-monitor", "Reife-Monitor", "trend"],
          ["/einstellungen", "Gerät, Darstellung & Sicherung", "settings"],
        ].map(([to, label, icon]) => (
          <Link to={to} key={to}>
            <Icon name={icon as "pizza"} />
            <span>{label}</span>
            <Icon name="chevron" />
          </Link>
        ))}
      </section>
      <section className="card knowledge-card">
        <h2>Gut zu wissen</h2>
        <details>
          <summary>Planzeit und tatsächliche Reife</summary>
          <p>
            Der Zeitbogen zeigt den geplanten Ablauf. Temperatur und freiwillige Teig-Checks geben zusätzliche Hinweise,
            keine exakten Reifeprozente. Den Zeitplan ändert FORNO. nie automatisch.
          </p>
        </details>
        <details>
          <summary>Mehrere Chargen, ein Teig</summary>
          <p>
            Du durchläufst die Anleitung einmal und wiederholst die Arbeitsschritte praktisch nach Bedarf. Die Mengen
            gelten je Charge. Erst „Alle Chargen fertig – Stockgare starten“ bestätigt den gemeinsamen Start.
          </p>
        </details>
        <details>
          <summary>Gerätewerte und Kapazität</summary>
          <p>
            2,2 Liter Mixtopfvolumen sind beim TM7 bestätigt. Eine universelle Hersteller-Mehlgrenze für diese
            individuelle Rezeptur ist nicht verifiziert. Daher bleibt die persönliche Aufteilung auf höchstens 400 g
            Mehl bestehen. Beim TM6 wird zusätzlich höchstens 1 kg Teig berücksichtigt. Volumen und geprüfte
            Rezeptfreigabe am Gerät beachten.
          </p>
        </details>
      </section>
      <section className="card knowledge-card">
        <h2>Bisherige Werkzeuge</h2>
        <p className="muted">Separater Altbestand. Diese Ansichten ändern keine aktive Pizza-Session.</p>
        <nav aria-label="Bisherige Werkzeuge">
          <Link to="/teig?legacy=1">Bisheriger Rechner / TM5</Link>
          <Link to="/zeitplan?legacy=1">Bisheriger Zeitplan</Link>
          <Link to="/reife-monitor?legacy=1">Bisheriger Monitor</Link>
          <Link to="/?legacy=1">Bisherige Startseite</Link>
        </nav>
      </section>
    </>
  );
}
