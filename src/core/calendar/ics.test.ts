import { describe, it, expect } from "vitest";
import { calendarEvents, fold, sessionCalendar } from "./ics";
import { createSession } from "../session/model";
import { createTeichnerSchedule } from "../schedule/plan";
import { defaults } from "../dough/forno";

const bakeAt = "2027-04-04T16:00:00.000Z";
const make = () =>
  createSession(defaults, createTeichnerSchedule(bakeAt, { mixMinutes: 20, roomC: 22, fridgeC: 4 }), "tm7");
const before = Date.parse("2027-03-01T00:00:00.000Z");

describe("calendar export", () => {
  it("turns the 48-hour plan into six reminder events in chronological order", () => {
    const events = calendarEvents(make(), before);
    expect(events.map((e) => e.id)).toEqual(["prepare", "cold-bulk", "cold-balls", "acclimate", "preheat", "bake"]);
    expect(events.at(-1)!.start).toBe(bakeAt);
    expect(Date.parse(events[2].start) - Date.parse(events[1].start)).toBe(24 * 3600000);
    expect(Date.parse(bakeAt) - Date.parse(events[3].start)).toBe(4 * 3600000);
    for (let i = 1; i < events.length; i++)
      expect(Date.parse(events[i].start)).toBeGreaterThanOrEqual(Date.parse(events[i - 1].start));
    expect(events.every((e) => Date.parse(e.end) > Date.parse(e.start))).toBe(true);
  });

  it("only exports steps that are not over yet", () => {
    const events = calendarEvents(make(), Date.parse(bakeAt) - 3 * 3600000);
    expect(events.map((e) => e.id)).toEqual(["acclimate", "preheat", "bake"]);
    expect(calendarEvents(make(), Date.parse(bakeAt) + 24 * 3600000)).toEqual([]);
    const removed = { ...make(), scheduleRemoved: true };
    expect(calendarEvents(removed, before)).toEqual([]);
  });

  it("writes valid iCalendar with stable UIDs, UTC times, alarms and CRLF line endings", () => {
    const s = make();
    const text = sessionCalendar(s, before);
    expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(6);
    expect(text.match(/BEGIN:VALARM/g)).toHaveLength(5);
    expect(text).toContain(`UID:${s.id}-bake@forno.marcelbeh.github.io`);
    expect(text).toContain("DTSTART:20270404T160000Z");
    expect(text).toContain("TRIGGER:-PT10M");
    expect(text.replace(/\r\n /g, "")).toContain("SUMMARY:FORNO. · Teiglinge aus dem Kühlschrank");
    expect(text).not.toMatch(/[^\r]\n/);
  });

  it("escapes special characters and folds long UTF-8 lines without breaking characters", () => {
    const s = { ...make(), name: "Abend; mit, Freunden\\Familie" };
    expect(sessionCalendar(s, before)).toContain("X-WR-CALNAME:Abend\\; mit\\, Freunden\\\\Familie");
    const long = "DESCRIPTION:" + "ä".repeat(100);
    const folded = fold(long);
    expect(folded.split("\r\n ").join("")).toBe(long);
    expect(folded.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
});
