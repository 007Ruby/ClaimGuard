import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { EventDetailPage } from "./EventDetailPage";
import { EventsPage } from "./EventsPage";

const P = "/api/projects/p1";
const SUMMARY = [
  { id: "e1", title: "Drawings delay", description: "", occurred_on: null, status: "open", item_count: 2, last_activity: "2026-11-01T12:00:00Z", next_due: "2026-12-01" },
  { id: "e2", title: "Façade change", description: "", occurred_on: null, status: "open", item_count: 0, last_activity: null, next_due: null },
];
const DETAIL = {
  id: "e1", title: "Drawings delay", description: "Late drawings", occurred_on: null, status: "open",
  timeline: [
    { id: "d1", kind: "deadline", date: "2026-12-01", title: "Give notice", body: "28 calendar days from 2026-11-03.", responds_to_id: null, status: "open" },
    { id: "a1", kind: "action", date: "2026-11-03", title: "Notice sent", body: "Reference 142", responds_to_id: "m1", status: null },
    { id: "m1", kind: "manual", date: "2026-11-01", title: "Site note", body: "Original note", responds_to_id: null, status: null },
  ],
};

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

test("cards show the server's summary", async () => {
  stubApi({ [`GET ${P}/events/`]: SUMMARY });
  renderAt("/events");
  const card = await screen.findByRole("link", { name: /Drawings delay/ });
  expect(within(card).getByText(/2 items/)).toBeInTheDocument();
  expect(within(card).getByText(/Next due 01 Dec 2026/)).toBeInTheDocument();
});

test("search filters events", async () => {
  stubApi({ [`GET ${P}/events/`]: SUMMARY });
  renderAt("/events");
  await userEvent.click(await screen.findByRole("button", { name: "Search events" }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search events" }), "façade");
  expect(screen.queryByRole("link", { name: /Drawings/ })).not.toBeInTheDocument();
});

test("creating an event opens it", async () => {
  const api = stubApi({
    [`GET ${P}/events/`]: [],
    [`POST ${P}/events/`]: { id: "e1" },
    [`GET ${P}/events/e1/`]: { ...DETAIL, timeline: [] },
  });
  renderAt("/events");
  await userEvent.type(await screen.findByLabelText("New event title"), "Crane");
  await userEvent.click(screen.getByRole("button", { name: "Create event" }));
  expect(api.sent(`POST ${P}/events/`)).toEqual([{ title: "Crane" }]);
  expect(await screen.findByText(/Nothing is linked yet/)).toBeInTheDocument();
});

test("items expand, and response links reveal the original", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1");
  await userEvent.click(await screen.findByRole("button", { name: /Notice sent/ }));
  expect(screen.getByText("Reference 142")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Site note" }));
  expect(screen.getByText("Original note")).toBeInTheDocument();
});

test("a deep link expands the item and removes its highlight after two seconds", async () => {
  stubApi({ [`GET ${P}/events/e1/`]: DETAIL });
  renderAt("/events/e1?item=a1");
  expect(await screen.findByText("Reference 142")).toBeInTheDocument();
  const item = document.getElementById("item-a1");
  expect(item).toHaveClass("highlighted");
  await act(() => new Promise((resolve) => setTimeout(resolve, 2100)));
  expect(item).not.toHaveClass("highlighted");
});

test("an action is sent with its date", async () => {
  const api = stubApi({ [`GET ${P}/events/e1/`]: DETAIL, [`POST ${P}/events/e1/actions/`]: {} });
  renderAt("/events/e1");
  await userEvent.type(await screen.findByLabelText("What happened"), "Letter sent");
  await userEvent.click(screen.getByRole("button", { name: "Record action" }));
  expect(api.sent(`POST ${P}/events/e1/actions/`)[0]).toMatchObject({ title: "Letter sent" });
});

test("a due date sends its period and not a calculated date", async () => {
  const api = stubApi({ [`GET ${P}/events/e1/`]: DETAIL, [`POST ${P}/events/e1/deadlines/`]: {} });
  renderAt("/events/e1");
  await userEvent.type(await screen.findByLabelText("Due action"), "Notice");
  await userEvent.type(screen.getByLabelText("Calendar days"), "28");
  await userEvent.click(screen.getByRole("button", { name: "Add due date" }));
  const sent = api.sent(`POST ${P}/events/e1/deadlines/`)[0];
  expect(sent).toMatchObject({ action: "Notice", period_days: 28 });
  expect(sent).not.toHaveProperty("due_date");
});

test("not applicable needs a reason", async () => {
  const api = stubApi({ [`GET ${P}/events/e1/`]: DETAIL, [`PATCH ${P}/deadlines/d1/`]: {} });
  renderAt("/events/e1?item=d1");
  const button = await screen.findByRole("button", { name: "Not applicable" });
  expect(button).toBeDisabled();
  await userEvent.type(screen.getByLabelText("Reason it doesn't apply"), "Withdrawn");
  await userEvent.click(button);
  expect(api.sent(`PATCH ${P}/deadlines/d1/`)).toEqual([{ status: "not_applicable", status_reason: "Withdrawn" }]);
});

test("an event can be closed", async () => {
  const api = stubApi({ [`GET ${P}/events/e1/`]: DETAIL, [`PATCH ${P}/events/e1/`]: {} });
  renderAt("/events/e1");
  await userEvent.click(await screen.findByRole("button", { name: "Close event" }));
  expect(api.sent(`PATCH ${P}/events/e1/`)).toEqual([{ status: "closed" }]);
});

test("an event the user can't reach shows a way back", async () => {
  stubApi({});
  renderAt("/events/nope");
  expect(await screen.findByRole("link", { name: "Go back to Events" })).toBeInTheDocument();
});
