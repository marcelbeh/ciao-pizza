import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "./App";
import { defaults } from "../core/dough/forno";
import type { FornoRepository } from "../infrastructure/storage/fornoRepository";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createSchedule, createTeichnerSchedule } from "../core/schedule/plan";

vi.mock("../infrastructure/pwa/PwaNotice", () => ({ PwaNotice: () => null }));
function repository(): FornoRepository {
  return {
    restore: createFornoRepository(createIndexedDbStore(`restore-mock-${crypto.randomUUID()}`)).restore,
    sessions: createFornoRepository(createIndexedDbStore(`p7-mock-${crypto.randomUUID()}`)).sessions,
    cook: createFornoRepository(createIndexedDbStore(`p5-mock-${crypto.randomUUID()}`)).cook,
    maturity: createFornoRepository(createIndexedDbStore(`p4-mock-${crypto.randomUUID()}`)).maturity,
    pizzaNight: createFornoRepository(createIndexedDbStore(`p3-mock-${crypto.randomUUID()}`)).pizzaNight,
    load: vi.fn().mockResolvedValue({
      sessions: { version: 1, defaultDevice: "tm7", activeId: null, sessions: [], legacyAdopted: false },
      sessionError: "",
      cookSession: null,
      cookError: "",
      maturity: { version: 1, modelVersion: 1, activeId: null, plans: [], autolyseMinutes: 30 },
      maturityError: "",
      pizzaNight: { version: 1, recipes: [], evening: null },
      pizzaNightError: "",
      formula: { ...defaults, count: 6, hydration: 67.5, flourProfile: "Mein gespeichertes Mehl" },
      evening: null,
      copied: false,
      hasLegacy: true,
      schedule: null,
      scheduleError: "",
    }),
    save: vi.fn().mockResolvedValue(undefined),
    deleteSchedule: vi.fn().mockResolvedValue(undefined),
    saveSchedule: vi.fn().mockResolvedValue(undefined),
    backup: vi.fn().mockResolvedValue({
      format: "forno-preserved-data",
      version: 1,
      entries: { "ciao-workspace:v2": { recipes: [{ name: "Original" }] } },
    }),
  };
}
beforeEach(() => {
  window.location.hash = "#/?legacy=1";
});
describe("FORNO. cinematic navigation and preserved features", () => {
  it("shows saved values and three dough-focused navigation destinations without writing on load", async () => {
    const repo = repository();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Aktuelle Teigplanung" });
    expect(screen.getByText("Mein gespeichertes Mehl")).toBeVisible();
    expect(screen.getByText("67,5")).toBeVisible();
    const links = within(screen.getByRole("navigation", { name: "Hauptnavigation" })).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Teig", "Zeitplan", "Zubereitung"]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(repo.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Einstellungen" }));
    fireEvent.click(await screen.findByRole("link", { name: "Belagrezepte" }));
    expect(await screen.findByRole("heading", { name: "Rezepte" })).toBeVisible();
    expect(screen.getByText(/Noch keine Belagrezepte/)).toBeVisible();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it("keeps editing, comma decimals, ingredient calculation and invalid-input protection working", async () => {
    const repo = repository();
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("link", { name: "Bearbeiten" }));
    const count = await screen.findByRole("textbox", { name: /Pizzaanzahl/ });
    fireEvent.change(count, { target: { value: "9" } });
    await waitFor(() => expect(repo.save).toHaveBeenCalledWith(expect.objectContaining({ count: 9 })));
    fireEvent.change(screen.getByRole("textbox", { name: /^Hydration/ }), { target: { value: "68,5" } });
    await waitFor(() =>
      expect(repo.save).toHaveBeenLastCalledWith(expect.objectContaining({ count: 9, hydration: 68.5 })),
    );
    const calls = vi.mocked(repo.save).mock.calls.length;
    fireEvent.change(count, { target: { value: "" } });
    expect(count).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/Es werden keine ungültigen Mengen berechnet/)).toBeVisible();
    expect(vi.mocked(repo.save).mock.calls).toHaveLength(calls);
  });
  it("opens ingredients from quick access and exposes settings and the unchanged full JSON backup", async () => {
    const repo = repository();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const create = vi.fn().mockReturnValue("blob:backup");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("link", { name: "Zutaten" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Deine Zutaten" })).toHaveFocus());
    expect(scroll).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Einstellungen" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sicherung herunterladen" }));
    await waitFor(() => expect(repo.backup).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it("retains the backup escape hatch when saved data cannot be read", async () => {
    const repo = repository();
    vi.mocked(repo.load).mockRejectedValue(Error("Gespeicherte Daten sind nicht lesbar."));
    render(<App repo={repo} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht lesbar");
    expect(screen.getByRole("button", { name: "Sicherung herunterladen" })).toBeEnabled();
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe("P2 schedule integration", () => {
  it("previews edits, saves explicitly and exposes the next planned step on Home without touching the formula", async () => {
    const repo = repository();
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    const bulk = await screen.findByRole("textbox", { name: /^Stockgare im Kühlschrank/ });
    fireEvent.change(bulk, { target: { value: "3,5" } });
    expect(screen.getByRole("heading", { name: "Vorschau deiner Schritte" })).toBeVisible();
    expect(repo.saveSchedule).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Zeitplan speichern" }));
    await screen.findByText("Zeitplan auf diesem Gerät gespeichert.");
    expect(repo.saveSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ coldBulkHours: 3.5, method: "cold-staged" }),
    );
    fireEvent.click(screen.getByRole("link", { name: "Bisherige Startseite" }));
    expect(await screen.findByText("Teig mischen und kneten")).toBeVisible();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it("restores a real IndexedDB schedule after unmount and keeps calculator settings", async () => {
    const db = createIndexedDbStore(`p2-ui-${crypto.randomUUID()}`);
    const repo = createFornoRepository(db);
    await repo.save({ ...defaults, count: 11 });
    window.location.hash = "#/zeitplan?legacy=1";
    const view = render(<App repo={repo} />);
    const date = await screen.findByLabelText("Backdatum und Uhrzeit");
    fireEvent.change(date, { target: { value: "2027-01-10T18:00" } });
    fireEvent.change(screen.getByRole("textbox", { name: /^Stockgare im Kühlschrank/ }), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Zeitplan speichern" }));
    await screen.findByText("Zeitplan auf diesem Gerät gespeichert.");
    view.unmount();
    render(<App repo={createFornoRepository(db)} />);
    expect(await screen.findByLabelText("Backdatum und Uhrzeit")).toHaveValue("2027-01-10T18:00");
    expect(screen.getByRole("textbox", { name: /^Stockgare im Kühlschrank/ })).toHaveValue("4");
    expect((await repo.load()).formula.count).toBe(11);
  });
  it("blocks invalid input and lets a failed write be retried with the draft intact", async () => {
    const repo = repository();
    window.location.hash = "#/zeitplan?legacy=1";
    vi.mocked(repo.saveSchedule).mockRejectedValueOnce(Error("Storage full"));
    render(<App repo={repo} />);
    const bulk = await screen.findByRole("textbox", { name: /^Stockgare im Kühlschrank/ });
    fireEvent.change(bulk, { target: { value: "" } });
    expect(bulk).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Zeitplan speichern" })).toBeDisabled();
    expect(repo.saveSchedule).not.toHaveBeenCalled();
    fireEvent.change(bulk, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Zeitplan speichern" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht gespeichert");
    expect(bulk).toHaveValue("3");
    fireEvent.click(screen.getByRole("button", { name: "Zeitplan speichern" }));
    await screen.findByText("Zeitplan auf diesem Gerät gespeichert.");
    expect(repo.saveSchedule).toHaveBeenCalledTimes(2);
  });
  it("offers only Teichner for fresh plans without writing on load", async () => {
    const repo = repository();
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    expect(await screen.findByRole("textbox", { name: /^Stockgare im Kühlschrank/ })).toHaveValue("24");
    expect(screen.queryByLabelText("Teigführung")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Vorlage")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Stückgare im Kühlschrank/ })).toHaveValue("20");
    expect(screen.getByRole("textbox", { name: /^Akklimatisierung im Raum/ })).toHaveValue("4");
    expect(repo.saveSchedule).not.toHaveBeenCalled();
  });
  it("blocks an empty date without discarding a previously stored plan", async () => {
    const repo = repository();
    const loaded = await repo.load();
    const initial = createSchedule();
    const saved = createTeichnerSchedule(initial.bakeAt, initial);
    vi.mocked(repo.load).mockResolvedValue({ ...loaded, schedule: saved });
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    const date = await screen.findByLabelText("Backdatum und Uhrzeit");
    fireEvent.change(date, { target: { value: "" } });
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Änderungen speichern" })).toBeDisabled();
    expect(repo.saveSchedule).not.toHaveBeenCalled();
    expect((await repo.load()).schedule).toEqual(saved);
  });
  it("shows a persisted schedule error without blocking the calculator", async () => {
    const repo = repository();
    const loaded = await repo.load();
    vi.mocked(repo.load).mockResolvedValue({
      ...loaded,
      scheduleError: "Zeitplan nicht lesbar; Sicherung herunterladen.",
    });
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht lesbar");
    fireEvent.click(screen.getByRole("link", { name: "Bisheriger Rechner / TM5" }));
    expect(await screen.findByRole("textbox", { name: /Pizzaanzahl/ })).toBeVisible();
    expect(repo.saveSchedule).not.toHaveBeenCalled();
  });
  it("does not report past planned events as completed work", async () => {
    const repo = repository();
    const loaded = await repo.load();
    vi.mocked(repo.load).mockResolvedValue({ ...loaded, schedule: createSchedule(Date.now() - 72 * 3600000) });
    render(<App repo={repo} />);
    expect(await screen.findByText("Backtermin erreicht. Zeitplan bei Bedarf aktualisieren.")).toBeVisible();
    expect(screen.queryByText(/erledigt|abgeschlossen/i)).not.toBeInTheDocument();
  });
});

describe("Teichner template integration", () => {
  it("keeps saved legacy plans until explicit selection and save, then uses the same steps on Home", async () => {
    const db = createIndexedDbStore(`teichner-ui-${crypto.randomUUID()}`);
    const repo = createFornoRepository(db);
    const old = {
      ...createSchedule(),
      bakeAt: new Date(Math.floor((Date.now() + 30 * 3600000) / 60000) * 60000).toISOString(),
      bulkHours: 3,
      preheatMinutes: 90,
    };
    await repo.saveSchedule(old);
    await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
    const before = await db.entries!();
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    expect(await screen.findByRole("heading", { name: "Bisheriger Zeitplan" })).toBeVisible();
    expect(screen.getByLabelText("Backdatum und Uhrzeit")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Teichner · 48 Stunden verwenden" }));
    expect(screen.getByRole("textbox", { name: /^Stockgare im Kühlschrank/ })).toHaveValue("24");
    expect(screen.getByRole("textbox", { name: /^Stückgare im Kühlschrank/ })).toHaveValue("20");
    expect(screen.getByRole("textbox", { name: /^Akklimatisierung im Raum/ })).toHaveValue("4");
    expect(
      screen.getByRole("heading", { name: "Portionieren/Rundschleifen · Stückgare im Kühlschrank" }),
    ).toBeVisible();
    expect(await db.entries!()).toEqual(before);
    fireEvent.click(screen.getByRole("button", { name: "Gespeicherten Plan wiederherstellen" }));
    expect(screen.getByRole("heading", { name: "Bisheriger Zeitplan" })).toBeVisible();
    expect(await db.entries!()).toEqual(before);
    fireEvent.click(screen.getByRole("button", { name: "Teichner · 48 Stunden verwenden" }));
    fireEvent.click(screen.getByText("Kneten, Vorheizen und Temperaturen"));
    fireEvent.change(screen.getByRole("textbox", { name: /^Raumtemperatur/ }), { target: { value: "23" } });
    fireEvent.change(screen.getByRole("textbox", { name: /^Kühlschranktemperatur/ }), { target: { value: "5" } });
    expect(screen.getByRole("textbox", { name: /^Ofen vorheizen/ })).toHaveValue("30");
    fireEvent.click(screen.getByRole("button", { name: "Änderungen speichern" }));
    await screen.findByText("Zeitplan auf diesem Gerät gespeichert.");
    expect((await repo.load()).schedule).toMatchObject({
      version: 2,
      method: "cold-staged",
      coldBulkHours: 24,
      coldBallHours: 20,
      acclimationHours: 4,
      roomC: 23,
      fridgeC: 5,
    });
    fireEvent.click(screen.getByRole("link", { name: "Bisherige Startseite" }));
    expect(await screen.findByText("Portionieren/Rundschleifen · Stückgare im Kühlschrank")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Bisheriger Zeitplan" }));
    expect(await screen.findByRole("textbox", { name: /^Stockgare im Kühlschrank/ })).toHaveValue("24");
  });
  it("retains the staged draft on failed save without replacing the old plan", async () => {
    const db = createIndexedDbStore(`teichner-failure-${crypto.randomUUID()}`);
    const repo = createFornoRepository(db);
    const old = createSchedule();
    await repo.saveSchedule(old);
    window.location.hash = "#/zeitplan?legacy=1";
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: "Teichner · 48 Stunden verwenden" }));
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Storage full"));
    fireEvent.click(screen.getByRole("button", { name: "Änderungen speichern" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht gespeichert");
    expect((await repo.load()).schedule).toEqual(old);
    expect(screen.getByRole("textbox", { name: /^Stückgare im Kühlschrank/ })).toHaveValue("20");
    fireEvent.click(screen.getByRole("button", { name: "Änderungen speichern" }));
    await screen.findByText("Zeitplan auf diesem Gerät gespeichert.");
    expect((await repo.load()).schedule?.version).toBe(2);
  });
});

it("recalculates Thermomix batches with the existing recipe and hides them for invalid inputs", async () => {
  const repo = repository();
  window.location.hash = "#/teig?legacy=1";
  render(<App repo={repo} />);
  const section = await screen.findByRole("region", { name: "Thermomix-Chargen" });
  fireEvent.click(within(section).getByText("TM5-Rezeptansicht (optional)"));
  fireEvent.click(within(section).getByText("Rezeptübersicht und Gerätehinweise"));
  expect(within(section).getByText(/keine validierte TM5-Maximalmenge/)).toBeVisible();
  expect(within(section).getByText(/Das gesamte Wasser der jeweiligen Charge/)).toBeVisible();
  const count = screen.getByRole("textbox", { name: /Pizzaanzahl/ });
  fireEvent.change(count, { target: { value: "1" } });
  expect(within(section).getByRole("heading", { name: "Thermomix · 1 Charge" })).toBeVisible();
  expect(within(section).getByText(/Kontrolliert fertigkneten/)).toBeVisible();
  fireEvent.change(count, { target: { value: "8" } });
  expect(within(section).getByRole("heading", { name: "Thermomix · 4 Chargen" })).toBeVisible();
  expect(within(section).getByText(/Chargen anschließend zusammenführen/)).toBeVisible();
  fireEvent.change(count, { target: { value: "" } });
  expect(screen.queryByRole("region", { name: "Thermomix-Chargen" })).not.toBeInTheDocument();
});
