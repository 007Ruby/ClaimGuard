import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { AI_SOURCE } from "../test/sources";
import { stubApi } from "../test/stubApi";
import { EventDetailPage } from "./EventDetailPage";
import { WhyButton } from "./sources/WhyButton";

const P = "/api/projects/p1";
const deadline = (extra: object) => ({
  id: "d1", kind: "deadline", date: "2026-12-01", title: "Give notice", body: "", responds_to_id: null,
  status: "open", origin: "ai", status_reason: "", calculated_date: null, ...extra,
});

afterEach(() => vi.unstubAllGlobals());

function renderEvent(entry: object, routes: Record<string, unknown> = {}) {
  const api = stubApi({
    [`GET ${P}/events/e1/`]: { id: "e1", title: "Drawings", description: "", occurred_on: null, status: "open", timeline: [entry], suggested_due_dates: [] },
    [`PATCH ${P}/deadlines/d1/`]: {},
    ...routes,
  });
  renderInProject(<Routes><Route path="/events/:eventId" element={<EventDetailPage />} /></Routes>, "/events/e1?item=d1");
  return api;
}

test("a not applicable due date can be made applicable again, showing its reason", async () => {
  const api = renderEvent(deadline({ status: "not_applicable", status_reason: "Notice waived" }));
  expect(await screen.findByText("Not applicable: Notice waived")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Make applicable again" }));
  expect(api.sent(`PATCH ${P}/deadlines/d1/`)).toEqual([{ status: "open" }]);
});

test("a done due date can be marked not done", async () => {
  const api = renderEvent(deadline({ status: "done" }));
  await userEvent.click(await screen.findByRole("button", { name: "Mark not done" }));
  expect(api.sent(`PATCH ${P}/deadlines/d1/`)).toEqual([{ status: "open" }]);
});

test("the date can be changed by hand with a reason", async () => {
  const api = renderEvent(deadline({}));
  const input = await screen.findByLabelText("Change the date");
  await userEvent.clear(input);
  await userEvent.type(input, "2026-12-20");
  await userEvent.type(screen.getByLabelText("Why? (optional)"), "Engineer agreed more time");
  await userEvent.click(screen.getByRole("button", { name: "Save date" }));
  expect(api.sent(`PATCH ${P}/deadlines/d1/`)).toEqual([{ due_date_override: "2026-12-20", override_reason: "Engineer agreed more time" }]);
});

test("a hand-set AI date shows the AI's date and can reset to it", async () => {
  const api = renderEvent(deadline({ date: "2026-12-20", calculated_date: "2026-12-01" }));
  expect(await screen.findByText(/The AI's date was 01 Dec 2026/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Reset to the AI's date" }));
  expect(api.sent(`PATCH ${P}/deadlines/d1/`)).toEqual([{ due_date_override: null }]);
});

test("a hand-set manual date offers the calculated date back", async () => {
  renderEvent(deadline({ origin: "manual", date: "2026-12-20", calculated_date: "2026-12-01" }));
  expect(await screen.findByRole("button", { name: "Reset to the calculated date" })).toBeInTheDocument();
});

test("the Why? popup shows a hand-set date beside the calculated one", async () => {
  stubApi({ [`GET ${P}/deadlines/d1/source/`]: { ...AI_SOURCE, calculated_due_date: "2026-12-01", override: { date: "2026-12-20", reason: "Agreed" } } });
  renderInProject(<WhyButton deadlineId="d1" />);
  await userEvent.click(screen.getByRole("button", { name: "Why is this due?" }));
  expect(await screen.findByRole("dialog")).toHaveTextContent("Changed by hand to 20 Dec 2026 (calculated: 01 Dec 2026): Agreed");
});
