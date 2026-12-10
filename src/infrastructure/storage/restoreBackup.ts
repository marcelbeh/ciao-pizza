import type { KeyValueStore } from "../../core/storage/KeyValueStore";
import { formulaIssues, type Formula } from "../../core/dough/forno";
import { assertCookSession } from "../../core/dough/cookSession";
import { assertMaturity } from "../../core/maturity/model";
import { assertPizzaNight } from "../../core/pizzaNight/model";
import { assertQualityState } from "../../core/quality/model";
import { assertSchedule } from "../../core/schedule/plan";
import { assertSessionState, migrateSessionState } from "../../core/session/model";
import { COOK_KEY } from "./cookRepository";
import { MATURITY_KEY } from "./maturityRepository";
import { PIZZA_NIGHT_KEY } from "./pizzaNightRepository";
import { QUALITY_KEY } from "./qualityRepository";
import { SCHEDULE_KEY } from "./scheduleRepository";
import { SESSION_KEY } from "./sessionRepository";
import { BAKE_NIGHT_KEY } from "./bakeNightRepository";
import { assertBakeNightState } from "../../core/bakeNight/model";

export const BACKUP_FORMAT = "forno-preserved-data";
/** Previous values of every key a restore touched, so the restore can be undone once. */
export const RESTORE_UNDO_KEY = "forno:restore-undo:v1";
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
const CALCULATOR_KEY = "forno:calculator:v1";

export interface RestoreUndo {
  version: 1;
  restoredAt: string;
  previous: Record<string, unknown>;
  keys: string[];
}
export type EntryStatus = "new" | "changed" | "same";
export interface RestorePreview {
  createdAt: string | null;
  entries: Record<string, unknown>;
  rows: { key: string; label: string; status: EntryStatus }[];
  /** Keys that exist on this device but not in the backup. They are kept unchanged. */
  kept: string[];
}

const labels: Record<string, string> = {
  [SESSION_KEY]: "Pizza-Sessions & Teigpläne",
  [BAKE_NIGHT_KEY]: "Backabende & Bewertungen",
  [QUALITY_KEY]: "Teigqualität & Backprotokoll",
  [MATURITY_KEY]: "Reifemonitor",
  [PIZZA_NIGHT_KEY]: "Belagrezepte & Pizzaabend",
  [SCHEDULE_KEY]: "Zeitplan",
  [CALCULATOR_KEY]: "Teigrechner",
  [COOK_KEY]: "TM5-Kochfortschritt",
  "ciao-workspace:v2": "Bisherige Daten (Ciao)",
  "dough-workspace:v1": "Bisherige Teigdaten",
};
export const entryLabel = (key: string) => labels[key] ?? `Weitere Daten (${key})`;

