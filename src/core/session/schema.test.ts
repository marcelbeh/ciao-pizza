import { describe, it, expect } from "vitest";
import { defaults, calculateFormula } from "../dough/forno";
import { createTeichnerSchedule } from "../schedule/plan";
import { createSession, emptySessions, migrateSessionState, sameAmount, type SessionState } from "./model";
import { startCooking } from "./workflow";
import { createIndexedDbStore } from "../../infrastructure/storage/indexedDbStore";
import { createSessionRepository, SESSION_KEY } from "../../infrastructure/storage/sessionRepository";

const make = () =>
  createSession(
    defaults,
    createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    "tm7",
  );
/** A session state exactly as an earlier release stored it (JSON round trip, no class instances). */
const stored = (change?: (state: SessionState & Record<string, unknown>) => void) => {
  const s = make();
  const state = JSON.parse(JSON.stringify({ ...emptySessions(), activeId: s.id, sessions: [s] }));
  change?.(state);
  return state;
};
const setup = async (raw: unknown) => {
  const db = createIndexedDbStore(`schema-${crypto.randomUUID()}`);
  await db.set(SESSION_KEY, raw);
  return { db, repo: createSessionRepository(db) };
};

describe("stored session compatibility", () => {
  it("loads sessions saved by earlier releases unchanged", async () => {
    const raw = stored();
    const { repo, db } = await setup(raw);
    const { sessions, sessionError } = await repo.load();
    expect(sessionError).toBe("");
    expect(sessions).toEqual(raw);
    expect(await db.get(SESSION_KEY)).toEqual(raw);
  });

  it("tolerates unknown fields written by newer releases and keeps them on save", async () => {
    const raw = stored((state) => {
      state.futureFlag = true;
      const s = state.sessions[0] as unknown as Record<string, unknown>;
      s.notes = "aus späterer Version";
      (s.monitor as Record<string, unknown>).extra = { a: 1 };
    });
    const { repo, db } = await setup(raw);
    expect((await repo.load()).sessionError).toBe("");
    await repo.mutate(raw.sessions[0].id, 0, startCooking);
    const after = await db.get<Record<string, unknown> & SessionState>(SESSION_KEY);
    expect(after!.futureFlag).toBe(true);
    expect((after!.sessions[0] as unknown as Record<string, unknown>).notes).toBe("aus späterer Version");
    expect((after!.sessions[0].monitor as unknown as Record<string, unknown>).extra).toEqual({ a: 1 });
  });

  it("recalculates planned yeast of a not-yet-started session instead of rejecting it, without writing on load", async () => {
    const raw = stored((state) => {
      state.sessions[0].monitor.yeastGrams *= 1.01;
    });
    const { repo, db } = await setup(raw);
    const { sessions, sessionError } = await repo.load();
    expect(sessionError).toBe("");
    expect(sessions!.sessions[0].monitor.yeastGrams).toBe(calculateFormula(defaults).ingredients.yeast);
    expect(await db.get(SESSION_KEY)).toEqual(raw);
  });

  it("keeps the frozen yeast snapshot of a started session", async () => {
    const raw = stored((state) => {
      const s = state.sessions[0];
      s.locked = true;
      s.actual = { preparation: "2026-01-01T10:00:00.000Z" };
      s.monitor.yeastGrams = 1.234;
    });
    const { repo } = await setup(raw);
    const { sessions, sessionError } = await repo.load();
    expect(sessionError).toBe("");
    expect(sessions!.sessions[0].monitor.yeastGrams).toBe(1.234);
  });

  it("still refuses unknown versions and missing required fields, leaving them untouched", async () => {
    for (const raw of [
      stored((state) => {
        (state as { version: number }).version = 2;
      }),
      stored((state) => {
        delete (state.sessions[0] as Partial<(typeof state.sessions)[0]>).cooking;
      }),
    ]) {
      const { repo, db } = await setup(raw);
      expect((await repo.load()).sessionError).toContain("nicht lesbar");
      await expect(repo.device("manual")).rejects.toThrow();
      expect(await db.get(SESSION_KEY)).toEqual(raw);
    }
  });

  it("migration does not mutate its input and leaves non-objects alone", () => {
    const raw = stored((state) => {
      state.sessions[0].monitor.yeastGrams = 5;
    });
    const copy = structuredClone(raw);
    migrateSessionState(raw);
    expect(raw).toEqual(copy);
    expect(migrateSessionState(null)).toBeNull();
    expect(migrateSessionState("x")).toBe("x");
  });

  it("compares derived grams with a relative tolerance", () => {
    expect(sameAmount(0.1 + 0.2, 0.3)).toBe(true);
    expect(sameAmount(1.2, 1.21)).toBe(false);
    expect(sameAmount(Number.NaN, Number.NaN)).toBe(false);
  });
});
