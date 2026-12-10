/** Manufacturer facts checked 2026-11-30; missing specifications intentionally remain unknown. */
export const flours = [
  {
    id: "pizzeria",
    name: "Caputo Pizzeria",
    w: "260–280",
    protein: 12.5,
    note: "Für klassische neapolitanische Pizza. Angaben beziehen sich auf die 1-kg-Ausführung.",
    source: "https://www.mulinocaputo.it/prodotti/pizzeria/",
  },
  {
    id: "cuoco",
    name: "Caputo Cuoco",
    w: null,
    protein: null,
    note: "Packungsvariante prüfen. Keine sicher zugeordnete aktuelle Hersteller-Spezifikation hinterlegt.",
    source: "https://www.mulinocaputo.it/",
  },
  {
    id: "nuvola",
    name: "Caputo Nuvola",
    w: "270–290",
    protein: 12.5,
    note: "Für luftige Ränder, Focaccia und zeitgenössische Pizza. Hersteller nennt als Beispiel 72 h, davon 48 h kalt und 24 h bei etwa 22 °C; keine automatische Empfehlung für deinen Plan.",
    source: "https://www.mulinocaputo.it/prodotti/nuvola/",
  },
  {
    id: "super",
    name: "Caputo Nuvola Super",
    w: "320–340",
    protein: 13.5,
    note: "Direkte Teige und Vorteige; Angaben beziehen sich auf 25 kg. Nicht allein aus W eine Gärdauer ableiten.",
    source: "https://www.mulinocaputo.it/prodotti/nuvola-super/",
  },
  {
    id: "napoletana",
    name: "Molino Dallagiovanna La Napoletana",
    w: "310 ± 20",
    protein: 12,
    note: "Tipo 00, 1 kg, Produktblatt Rev. 0 (2020). Nicht mit laNapoletana 2.0 verwechseln.",
    source:
      "https://www.shopdallagiovanna.it/dms/Ecommerce/SCHEDE%20COMMERCIALI/FAR%20PIZZA/SC_Linea_Far_Pizza_322012.01_00_NAPOLETANA_kg_1_Rev0.pdf",
  },
  {
    id: "custom",
    name: "Individuelles Mehl",
    w: null,
    protein: null,
    note: "Eigene Packungsangaben beachten. Keine technischen Werte vorausgesetzt.",
    source: "",
  },
] as const;
export type FlourId = (typeof flours)[number]["id"];
export const flourName = (id: FlourId, custom: string) =>
  id === "custom" ? custom || "Individuelles Mehl" : flours.find((f) => f.id === id)!.name;
