import { sessionTimeline } from "../session/workflow";
import { sessionBatches, type PizzaSession } from "../session/model";

/**
 * iCalendar (RFC 5545) export of a session's plan. Every key step becomes one event with an alarm, so the
 * phone's own calendar reminds reliably – offline, without account or push server. UIDs are stable per
 * session and step; SEQUENCE grows with the session revision.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  description: string;
  /** Minutes before start; null means no alarm. */
  alarmMinutes: number | null;
}

const minute = 60000;

export function calendarEvents(s: PizzaSession, now = Date.now()): CalendarEvent[] {
  const timeline = sessionTimeline(s);
  if (!timeline.length) return [];
  const find = (...ids: string[]) => timeline.find((e) => ids.includes(e.id));
  const count = s.monitor.formula.count;
  const batches = sessionBatches(s).count;
  const events: CalendarEvent[] = [];
  const first = timeline[0];
  const bulk = find("bulk", "cold-bulk");
  if (first && bulk)
    events.push({
      id: "prepare",
      title: "FORNO. · Teig zubereiten",
      start: first.at,
      end: bulk.at,
      description: `${count} Teiglinge à ${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(s.monitor.formula.ballGrams)} g${batches > 1 ? ` · ${batches} Chargen` : ""}. Zutaten bereitstellen, Kochmodus in FORNO. öffnen.`,
      alarmMinutes: 30,
    });
  const steps: [string[], string, string, number | null][] = [
    [["cold-bulk"], "FORNO. · Stockgare im Kühlschrank", "Teig abgedeckt in den Kühlschrank stellen.", null],
    [["balls", "cold-balls"], "FORNO. · Teiglinge formen", "Teig portionieren und rundschleifen.", 15],
    [
      ["acclimate"],
      "FORNO. · Teiglinge aus dem Kühlschrank",
      "Teiglinge abgedeckt bei Raumtemperatur akklimatisieren.",
      15,
    ],
    [["preheat"], "FORNO. · Ofen vorheizen", "Ofen anheizen, Steintemperatur prüfen. Backabend in FORNO. öffnen.", 10],
  ];
  for (const [ids, title, description, alarmMinutes] of steps) {
    const event = find(...ids);
    if (event)
      events.push({ id: event.id, title, start: event.at, end: event.endsAt ?? event.at, description, alarmMinutes });
  }
  const bake = find("bake");
  if (bake) {
    const until = s.bakeUntil ?? new Date(Date.parse(bake.at) + Math.max(60, count * 5) * minute).toISOString();
    events.push({
      id: "bake",
      title: "FORNO. · Pizzaabend",
      start: bake.at,
      end: until,
      description: `${count} Pizzen formen, belegen und backen. Backabend-Modus in FORNO. öffnen.`,
      alarmMinutes: 0,
    });
  }
  return events
    .map((e) =>
      Date.parse(e.end) <= Date.parse(e.start)
        ? { ...e, end: new Date(Date.parse(e.start) + 15 * minute).toISOString() }
        : e,
    )
    .filter((e) => Date.parse(e.end) > now)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line at 75 octets without splitting UTF-8 characters (RFC 5545 §3.1). */
export function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length ? 74 : 75;
    if (size + bytes > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function sessionCalendar(s: PizzaSession, now = Date.now()): string {
  const created = stamp(new Date(now).toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FORNO. by Marcel//Teigplan//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escape(s.name)}`,
  ];
  for (const e of calendarEvents(s, now)) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${s.id}-${e.id}@forno.marcelbeh.github.io`,
      `SEQUENCE:${s.revision}`,
      `DTSTAMP:${created}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(e.end)}`,
      `SUMMARY:${escape(e.title)}`,
      `DESCRIPTION:${escape(e.description)}`,
    );
    if (e.alarmMinutes !== null)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escape(e.title)}`,
        `TRIGGER:-PT${e.alarmMinutes}M`,
        "END:VALARM",
      );
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
