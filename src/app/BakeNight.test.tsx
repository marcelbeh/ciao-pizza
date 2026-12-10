import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { BakeNightPage } from "./BakeNightPage";
import { ShoppingCard } from "./SessionPages";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { createBakeNightRepository } from "../infrastructure/storage/bakeNightRepository";
import { createSession } from "../core/session/model";
import { createTeichnerSchedule } from "../core/schedule/plan";
import { defaults } from "../core/dough/forno";
import type { PizzaEvening } from "../core/pizzaNight/model";

const session = createSession(
  defaults,
  createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
  "tm7",
);
const evening = {
  items: [{ id: "m", recipeSnapshot: { name: "Margherita", ingredients: ["Tomaten"], preparation: "" }, quantity: 2 }],
} as unknown as PizzaEvening;

afterEach(() => vi.useRealTimers());

describe("bake night page", () => {
  it("starts the night from the pizza-night list, times a pizza and keeps the rating", async () => {
    const repository = createBakeNightRepository(createIndexedDbStore(`bake-${crypto.randomUUID()}`));
    const view = render(
      <MemoryRouter>
        <BakeNightPage repository={repository} session={session} evening={evening} />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Bereit zum Backen?")).toBeTruthy();
    expect(screen.getAllByText("Margherita")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Backabend starten/ }));
    fireEvent.click(await screen.findByRole("button", { name: /In den Ofen/ }));
    expect(await screen.findByText("Im Ofen")).toBeTruthy();
    expect(screen.getByLabelText(/Backzeit 0:0/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Fertig – raus/ }));
    expect(await screen.findByRole("heading", { name: "Gebacken" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "reißt" })[0]);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByRole("button", { name: "reißt" }).getAttribute("aria-pressed")).toBe("true");
    view.unmount();

    const stored = (await repository.load()).state!.nights[0];
    expect(stored.baked[0]).toMatchObject({ name: "Margherita", shaping: "tears" });
    expect(stored.queue.map((p) => p.name)).toEqual(["Margherita"]);
  });

  it("reports unreadable data instead of overwriting it", async () => {
    const store = createIndexedDbStore(`bake-${crypto.randomUUID()}`);
    await store.set("forno:bake-night:v1", { version: 9 });
    render(
      <MemoryRouter>
        <BakeNightPage repository={createBakeNightRepository(store)} session={session} evening={null} />
      </MemoryRouter>,
    );
    expect((await screen.findByRole("alert")).textContent).toContain("nicht lesbar");
    expect(await store.get("forno:bake-night:v1")).toEqual({ version: 9 });
  });
});

describe("shopping card", () => {
  it("shows the list as text when sharing is not possible", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
    render(<ShoppingCard session={session} evening={evening} />);
    fireEvent.click(screen.getByRole("button", { name: /Einkaufsliste teilen/ }));
    expect(await screen.findByText(/hier ist die Liste/)).toBeTruthy();
    expect(screen.getByText(/Tomaten · für 2 Pizzen/)).toBeTruthy();
  });
});
