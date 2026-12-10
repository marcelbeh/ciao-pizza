import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";
import { createFornoRepository } from "../infrastructure/storage/fornoRepository";
import { createIndexedDbStore } from "../infrastructure/storage/indexedDbStore";
import { SESSION_KEY } from "../infrastructure/storage/sessionRepository";
import { createSession, emptySessions } from "../core/session/model";
import { createTeichnerSchedule } from "../core/schedule/plan";
import { defaults } from "../core/dough/forno";

vi.mock("../infrastructure/pwa/PwaNotice", () => ({ PwaNotice: () => null }));
beforeEach(() => {
  window.location.hash = "#/einstellungen";
});
const backupFile = (entries: Record<string, unknown>) =>
  new File(
    [JSON.stringify({ format: "forno-preserved-data", version: 1, createdAt: "2026-12-01T18:00:00.000Z", entries })],
    "forno-sicherung.json",
    { type: "application/json" },
  );

describe("restore in settings", () => {
  it("previews, restores after confirmation, reloads all views and offers undo", async () => {
    const db = createIndexedDbStore(`restore-ui-${crypto.randomUUID()}`);
    const repo = createFornoRepository(db);
    await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
    await db.set(SESSION_KEY, { version: 99 });
    const s = createSession(
      defaults,
      createTeichnerSchedule("2027-04-04T16:00:00.000Z", { mixMinutes: 20, roomC: 22, fridgeC: 4 }),
      "tm7",
    );
    const sessions = JSON.parse(JSON.stringify({ ...emptySessions(), activeId: s.id, sessions: [s] }));
    render(<App repo={repo} />);
    expect(await screen.findByText(/Pizza-Sessions sind nicht lesbar/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sicherungsdatei auswählen"), {
      target: { files: [backupFile({ [SESSION_KEY]: sessions })] },
    });
    expect(await screen.findByText(/Sicherung vom/)).toBeInTheDocument();
    expect(screen.getByText("Pizza-Sessions & Teigpläne")).toBeInTheDocument();
    expect(screen.getByText("wird ersetzt")).toBeInTheDocument();
    expect(await db.get(SESSION_KEY)).toEqual({ version: 99 });

    fireEvent.click(screen.getByRole("button", { name: "Sicherung jetzt einspielen" }));
    expect(await screen.findByText(/Sicherung eingespielt/)).toBeInTheDocument();
    expect(await db.get(SESSION_KEY)).toEqual(sessions);
    await waitFor(() => expect(screen.queryByText(/Pizza-Sessions sind nicht lesbar/)).not.toBeInTheDocument());

    fireEvent.click(await screen.findByRole("button", { name: "Rückgängig machen" }));
    expect(await screen.findByText(/Wiederherstellung rückgängig gemacht/)).toBeInTheDocument();
    expect(await db.get(SESSION_KEY)).toEqual({ version: 99 });
  });

  it("shows a clear error for a foreign file and changes nothing", async () => {
    const db = createIndexedDbStore(`restore-ui-${crypto.randomUUID()}`);
    const repo = createFornoRepository(db);
    await db.set("forno:pizza-night:v1", { version: 1, recipes: [], evening: null });
    const before = await db.entries!();
    render(<App repo={repo} />);
    fireEvent.change(await screen.findByLabelText("Sicherungsdatei auswählen"), {
      target: { files: [new File(['{"x":1}'], "x.json")] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("keine FORNO.-Sicherung");
    expect(screen.queryByRole("button", { name: "Sicherung jetzt einspielen" })).not.toBeInTheDocument();
    expect(await db.entries!()).toEqual(before);
  });
});
