import type { KeyValueStore } from "../../core/storage/KeyValueStore";
import {
  activeSession,
  assertSession,
  assertSessionState,
  emptySessions,
  migrateSessionState,
  type PizzaSession,
  type SessionState,
} from "../../core/session/model";
import { assertDevice, type DeviceId } from "../../core/session/devices";
export const SESSION_KEY = "forno:sessions:v1";
export function createSessionRepository(store: KeyValueStore) {
  async function update(change: (state: SessionState) => void) {
    if (!store.update) throw Error("Atomarer Speicherzugriff fehlt.");
    return store.update<SessionState>(SESSION_KEY, (stored) => {
      const raw = stored === undefined ? undefined : migrateSessionState(stored);
      if (raw !== undefined) assertSessionState(raw);
      const state = raw === undefined ? emptySessions() : structuredClone(raw);
      change(state);
      assertSessionState(state);
      return state;
    });
  }
  return {
    async load(): Promise<{ sessions: SessionState | null; sessionError: string }> {
      try {
        const raw = await store.get(SESSION_KEY);
        if (raw === undefined) return { sessions: emptySessions(), sessionError: "" };
        const state = migrateSessionState(raw);
        assertSessionState(state);
        return { sessions: state, sessionError: "" };
      } catch {
        return {
          sessions: null,
          sessionError:
            "Pizza-Sessions sind nicht lesbar oder haben eine unbekannte Version. Sie bleiben unverändert; bitte eine vollständige Sicherung herunterladen.",
        };
      }
    },
    async create(session: PizzaSession, expectedActiveId: string | null, adopted = false) {
      assertSession(session);
      return update((state) => {
        if (state.activeId !== expectedActiveId || state.sessions.some((s) => s.id === session.id))
          throw Error("Die aktive Session wurde inzwischen geändert. Bitte neu laden.");
        state.sessions.push(structuredClone(session));
        state.activeId = session.id;
        if (adopted) state.legacyAdopted = true;
      });
    },
    async mutate(id: string, revision: number | null, change: (session: PizzaSession) => void) {
      return update((state) => {
        const s = activeSession(state);
        if (!s || s.id !== id || (revision !== null && s.revision !== revision))
          throw Error("Diese Session wurde inzwischen geändert. Entwurf sichern und neu laden.");
        const before = structuredClone(s);
        if (before.completed) throw Error("Diese Session ist abgeschlossen. Bitte eine neue Session planen.");
        change(s);
        if (
          before.locked &&
          (!s.locked ||
            JSON.stringify(before.monitor.formula) !== JSON.stringify(s.monitor.formula) ||
            before.monitor.yeastKind !== s.monitor.yeastKind ||
            before.monitor.yeastGrams !== s.monitor.yeastGrams ||
            before.device !== s.device ||
            JSON.stringify(before.recipe) !== JSON.stringify(s.recipe) ||
            JSON.stringify(before.preparation) !== JSON.stringify(s.preparation))
        )
          throw Error("Begonnene Rezeptur, Gerät und Vorbereitung bleiben eingefroren.");
        s.revision++;
        s.updatedAt = new Date(Math.max(Date.now(), Date.parse(s.updatedAt) + 1)).toISOString();
        s.monitor.updatedAt = s.updatedAt;
      });
    },
    async select(id: string, expectedActiveId: string | null) {
      return update((state) => {
        if (state.activeId !== expectedActiveId || !state.sessions.some((s) => s.id === id))
          throw Error("Die Session-Auswahl wurde inzwischen geändert. Bitte neu laden.");
        state.activeId = id;
      });
    },
    async remove(id: string, revision: number) {
      return update((state) => {
        const s = activeSession(state);
        if (!s || s.id !== id || s.revision !== revision) throw Error("Die Session wurde inzwischen geändert.");
        state.sessions = state.sessions.filter((s) => s.id !== id);
        state.activeId = null;
      });
    },
    async device(device: DeviceId) {
      assertDevice(device);
      return update((state) => {
        state.defaultDevice = device;
        const s = activeSession(state);
        if (s && !s.locked && s.device !== device) {
          s.device = device;
          s.cooking = {
            step: "prepare",
            batch: 0,
            timer: { endAt: null, remainingMs: s.preparation.autolyseMinutes * 60000 },
            done: [],
          };
          s.revision++;
          s.updatedAt = new Date(Math.max(Date.now(), Date.parse(s.updatedAt) + 1)).toISOString();
        }
      });
    },
  };
}
export type SessionRepository = ReturnType<typeof createSessionRepository>;
