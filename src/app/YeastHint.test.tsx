import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { App } from "./App";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";

vi.mock("../infrastructure/pwa/PwaNotice", () => ({ PwaNotice: () => null }));
beforeEach(() => {
  window.location.hash = "#/session/planen";
});

describe("yeast hint in the dough planner", () => {
  it("stays quiet for the standard recipe and warns, without changing the value, when the share does not fit", async () => {
    const db = createIndexedDbStore(`yeast-ui-${crypto.randomUUID()}`);
    await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
    render(<App repo={createFornoRepository(db)} />);
    await screen.findByLabelText("Backbeginn");
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
      await screen.findByText(`Schritt ${i + 2} von 5`);
    }
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    const field = screen.getByLabelText("Hefe (% vom Mehl)") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "1" } });
    expect(await screen.findByRole("note")).toHaveTextContent("Viel Hefe für diese Gärzeit");
    expect(field.value).toBe("1");
  });
});
