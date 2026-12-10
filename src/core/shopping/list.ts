import { sessionIngredients, type PizzaSession } from "../session/model";
import type { PizzaEvening } from "../pizzaNight/model";

export interface ShoppingList {
  dough: { name: string; amount: string }[];
  /** Topping ingredients with the number of pizzas they are needed for (recipes have no quantities). */
  toppings: { name: string; pizzas: number }[];
  pizzas: number;
}

const grams = (n: number, digits = 0) =>
  new Intl.NumberFormat("de-DE", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);

/** Rounded up to whole grams (yeast: 0.1 g) with a small buffer, so the list never falls short. */
export function shoppingList(s: PizzaSession, evening: PizzaEvening | null): ShoppingList {
  const i = sessionIngredients(s);
  const yeastName = s.monitor.yeastKind === "fresh" ? "Frischhefe" : "Trockenhefe";
  const dough = [
    { name: s.monitor.formula.flourProfile || "Mehl", amount: `${grams(Math.ceil((i.flour * 1.05) / 10) * 10)} g` },
    { name: "Salz", amount: `${grams(Math.ceil(i.salt))} g` },
    ...(i.yeast > 0 ? [{ name: yeastName, amount: `${grams(Math.ceil(i.yeast * 10) / 10, 1)} g` }] : []),
    { name: "Hartweizengrieß oder Mehl zum Formen", amount: "etwas" },
  ];
  const counts = new Map<string, { name: string; pizzas: number }>();
  for (const item of evening?.items ?? []) {
    const seen = new Set<string>();
    for (const raw of item.recipeSnapshot.ingredients) {
      const name = raw.trim();
      const key = name.toLocaleLowerCase("de-DE");
      if (!name || seen.has(key)) continue;
      seen.add(key);
      const entry = counts.get(key) ?? { name, pizzas: 0 };
      entry.pizzas += item.quantity;
      counts.set(key, entry);
    }
  }
  const toppings = [...counts.values()].sort((a, b) => b.pizzas - a.pizzas || a.name.localeCompare(b.name, "de"));
  const pizzas = (evening?.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
  return { dough, toppings, pizzas };
}

export function shoppingText(s: PizzaSession, evening: PizzaEvening | null): string {
  const list = shoppingList(s, evening);
  const lines = [`Einkauf · ${s.name}`, "", `Teig (${s.monitor.formula.count} Teiglinge, mit kleiner Reserve):`];
  for (const d of list.dough) lines.push(`- ${d.name}: ${d.amount}`);
  if (list.toppings.length) {
    lines.push("", `Beläge (${list.pizzas} Pizzen):`);
    for (const t of list.toppings) lines.push(`- ${t.name} · für ${t.pizzas} ${t.pizzas === 1 ? "Pizza" : "Pizzen"}`);
  }
  return lines.join("\n");
}
