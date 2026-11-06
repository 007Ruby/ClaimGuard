import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { addDays, monthGrid } from "./dates";
import { inboxTab } from "./inboxTab";
import { createSampleWorkspace } from "./sample";
import type { Email } from "./types";
import { useWorkspace, WorkspaceProvider } from "./WorkspaceProvider";

const TODAY = new Date(2026, 10, 4);
const base = createSampleWorkspace(TODAY).emails[0] as Email;

test.each([
  ["not_needed", "undecided", null, "action"],
  ["needed", "linked", null, "action"],
  ["needed", "not_relevant", null, "action"],
  ["not_needed", "linked", null, "filed"],
  ["replied", "linked", null, "filed"],
  ["done", "not_relevant", null, "not_relevant"],
  ["not_needed", "linked", "open", "action"],
  ["not_needed", "linked", "dismissed", "filed"],
] as const)("reply %s, link %s, time bar %s gives tab %s", (replyState, linkState, flag, tab) => {
  const timeBar = flag && base.timeBar ? { ...base.timeBar, status: flag } : null;
  expect(inboxTab({ ...base, replyState, linkState, timeBar })).toBe(tab);
});

test("addDays crosses a month end", () => {
  expect(addDays("2026-11-28", 5)).toBe("2026-12-03");
});

test("monthGrid starts on Monday and contains whole weeks", () => {
  const grid = monthGrid(2026, 10);
  expect(grid[0]).toBe("2026-10-26");
  expect(grid.length % 7).toBe(0);
  expect(grid).toContain("2026-11-30");
});

const wrapper = ({ children }: { children: ReactNode }) => <WorkspaceProvider today={TODAY}>{children}</WorkspaceProvider>;

test("sending a reply clears the reply need and keeps the reply", () => {
  const { result } = renderHook(useWorkspace, { wrapper });
  act(() => result.current.sendReply("em-instruction", "Noted."));
  const email = result.current.emails.find((candidate) => candidate.id === "em-instruction");
  expect(email).toMatchObject({ replyState: "replied", sentReply: "Noted." });
});

test("confirming a time bar calculates the due date in code", () => {
  const { result } = renderHook(useWorkspace, { wrapper });
  act(() => result.current.linkEmail("em-instruction", "ev-facade"));
  act(() => result.current.confirmTimeBar("em-instruction", "2026-11-01"));
  expect(result.current.deadlines.at(-1)).toMatchObject({ dueDate: "2026-11-29", eventId: "ev-facade" });
});

test("a time bar can't be confirmed before its email has an event", () => {
  const { result } = renderHook(useWorkspace, { wrapper });
  const before = result.current.deadlines.length;
  act(() => result.current.confirmTimeBar("em-instruction", "2026-11-01"));
  expect(result.current.deadlines).toHaveLength(before);
});

test("creating an event from an email links them", () => {
  const { result } = renderHook(useWorkspace, { wrapper });
  let id = "";
  act(() => {
    id = result.current.createEvent("Crane outage", "", "em-crane");
  });
  expect(result.current.emails.find((email) => email.id === "em-crane")?.eventId).toBe(id);
});
