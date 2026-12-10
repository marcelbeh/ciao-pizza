import { describe, it, expect } from "vitest";
import { createIndexedDbStore } from "./indexedDbStore";
import { createFornoRepository, FORNO_KEY } from "./fornoRepository";
import { SESSION_KEY } from "./sessionRepository";
import { MATURITY_KEY } from "./maturityRepository";
import { RESTORE_UNDO_KEY, parseBackup } from "./restoreBackup";
import { defaults } from "../../core/dough/forno";
import { createTeichnerSchedule } from "../../core/schedule/plan";
import { createSession, emptySessions } from "../../core/session/model";

const store = () => createIndexedDbStore(`restore-${crypto.randomUUID()}`);
const sessionState = () => {
  const s = createSession(
    defaults,
    createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    "tm7",
  );
  return JSON.parse(JSON.stringify({ ...emptySessions(), activeId: s.id, sessions: [s] }));
};
const file = (entries: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: "forno-preserved-data",
    version: 1,
    createdAt: "2026-12-01T18:00:00.000Z",
    entries,
    ...extra,
  });

describe("backup restore", () => {
  it("round-trips a downloaded backup into an empty browser, including unknown archived keys", async () => {
    const source = store();
    await source.set(FORNO_KEY, { version: 1, formula: { ...defaults, count: 6 } });
    await source.set(SESSION_KEY, sessionState());
    await source.set("ciao-workspace:v2", { version: 2, evenings: [], personal: "bleibt" });
    const backup = await createFornoRepository(source).backup();
    expect(backup.createdAt).toMatch(/^\d{4}-/);

    const target = store();
    const repo = createFornoRepository(target);
    const preview = await repo.restore.preview(JSON.stringify(backup));
    expect(preview.rows.every((row) => row.status === "new")).toBe(true);
    await repo.restore.apply(preview);
    const after = await target.entries!();
    for (const key of Object.keys(backup.entries)) expect(after[key]).toEqual(backup.entries[key]);
    expect((await repo.load()).formula.count).toBe(6);
  });

  it("marks changed and identical areas and keeps areas missing from the backup", async () => {
    const db = store();
    const repo = createFornoRepository(db);
    await db.set(FORNO_KEY, { version: 1, formula: defaults });
    await db.set("dough-workspace:v1", { keep: true });
    const preview = await repo.restore.preview(
      file({ [FORNO_KEY]: { version: 1, formula: { ...defaults, count: 3 } } }),
    );
    expect(preview.rows).toEqual([{ key: FORNO_KEY, label: "Teigrechner", status: "changed" }]);
    expect(preview.kept).toEqual(["dough-workspace:v1"]);
    await repo.restore.apply(preview);
    expect(await db.get("dough-workspace:v1")).toEqual({ keep: true });
    const same = await repo.restore.preview(file({ [FORNO_KEY]: { version: 1, formula: { ...defaults, count: 3 } } }));
    expect(same.rows[0].status).toBe("same");
  });

  it("can be undone once, restoring overwritten values and removing added ones", async () => {
    const db = store();
    const repo = createFornoRepository(db);
    const original = { version: 1, formula: defaults };
    await db.set(FORNO_KEY, original);
    await repo.restore.apply(
      await repo.restore.preview(
        file({ [FORNO_KEY]: { version: 1, formula: { ...defaults, count: 2 } }, "other:v1": { x: 1 } }),
      ),
    );
    expect((await repo.restore.undoInfo())?.keys.sort()).toEqual([FORNO_KEY, "other:v1"]);
    await repo.restore.undo();
    expect(await db.get(FORNO_KEY)).toEqual(original);
    expect(await db.get("other:v1")).toBeUndefined();
    expect(await db.get(RESTORE_UNDO_KEY)).toBeUndefined();
    await expect(repo.restore.undo()).rejects.toThrow("keine Wiederherstellung");
  });

  it.each([
    ["not json", "{", "kein gültiges JSON"],
    ["foreign file", JSON.stringify({ hello: 1 }), "keine FORNO.-Sicherung"],
    [
      "future format",
      JSON.stringify({ format: "forno-preserved-data", version: 2, entries: { a: 1 } }),
      "unbekannten App-Version",
    ],
    ["empty", file({}), "keine Daten"],
    ["corrupt known area", file({ [MATURITY_KEY]: { version: 99 } }), "Reifemonitor"],
    ["corrupt sessions", file({ [SESSION_KEY]: { ...sessionState(), version: 3 } }), "Pizza-Sessions"],
  ])("rejects %s without touching data", async (_name, text, expected) => {
    const db = store();
    await db.set(FORNO_KEY, { version: 1, formula: defaults });
    const before = await db.entries!();
    await expect(createFornoRepository(db).restore.preview(text)).rejects.toThrow(expected);
    expect(await db.entries!()).toEqual(before);
  });

  it("never restores an undo snapshot contained in a backup", () => {
    const parsed = parseBackup(
      file({ [FORNO_KEY]: { version: 1, formula: defaults }, [RESTORE_UNDO_KEY]: { version: 1 } }),
    );
    expect(Object.keys(parsed.entries)).toEqual([FORNO_KEY]);
  });

  it("writes nothing when the transaction fails part-way", async () => {
    const db = store();
    const repo = createFornoRepository(db);
    await db.set(FORNO_KEY, { version: 1, formula: defaults });
    const before = await db.entries!();
    const preview = await repo.restore.preview(
      file({ [FORNO_KEY]: { version: 1, formula: { ...defaults, count: 2 } } }),
    );
    preview.entries["broken:v1"] = () => 1; // not cloneable → put() throws inside the transaction
    await expect(repo.restore.apply(preview)).rejects.toThrow();
    expect(await db.entries!()).toEqual(before);
  });
});
