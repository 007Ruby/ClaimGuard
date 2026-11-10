import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { CalendarPage } from "./CalendarPage";

const P = "/api/projects/p1";
const NOVEMBER = {
  "2026-11-04": {
    entries: [
      { id: "d1", kind: "due", label: "Due: Notice", event_id: "e1" },
      { id: "e1", kind: "event", label: "Event: Delay", event_id: "e1" },
      { id: "a1", kind: "action", label: "Claim sent", event_id: "e1" },
      { id: "a2", kind: "action", label: "Letter sent", event_id: "e1" },
    ],
    items: [
      { id: "m1", title: "Unlinked note", event_id: null },
      { id: "m2", title: "Linked note", event_id: "e1" },
    ],
  },
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 4), toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("loads and shows the current month", async () => {
  stubApi({ [`GET ${P}/calendar/?month=2026-11`]: NOVEMBER });
  renderInProject(<CalendarPage />);
  expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
  const due = await screen.findByRole("link", { name: "Due: Notice" });
  expect(due).toHaveClass("day-item-due");
  expect(due).toHaveAttribute("href", "/events/e1?item=d1");
});

test("changing month requests that month", async () => {
  const api = stubApi({ [`GET ${P}/calendar/?month=2026-11`]: {}, [`GET ${P}/calendar/?month=2026-12`]: {} });
  renderInProject(<CalendarPage />);
  await userEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
  expect(api.sent(`GET ${P}/calendar/?month=2026-12`)).toHaveLength(1);
});

test("crowded days show a more link", async () => {
  stubApi({ [`GET ${P}/calendar/?month=2026-11`]: NOVEMBER });
  renderInProject(<CalendarPage />);
  expect(await screen.findByRole("button", { name: "+1 more" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "2 records" })).toBeInTheDocument();
});

test("the day panel routes records to the right place", async () => {
  stubApi({ [`GET ${P}/calendar/?month=2026-11`]: NOVEMBER });
  renderInProject(<CalendarPage />);
  await screen.findByRole("link", { name: "Due: Notice" });
  await userEvent.click(screen.getByRole("button", { name: "Open 04 Nov 2026" }));
  const panel = screen.getByRole("region", { name: "Activity on 04 Nov 2026" });
  expect(within(panel).getByRole("link", { name: "Unlinked note" })).toHaveAttribute("href", "/?item=m1");
  expect(within(panel).getByRole("link", { name: "Linked note" })).toHaveAttribute("href", "/events/e1?item=m2");
  expect(within(panel).getByRole("link", { name: "Event: Delay" })).toHaveAttribute("href", "/events/e1");
});

test("an empty day says so", async () => {
  stubApi({ [`GET ${P}/calendar/?month=2026-11`]: {} });
  renderInProject(<CalendarPage />);
  await userEvent.click(screen.getByRole("button", { name: "Open 30 Nov 2026" }));
  expect(screen.getByText("Nothing was recorded on this day.")).toBeInTheDocument();
});

test("a failed load shows an error", async () => {
  stubApi({});
  renderInProject(<CalendarPage />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
