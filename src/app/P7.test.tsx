import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "./App";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { SESSION_KEY } from "../infrastructure/storage/sessionRepository";
import { activeSession, createSession } from "../core/session/model";
import { createTeichnerSchedule } from "../core/schedule/plan";
import { defaults } from "../core/dough/forno";
vi.mock("../infrastructure/pwa/PwaNotice", () => ({
  PwaNotice: ({ busy }: { busy: boolean }) => <span data-testid="pwa-state">{busy ? "blocked" : "ready"}</span>,
}));
const setup = async (active = true) => {
  const db = createIndexedDbStore(`p7-ui-${crypto.randomUUID()}`),
    repo = createFornoRepository(db);
  await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
  const s = createSession(
    defaults,
    createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
    "tm7",
  );
  if (active) await repo.sessions.create(s, null);
  return { db, repo, s };
};
beforeEach(() => {
  window.location.hash = "#/";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
const nav = (name: string) =>
  within(screen.getByRole("navigation", { name: "Hauptnavigation" })).getByRole("link", {
    name: name === "Home" ? "Teig" : name,
  });
describe("P7 integrated session UI", () => {
  it("creates a session through five screens, retaining the draft on save failure", async () => {
    const { db, repo } = await setup(false);
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("link", { name: "Teig planen" }));
    await screen.findByLabelText("Backbeginn");
    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
      await screen.findByText(`Schritt ${i + 2} von 5`);
    }
    fireEvent.change(screen.getByLabelText("Name deines Teigplans"), { target: { value: "Sonntagspizza" } });
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    fireEvent.click(screen.getByRole("button", { name: "Teigplan speichern" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Quota");
    expect(screen.getByLabelText("Name deines Teigplans")).toHaveValue("Sonntagspizza");
    expect(await db.get(SESSION_KEY)).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Teigplan speichern" }));
    expect(await screen.findByRole("heading", { name: "Dein Teigplan ist bereit." })).toBeVisible();
    expect(activeSession((await repo.load()).sessions)?.name).toBe("Sonntagspizza");
  });
  it("updates count, ingredients and batches together; the legacy calculator stays unchanged", async () => {
    const { db, repo } = await setup();
    await repo.save(defaults);
    window.location.hash = "#/session/planen";
    render(<App repo={repo} />);
    await screen.findByLabelText("Backbeginn");
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    await screen.findByLabelText("Pizzen");
    fireEvent.change(screen.getByLabelText("Pizzen"), { target: { value: "12" } });
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    fireEvent.click(screen.getByRole("button", { name: "Änderungen speichern" }));
    await screen.findByRole("heading", { name: "Dein Teigplan ist bereit." });
    const data = await repo.load();
    expect(activeSession(data.sessions)?.monitor.formula.count).toBe(12);
    expect(data.formula).toEqual(defaults);
    expect(await db.get("forno:calculator:v1")).toEqual({ version: 1, formula: defaults });
  });
  it("does not mark viewed steps as executed and resumes the saved cooking position", async () => {
    const { repo } = await setup();
    window.location.hash = "#/kochen";
    const view = render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Zutaten vorbereiten" });
    expect(activeSession((await repo.load()).sessions)?.locked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    await screen.findByRole("heading", { name: "Wasser einwiegen" });
    expect(activeSession((await repo.load()).sessions)?.cooking.done).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Schrittübersicht" }));
    fireEvent.click(screen.getByRole("button", { name: /3Mehl hinzugeben/ }));
    await screen.findByRole("heading", { name: "Mehl hinzugeben" });
    expect(activeSession((await repo.load()).sessions)?.cooking.done).toHaveLength(1);
    view.unmount();
    render(<App repo={repo} />);
    expect(await screen.findByRole("heading", { name: "Mehl hinzugeben" })).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Kochmodus verlassen" }));
    await screen.findByRole("heading", { name: "Mein Pizzaabend" });
    fireEvent.click(screen.getByRole("link", { name: "Plan bearbeiten" }));
    await screen.findByLabelText("Backbeginn");
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(screen.getByLabelText("Pizzen")).toBeDisabled();
  });
  it("requires confirmation and successful storage before deleting the date, then pauses only the session monitor", async () => {
    const { db, repo, s } = await setup();
    window.location.hash = "#/zeitplan";
    render(<App repo={repo} />);
    await screen.findByRole("button", { name: "Backtermin löschen" });
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "Backtermin löschen" }));
    expect(activeSession((await repo.load()).sessions)?.scheduleRemoved).toBe(false);
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Disk"));
    fireEvent.click(screen.getByRole("button", { name: "Backtermin löschen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Disk");
    expect(activeSession((await repo.load()).sessions)?.scheduleRemoved).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Backtermin löschen" }));
    await screen.findByRole("heading", { name: "Backtermin planen" });
    expect(activeSession((await repo.load()).sessions)?.monitor.schedule).toEqual(s.monitor.schedule);
    fireEvent.click(nav("Home"));
    await screen.findByRole("link", { name: "Backtermin planen" });
    expect(await screen.findByRole("heading", { name: "Monitor pausiert" })).toBeVisible();
  });
  it("shares one measured temperature between cooking and monitor without touching old P4 data", async () => {
    const { db, repo, s } = await setup();
    await repo.sessions.mutate(s.id, 0, (current) => {
      current.cooking.batch = 3;
      current.cooking.step = "temperature";
    });
    await db.set("forno:maturity:v1", { unknown: "retained" });
    window.location.hash = "#/kochen";
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Temperaturen erfassen / korrigieren" }));
    fireEvent.change(screen.getByLabelText("Teigtemperatur nach dem Kneten (°C)"), { target: { value: "24" } });
    fireEvent.click(screen.getByRole("button", { name: "Temperaturen speichern" }));
    await screen.findByText("Temperaturen im aktiven Reifemonitor gespeichert.");
    expect(activeSession((await repo.load()).sessions)?.monitor.conditions.doughC).toBe(24);
    expect(await db.get("forno:maturity:v1")).toEqual({ unknown: "retained" });
  });
  it("keeps backup and legacy functions accessible with an unknown session version", async () => {
    const { db, repo } = await setup(false);
    await db.set(SESSION_KEY, { version: 99 });
    render(<App repo={repo} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Pizza-Sessions sind nicht lesbar");
    expect(screen.queryByRole("link", { name: "Teig planen" })).not.toBeInTheDocument();
    window.location.hash = "#/teig?legacy=1";
    expect(await screen.findByRole("heading", { name: "Teigrechner" })).toBeVisible();
    expect(await db.get(SESSION_KEY)).toEqual({ version: 99 });
  });
  it("persists a device setting without creating a session", async () => {
    const { repo } = await setup(false);
    window.location.hash = "#/einstellungen";
    render(<App repo={repo} />);
    fireEvent.change(await screen.findByLabelText("Zubereitungsgerät"), { target: { value: "manual" } });
    await waitFor(async () => expect((await repo.load()).sessions?.defaultDevice).toBe("manual"));
    expect(activeSession((await repo.load()).sessions)).toBeNull();
  });
  it("blocks navigation and PWA updates while a session draft is dirty", async () => {
    const { repo } = await setup();
    window.location.hash = "#/session/planen";
    render(<App repo={repo} />);
    fireEvent.change(await screen.findByLabelText("Backbeginn"), { target: { value: "2027-04-05T18:00" } });
    expect(await screen.findByTestId("pwa-state")).toHaveTextContent("blocked");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    fireEvent.click(nav("Zeitplan"));
    expect(screen.getByLabelText("Backbeginn")).toBeVisible();
    vi.mocked(window.confirm).mockReturnValueOnce(true);
    fireEvent.click(nav("Zeitplan"));
    expect(await screen.findByRole("heading", { name: "Dein Zeitplan" })).toBeVisible();
  });
});
it("confirms session deletion, preserves it on a failed commit, then exposes the empty state", async () => {
  const { db, repo } = await setup();
  await db.set("personal", { keep: true });
  window.location.hash = "#/session";
  render(<App repo={repo} />);
  await screen.findByRole("button", { name: "Teigplan löschen" });
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  fireEvent.click(screen.getByRole("button", { name: "Teigplan löschen" }));
  expect(activeSession((await repo.load()).sessions)).not.toBeNull();
  vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
  fireEvent.click(screen.getByRole("button", { name: "Teigplan löschen" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Quota");
  expect(activeSession((await repo.load()).sessions)).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Teigplan löschen" }));
  await screen.findByRole("link", { name: "Teig planen" });
  expect(activeSession((await repo.load()).sessions)).toBeNull();
  expect(await db.get("personal")).toEqual({ keep: true });
});
it("keeps a cooking step visible and PWA blocked until the atomic save succeeds", async () => {
  const { repo } = await setup();
  window.location.hash = "#/kochen";
  render(<App repo={repo} />);
  await screen.findByRole("heading", { name: "Zutaten vorbereiten" });
  const original = repo.sessions.mutate;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.spyOn(repo.sessions, "mutate").mockImplementationOnce(async (...args) => {
    await gate;
    return original(...args);
  });
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  expect(await screen.findByTestId("pwa-state")).toHaveTextContent("blocked");
  expect(screen.getByRole("button", { name: "Weiter" })).toBeDisabled();
  expect(screen.getByRole("heading", { name: "Zutaten vorbereiten" })).toBeVisible();
  release();
  await screen.findByRole("heading", { name: "Wasser einwiegen" });
  await waitFor(() => expect(screen.getByTestId("pwa-state")).toHaveTextContent("ready"));
});
it("preserves an existing exact execution timestamp when its minute-level editor is saved unchanged", async () => {
  const { repo, s } = await setup();
  const at = new Date(Date.now() - 60000).toISOString();
  await repo.sessions.mutate(s.id, 0, (current) => {
    current.locked = true;
    current.actual.bulk = at;
  });
  window.location.hash = "#/zeitplan";
  render(<App repo={repo} />);
  fireEvent.click(await screen.findByRole("button", { name: "Ist-Zeit korrigieren" }));
  fireEvent.click(screen.getByRole("button", { name: "Ist-Zeit speichern" }));
  await waitFor(() =>
    expect(screen.queryByRole("region", { name: "Tatsächliche Ausführung" })).not.toBeInTheDocument(),
  );
  expect(activeSession((await repo.load()).sessions)?.actual.bulk).toBe(at);
});
