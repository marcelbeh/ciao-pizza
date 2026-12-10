import { describe, it, expect } from "vitest";
import { shoppingList, shoppingText } from "./list";
import { createSession, sessionIngredients } from "../session/model";
import { createTeichnerSchedule } from "../schedule/plan";
import { defaults } from "../dough/forno";
import type { PizzaEvening } from "../pizzaNight/model";

const session = createSession(
  defaults,
  createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
  "tm7",
);
const item = (name: string, ingredients: string[], quantity: number) => ({
  id: name,
  recipeSnapshot: { name, ingredients, preparation: "" },
  quantity,
});
const evening = {
  items: [
    item("Margherita", ["Tomaten", "Fior di Latte", "Basilikum"], 3),
    item("Diavola", ["tomaten", "Salame piccante", "Fior di Latte", "Fior di latte"], 2),
  ],
} as unknown as PizzaEvening;

describe("shopping list", () => {
  it("rounds dough amounts up and never below the recipe", () => {
    const i = sessionIngredients(session);
    const list = shoppingList(session, null);
    const flour = Number(list.dough[0].amount.replace(/\D/g, ""));
    expect(flour).toBeGreaterThanOrEqual(i.flour);
    expect(flour % 10).toBe(0);
    expect(list.toppings).toEqual([]);
  });

  it("merges toppings case-insensitively and counts each pizza once per ingredient", () => {
    const list = shoppingList(session, evening);
    expect(list.pizzas).toBe(5);
    expect(list.toppings).toEqual([
      { name: "Fior di Latte", pizzas: 5 },
      { name: "Tomaten", pizzas: 5 },
      { name: "Basilikum", pizzas: 3 },
      { name: "Salame piccante", pizzas: 2 },
    ]);
    const text = shoppingText(session, evening);
    expect(text).toContain("Beläge (5 Pizzen):");
    expect(text).toContain("- Salame piccante · für 2 Pizzen");
  });
});