/** Known areas must be readable by this version; unknown keys are archived data and restored as they are. */
const validators: Record<string, (value: unknown) => void> = {
  [SESSION_KEY]: (value) => assertSessionState(migrateSessionState(value)),
  [BAKE_NIGHT_KEY]: assertBakeNightState,
  [QUALITY_KEY]: assertQualityState,
  [MATURITY_KEY]: assertMaturity,
  [PIZZA_NIGHT_KEY]: assertPizzaNight,
  [SCHEDULE_KEY]: assertSchedule,
  [COOK_KEY]: assertCookSession,
  [CALCULATOR_KEY]: (value) => {
    const row = value as { version?: unknown; formula?: Formula } | null;
    if (
      !row ||
      typeof row !== "object" ||
      row.version !== 1 ||
      !row.formula ||
      Object.keys(formulaIssues(row.formula)).length
    )
      throw Error();
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** Parses and validates a downloaded backup. Throws a user-facing German message; never writes. */
export function parseBackup(text: string): Pick<RestorePreview, "createdAt" | "entries"> {
  if (text.length > MAX_BACKUP_BYTES) throw Error("Die Datei ist zu groß für eine FORNO.-Sicherung.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("Die Datei ist keine lesbare FORNO.-Sicherung (kein gültiges JSON).");
  }
  if (!isRecord(data) || data.format !== BACKUP_FORMAT) throw Error("Die Datei ist keine FORNO.-Sicherung.");
  if (data.version !== 1)
    throw Error("Diese Sicherung stammt aus einer unbekannten App-Version und wird nicht eingespielt.");
  if (!isRecord(data.entries) || !Object.keys(data.entries).length) throw Error("Die Sicherung enthält keine Daten.");
  const entries: Record<string, unknown> = Object.create(null);
  for (const [key, value] of Object.entries(data.entries)) {
    if (key === RESTORE_UNDO_KEY || value === undefined) continue;
    const check = validators[key];
    if (check) {
      try {
        check(value);
      } catch {
        throw Error(
          `„${entryLabel(key)}“ in der Sicherung ist beschädigt oder stammt aus einer neueren Version. Es wurde nichts verändert.`,
        );
      }
    }
    entries[key] = value;
  }
  if (!Object.keys(entries).length) throw Error("Die Sicherung enthält keine Daten.");
  const createdAt =
    typeof data.createdAt === "string" && Number.isFinite(Date.parse(data.createdAt)) ? data.createdAt : null;
  return { createdAt, entries };
}

export async function previewRestore(store: KeyValueStore, text: string): Promise<RestorePreview> {
  const parsed = parseBackup(text);
  const current = store.entries ? await store.entries() : {};
  const rows = Object.keys(parsed.entries)
    .sort()
    .map((key) => ({
      key,
      label: entryLabel(key),
      status: (!(key in current)
        ? "new"
        : JSON.stringify(current[key]) === JSON.stringify(parsed.entries[key])
          ? "same"
          : "changed") as EntryStatus,
    }));
  const kept = Object.keys(current)
    .filter((key) => !(key in parsed.entries) && key !== RESTORE_UNDO_KEY)
    .sort();
  return { ...parsed, rows, kept };
}

/**
 * Writes the backup in one transaction. Keys missing from the backup stay untouched. The previous values
 * of all written keys are stored under RESTORE_UNDO_KEY in the same transaction.
 */
export async function applyRestore(store: KeyValueStore, preview: Pick<RestorePreview, "entries">, now = new Date()) {
  if (!store.replaceMany) throw Error("Atomarer Speicherzugriff nicht verfügbar. Es wurde nichts verändert.");
  const keys = Object.keys(preview.entries).filter((key) => key !== RESTORE_UNDO_KEY);
  await store.replaceMany([...keys, RESTORE_UNDO_KEY], (previous) => {
    const undo: RestoreUndo = {
      version: 1,
      restoredAt: now.toISOString(),
      keys,
      previous: Object.fromEntries(keys.filter((key) => key in previous).map((key) => [key, previous[key]])),
    };
    return {
      ...Object.fromEntries(keys.map((key) => [key, structuredClone(preview.entries[key])])),
      [RESTORE_UNDO_KEY]: undo,
    };
  });
}

export async function readRestoreUndo(store: KeyValueStore): Promise<RestoreUndo | null> {
  const raw = await store.get<RestoreUndo>(RESTORE_UNDO_KEY);
  return isRecord(raw) &&
    raw.version === 1 &&
    Array.isArray(raw.keys) &&
    isRecord(raw.previous) &&
    typeof raw.restoredAt === "string"
    ? raw
    : null;
}

/** Restores the state before the last restore: keys that did not exist before are removed again. */
export async function undoRestore(store: KeyValueStore) {
  if (!store.replaceMany) throw Error("Atomarer Speicherzugriff nicht verfügbar. Es wurde nichts verändert.");
  const undo = await readRestoreUndo(store);
  if (!undo) throw Error("Es gibt keine Wiederherstellung, die rückgängig gemacht werden kann.");
  await store.replaceMany([...undo.keys, RESTORE_UNDO_KEY], (current) => {
    const latest = current[RESTORE_UNDO_KEY] as RestoreUndo | undefined;
    if (!latest || latest.restoredAt !== undo.restoredAt)
      throw Error("Die Daten wurden inzwischen geändert. Bitte neu laden.");
    return Object.fromEntries(undo.keys.map((key) => [key, undo.previous[key]]));
  });
}
