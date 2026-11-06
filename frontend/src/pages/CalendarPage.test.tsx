import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { expect, test } from "vitest";
import { calendarDay, emailDestination } from "../data/calendar";
import { createSampleWorkspace } from "../data/sample";
import { renderPage, TODAY } from "../test/workspace";
import { CalendarPage } from "./CalendarPage";

function renderCalendar() {
  renderPage(
    <Routes>
      <Route path="/" element={<CalendarPage />} />
    </Routes>,
  );
}

test("opens on the current month", () => {
  renderCalendar();
  expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
});

test("moves between months and returns to today", async () => {
  renderCalendar();
  await userEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
});

test("due dates are styled as red and link to the highlighted deadline", () => {
  renderCalendar();
  const due = screen.getByRole("link", { name: /Due: Submit revised façade programme/ });
  expect(due).toHaveClass("day-item-due");
  expect(due).toHaveAttribute("href", "/events/ev-facade?item=dl-soon");
});

test("events open their event", async () => {
  renderCalendar();
  await userEvent.click(screen.getByRole("button", { name: "Previous month" }));
  expect(screen.getByRole("link", { name: "Event: Drawings delay" })).toHaveAttribute("href", "/events/ev-drawings");
});

test("a day shows an email count, and opening it lists the emails", async () => {
  renderCalendar();
  await userEvent.click(screen.getByRole("button", { name: "Open 04 Nov 2026" }));
  const panel = screen.getByRole("region", { name: "Activity on 04 Nov 2026" });
  expect(within(panel).getByRole("link", { name: /Tower crane/ })).toHaveAttribute("href", "/?email=em-crane");
  expect(screen.getByRole("button", { name: "2 emails" })).toBeInTheDocument();
});

test("an empty day says so", async () => {
  renderCalendar();
  await userEvent.click(screen.getByRole("button", { name: "Open 30 Nov 2026" }));
  expect(screen.getByText("Nothing was recorded on this day.")).toBeInTheDocument();
});

test("sent replies appear on the day they were sent", () => {
  const workspace = createSampleWorkspace(TODAY);
  const email = workspace.emails.find((candidate) => candidate.id === "em-engineer");
  if (!email) throw new Error("Missing sample email");
  email.sentReply = "Thanks";
  email.sentOn = "2026-11-04";
  expect(calendarDay(workspace, "2026-11-04").entries.map((entry) => entry.to)).toContain(
    "/events/ev-drawings?item=em-engineer-reply",
  );
});

test("linked and unlinked emails go to different places", () => {
  expect(emailDestination({ id: "a", eventId: "e" })).toBe("/events/e?item=a");
  expect(emailDestination({ id: "a", eventId: null })).toBe("/?email=a");
});
