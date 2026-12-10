import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import type { RestorePreview, RestoreUndo } from "../infrastructure/storage/restoreBackup";

export interface RestoreAccess {
  preview(text: string): Promise<RestorePreview>;
  apply(preview: RestorePreview): Promise<void>;
  undoInfo(): Promise<RestoreUndo | null>;
  undo(): Promise<void>;
}
const statusText = { new: "neu", changed: "wird ersetzt", same: "unverändert" } as const;
const when = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const message = (e: unknown) =>
  e instanceof Error && e.message
    ? e.message
    : "Die Sicherung konnte nicht eingespielt werden. Es wurde nichts verändert.";

/** Restore a downloaded backup: read → preview → explicit confirmation → one atomic write, undoable once. */
export function RestoreCard({
  access,
  busy,
  run,
  backup,
}: {
  access: RestoreAccess;
  busy: boolean;
  run: (task: () => Promise<void>) => Promise<void>;
  backup: () => Promise<void>;
}) {
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [undo, setUndo] = useState<RestoreUndo | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    void access.undoInfo().then(
      (value) => {
        if (alive) setUndo(value);
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [access, done]);
  async function choose(file: File | undefined) {
    setError("");
    setDone("");
    setPreview(null);
    if (!file) return;
    try {
      setPreview(await access.preview(await file.text()));
    } catch (e) {
      setError(message(e));
    } finally {
      if (input.current) input.current.value = "";
    }
  }
  async function apply() {
    if (!preview) return;
    setError("");
    try {
      await run(() => access.apply(preview));
      setPreview(null);
      setDone("Sicherung eingespielt. Deine Daten wurden neu geladen.");
    } catch (e) {
      setError(message(e));
    }
  }
  async function revert() {
    setError("");
    try {
      await run(() => access.undo());
      setDone("Wiederherstellung rückgängig gemacht. Der vorherige Stand ist wieder aktiv.");
    } catch (e) {
      setError(message(e));
    }
  }
  const changes = preview?.rows.filter((row) => row.status !== "same").length ?? 0;
  return (
    <section className="card settings-card restore-card">
      <div className="card-heading">
        <Icon name="download" />
        <h2>Sicherung einspielen</h2>
      </div>
      <p className="muted">
        Stellt Daten aus einer heruntergeladenen FORNO.-Sicherung wieder her. Du siehst vorher genau, was ersetzt wird.
        Bereiche, die nicht in der Sicherung stehen, bleiben unverändert.
      </p>
      <label className="button restore-file">
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(e) => void choose(e.target.files?.[0])}
        />
        Sicherungsdatei auswählen
      </label>
      {preview && (
        <div className="restore-preview" aria-live="polite">
          <h3>Vorschau{preview.createdAt ? ` · Sicherung vom ${when(preview.createdAt)}` : ""}</h3>
          <ul>
            {preview.rows.map((row) => (
              <li key={row.key}>
                <span>{row.label}</span>
                <strong className={`restore-${row.status}`}>{statusText[row.status]}</strong>
              </li>
            ))}
          </ul>
          {preview.kept.length > 0 && (
            <p className="field-hint">
              Nicht in der Sicherung und daher unverändert: {preview.kept.length} weitere
              {preview.kept.length === 1 ? "r Bereich" : " Bereiche"}.
            </p>
          )}
          {changes === 0 ? (
            <p>Die Sicherung entspricht bereits deinen aktuellen Daten.</p>
          ) : (
            <p>
              <strong>
                {changes} {changes === 1 ? "Bereich wird" : "Bereiche werden"} ersetzt.
              </strong>{" "}
              Lade vorher am besten eine aktuelle Sicherung herunter.
            </p>
          )}
          <div className="p3-actions">
            <button className="primary" disabled={busy || changes === 0} onClick={() => void apply()}>
              Sicherung jetzt einspielen
            </button>
            <button disabled={busy} onClick={() => void backup()}>
              Aktuellen Stand sichern
            </button>
            <button disabled={busy} onClick={() => setPreview(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {undo && !preview && (
        <p className="field-hint">
          Letzte Wiederherstellung: {when(undo.restoredAt)}.{" "}
          <button className="link-button" disabled={busy} onClick={() => void revert()}>
            Rückgängig machen
          </button>
        </p>
      )}
      {done && (
        <p role="status" className="success">
          {done}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
