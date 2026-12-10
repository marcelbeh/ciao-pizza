import { describe, it, expect } from "vitest";
import {
  addPizza,
  addStone,
  assertBakeNightState,
  emptyBakeNights,
  inOven,
  initialQueue,
  moveUp,
  nightFor,
  nightSummary,
  putInOven,
  rate,
  startNight,
  takeOut,
  turnDue,
} from "./model";

const t = (s: number) => new Date(Date.parse("2027-04-04T18:00:00.000Z") + s * 1000).toISOString();

describe("bake night", () => {
  it("expands the pizza-night list by quantity, else numbers the dough balls", () => {
    expect(initialQueue(3).map((p) => p.name)).toEqual(["Pizza 1", "Pizza 2", "Pizza 3"]);
    const q = initialQueue(6, [
      { name: "Margherita", quantity: 2 },
      { name: "Diavola", quantity: 1 },
    ]);
    expect(q.map((p) => p.name)).toEqual(["Margherita", "Margherita", "Diavola"]);
    expect(new Set(q.map((p) => p.id)).size).toBe(3);
  });

  it("runs one pizza at a time and records rounded bake time and ratings", () => {
    const s = emptyBakeNights();
    const queue = initialQueue(2);
    startNight(s, "session-1", queue, t(0));
    expect(() => startNight(s, "session-1", [], t(0))).toThrow("läuft bereits");
    putInOven(s, "session-1", queue[0].id, t(10));
    expect(() => putInOven(s, "session-1", queue[1].id, t(11))).toThrow("bereits eine Pizza");
    takeOut(s, "session-1", t(10 + 74.6));
    const n = nightFor(s, "session-1")!;
    expect(inOven(n)).toBeNull();
    expect(n.baked[0].seconds).toBe(75);
    rate(s, "session-1", queue[0].id, { bottom: "good", shaping: "tears" }, t(100));
    addStone(s, "session-1", 412.4, t(101));
    expect(() => addStone(s, "session-1", 900, t(102))).toThrow("zwischen 50 und 600");
    const sum = nightSummary(n);
    expect(sum).toMatchObject({ baked: 1, left: 1, medianSeconds: 75, lastStone: 412 });
    expect(sum.shaping.tears).toBe(1);
    expect(() => assertBakeNightState(structuredClone(s))).not.toThrow();
  });

  it("reorders and extends the queue", () => {
    const s = emptyBakeNights();
    const queue = initialQueue(3);
    startNight(s, "x", queue, t(0));
    moveUp(s, "x", queue[2].id, t(1));
    addPizza(s, "x", "  Marinara ", t(2));
    expect(() => addPizza(s, "x", "  ", t(3))).toThrow();
    expect(nightFor(s, "x")!.queue.map((p) => p.name)).toEqual(["Pizza 1", "Pizza 3", "Pizza 2", "Marinara"]);
  });

  it("rejects corrupt or ambiguous data", () => {
    const s = emptyBakeNights();
    const queue = initialQueue(2);
    startNight(s, "x", queue, t(0));
    putInOven(s, "x", queue[0].id, t(1));
    const twoInOven = structuredClone(s);
    twoInOven.nights[0].baked.push({ ...twoInOven.nights[0].baked[0], id: "other" });
    expect(() => assertBakeNightState(twoInOven)).toThrow();
    expect(() => assertBakeNightState({ version: 2, nights: [] })).toThrow();
    const dup = structuredClone(s);
    dup.nights.push(structuredClone(dup.nights[0]));
    expect(() => assertBakeNightState(dup)).toThrow();
  });

  it("flags the turn reminder briefly every 20 seconds", () => {
    expect([0, 19, 20, 22, 23, 40].map((n) => turnDue(n))).toEqual([false, false, true, true, false, true]);
  });
});
