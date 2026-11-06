import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { buildTimeline } from "../data/timeline";
import { createSampleWorkspace } from "../data/sample";
import { renderPage, TODAY } from "../test/workspace";
import { EventDetailPage } from "./EventDetailPage";
import { EventsPage } from "./EventsPage";

afterEach(() => vi.useRealTimers());

function renderEvents(route: string) {
  renderPage(
    <Routes>
      <Route path="/events" element={<EventsPage />} />
      <Route path="/events/:eventId" element={<EventDetailPage />} />
    </Routes>,
    route,
  );
}

test("the timeline is ordered newest first by occurrence date", () => {
  const dates = buildTimeline(createSampleWorkspace(TODAY), "ev-drawings").map((entry) => entry.date);
  expect(dates).toEqual([...dates].sort().reverse());
});

test("event cards show their item count and next due date", () => {
  renderEvents("/events");
  const card = screen.getByRole("link", { name: /Drawings delay/ });
  expect(within(card).getByText(/5 items/)).toBeInTheDocument();
  expect(within(card).getByText(/Next due/)).toBeInTheDocument();
});

test("search filters events", async () => {
  renderEvents("/events");
  await userEvent.type(screen.getByLabelText("Search events"), "façade");
  expect(screen.queryByRole("link", { name: /Drawings delay/ })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Façade/ })).toBeInTheDocument();
});

test("creating an event opens it", async () => {
  renderEvents("/events");
  await userEvent.type(screen.getByLabelText("New event title"), "Crane outage");
  await userEvent.click(screen.getByRole("button", { name: "Create event" }));
  expect(screen.getByRole("heading", { name: "Crane outage" })).toBeInTheDocument();
  expect(screen.getByText(/Nothing is linked yet/)).toBeInTheDocument();
});

test("items expand to show their full content", async () => {
  renderEvents("/events/ev-drawings");
  expect(screen.queryByText(/GCC-L-0142/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Notice sent/ }));
  expect(screen.getByText(/GCC-L-0142/)).toBeInTheDocument();
});

test("a response link expands the original email", async () => {
  renderEvents("/events/ev-drawings?item=em-reply");
  await userEvent.click(screen.getByRole("button", { name: "Level 12 structural drawings" }));
  expect(screen.getByText(/two weeks later/)).toBeInTheDocument();
});

test("a deep link expands the item and removes its highlight after two seconds", () => {
  vi.useFakeTimers();
  renderEvents("/events/ev-drawings?item=ac-claim");
  const item = document.getElementById("item-ac-claim");
  expect(item).toHaveClass("highlighted");
  expect(screen.getByText(/extension of time/)).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(item).not.toHaveClass("highlighted");
});

test("a sent reply appears on the timeline on the day it was sent", () => {
  const workspace = createSampleWorkspace(TODAY);
  const email = workspace.emails.find((candidate) => candidate.id === "em-engineer");
  if (!email) throw new Error("Missing sample email");
  email.sentReply = "Thanks";
  email.sentOn = "2026-11-04";
  const reply = buildTimeline(workspace, "ev-drawings").find((entry) => entry.kind === "reply");
  expect(reply).toMatchObject({ date: "2026-11-04", respondsToId: "em-engineer" });
});

test("an event can be closed and reopened", async () => {
  renderEvents("/events/ev-drawings");
  await userEvent.click(screen.getByRole("button", { name: "Close event" }));
  expect(screen.getByRole("button", { name: "Reopen event" })).toBeInTheDocument();
});

test("an unknown event shows a way back", () => {
  renderEvents("/events/nope");
  expect(screen.getByRole("link", { name: "Go back to Events" })).toBeInTheDocument();
});
