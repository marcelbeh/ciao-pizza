import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { App } from "./App";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { fermentationFixture } from "../test/fermentationFixtures";
vi.mock("../infrastructure/pwa/PwaNotice", () => ({ PwaNotice: () => null }));
beforeEach(() => {
  window.location.hash = "#/";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
async function setup() {
  const db = createIndexedDbStore(`dough-focus-${crypto.randomUUID()}`),
    repo = createFornoRepository(db);
  await db.set("forno:pizza-night:v1", {
    version: 1,
    recipes: [
      {
        id: "personal",
        name: "Meine Pizza",
        ingredients: ["Tomaten"],
        preparation: "",
        createdAt: "2026-01-01T12:00:00.000Z",
        updatedAt: "2026-01-01T12:00:00.000Z",
      },
    ],
    evening: null,
  });
  await db.set("personal:unknown", { preserve: true });
  await repo.sessions.create(fermentationFixture("cold"), null);
  return { db, repo };
}
describe("Dough-first information hierarchy", () => {
  it("opens the active dough directly with three main destinations and no topping planner", async () => {
    const { db, repo } = await setup(),
      before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Dein Teig" });
    expect(
      within(screen.getByRole("navigation", { name: "Hauptnavigation" }))
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Teig", "Zeitplan", "Zubereitung"]);
    expect(screen.getByText("Als Nächstes")).toBeVisible();
    expect(screen.getByText("Teiglinge portionieren", { exact: true })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Pizzaabend" })).not.toBeInTheDocument();
    expect(await db.entries!()).toEqual(before);
  });
  it("keeps measurements, certainty, comparisons and phase history behind explicit Details", async () => {
    const { db, repo } = await setup(),
      before = await db.entries!();
    render(<App repo={repo} />);
    await screen.findByRole("heading", { name: "Dein Teig" });
    expect(screen.getByText("Plan: 4 °C")).not.toBeVisible();
    expect(screen.getByText("Reifeverlauf")).not.toBeVisible();
    fireEvent.click(screen.getByText("Details", { exact: true }));
    expect(screen.getByText("Plan: 4 °C")).toBeVisible();
    expect(screen.getByText("Reifeverlauf")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Stockgare: aktuell bestätigt/ }));
    expect(await screen.findByRole("dialog", { name: "Stockgare" })).toBeVisible();
    expect(await db.entries!()).toEqual(before);
  });
  it("retains personal topping recipes via settings, without changing any stored records", async () => {
    const { db, repo } = await setup(),
      before = await db.entries!();
    render(<App repo={repo} />);
    fireEvent.click(await screen.findByRole("link", { name: "Einstellungen" }));
    fireEvent.click(await screen.findByRole("link", { name: "Belagrezepte" }));
    fireEvent.click(await screen.findByRole("button", { name: "Meine Pizza" }));
    expect(await screen.findByRole("heading", { name: "Meine Pizza" })).toBeVisible();
    expect(await db.entries!()).toEqual(before);
  });
});
it("groups every batch into one preparation window while retaining expandable times and stored data", async () => {
  const { db, repo } = await setup(),
    before = await db.entries!();
  window.location.hash = "#/zeitplan";
  render(<App repo={repo} />);
  await screen.findByRole("heading", { name: "Dein Zeitplan" });
  const timeline = screen.getByRole("list", { name: "Session-Zeitplan" });
  expect(within(timeline).getByRole("heading", { name: "Teigzubereitung" })).toBeVisible();
  expect(within(timeline).getByRole("list", { name: "Einzelne Chargenschritte" })).not.toBeVisible();
  fireEvent.click(screen.getByText("Chargendetails anzeigen"));
  const steps = screen.getByRole("list", { name: "Einzelne Chargenschritte" });
  expect(within(steps).getAllByRole("listitem")).toHaveLength(9);
  expect(within(steps).getByText("Charge 3 · Autolyse")).toBeVisible();
  expect(await db.entries!()).toEqual(before);
});
