import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { App } from "./App";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { fermentationFixture } from "../test/fermentationFixtures";
import { QUALITY_KEY } from "../infrastructure/storage/qualityRepository";
import type { QualityState } from "../core/quality/model";
vi.mock("../infrastructure/pwa/PwaNotice", () => ({
  PwaNotice: ({ busy }: { busy: boolean }) => <span data-testid="quality-pwa">{busy ? "blocked" : "ready"}</span>,
}));
beforeEach(() => {
  window.location.hash = "#/qualitaet";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
async function setup(prep = false) {
  const db = createIndexedDbStore(`quality-ui-${crypto.randomUUID()}`),
    repo = createFornoRepository(db),
    s = fermentationFixture(prep ? "preparation" : "cold");
  await repo.sessions.create(s, null);
  await db.set("personal:unknown", { keep: true });
  await repo.pizzaNight.load();
  return { db, repo, s };
}
describe("Quality controls integrated into the existing app", () => {
  it("loads without writes, keeps three tabs and computes an explicit water estimate", async () => {
    const { db, repo } = await setup();
    const before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: /Guter Teig/ });
    expect(within(screen.getByRole("navigation", { name: "Hauptnavigation" })).getAllByRole("link")).toHaveLength(3);
    expect(await db.entries!()).toEqual(before);
    fireEvent.change(screen.getByLabelText("Raum vor dem Kneten (°C)"), { target: { value: "22" } });
    fireEvent.change(screen.getByLabelText("Mehltemperatur (°C)"), { target: { value: "22" } });
    fireEvent.change(screen.getByLabelText("Empirischer Reibungsfaktor (°C)"), { target: { value: "15" } });
    expect(screen.getByText("11,5 °C")).toBeVisible();
    expect(screen.getByTestId("quality-pwa")).toHaveTextContent("blocked");
    fireEvent.click(screen.getByRole("button", { name: "Protokoll speichern" }));
    await screen.findByText("Qualitätsprotokoll lokal gespeichert.");
    expect((await db.get<QualityState>(QUALITY_KEY))?.records[0].inputs.friction).toBe(15);
    const all = await db.entries!();
    delete all[QUALITY_KEY];
    expect(all).toEqual(before);
  });
  it("opens the optional next-bake reference as a new draft even while the active dough is locked", async () => {
    const { db, repo } = await setup();
    const before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: /Guter Teig/ });
    fireEvent.click(screen.getByRole("link", { name: "Profil im Backplan prüfen" }));
    await screen.findByRole("heading", { name: "Dein Teig. Dein Geschmack." });
    fireEvent.click(screen.getByText("Optional: Qualitätsprofil & zusätzliche Ruhe"));
    expect(screen.getByRole("button", { name: "Referenzprofil in Entwurf übernehmen" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Referenzprofil in Entwurf übernehmen" }));
    expect(await db.entries!()).toEqual(before);
  });
  it("preserves the draft and avoids false success on storage failure", async () => {
    const { db, repo } = await setup();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: /Guter Teig/ });
    fireEvent.change(screen.getByLabelText("Raum vor dem Kneten (°C)"), { target: { value: "21" } });
    vi.spyOn(db, "update").mockRejectedValueOnce(Error("Quota"));
    fireEvent.click(screen.getByRole("button", { name: "Protokoll speichern" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Quota");
    expect(screen.getByLabelText("Raum vor dem Kneten (°C)")).toHaveValue(21);
    expect(screen.queryByText("Qualitätsprotokoll lokal gespeichert.")).not.toBeInTheDocument();
    expect(await db.get(QUALITY_KEY)).toBeUndefined();
  });
  it("protects unsaved check fields against navigation and saves a skipped check explicitly", async () => {
    const { db, repo } = await setup();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: /Guter Teig/ });
    fireEvent.click(screen.getByRole("button", { name: "Teig prüfen" }));
    expect(screen.getByText("Messung während der Gare")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tatsächliche Ruhe starten und speichern" })).toBeDisabled();
    expect(screen.queryByText("Deutlich unter Zieltemperatur")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stark klebrig" }));
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(screen.getByRole("link", { name: "Zeitplan" }));
    await waitFor(() => expect(window.confirm).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: "Freiwilliger Phasen-Check" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Check überspringen" }));
    await screen.findByText("Check als übersprungen gespeichert.");
    const c = (await db.get<QualityState>(QUALITY_KEY))!.records[0].checks[0];
    expect(c.skipped).toBe(true);
    expect(c.feel).toBeNull();
  });
  it("records window tests without requiring any additional batch walkthrough", async () => {
    const { db, repo } = await setup(true);
    window.location.hash = "#/kochen";
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("button", { name: /Schritt \d+: Kontrolliert fertigkneten/ }));
    await screen.findByRole("heading", { name: "Kontrolliert fertigkneten" });
    fireEvent.click(screen.getByRole("button", { name: "Dünne, durchscheinende Membran" }));
    await waitFor(async () =>
      expect((await db.get<QualityState>(QUALITY_KEY))?.records[0].window?.result).toBe("membrane"),
    );
    expect(screen.getByText(/3 Chargen · Mengen je Charge/)).toBeVisible();
    expect(await screen.findByText(/Verarbeitung fortsetzen. Der Fenstertest/)).toBeVisible();
  });
  it("saves real stone readings and gives context instead of claiming oven telemetry", async () => {
    const { db, repo } = await setup();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: /Guter Teig/ });
    fireEvent.click(screen.getByRole("button", { name: "Backen" }));
    fireEvent.change(screen.getByLabelText("Steintemperatur jetzt (°C)"), { target: { value: "380" } });
    fireEvent.click(screen.getByRole("button", { name: "Steinmessung speichern" }));
    await screen.findByText("Qualitätsprotokoll lokal gespeichert.");
    expect(screen.getByText(/Stein unter Ziel/)).toBeVisible();
    expect((await db.get<QualityState>(QUALITY_KEY))!.records[0].stones).toHaveLength(1);
  });
  it("keeps corrupt quality data read-only while the dough and backup remain accessible", async () => {
    const { db, repo } = await setup();
    await db.set(QUALITY_KEY, { version: 99, keep: true });
    render(<App repo={repo} />);
    expect(await screen.findByRole("heading", { name: "Qualitätsdaten geschützt" })).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Zurück zum Teig" }));
    expect(await screen.findByRole("heading", { name: "Dein Teig" })).toBeVisible();
    expect(await db.get(QUALITY_KEY)).toEqual({ version: 99, keep: true });
  });
});
