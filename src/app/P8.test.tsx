import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "./App";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { activeSession } from "../core/session/model";
import { fermentationCases, fermentationFixture, type FermentationCase } from "../test/fermentationFixtures";
import {
  fermentationView,
  measuredTemperature,
  temperaturePoints,
  compactTime,
  phaseEvidence,
  monitorAction,
} from "./fermentationView";
vi.mock("../infrastructure/pwa/PwaNotice", () => ({
  PwaNotice: ({ busy }: { busy: boolean }) => <span data-testid="p8-update-gate">{busy ? "blocked" : "ready"}</span>,
}));
const now = Date.parse("2026-11-29T23:08:00.000Z");
describe("P8 honest display projections", () => {
  it.each(fermentationCases)("projects %s without modifying the session or recipe", (kind) => {
    const s = fermentationFixture(kind, now),
      before = structuredClone(s),
      view = fermentationView(s, now);
    expect(view.phases.map((p) => p.id)).toEqual(["preparation", "stock", "piece", "bake"]);
    expect(s).toEqual(before);
    expect(view.presentation.forecast.modelVersion).toBe(1);
  });
  it("shows compact planned countdowns with no biological percentage", () => {
    const s = fermentationFixture("cold", now),
      v = fermentationView(s, now);
    expect(compactTime(v.clock.remaining)).toBe("18h 52m");
    expect(v.activeLabel).toBe("Stockgare · kalt");
    expect(v.phases[0].state).toBe("done");
    expect(v.phases[1].state).toBe("current");
    expect(v.phases[2].state).toBe("planned");
    expect(v.totalHours).toBe(48);
  });
  it.each([
    [0, "0m"],
    [60000, "1m"],
    [3600000, "1h 00m"],
    [99 * 3600000 + 52 * 60000, "99h 52m"],
  ])("keeps %s ms on one compact line", (value, expected) => expect(compactTime(Number(value))).toBe(expected));
  it("does not mark elapsed plan phases as actually completed", () => {
    const s = fermentationFixture("planned", now);
    s.monitor.schedule.bakeAt = new Date(now - 3600000).toISOString();
    const v = fermentationView(s, now);
    expect(v.phases.every((p) => p.state === "planned")).toBe(true);
    expect(v.currentStart).toBeNull();
    expect(v.discrepancy).toContain("nicht bestätigt");
  });
  it("keeps acclimatisation and parallel preheating as upcoming plan actions despite grouped timeline", () => {
    const s = fermentationFixture("cold", now),
      bake = Date.parse(s.monitor.schedule.bakeAt);
    expect(fermentationView(s, bake - 5 * 3600000).nextPlanned?.id).toBe("acclimate");
    expect(fermentationView(s, bake - 3600000).nextPlanned?.id).toBe("preheat");
  });
  it("explains a different actual phase while the ring keeps following the plan", () => {
    const v = fermentationView(fermentationFixture("deviation", now), now);
    expect(v.actualGroup).toBe("preparation");
    expect(v.plannedGroup).toBe("stock");
    expect(v.discrepancy).toContain("Plan: Stockgare");
    expect(v.discrepancy).toContain("Ist: Teigzubereitung");
  });
  it("distinguishes a measured zero, undated basis, missing values and plan temperatures", () => {
    const s = fermentationFixture("missing", now);
    expect(measuredTemperature(s.monitor, "fridge", now)).toBeNull();
    s.monitor.conditions.fridgeC = 0;
    expect(measuredTemperature(s.monitor, "fridge", now)).toEqual({ value: 0, at: null, source: "basis" });
    expect(temperaturePoints(s.monitor, "fridge", now)).toHaveLength(0);
  });
  it("uses only saved dated points and excludes future or undated values from the graph", () => {
    const s = fermentationFixture("cold", now);
    s.monitor.temperatures.push({ id: "future", kind: "dough", at: new Date(now + 60000).toISOString(), celsius: 99 });
    const points = temperaturePoints(s.monitor, "dough", now);
    expect(points).toHaveLength(3);
    expect(points.map((p) => p.value)).toEqual([22, 18.5, 10.8]);
    expect(measuredTemperature(s.monitor, "dough", now)?.value).toBe(10.8);
  });
  it("labels evidence with actual or planned windows instead of inventing phase membership", () => {
    const s = fermentationFixture("cold", now),
      phase = fermentationView(s, now).phases[1];
    expect(phaseEvidence(s.monitor, phase, now).source).toBe("Tatsächlicher Zeitraum");
    expect(phaseEvidence(s.monitor, phase, now).measurements.some((p) => p.id === "dough-basis")).toBe(true);
    phase.actualStart = null;
    expect(phaseEvidence(s.monitor, phase, now).source).toContain("Zuordnung nicht gesichert");
  });
  it("never recommends preheating again after actual baking has started", () => {
    const s = fermentationFixture("baking", now),
      before = structuredClone(s);
    expect(monitorAction(s, now).label).toBe("Session abschließen");
    expect(monitorAction(s, now).route).toBe("/session");
    expect(s).toEqual(before);
  });
  it("offers measurements for missing values and does not repeat a skipped phase check", () => {
    const s = fermentationFixture("missing", now);
    expect(monitorAction(s, now).editor).toBe("dough");
    s.monitor.conditions = { doughC: 20, doughAt: new Date(now - 1000).toISOString(), roomC: 22, fridgeC: 4 };
    expect(monitorAction(s, now).editor).toBe("bulk");
    s.monitor.checks.push({
      id: "skip",
      slot: "bulk",
      at: new Date(now).toISOString(),
      skipped: true,
      volume: null,
      surface: null,
      elasticity: null,
    });
    expect(monitorAction(s, now).editor).toBeNull();
  });
});
async function setup(kind: FermentationCase | "empty" = "cold") {
  const db = createIndexedDbStore(`p8-${crypto.randomUUID()}`),
    repo = createFornoRepository(db);
  await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
  await db.set("personal:unknown", { keep: true });
  if (kind !== "empty") await repo.sessions.create(fermentationFixture(kind), null);
  return { db, repo };
}
beforeEach(() => {
  window.location.hash = "#/reife-monitor";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => vi.useRealTimers());
describe("P8 native monitor interactions and retained data", () => {
  it("shows a real empty state instead of a fabricated current monitor", async () => {
    const { db, repo } = await setup("empty"),
      before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Noch kein aktiver Teig" });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(await db.entries!()).toEqual(before);
  });
  it("shows actual and planned temperatures separately and no humidity or readiness percentages", async () => {
    const { repo } = await setup("missing");
    render(<App repo={repo} />);
    await screen.findByRole("region", { name: "Reifeeinschätzung" });
    fireEvent.click(screen.getByText("Details", { exact: true }));
    expect(screen.getAllByText("Noch nicht gemessen")).toHaveLength(2);
    expect(screen.getByText("Plan: 4 °C")).toBeVisible();
    expect(screen.queryByText(/Luftfeuchtigkeit/)).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", expect.stringContaining("Keine Messung"));
  });
  it("opens phase details without writing any data and retains actual/plan fields", async () => {
    const { db, repo } = await setup(),
      before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("region", { name: "Reifeeinschätzung" });
    fireEvent.click(screen.getByText("Details", { exact: true }));
    fireEvent.click(screen.getByRole("button", { name: /Stockgare: aktuell bestätigt/ }));
    const d = await screen.findByRole("dialog", { name: "Stockgare" });
    expect(within(d).getByText("Geplanter Beginn")).toBeVisible();
    expect(within(d).getByText("Tatsächlicher Beginn")).toBeVisible();
    expect(within(d).getByText("Tatsächliches Ende")).toBeVisible();
    fireEvent.click(within(d).getByRole("button", { name: "Detailansicht schließen" }));
    expect(await db.entries!()).toEqual(before);
  });
  it("preserves every forecast reason and certainty in its compact explanation sheet", async () => {
    const { repo } = await setup();
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: /Reifeeinschätzung erklären/ }));
    const d = await screen.findByRole("dialog", { name: "Warum diese Einschätzung?" });
    expect(within(d).getByText(/Sicherheit:/)).toBeVisible();
    expect(within(d).getByRole("heading", { name: "Nachvollziehbare Hinweise" })).toBeVisible();
    expect(within(d).getAllByRole("listitem").length).toBeGreaterThan(3);
  });
  it("plots only stored observations and keeps captured/skipped checks accessible", async () => {
    const { repo } = await setup("checks");
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Messungen" }));
    const d = await screen.findByRole("dialog", { name: "Messungen & Beobachtungen" });
    expect(within(d).getByRole("img", { name: /3 tatsächliche Messpunkte/ })).toBeVisible();
    expect(within(d).getByText("Übersprungen", { exact: true })).toBeVisible();
    expect(within(d).getByText(/Leicht aufgegangen · Luftig/)).toBeVisible();
  });
  it("starts a new measurement with an empty actual value; keeps draft on quota failure", async () => {
    const { db, repo } = await setup();
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Messungen" }));
    fireEvent.click(screen.getByRole("button", { name: "Neue Temperaturmessung" }));
    const input = screen.getByLabelText("Neue Temperatur (°C)");
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "11,2" } });
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    fireEvent.click(screen.getByRole("button", { name: "Änderung speichern" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Quota");
    expect(input).toHaveValue("11,2");
    expect(activeSession((await repo.load()).sessions)?.monitor.temperatures).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Änderung speichern" }));
    await screen.findByText("Temperaturänderung lokal gespeichert.");
    expect(activeSession((await repo.load()).sessions)?.monitor.temperatures.at(-1)?.celsius).toBe(11.2);
  });
  it("protects modal drafts on close and blocks PWA updates while editing", async () => {
    const { repo } = await setup();
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Messungen" }));
    fireEvent.click(screen.getByRole("button", { name: "Neue Temperaturmessung" }));
    fireEvent.change(screen.getByLabelText("Neue Temperatur (°C)"), { target: { value: "12" } });
    expect(screen.getByTestId("p8-update-gate")).toHaveTextContent("blocked");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "Detailansicht schließen" }));
    expect(screen.getByLabelText("Neue Temperatur (°C)")).toHaveValue("12");
    vi.mocked(window.confirm).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "Detailansicht schließen" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("p8-update-gate")).toHaveTextContent("ready");
  });
  it("saves voluntary checks through the existing session repository without altering the plan", async () => {
    const { repo } = await setup("missing"),
      before = activeSession((await repo.load()).sessions)!;
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Messungen" }));
    fireEvent.click(screen.getByRole("button", { name: "Neue Teigbeobachtung" }));
    fireEvent.click(screen.getByRole("radio", { name: "Volumenzunahme: Leicht aufgegangen" }));
    fireEvent.click(screen.getByRole("button", { name: "Check speichern" }));
    await screen.findByText("Check lokal gespeichert.");
    const after = activeSession((await repo.load()).sessions)!;
    expect(after.monitor.checks).toHaveLength(1);
    expect(after.monitor.schedule).toEqual(before.monitor.schedule);
    expect(after.monitor.formula).toEqual(before.monitor.formula);
  });
  it("pauses a deleted plan while retaining measurements and allows viewing completed sessions read-only", async () => {
    const { repo } = await setup("paused");
    const rendered = render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Monitor pausiert" });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Messungen ansehen" }));
    expect(await screen.findByRole("dialog")).toBeVisible();
    rendered.unmount();
    const completed = await setup("completed");
    render(<App repo={completed.repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Messungen" }));
    expect(screen.getByRole("button", { name: "Neue Temperaturmessung" })).toBeDisabled();
  });
  it("restores data after remount and keeps unknown keys, legacy data, schedules and cooking intact", async () => {
    const { db, repo } = await setup(),
      before = await db.entries!();
    const rendered = render(<App repo={repo} />);
    await screen.findByRole("region", { name: "Reifeeinschätzung" });
    rendered.unmount();
    render(<App repo={createFornoRepository(db)} />);
    await screen.findByRole("region", { name: "Reifeeinschätzung" });
    expect(await db.entries!()).toEqual(before);
  });
});
