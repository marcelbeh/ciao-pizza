import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "./App";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { activeSession, assertSession, createSession, sessionBatches, sessionIngredients } from "../core/session/model";
import { advanceCooking, guidedSteps, sessionTimeline } from "../core/session/workflow";
import { batchDisplay, confirmedSteps } from "../core/session/batches";
import { defaults } from "../core/dough/forno";
import { createTeichnerSchedule } from "../core/schedule/plan";
import { SESSION_KEY } from "../infrastructure/storage/sessionRepository";
vi.mock("../infrastructure/pwa/PwaNotice", () => ({
  PwaNotice: ({ busy }: { busy: boolean }) => <span data-testid="update-gate">{busy ? "blocked" : "ready"}</span>,
}));
const make = (count = 8) =>
  createSession(
    { ...defaults, count },
    createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    "tm7",
  );
async function setup(active = true) {
  const db = createIndexedDbStore(`experience-${crypto.randomUUID()}`),
    repo = createFornoRepository(db),
    s = make();
  await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
  if (active) await repo.sessions.create(s, null);
  return { db, repo, s };
}
beforeEach(() => {
  window.location.hash = "#/";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
describe("one guide, every batch", () => {
  it.each([1, 6, 8, 20, 50])("finishes exactly one pass for %s pizzas, and never silently loops batches", (count) => {
    const s = make(count),
      recipe = structuredClone(s.monitor.formula);
    let confirmations = 0;
    while (!s.actual.bulk && confirmations < 50) {
      advanceCooking(s);
      confirmations++;
    }
    expect(confirmations).toBe(guidedSteps(s).length);
    expect(s.cooking.batch).toBe(0);
    expect(confirmedSteps(s).size).toBe(guidedSteps(s).length);
    expect(s.monitor.formula).toEqual(recipe);
    expect(s.actual.bulk).toBeDefined();
  });
  it.each(["flour", "water", "salt", "yeast"] as const)(
    "allocates rounded %s with an exact centigram sum and never rounds the stored recipe",
    (key) => {
      const s = make(6),
        copy = structuredClone(s),
        values = batchDisplay(s),
        a = values[key];
      expect(Math.round(a.regular * 100) * a.regularCount + Math.round(a.adjusted * 100) * a.extra).toBe(
        Math.round(sessionIngredients(s)[key] * 100),
      );
      expect(a.extra).toBeLessThan(values.count);
      expect(a.adjusted - a.regular).toBeCloseTo(0.01);
      expect(s).toEqual(copy);
    },
  );
  it("keeps manufacturer and personal bounds, even after display rounding", () => {
    const s = make(40),
      q = sessionBatches(s),
      display = batchDisplay(s);
    expect(q.flour).toBeLessThanOrEqual(400);
    expect(display.flour.extra ? display.flour.adjusted : display.flour.regular).toBeLessThanOrEqual(400);
  });
  it("adds active work and autolyse per batch, while retaining the original 48-hour fermentation", () => {
    const s = make(),
      timeline = sessionTimeline(s),
      bulk = timeline.find((e) => e.actualKey === "bulk")!;
    expect(Date.parse(bulk.at) - Date.parse(timeline[0].at)).toBe((20 + 30) * sessionBatches(s).count * 60000);
    expect(Date.parse(s.monitor.schedule.bakeAt) - Date.parse(bulk.at)).toBe(48 * 3600000);
  });
  it("reads old budgets and preserves old multi-batch history/position/timer without writing on load", async () => {
    const { db, repo, s } = await setup(false);
    delete s.preparation.workBudget;
    s.locked = true;
    s.cooking.batch = 2;
    s.cooking.step = "autolyse";
    s.cooking.done = [
      { key: "0:water", at: s.createdAt },
      { key: "1:water", at: s.createdAt },
    ];
    s.cooking.timer = { endAt: Date.now() + 600000, remainingMs: 600000 };
    assertSession(s);
    await repo.sessions.create(s, null);
    const before = await db.entries!();
    const restored = activeSession((await repo.load()).sessions)!;
    expect(await db.entries!()).toEqual(before);
    expect(restored.cooking).toEqual(s.cooking);
    expect(confirmedSteps(restored).has("water")).toBe(true);
    const bulk = sessionTimeline(restored).find((e) => e.actualKey === "bulk")!;
    expect(Date.parse(bulk.at) - Date.parse(sessionTimeline(restored)[0].at)).toBe(
      (20 + 30 * sessionBatches(restored).count) * 60000,
    );
    await repo.sessions.mutate(s.id, 0, advanceCooking);
    const next = activeSession((await repo.load()).sessions)!;
    expect(next.cooking.batch).toBe(2);
    expect(next.cooking.done).toEqual(expect.arrayContaining(s.cooking.done));
    expect(next.actual.bulk).toBeUndefined();
  });
  it("rejects unknown budget semantics instead of overwriting them", async () => {
    const { db, repo, s } = await setup(false);
    (s.preparation as unknown as Record<string, unknown>).workBudget = "unknown";
    await db.set(SESSION_KEY, {
      version: 1,
      defaultDevice: "tm7",
      activeId: s.id,
      sessions: [s],
      legacyAdopted: false,
    });
    const before = await db.get(SESSION_KEY);
    expect((await repo.load()).sessionError).toBeTruthy();
    await expect(repo.sessions.device("tm5")).rejects.toThrow();
    expect(await db.get(SESSION_KEY)).toEqual(before);
  });
});
describe("Premium sessions and direct cooking steps", () => {
  it("provides the three dough-focused main destinations and a single integrated start", async () => {
    const { repo } = await setup(false);
    render(<App repo={repo} />);
    await screen.findByRole("link", { name: "Teig planen" });
    expect(
      within(screen.getByRole("navigation", { name: "Hauptnavigation" }))
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Teig", "Zeitplan", "Zubereitung"]);
    fireEvent.click(screen.getByRole("link", { name: "Teig planen" }));
    expect(await screen.findByLabelText("Backbeginn")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Teigrechner" })).not.toBeInTheDocument();
  });
  it("selects horizontal segments without marking them done and restores the selected step after reload", async () => {
    const { repo } = await setup();
    window.location.hash = "#/kochen";
    const view = render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Zutaten vorbereiten" });
    expect(screen.getByText("4 Chargen · Mengen je Charge")).toBeVisible();
    const segments = screen.getByRole("group", { name: "Arbeitsschritte direkt auswählen" });
    fireEvent.click(within(segments).getByRole("button", { name: /Wasser einwiegen/ }));
    await screen.findByRole("heading", { name: "Wasser einwiegen" });
    expect(activeSession((await repo.load()).sessions)?.cooking.done).toEqual([]);
    expect(activeSession((await repo.load()).sessions)?.locked).toBe(false);
    view.unmount();
    render(<App repo={repo} />);
    expect(await screen.findByRole("heading", { name: "Wasser einwiegen" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Schritt 2: Wasser/ })).toHaveAttribute("aria-current", "step");
  });
  it("requires the common final confirmation exactly once, preserving one session and one schedule", async () => {
    const { repo, s } = await setup();
    await repo.sessions.mutate(s.id, 0, (current) => {
      current.cooking.step = "bulk";
    });
    window.location.hash = "#/kochen";
    render(<App repo={repo} />);
    const button = await screen.findByRole("button", { name: "Alle Chargen fertig – Stockgare starten" });
    expect(activeSession((await repo.load()).sessions)?.actual.bulk).toBeUndefined();
    fireEvent.click(button);
    await screen.findByRole("heading", { name: "Stockgare gestartet" });
    const root = (await repo.load()).sessions!;
    expect(root.sessions).toHaveLength(1);
    expect(activeSession(root)?.actual.bulk).toBeDefined();
    expect(activeSession(root)?.monitor.schedule).toEqual(s.monitor.schedule);
  });
  it("retains a step on failed save and gives no false completion", async () => {
    const { db, repo } = await setup();
    window.location.hash = "#/kochen";
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Zutaten vorbereiten" });
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Quota");
    expect(screen.getByRole("heading", { name: "Zutaten vorbereiten" })).toBeVisible();
    expect(activeSession((await repo.load()).sessions)?.cooking.done).toHaveLength(0);
  });
  it("keeps all saved sessions reachable and switches without changing recipes or actual history", async () => {
    const { repo, s } = await setup(),
      other = make(4);
    await repo.sessions.create(other, s.id);
    window.location.hash = "#/sessions";
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Diesen Teigplan auswählen" }));
    await waitFor(async () => expect((await repo.load()).sessions?.activeId).toBe(s.id));
    expect((await repo.load()).sessions?.sessions.find((x) => x.id === other.id)).toEqual(other);
  });
  it("opens a selected timeline action without saving it automatically", async () => {
    const { repo } = await setup();
    window.location.hash = "#/session?event=cold-balls";
    render(<App repo={repo} />);
    expect(await screen.findByRole("region", { name: "Tatsächliche Ausführung" })).toBeVisible();
    expect(activeSession((await repo.load()).sessions)?.actual.balls).toBeUndefined();
  });
  it("preserves a locked recipe and retains all legacy and unknown records through new cooking writes", async () => {
    const { db, repo, s } = await setup();
    await db.set("ciao-workspace:v2", { personal: true });
    await db.set("unknown-record", { payload: [1, 2, 3] });
    const before = await db.entries!();
    await repo.sessions.mutate(s.id, 0, advanceCooking);
    await expect(
      repo.sessions.mutate(s.id, 1, (x) => {
        x.monitor.formula.count = 11;
      }),
    ).rejects.toThrow("eingefroren");
    const after = await db.entries!();
    delete before[SESSION_KEY];
    delete after[SESSION_KEY];
    expect(after).toEqual(before);
  });
});
it("changes an old whole-preparation budget only after conscious selection and explicit saving", async () => {
  const { repo, s } = await setup(false);
  delete s.preparation.workBudget;
  await repo.sessions.create(s, null);
  window.location.hash = "#/session/planen";
  render(<App repo={repo} />);
  await screen.findByLabelText("Backbeginn");
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  fireEvent.click(screen.getByText("Gärphasen, Temperaturen & Planbudgets", { exact: true }));
  const option = screen.getByRole("checkbox", { name: "Aktive Arbeitszeit pro Charge planen" });
  expect(option).not.toBeChecked();
  fireEvent.click(option);
  expect(activeSession((await repo.load()).sessions)?.preparation.workBudget).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  fireEvent.click(screen.getByRole("button", { name: "Änderungen speichern" }));
  await screen.findByRole("heading", { name: "Dein Teigplan ist bereit." });
  expect(activeSession((await repo.load()).sessions)?.preparation.workBudget).toBe("per-batch");
});
it("keeps the Sessions destination selected while opening its detailed backplan", async () => {
  const { repo } = await setup();
  window.location.hash = "#/zeitplan";
  render(<App repo={repo} />);
  await screen.findByRole("heading", { name: "Dein Zeitplan" });
  expect(
    within(screen.getByRole("navigation", { name: "Hauptnavigation" })).getByRole("link", { name: "Zeitplan" }),
  ).toHaveAttribute("aria-current", "page");
});
