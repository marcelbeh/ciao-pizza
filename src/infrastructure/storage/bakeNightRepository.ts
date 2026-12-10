import type { KeyValueStore } from "../../core/storage/KeyValueStore";
import { assertBakeNightState, emptyBakeNights, type BakeNightState } from "../../core/bakeNight/model";
export const BAKE_NIGHT_KEY = "forno:bake-night:v1";
export function createBakeNightRepository(store: KeyValueStore) {
  return {
    async load(): Promise<{ state: BakeNightState | null; error: string }> {
      try {
        const raw = await store.get(BAKE_NIGHT_KEY);
        if (raw === undefined) return { state: emptyBakeNights(), error: "" };
        assertBakeNightState(raw);
        return { state: raw, error: "" };
      } catch {
        return {
          state: null,
          error:
            "Backabend-Daten sind nicht lesbar oder haben eine unbekannte Version. Sie bleiben unverändert; bitte eine Sicherung herunterladen.",
        };
      }
    },
    /** Atomic read-modify-write; invalid stored data is never overwritten. */
    async update(change: (state: BakeNightState) => void): Promise<BakeNightState> {
      if (!store.update) throw Error("Atomarer Speicherzugriff fehlt.");
      return store.update<BakeNightState>(BAKE_NIGHT_KEY, (raw) => {
        if (raw !== undefined) assertBakeNightState(raw);
        const state = raw === undefined ? emptyBakeNights() : structuredClone(raw);
        change(state);
        assertBakeNightState(state);
        return state;
      });
    },
  };
}
export type BakeNightRepository = ReturnType<typeof createBakeNightRepository>;
