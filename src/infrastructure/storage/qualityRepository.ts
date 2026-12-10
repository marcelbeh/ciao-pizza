import type { KeyValueStore } from "../../core/storage/KeyValueStore";
import {
  assertQualityRecord,
  assertQualityState,
  emptyQuality,
  type QualityRecord,
  type QualityState,
} from "../../core/quality/model";
export const QUALITY_KEY = "forno:quality:v1";
export function createQualityRepository(store: KeyValueStore) {
  async function update(revision: number, change: (root: QualityState) => void) {
    if (!store.update) throw Error("Atomarer Speicherzugriff fehlt.");
    return store.update<QualityState>(QUALITY_KEY, (raw) => {
      if (raw !== undefined) assertQualityState(raw);
      const root = raw === undefined ? emptyQuality() : structuredClone(raw);
      if (root.revision !== revision)
        throw Error("Qualitätsdaten wurden inzwischen geändert. Entwurf sichern und neu laden.");
      change(root);
      root.revision++;
      assertQualityState(root);
      return root;
    });
  }
  return {
    async load(): Promise<{ state: QualityState | null; error: string }> {
      try {
        const raw = await store.get(QUALITY_KEY);
        if (raw === undefined) return { state: emptyQuality(), error: "" };
        assertQualityState(raw);
        return { state: raw, error: "" };
      } catch (e) {
        return {
          state: null,
          error: e instanceof Error ? e.message : "Qualitätsdaten nicht lesbar. Vollständige Sicherung erstellen.",
        };
      }
    },
    save(record: QualityRecord, revision: number) {
      assertQualityRecord(record);
      return update(revision, (root) => {
        const index = root.records.findIndex((q) => q.sessionId === record.sessionId);
        if (index < 0) root.records.push(structuredClone(record));
        else root.records[index] = structuredClone(record);
      });
    },
    adopt(record: QualityRecord, revision: number) {
      assertQualityRecord(record);
      return update(revision, (root) => {
        if (!root.next || root.next.from === record.sessionId)
          throw Error("Keine Hinweise für diesen Teigplan vorgemerkt.");
        const adopted = {
          ...structuredClone(record),
          improvements: [...new Set([...record.improvements, ...root.next.items])],
          mode: root.next.mode,
        };
        const index = root.records.findIndex((q) => q.sessionId === record.sessionId);
        if (index < 0) root.records.push(adopted);
        else root.records[index] = adopted;
        root.next = null;
      });
    },
    next(value: QualityState["next"], revision: number) {
      return update(revision, (root) => {
        root.next = structuredClone(value);
      });
    },
    consume(record: QualityRecord, revision: number) {
      assertQualityRecord(record);
      return update(revision, (root) => {
        if (root.records.some((q) => q.sessionId === record.sessionId)) throw Error("Protokoll existiert bereits.");
        if (root.next && root.next.from !== record.sessionId) {
          record = { ...record, improvements: [...root.next.items], mode: root.next.mode };
          root.next = null;
        }
        root.records.push(structuredClone(record));
      });
    },
  };
}
export type QualityRepository = ReturnType<typeof createQualityRepository>;
