import { describe, it, expect, vi } from "vitest";
import { createIndexedDbStore } from "./indexedDbStore";
import { createQualityRepository, QUALITY_KEY } from "./qualityRepository";
import { createFornoRepository } from "./fornoRepository";
import { newQuality, emptyQuality } from "../../core/quality/model";
const setup = () => {
  const db = createIndexedDbStore(`quality-${crypto.randomUUID()}`);
  return { db, repo: createQualityRepository(db) };
};
describe("Atomic local quality storage and preservation", () => {
  it("does not write on load and preserves all pre-existing keys after save/reload", async () => {
    const { db, repo } = setup();
    await db.set("forno:sessions:v1", { opaque: "test" });
    await db.set("unknown:personal", { mine: true });
    const before = await db.entries!();
    expect((await repo.load()).state).toEqual(emptyQuality());
    expect(await db.entries!()).toEqual(before);
    const q = newQuality("s");
    q.window = { at: new Date().toISOString(), result: "membrane" };
    q.rest = { startedAt: new Date().toISOString(), minutes: 30 };
    await repo.save(q, 0);
    expect((await createQualityRepository(db).load()).state?.records[0]).toEqual(q);
    const all = await db.entries!();
    delete all[QUALITY_KEY];
    expect(all).toEqual(before);
  });
  it("preserves unknown and corrupt data and includes it in complete export including fallback", async () => {
    const { db, repo } = setup();
    for (const raw of [{ version: 99 }, { ...emptyQuality(), records: [{ invalid: true }] }]) {
      await db.set(QUALITY_KEY, raw);
      expect((await repo.load()).state).toBeNull();
      await expect(repo.save(newQuality("s"), 0)).rejects.toThrow();
      expect(await db.get(QUALITY_KEY)).toEqual(raw);
      const fallback = createFornoRepository({ get: db.get, set: db.set, remove: db.remove });
      expect((await fallback.backup()).entries[QUALITY_KEY]).toEqual(raw);
    }
  });
  it("rejects concurrent revisions and storage failures without false commits", async () => {
    const { db, repo } = setup(),
      q = newQuality("s");
    const root = await repo.save(q, 0);
    await expect(repo.save(q, 0)).rejects.toThrow("inzwischen");
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    await expect(repo.save({ ...q, notes: "kept draft" }, root.revision)).rejects.toThrow("Quota");
    expect(await db.get(QUALITY_KEY)).toEqual(root);
  });
  it("atomically transfers selected improvements to the next plan without changing recipes", async () => {
    const { repo } = setup();
    const first = newQuality("s1");
    let root = await repo.save(first, 0);
    root = await repo.next({ from: "s1", items: ["temperature"], mode: "controlled" }, root.revision);
    const next = newQuality("s2");
    root = await repo.adopt(next, root.revision);
    expect(root.next).toBeNull();
    expect(root.records[1].improvements).toEqual(["temperature"]);
    expect(root.records[0]).toEqual(first);
    await expect(repo.adopt(next, root.revision)).rejects.toThrow("Keine Hinweise");
  });
  it("fails closed if atomic support is missing", async () => {
    const { db } = setup();
    const repo = createQualityRepository({ get: db.get, set: db.set, remove: db.remove });
    await expect(repo.save(newQuality("s"), 0)).rejects.toThrow("Atomarer");
    expect(await db.get(QUALITY_KEY)).toBeUndefined();
  });
});
