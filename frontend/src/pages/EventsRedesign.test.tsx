import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { EventDetailPage } from "./EventDetailPage";
import { EventsPage } from "./EventsPage";

const P = "/api/projects/p1";
const card = (id: string, title: string, next_due: string | null, extra = {}) => ({
  id, title, description: "", occurred_on: null, status: "open", item_count: 1, last_activity: "2026-12-01T12:00:00Z", next_due, ...extra,
});
const DETAIL = {
  id: "e1", title: "Groundwater", description: "Water at -4.2 m.", occurred_on: null, status: "open",
  timeline: [
    { id: "d1", kind: "deadline", date: "2026-12-30", title: "Submit detailed claim", body: "", responds_to_id: null, status: "open", origin: "ai" },
    { id: "m1", kind: "email", date: "2026-12-10", title: "Minutes 18", body: "", responds_to_id: null, status: null, direction: "received", also_in: [{ id: "e2", title: "EI-044" }] },
    { id: "s1", kind: "email", date: "2026-11-20", title: "Our notice", body: "", responds_to_id: null, status: null, direction: "sent", also_in: [] },
    { id: "a1", kind: "action", date: "2026-11-19", title: "Pumps mobilised", body: "", responds_to_id: null, status: null, also_in: [] },
  ],
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 10, 9));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderAt(route: string) {
  renderInProject(
    <Routes>
      <Route path="/events" element={<EventsPage />} />
      <Route path="/events/:eventId" element={<EventDetailPage />} />
    </Routes>,
    route,
  );
}

test("cards say how long is left, coloured by how soon", async () => {
  stubApi({
    [`GET ${P}/events/`]: [
      card("e1", "Payment", "2026-12-15"), card("e2", "Claim", "2026-12-22"), card("e3", "Variation", "2027-02-01"),
      card("e4", "Late notice", "2026-12-07"), card("e5", "No dates", null), card("e6", "Old", null, { status: "closed" }),
    ],
  });
  renderAt("/events");
  expect(await screen.findByText("5 open · 3 with a due date in the next 14 days")).toBeInTheDocument();
  const line = (title: string) => within(screen.getByRole("link", { name: new RegExp(title) })).getByText(/Next due/);
  expect(line("Payment")).toHaveTextContent("Next due 15 Dec 2026 · in 5 days");
  expect(line("Payment")).toHaveClass("next-due-due");
  expect(line("Claim")).toHaveClass("next-due-soon");
  expect(line("Variation")).toHaveClass("next-due-later");
  expect(line("Late notice")).toHaveTextContent("3 days late");
  expect(screen.getByRole("link", { name: /Old/ })).toHaveClass("event-card-closed");
});

test("sorting is one tap on a segmented control", async () => {
  stubApi({ [`GET ${P}/events/`]: [card("e1", "Later", "2027-01-30"), card("e2", "Sooner", "2026-12-20", { last_activity: "2026-11-01T00:00:00Z" })] });
  renderAt("/events");
  await screen.findByRole("link", { name: /Later/ });
  const sort = screen.getByRole("group", { name: "Sort by" });
  await userEvent.click(within(sort).getByRole("button", { name: "Next due date" }));
  expect(within(sort).getByRole("button", { name: "Next due date" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Sooner", "Later"]);
});

test("the event page shows where it sits and sums up the event", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1");
  const crumbs = await screen.findByRole("navigation", { name: "Breadcrumb" });
  expect(within(crumbs).getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
  const stat = (name: string) => screen.getByText(name).nextElementSibling;
  expect(stat("Records")).toHaveTextContent("3");
  expect(stat("Open due dates")).toHaveTextContent("1");
  expect(stat("Next due")).toHaveTextContent("30 Dec 2026 in 20 days");
});

test("the timeline is grouped by month and labels each record", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1");
  const december = await screen.findByRole("region", { name: "December 2026" });
  expect(within(december).getByRole("button", { name: /Received Minutes 18/ })).toBeInTheDocument();
  expect(within(december).getByRole("button", { name: /Due date Due: Submit detailed claim in 20 days/ })).toBeInTheDocument();
  const november = screen.getByRole("region", { name: "November 2026" });
  expect(within(november).getByRole("button", { name: /Sent Our notice/ })).toBeInTheDocument();
  expect(within(november).getByRole("button", { name: /Action Pumps mobilised/ })).toBeInTheDocument();
});

test("a record filed under other events links to them", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1");
  const other = await screen.findByRole("link", { name: "EI-044" });
  expect(other).toHaveAttribute("href", "/events/e2?item=m1");
  expect(other.closest("li")).toHaveAttribute("id", "item-m1");
});

test("adding an action or a due date opens from a button", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1");
  const action = (await screen.findByText("Record an action")).closest("details")!;
  expect(action).not.toHaveAttribute("open");
  await userEvent.click(screen.getByText("Record an action"));
  expect(action).toHaveAttribute("open");
  expect(within(action).getByLabelText("What happened")).toBeInTheDocument();
});
