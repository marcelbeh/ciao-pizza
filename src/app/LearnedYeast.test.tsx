import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LearnedYeast } from "./SessionPages";
import type { SessionAccess } from "./sessionAccess";
import { createSession, emptySessions, type PizzaSession } from "../core/session/model";
import { createTeichnerSchedule } from "../core/schedule/plan";
import { defaults } from "../core/dough/forno";

const now = Date.parse("2027-06-01T00:00:00.000Z");
function dough(i: number, over: boolean): PizzaSession {
  const bakeAt = new Date(Date.parse("2027-04-01T16:00:00.000Z") + i * 86400000).toISOString();
  const s = createSession(defaults, createTeichnerSchedule(bakeAt, { mixMinutes: 20, roomC: 22, fridgeC: 4 }), "tm7");
  s.id = `d${i}`;
  s.name = `Teig ${i}`;
  if (over)
    s.monitor.checks.push({
      id: `c${i}`,
      slot: "bake",
      at: bakeAt,
      skipped: false,
      volume: "double",
      surface: "collapsed",
      elasticity: "soft",
    });
  return s;
}
const access = (sessions: PizzaSession[]) =>
  ({ state: { ...emptySessions(), sessions }, now, session: null }) as unknown as SessionAccess;

describe("learned yeast", () => {
  it("asks for more experience first", () => {
    render(<LearnedYeast access={access([dough(1, true)])} session={dough(90, false)} apply={vi.fn()} />);
    expect(screen.getByText(/Noch zu wenig Erfahrung: 1 von 3/)).toBeTruthy();
  });

  it("offers a suggestion with its evidence and only applies it on request", () => {
    const apply = vi.fn();
    const planned = dough(90, false);
    render(<LearnedYeast access={access([1, 2, 3].map((i) => dough(i, true)))} session={planned} apply={apply} />);
    expect(screen.getByText(/Worauf das beruht \(3 Teige\)/)).toBeTruthy();
    expect(screen.getAllByText(/eher übergärig/)).toHaveLength(3);
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /übernehmen/ }));
    expect(apply).toHaveBeenCalledOnce();
    expect(apply.mock.calls[0][0]).toBeLessThan(planned.monitor.formula.yeastPercent);
  });
});
